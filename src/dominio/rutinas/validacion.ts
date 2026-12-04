// Validaciones de rutinas y ejercicios. Puras: no tocan datos.

import { largo } from '../../util/formato';
import { LIMITES } from '../limites';

export interface DatosEjercicio {
  nombre: string;
  series: number;
  reps: string;
  notas: string;
}

export type ErroresEjercicio = Partial<Record<keyof DatosEjercicio, string>>;

export function validarNombre(nombre: string): string | undefined {
  const n = nombre.trim();
  if (!n) return 'El nombre es obligatorio.';
  if (largo(n) > LIMITES.nombre) return `Máximo ${LIMITES.nombre} caracteres.`;
  return undefined;
}

function validarSeries(series: number): string | undefined {
  const enRango = Number.isInteger(series) && series >= LIMITES.seriesMin && series <= LIMITES.seriesMax;
  return enRango ? undefined : `Las series van de ${LIMITES.seriesMin} a ${LIMITES.seriesMax}.`;
}

function validarReps(reps: string): string | undefined {
  const r = reps.trim();
  if (!r) return 'Poné las repeticiones (ej. 8-12).';
  return largo(r) > LIMITES.reps ? `Máximo ${LIMITES.reps} caracteres.` : undefined;
}

function validarNotas(notas: string): string | undefined {
  return largo(notas) > LIMITES.notas ? `Máximo ${LIMITES.notas} caracteres.` : undefined;
}

/** Errores por campo; vacío si está todo bien. */
export function validarEjercicio(datos: DatosEjercicio): ErroresEjercicio {
  const errores: ErroresEjercicio = {
    nombre: validarNombre(datos.nombre),
    series: validarSeries(datos.series),
    reps: validarReps(datos.reps),
    notas: validarNotas(datos.notas),
  };
  return Object.fromEntries(Object.entries(errores).filter(([, error]) => error)) as ErroresEjercicio;
}

export function hayErrores(errores: object): boolean {
  return Object.keys(errores).length > 0;
}
