// La API de sincronización en memoria, con sus mismas reglas: gana la última
// escritura, borrados lógicos, cursor creciente y rechazo (con el estado del
// servidor) de una serie cuya sesión no existe.
import type { CambioSubida, ClienteSync, RespuestaSync, TipoSync } from '../src/datos/repositorios';
import { ErrorSync } from '../src/datos/sync/clienteHttp';

interface Fila {
  tipo: TipoSync;
  id: string;
  datos?: unknown;
  borrado: boolean;
  actualizado: number;
  seq: number;
}

const ORDEN: TipoSync[] = ['ejercicios', 'rutinas', 'dias', 'ejerciciosEnRutina', 'sesiones', 'series'];

export class ServidorFalso implements ClienteSync {
  readonly filas = new Map<string, Fila>();
  readonly pedidos: { desde: number | null; cambios: CambioSubida[] }[] = [];
  caido = false;
  /** Se ejecuta en medio de cada pedido (para simular cambios mientras viaja). */
  mientras?: () => Promise<void>;
  private seq = 0;

  vivos(tipo: TipoSync): Fila[] {
    return [...this.filas.values()].filter((f) => f.tipo === tipo && !f.borrado);
  }

  fila(tipo: TipoSync, id: string): Fila | undefined {
    return this.filas.get(`${tipo}:${id}`);
  }

  /** Un cambio hecho por otro teléfono, directo en el servidor. */
  poner(tipo: TipoSync, datos: { id: string }, actualizado: number): void {
    this.filas.set(`${tipo}:${datos.id}`, { tipo, id: datos.id, datos, borrado: false, actualizado, seq: ++this.seq });
  }

  /** Un cambio: gana la última escritura; una serie sin su sesión se rechaza. */
  private aplicar(c: CambioSubida, rechazados: RespuestaSync['rechazados']): void {
    const actual = this.fila(c.tipo, c.id);
    const rechazar = (motivo: string) =>
      rechazados.push({ tipo: c.tipo, id: c.id, motivo, actual: actual && !actual.borrado ? actual.datos : undefined });
    if (actual && actual.actualizado > c.actualizado) return void rechazar('En el servidor hay un cambio más nuevo.');
    const sesionId = (c.datos as { sesionId?: string } | undefined)?.sesionId;
    if (!c.borrado && c.tipo === 'series' && !this.vivos('sesiones').some((s) => s.id === sesionId)) {
      return void rechazar('Hace referencia a algo que no existe.');
    }
    if (c.borrado && (!actual || actual.borrado)) return;
    this.filas.set(`${c.tipo}:${c.id}`, {
      tipo: c.tipo,
      id: c.id,
      datos: c.borrado ? actual?.datos : c.datos,
      borrado: c.borrado,
      actualizado: c.actualizado,
      seq: ++this.seq,
    });
  }

  async sincronizar(pedido: { desde: number | null; cambios: CambioSubida[] }): Promise<RespuestaSync> {
    if (this.caido) throw new ErrorSync('Sin conexión con el servidor.');
    const p = structuredClone(pedido);
    this.pedidos.push(p);
    await this.mientras?.();
    const vacio = p.desde === null && ![...this.filas.values()].some((f) => !f.borrado);

    const rechazados: RespuestaSync['rechazados'] = [];
    const ordenados = [...p.cambios].sort((a, b) => ORDEN.indexOf(a.tipo) - ORDEN.indexOf(b.tipo));
    for (const c of ordenados) this.aplicar(c, rechazados);

    const desde = p.desde ?? 0;
    const cambiadas = [...this.filas.values()].filter((f) => f.seq > desde).sort((a, b) => a.seq - b.seq);
    return structuredClone({
      hasta: Math.max(desde, ...cambiadas.map((f) => f.seq)),
      cambios: cambiadas
        .filter((f) => p.desde !== null || !f.borrado)
        .map((f) => ({ tipo: f.tipo, id: f.id, borrado: f.borrado, ...(f.borrado ? {} : { datos: f.datos }) })),
      rechazados,
      servidorVacio: vacio,
    });
  }
}
