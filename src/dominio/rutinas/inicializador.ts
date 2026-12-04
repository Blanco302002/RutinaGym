// Arranque: decide si hay que mostrar la bienvenida, migrar datos de antes
// de las rutinas editables o seguir como está.

import type { Repositorios, Rutina } from '../../datos';
import type { RutinaService } from './rutinaService';

export type EstadoInicial = 'lista' | 'migrada' | 'nueva';

export class InicializadorRutinas {
  constructor(
    private readonly repos: Repositorios,
    private readonly rutinas: RutinaService,
  ) {}

  /**
   * - 'lista': ya hay rutinas.
   * - 'migrada': hay datos de antes (cuando la rutina estaba en el código): se
   *   carga la semilla como "Rutina principal", con los mismos ids de ejercicio,
   *   y las sesiones viejas quedan asignadas a ella.
   * - 'nueva': teléfono sin nada: la app muestra la bienvenida.
   */
  async inicializar(): Promise<EstadoInicial> {
    const { rutinas, sesiones, series } = await this.repos.respaldo.contar();
    if (rutinas > 0) {
      await this.asegurarActiva();
      await this.asignarSesionesSueltas();
      return 'lista';
    }
    if (sesiones + series > 0) {
      await this.rutinas.crearDesdeSemilla('Rutina principal', true);
      await this.asignarSesionesSueltas();
      return 'migrada';
    }
    return 'nueva';
  }

  /** Bienvenida → "Usar rutina de ejemplo". */
  usarEjemplo(): Promise<Rutina> {
    return this.rutinas.crearDesdeSemilla('Rutina de ejemplo', true);
  }

  /** Si no hay exactamente una activa (ej. después de importar), activa la primera. */
  private async asegurarActiva(): Promise<void> {
    const rutinas = await this.repos.rutinas.listar();
    const activas = rutinas.filter((r) => r.activa);
    if (rutinas.length && activas.length !== 1) await this.repos.rutinas.activar((activas[0] ?? rutinas[0]).id);
  }

  /** Las sesiones sin rutina (anteriores a las rutinas editables) pasan a la activa. */
  private async asignarSesionesSueltas(): Promise<void> {
    const activa = await this.rutinas.activa();
    if (!activa) return;
    const sueltas = (await this.repos.sesiones.listar()).filter((s) => !s.rutinaId);
    if (sueltas.length) await this.repos.sesiones.guardar(...sueltas.map((s) => ({ ...s, rutinaId: activa.id })));
  }
}
