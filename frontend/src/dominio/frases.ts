// Frases de progreso de un ejercicio, con reglas simples.
// Compara la última sesión contra la de hace ~4 semanas (o la primera, si
// todavía no hay tanta historia). Cada regla es una función que devuelve
// su frase o nada.

import type { Serie } from '../datos/modelos';
import { diasEntre, fechaCorta, fechaTexto, sumarDias } from '../util/fechas';
import { numero, plural } from '../util/formato';
import { agruparPorSesion, esMejor, mejorSerie, type SesionDeEjercicio, volumen } from './estadisticas';

const VENTANA_DIAS = 28;

type Marca = Pick<Serie, 'peso' | 'reps'>;

/** Lo que comparan las reglas: la última sesión contra la de referencia. */
interface Comparacion {
  grupos: SesionDeEjercicio[];
  actual: SesionDeEjercicio;
  referencia: SesionDeEjercicio;
  mejorActual: Serie;
  mejorRef: Serie;
  /** Días entre la referencia y la actual. */
  dias: number;
}

function semanas(dias: number): number {
  return Math.max(1, Math.round(dias / 7));
}

/** "hace un mes" / "hace 2 semanas" */
function hace(dias: number): string {
  const n = semanas(dias);
  return n === 4 || n === 5 ? 'hace un mes' : `hace ${plural(n, 'semana')}`;
}

function porcentaje(desde: number, hasta: number): number {
  return Math.round(((hasta - desde) / desde) * 100);
}

function serieTexto(s: Marca): string {
  return s.peso > 0 ? `${numero(s.peso)} kg × ${s.reps}` : `${s.reps} repeticiones`;
}

/** Mismo peso que la referencia: compara repeticiones. */
function mismoPeso(actual: Marca, ref: Marca, dias: number): string | undefined {
  const d = actual.reps - ref.reps;
  if (d === 0) return undefined;
  const inicio = `Mismo peso que ${hace(dias)} (${numero(actual.peso)} kg)`;
  return d > 0
    ? `${inicio}, pero ${plural(d, 'repetición', 'repeticiones')} más.`
    : `${inicio}, con ${plural(-d, 'repetición', 'repeticiones')} menos.`;
}

/** 1. Serie más pesada contra la referencia (o repeticiones, si es peso corporal). */
function fraseMejorSerie({ mejorActual: a, mejorRef: r, dias }: Comparacion): string | undefined {
  const periodo = `En ${plural(semanas(dias), 'semana')}`;
  if (a.peso === 0 && r.peso === 0) {
    return a.reps === r.reps
      ? undefined
      : `${periodo} pasaste de ${r.reps} a ${a.reps} repeticiones en tu mejor serie.`;
  }
  if (a.peso > r.peso) {
    const p = r.peso > 0 ? `, un ${porcentaje(r.peso, a.peso)}%` : '';
    return `${periodo} subiste de ${numero(r.peso)} a ${numero(a.peso)} kg en tu serie más pesada${p}.`;
  }
  if (a.peso < r.peso) {
    return `Tu serie más pesada bajó de ${numero(r.peso)} a ${numero(a.peso)} kg respecto de ${hace(dias)}.`;
  }
  return mismoPeso(a, r, dias);
}

/** 2. Récord personal en la última sesión. */
function fraseRecord({ grupos, mejorActual }: Comparacion): string | undefined {
  const mejorPrevia = mejorSerie(grupos.slice(0, -1).flatMap((g) => g.series))!;
  return esMejor(mejorActual, mejorPrevia)
    ? `Récord personal en la última sesión: ${serieTexto(mejorActual)}.`
    : undefined;
}

/** 3. Estancamiento: semanas desde la última vez que mejoraste tu mejor serie. */
function fraseEstancamiento({ grupos, actual }: Comparacion): string | undefined {
  let mejorHastaAhora = mejorSerie(grupos[0].series)!;
  let fechaUltimaMejora = grupos[0].fecha;
  for (const g of grupos.slice(1)) {
    const m = mejorSerie(g.series)!;
    if (esMejor(m, mejorHastaAhora)) {
      mejorHastaAhora = m;
      fechaUltimaMejora = g.fecha;
    }
  }
  const sesionesSinMejora = grupos.filter((g) => g.fecha > fechaUltimaMejora).length;
  const semanasIgual = Math.floor(diasEntre(fechaUltimaMejora, actual.fecha) / 7);
  if (semanasIgual < 3 || sesionesSinMejora < 2) return undefined;
  return `Hace ${semanasIgual} semanas que estás igual en este ejercicio (mejor: ${serieTexto(mejorHastaAhora)}).`;
}

/** 4. Volumen total (peso × reps) de la sesión, si cambió al menos un 10%. */
function fraseVolumen({ actual, referencia }: Comparacion): string | undefined {
  const volActual = volumen(actual.series);
  const volRef = volumen(referencia.series);
  if (volActual === 0 || volRef === 0) return undefined;
  const p = porcentaje(volRef, volActual);
  if (Math.abs(p) < 10) return undefined;
  return `El volumen de la sesión ${p > 0 ? 'subió' : 'bajó'} un ${Math.abs(p)}% (${numero(volRef)} → ${numero(volActual)} kg en total).`;
}

const REGLAS = [fraseMejorSerie, fraseRecord, fraseEstancamiento, fraseVolumen];

/** Referencia: la última sesión de hace 4 semanas o más; si no hay, la primera. */
function comparar(grupos: SesionDeEjercicio[]): Comparacion {
  const actual = grupos.at(-1)!;
  const limite = sumarDias(actual.fecha, -VENTANA_DIAS);
  const referencia = grupos.findLast((g) => g.fecha <= limite) ?? grupos[0];
  return {
    grupos,
    actual,
    referencia,
    mejorActual: mejorSerie(actual.series)!,
    mejorRef: mejorSerie(referencia.series)!,
    dias: diasEntre(referencia.fecha, actual.fecha),
  };
}

export function frasesDeProgreso(historial: Serie[], hoy = new Date()): string[] {
  const grupos = agruparPorSesion(historial);
  if (grupos.length === 0) return [];

  const hoyTexto = fechaTexto(hoy);
  const actual = grupos.at(-1)!;
  const frases: string[] = [];

  const sinHacer = diasEntre(actual.fecha, hoyTexto);
  if (sinHacer > 10) frases.push(`Hace ${sinHacer} días que no lo hacés.`);

  if (grupos.length === 1) {
    const mejor = mejorSerie(actual.series)!;
    frases.push(
      `Primera vez registrada el ${fechaCorta(actual.fecha)}: ${serieTexto(mejor)}. La próxima ya podés comparar.`,
    );
    return frases;
  }

  const comparacion = comparar(grupos);
  for (const regla of REGLAS) {
    const frase = regla(comparacion);
    if (frase) frases.push(frase);
  }

  // 5. Frecuencia reciente.
  const desde = sumarDias(hoyTexto, -VENTANA_DIAS);
  const recientes = grupos.filter((g) => g.fecha > desde).length;
  if (recientes > 0) frases.push(`Lo hiciste ${plural(recientes, 'vez', 'veces')} en las últimas 4 semanas.`);

  return frases;
}
