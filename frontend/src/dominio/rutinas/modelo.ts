// Vistas y helpers puros de las rutinas (sin repositorios ni efectos).

import type { DiaRutina, Ejercicio, EjercicioEnRutina, Rutina } from '../../datos';
import { normalizar } from '../../util/formato';

export const NOMBRES_DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export interface EjercicioDelDia {
  item: EjercicioEnRutina;
  ejercicio: Ejercicio;
}

export interface DiaCompleto {
  dia: DiaRutina;
  ejercicios: EjercicioDelDia[];
}

/** Una rutina con sus 7 días (lunes a domingo) y los ejercicios de cada uno. */
export interface RutinaCompleta {
  rutina: Rutina;
  dias: DiaCompleto[];
}

/** "4×6-10" */
export function objetivo(item: Pick<EjercicioEnRutina, 'series' | 'reps'>): string {
  return `${item.series}×${item.reps}`;
}

/** Primer número de las reps ("8-12" → 8), para precargar. */
export function repsMinimas(reps?: string): number | undefined {
  const n = Number.parseInt(reps ?? '', 10);
  return Number.isFinite(n) ? n : undefined;
}

/** "Press inclinado (máquina)" → "press_inclinado_maquina" */
export function idDesdeNombre(nombre: string): string {
  return (
    normalizar(nombre)
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'ejercicio'
  );
}

/** Id corto y único para rutinas e items ("rutina-1a2b3c4d"). */
export function nuevoId(prefijo: string): string {
  return `${prefijo}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Arma la vista completa a partir de los registros sueltos. */
export function armarRutinaCompleta(
  rutina: Rutina,
  dias: DiaRutina[],
  items: EjercicioEnRutina[],
  ejercicios: Ejercicio[],
): RutinaCompleta {
  const porId = new Map(ejercicios.map((e) => [e.id, e]));
  const ejercicioDe = (item: EjercicioEnRutina) =>
    porId.get(item.ejercicioId) ?? { id: item.ejercicioId, nombre: item.ejercicioId };
  return {
    rutina,
    dias: dias.map((dia) => ({
      dia,
      ejercicios: items.filter((i) => i.diaId === dia.id).map((item) => ({ item, ejercicio: ejercicioDe(item) })),
    })),
  };
}
