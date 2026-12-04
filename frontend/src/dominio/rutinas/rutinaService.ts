// Rutinas y días: consultas, alta (de cero, desde la semilla, duplicando),
// edición, activación y baja.

import type { Repositorios, Rutina, TipoDia } from '../../datos';
import { type BusEventos, DATOS_CAMBIARON } from '../eventos';
import { LIMITES } from '../limites';
import type { Reloj } from '../reloj';
import { exito, fallo, type Resultado } from '../resultado';
import type { EjercicioService } from './ejercicioService';
import { armarRutinaCompleta, nuevoId, type RutinaCompleta } from './modelo';
import { registrosDeSemilla, type Semilla } from './semilla';
import { validarNombre } from './validacion';

/** Lo único que necesita quien muestra la rutina activa (ISP). */
export interface ProveedorRutinaActiva {
  activa(): Promise<Rutina | undefined>;
  activaCompleta(): Promise<RutinaCompleta | undefined>;
}

export class RutinaService implements ProveedorRutinaActiva {
  constructor(
    private readonly repos: Repositorios,
    private readonly ejercicios: EjercicioService,
    private readonly reloj: Reloj,
    private readonly eventos: BusEventos,
    private readonly semilla: Semilla,
  ) {}

  // ── Consultas ──

  listar(): Promise<Rutina[]> {
    return this.repos.rutinas.listar();
  }

  async activa(): Promise<Rutina | undefined> {
    return (await this.repos.rutinas.listar()).find((r) => r.activa);
  }

  async completa(rutinaId: string): Promise<RutinaCompleta | undefined> {
    const rutina = await this.repos.rutinas.obtener(rutinaId);
    if (!rutina) return undefined;
    const [dias, items, ejercicios] = await Promise.all([
      this.repos.dias.listarPorRutina(rutinaId),
      this.repos.ejerciciosEnRutina.listarPorRutina(rutinaId),
      this.repos.ejercicios.listar(),
    ]);
    return armarRutinaCompleta(rutina, dias, items, ejercicios);
  }

  async activaCompleta(): Promise<RutinaCompleta | undefined> {
    const activa = await this.activa();
    return activa ? this.completa(activa.id) : undefined;
  }

  /** Rutinas en las que está un ejercicio (sin repetir). */
  async rutinasDeEjercicio(ejercicioId: string): Promise<string[]> {
    const items = await this.repos.ejerciciosEnRutina.listarPorEjercicio(ejercicioId);
    return [...new Set(items.map((i) => i.rutinaId))];
  }

  // ── Alta ──

  private nueva(nombre: string): Rutina {
    return { id: nuevoId('rutina'), nombre, activa: false, creada: this.reloj.ahora().getTime() };
  }

  /**
   * Bienvenida → "Crear mi rutina desde cero" (y también "+ Nueva rutina → Empezar de cero").
   * `limpiar`: solo en la bienvenida, para sacar restos de catálogos viejos sin uso.
   * Desde Rutinas no se limpia: borraría los ejercicios creados desde Historial.
   */
  async crearDesdeCero(nombre = 'Mi rutina', activa = false, limpiar = false): Promise<Rutina> {
    const rutina = this.nueva(nombre);
    await this.repos.rutinas.guardar(rutina);
    for (let d = 0; d < 7; d++) {
      await this.repos.dias.guardar({
        id: `${rutina.id}_${d}`,
        rutinaId: rutina.id,
        dia: d,
        tipo: 'descanso',
        nombre: 'Descanso',
      });
    }
    if (activa) await this.repos.rutinas.activar(rutina.id);
    if (limpiar) await this.ejercicios.limpiarHuerfanos((await this.repos.ejercicios.listar()).map((e) => e.id));
    this.eventos.publicar(DATOS_CAMBIARON);
    return (await this.repos.rutinas.obtener(rutina.id))!;
  }

  /** Carga la semilla con los mismos ids de ejercicio (no pisa nombres que ya existían). */
  async crearDesdeSemilla(nombre: string, activa: boolean): Promise<Rutina> {
    const rutina = this.nueva(nombre);
    const { dias, items, ejercicios } = registrosDeSemilla(this.semilla, rutina.id);
    await this.repos.rutinas.guardar(rutina);
    for (const dia of dias) await this.repos.dias.guardar(dia);
    for (const e of ejercicios) {
      if (!(await this.repos.ejercicios.obtener(e.id))) await this.repos.ejercicios.guardar(e);
    }
    if (items.length) await this.repos.ejerciciosEnRutina.guardar(...items);
    if (activa) await this.repos.rutinas.activar(rutina.id);
    this.eventos.publicar(DATOS_CAMBIARON);
    return (await this.repos.rutinas.obtener(rutina.id))!;
  }

  /** Copia días y ejercicios (mismos ejercicios → mismo historial), con nombre "Copia de …". */
  async duplicar(rutinaId: string): Promise<Rutina> {
    const original = await this.completa(rutinaId);
    if (!original) throw new Error('La rutina no existe');
    const copia = this.nueva(`Copia de ${original.rutina.nombre}`.slice(0, LIMITES.nombre));
    await this.repos.rutinas.guardar(copia);
    for (const { dia, ejercicios } of original.dias) {
      const diaId = `${copia.id}_${dia.dia}`;
      await this.repos.dias.guardar({ ...dia, id: diaId, rutinaId: copia.id });
      const items = ejercicios.map(({ item }) => ({ ...item, id: nuevoId('item'), diaId, rutinaId: copia.id }));
      if (items.length) await this.repos.ejerciciosEnRutina.guardar(...items);
    }
    this.eventos.publicar(DATOS_CAMBIARON);
    return copia;
  }

  // ── Edición ──

  async renombrar(rutinaId: string, nombre: string): Promise<Resultado<void>> {
    const error = validarNombre(nombre);
    if (error) return fallo(error);
    const rutina = await this.repos.rutinas.obtener(rutinaId);
    if (rutina) await this.repos.rutinas.guardar({ ...rutina, nombre: nombre.trim() });
    this.eventos.publicar(DATOS_CAMBIARON);
    return exito();
  }

  /**
   * Cambia la rutina activa. Los tildes de la semana se toman de las sesiones
   * de la rutina activa, así que con la nueva arrancan de cero. El historial no se toca.
   */
  async activar(rutinaId: string): Promise<void> {
    await this.repos.rutinas.activar(rutinaId);
    this.eventos.publicar(DATOS_CAMBIARON);
  }

  /** No se puede borrar la activa ni la única. Nunca borra historial. */
  async eliminar(rutinaId: string): Promise<Resultado<void>> {
    const rutinas = await this.repos.rutinas.listar();
    const rutina = rutinas.find((r) => r.id === rutinaId);
    if (!rutina) return exito();
    if (rutinas.length === 1) return fallo('No se puede eliminar la única rutina.');
    if (rutina.activa) return fallo('No se puede eliminar la rutina activa. Activá otra primero.');
    // Solo se revisan los ejercicios que estaban en esta rutina.
    const usados = (await this.repos.ejerciciosEnRutina.listarPorRutina(rutinaId)).map((i) => i.ejercicioId);
    await this.repos.rutinas.eliminar(rutinaId);
    await this.ejercicios.limpiarHuerfanos(new Set(usados));
    this.eventos.publicar(DATOS_CAMBIARON);
    return exito();
  }

  async guardarDia(diaId: string, cambios: { tipo: TipoDia; nombre: string }): Promise<Resultado<void>> {
    const dia = await this.repos.dias.obtener(diaId);
    if (!dia) return exito();
    const nombre = cambios.nombre.trim() || (cambios.tipo === 'descanso' ? 'Descanso' : '');
    const error = cambios.tipo === 'entrenamiento' ? validarNombre(nombre) : undefined;
    if (error) return fallo(error);
    await this.repos.dias.guardar({ ...dia, tipo: cambios.tipo, nombre });
    this.eventos.publicar(DATOS_CAMBIARON);
    return exito();
  }

  /** Mueve un ejercicio un lugar arriba (-1) o abajo (+1). Devuelve false si ya está en el borde. */
  async mover(itemId: string, delta: -1 | 1): Promise<boolean> {
    const item = await this.repos.ejerciciosEnRutina.obtener(itemId);
    if (!item) return false;
    const lista = await this.repos.ejerciciosEnRutina.listarPorDia(item.diaId);
    const i = lista.findIndex((x) => x.id === itemId);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= lista.length) return false;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    // Se renumeran todos: quedan 0, 1, 2… aunque antes hubiera huecos.
    await this.repos.ejerciciosEnRutina.guardar(...lista.map((x, orden) => ({ ...x, orden })));
    this.eventos.publicar(DATOS_CAMBIARON);
    return true;
  }
}
