// Límites de la app, en un solo lugar: validaciones, formularios, steppers,
// respaldo y (en la fase 2) las restricciones de la base de datos.

export const LIMITES = {
  /** Nombre de rutina, día o ejercicio. */
  nombre: 60,
  seriesMin: 1,
  seriesMax: 10,
  /** Texto de repeticiones objetivo ("6-10", "al fallo"). */
  reps: 15,
  notas: 100,
  /** Peso de una serie, en kg (0 = peso corporal). */
  pesoMin: 0,
  pesoMax: 999,
  /** Repeticiones hechas en una serie. */
  repsSerieMin: 1,
  repsSerieMax: 999,
  /** Archivo de respaldo a importar. */
  respaldoBytes: 5 * 1024 * 1024,
} as const;

/** Lleva un número al rango [min, max]. */
export function acotar(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor));
}

/** Redondea a centésimas (2,5 kg; 1,25 kg) para no arrastrar errores de coma flotante. */
export function centesimas(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/** Peso y repeticiones de una serie dentro de los límites (reps enteras). */
export function serieDentroDeLimites(peso: number, reps: number): { peso: number; reps: number } {
  return {
    peso: acotar(centesimas(Number.isFinite(peso) ? peso : 0), LIMITES.pesoMin, LIMITES.pesoMax),
    reps: acotar(Math.round(Number.isFinite(reps) ? reps : 0), LIMITES.repsSerieMin, LIMITES.repsSerieMax),
  };
}
