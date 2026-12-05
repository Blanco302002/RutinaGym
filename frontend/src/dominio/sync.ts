// Sincronización con la API (fase 3, ver docs/adr/0007-sincronizacion.md).
// La app nunca espera al servidor: todo se guarda primero en el teléfono y
// este servicio sube la cola y baja lo nuevo cuando puede.

import type { CambioRemoto, ClienteSync, PendienteSubida, RespuestaSync, Repositorios } from '../datos/repositorios';
import { type BusEventos, DATOS_SINCRONIZADOS } from './eventos';
import type { Reloj } from './reloj';
import type { RespaldoService } from './respaldo';

/** Tope de cambios por pedido (el mismo que la API). */
export const TANDA = 500;

export interface EstadoSync {
  sincronizando: boolean;
  pendientes: number;
  ultimaSync: number | null;
  /** Por qué falló el último intento (null si salió bien). */
  error: string | null;
  /** Hay copia de lo que había antes de bajar los datos del servidor por primera vez. */
  hayRespaldoPrevio: boolean;
}

function enTandas<T>(lista: T[], tamano: number): T[][] {
  if (lista.length === 0) return [[]]; // sin nada para subir igual se pregunta qué hay de nuevo
  const tandas: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) tandas.push(lista.slice(i, i + tamano));
  return tandas;
}

/** Un rechazo se aplica como lo que el servidor tiene: su versión, o un borrado si no existe. */
function comoRemotos(respuesta: RespuestaSync): CambioRemoto[] {
  return [
    ...respuesta.cambios,
    ...respuesta.rechazados.map((r) =>
      r.actual === undefined || r.actual === null
        ? { tipo: r.tipo, id: r.id, borrado: true }
        : { tipo: r.tipo, id: r.id, borrado: false, datos: r.actual },
    ),
  ];
}

export class SyncService {
  private enCurso: Promise<void> | null = null;
  private otraVez = false;
  private error: string | null = null;

  constructor(
    private readonly repos: Repositorios,
    private readonly cliente: ClienteSync,
    private readonly respaldo: RespaldoService,
    private readonly reloj: Reloj,
    private readonly eventos: BusEventos,
  ) {}

  /**
   * Nunca corren dos a la vez: si se pide durante una, se repite al terminar
   * (lo que se cambió mientras tanto también sube). No tira errores: quedan
   * en `estado()` y la cola espera al próximo intento.
   */
  sincronizar(): Promise<void> {
    if (this.enCurso) {
      this.otraVez = true;
      return this.enCurso;
    }
    this.enCurso = this.correr().finally(() => {
      this.enCurso = null;
    });
    return this.enCurso;
  }

  async estado(): Promise<EstadoSync> {
    const [{ ultimaSync }, pendientes, previo] = await Promise.all([
      this.repos.sync.estado(),
      this.repos.sync.contarPendientes(),
      this.repos.sync.respaldoPrevio(),
    ]);
    return {
      sincronizando: this.enCurso !== null,
      pendientes,
      ultimaSync,
      error: this.error,
      hayRespaldoPrevio: previo !== undefined,
    };
  }

  private async correr(): Promise<void> {
    do {
      this.otraVez = false;
      try {
        await this.unaVez();
        this.error = null;
      } catch (error) {
        this.error = error instanceof Error ? error.message : String(error);
        return;
      }
    } while (this.otraVez);
  }

  private async unaVez(): Promise<void> {
    const { cursor } = await this.repos.sync.estado();
    if (cursor === null && !(await this.primeraVez())) return;
    await this.subirYBajar();
  }

  /**
   * Servidor vacío: este teléfono es el primero y sube todo. Servidor con
   * datos: el teléfono queda igual al servidor, guardando antes una copia de
   * lo suyo. Devuelve si hay que seguir con la subida.
   */
  private async primeraVez(): Promise<boolean> {
    const respuesta = await this.cliente.sincronizar({ desde: null, cambios: [] });
    const ahora = this.reloj.ahora().getTime();
    if (respuesta.servidorVacio) {
      await this.repos.sync.anotarTodo();
      await this.repos.sync.confirmar([], [], respuesta.hasta, ahora);
      return true;
    }
    const { sesiones, series, rutinas } = await this.repos.respaldo.contar();
    if (sesiones + series + rutinas > 0) {
      await this.repos.sync.guardarRespaldoPrevio(JSON.stringify(await this.respaldo.crear(), null, 2));
    }
    await this.repos.sync.reemplazarTodo(respuesta.cambios, respuesta.hasta, ahora);
    this.eventos.publicar(DATOS_SINCRONIZADOS);
    return false;
  }

  private async subirYBajar(): Promise<void> {
    let cambio = false;
    for (const tanda of enTandas(await this.repos.sync.pendientes(), TANDA)) {
      const { cursor } = await this.repos.sync.estado();
      const respuesta = await this.cliente.sincronizar({ desde: cursor, cambios: tanda.map(sinOrden) });
      const ahora = this.reloj.ahora().getTime();
      cambio = (await this.repos.sync.confirmar(tanda, comoRemotos(respuesta), respuesta.hasta, ahora)) || cambio;
    }
    if (cambio) this.eventos.publicar(DATOS_SINCRONIZADOS);
  }
}

function sinOrden({ orden: _orden, ...cambio }: PendienteSubida) {
  return cambio;
}
