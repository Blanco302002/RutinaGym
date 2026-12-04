// Semilla: la rutina con la que arranca la app (ejemplo o migración).
// Se inyecta en los servicios, así los tests pueden usar otra y el dominio
// no depende de src/rutina.ts.

import type { DiaRutina, Ejercicio, EjercicioEnRutina } from '../../datos';
import { RUTINA, type DiaDeRutina } from '../../rutina';
import { LIMITES, acotar } from '../limites';
import { nuevoId } from './modelo';

export type Semilla = readonly DiaDeRutina[];

export const SEMILLA_DEL_CODIGO: Semilla = RUTINA;

export interface RegistrosDeSemilla {
  dias: DiaRutina[];
  items: EjercicioEnRutina[];
  ejercicios: Ejercicio[];
}

/** Convierte la semilla en los registros de una rutina con ese id. */
export function registrosDeSemilla(semilla: Semilla, rutinaId: string): RegistrosDeSemilla {
  const registros: RegistrosDeSemilla = { dias: [], items: [], ejercicios: [] };
  for (const [d, dia] of semilla.entries()) {
    const diaId = `${rutinaId}_${d}`;
    registros.dias.push({
      id: diaId,
      rutinaId,
      dia: d,
      tipo: dia.descanso ? 'descanso' : 'entrenamiento',
      // La nota del día (ej. "Más aislamiento, menos peso.") pasa a ser parte del nombre.
      nombre: dia.nota ? `${dia.grupo} · ${dia.nota}` : dia.grupo,
    });
    for (const [orden, e] of dia.ejercicios.entries()) {
      registros.ejercicios.push({ id: e.id, nombre: e.nombre });
      registros.items.push({
        id: nuevoId('item'),
        diaId,
        rutinaId,
        ejercicioId: e.id,
        orden,
        series: acotar(e.series ?? 1, LIMITES.seriesMin, LIMITES.seriesMax),
        reps: (e.reps ?? e.texto ?? '—').slice(0, LIMITES.reps),
        notas: (e.nota ?? '').slice(0, LIMITES.notas),
      });
    }
  }
  return registros;
}
