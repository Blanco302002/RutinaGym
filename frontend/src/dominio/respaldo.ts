// Respaldo completo: datos de entrenamiento, rutinas y preferencias (color).
// Versión 2 incluye rutinas. Un archivo de la versión 1 (sin rutinas) se
// sigue pudiendo importar: la rutina se arma como en la migración inicial.

import type { DiaRutina, Ejercicio, EjercicioEnRutina, Repositorios, Respaldo, Rutina, Serie, Sesion } from '../datos';
import { esColorValido } from '../temas-color';
import { type BusEventos, DATOS_CAMBIARON } from './eventos';
import { LIMITES } from './limites';
import type { Reloj } from './reloj';
import { exito, fallo, type Resultado } from './resultado';
import type { InicializadorRutinas } from './rutinas';

// ── Validación (pura) ────────────────────────────────────────

const esTexto = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const esObjeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
const enRango = (v: unknown, min: number, max: number) => esNumero(v) && v >= min && v <= max;
const esDiaSemana = (v: unknown) => Number.isInteger(v) && enRango(v, 0, 6);

/** AAAA-MM-DD y que exista (nada de 2026-02-30). */
function esFecha(v: unknown): boolean {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [a, m, d] = v.split('-').map(Number);
  const f = new Date(a, m - 1, d);
  return f.getFullYear() === a && f.getMonth() === m - 1 && f.getDate() === d;
}

const ejercicioValido = (e: Ejercicio) => esTexto(e?.id) && typeof e.nombre === 'string';

const sesionValida = (s: Sesion) =>
  esTexto(s?.id) && esFecha(s.fecha) && esDiaSemana(s.dia) && Array.isArray(s.completados) && esObjeto(s.tecnica);

const serieValida = (s: Serie) =>
  esTexto(s?.id) &&
  esTexto(s.sesionId) &&
  esTexto(s.ejercicioId) &&
  esFecha(s.fecha) &&
  esNumero(s.numero) &&
  enRango(s.peso, LIMITES.pesoMin, LIMITES.pesoMax) &&
  enRango(s.reps, LIMITES.repsSerieMin, LIMITES.repsSerieMax);

const rutinaValida = (r: Rutina) => esTexto(r?.id) && esTexto(r.nombre) && typeof r.activa === 'boolean';

const diaValido = (d: DiaRutina) =>
  esTexto(d?.id) &&
  esTexto(d.rutinaId) &&
  esDiaSemana(d.dia) &&
  (d.tipo === 'entrenamiento' || d.tipo === 'descanso') &&
  typeof d.nombre === 'string';

const itemValido = (i: EjercicioEnRutina) =>
  esTexto(i?.id) &&
  esTexto(i.diaId) &&
  esTexto(i.rutinaId) &&
  esTexto(i.ejercicioId) &&
  esNumero(i.orden) &&
  Number.isInteger(i.series) &&
  enRango(i.series, LIMITES.seriesMin, LIMITES.seriesMax) &&
  esTexto(i.reps) &&
  typeof i.notas === 'string';

function idsRepetidos(lista: { id: string }[]): boolean {
  return new Set(lista.map((x) => x.id)).size !== lista.length;
}

/** Cada regla devuelve el mensaje de error, o undefined si se cumple. */
type Regla = (r: Respaldo) => string | undefined;

const REGLAS: Regla[] = [
  (r) => (r.ejercicios.every(ejercicioValido) ? undefined : 'Hay ejercicios inválidos.'),
  (r) => (r.sesiones.every(sesionValida) ? undefined : 'Hay sesiones inválidas.'),
  (r) => (r.series.every(serieValida) ? undefined : 'Hay series inválidas.'),
  (r) => (r.rutinas.every(rutinaValida) ? undefined : 'Hay rutinas inválidas.'),
  (r) => (r.dias.every(diaValido) ? undefined : 'Hay días de rutina inválidos.'),
  (r) => (r.ejerciciosEnRutina.every(itemValido) ? undefined : 'Hay ejercicios de rutina inválidos.'),
  (r) =>
    [r.ejercicios, r.sesiones, r.series, r.rutinas, r.dias, r.ejerciciosEnRutina].some(idsRepetidos)
      ? 'El respaldo tiene ids repetidos.'
      : undefined,
  (r) => {
    const sesiones = new Set(r.sesiones.map((s) => s.id));
    return r.series.every((s) => sesiones.has(s.sesionId)) ? undefined : 'Hay series de sesiones que no existen.';
  },
  (r) => {
    const dias = new Set(r.dias.map((d) => d.id));
    return r.ejerciciosEnRutina.every((i) => dias.has(i.diaId))
      ? undefined
      : 'Hay ejercicios de rutina en días que no existen.';
  },
];

/** Devuelve el respaldo normalizado (v1 → listas de rutinas vacías) o el problema. */
export function validarRespaldo(datos: unknown): Resultado<Respaldo> {
  if (!esObjeto(datos)) return fallo('El archivo no es un respaldo válido.');
  const r = datos as Partial<Respaldo>;
  if (r.app !== 'rutina-gym') return fallo('El archivo no es un respaldo de esta app.');
  if (r.version !== 1 && r.version !== 2) return fallo(`Versión de respaldo no soportada (${String(r.version)}).`);
  if (!Array.isArray(r.ejercicios) || !Array.isArray(r.sesiones) || !Array.isArray(r.series)) {
    return fallo('Al respaldo le faltan datos.');
  }
  // Versión 1: no hay rutinas (se arman al restaurar).
  const normalizado = {
    ...r,
    rutinas: r.rutinas ?? [],
    dias: r.dias ?? [],
    ejerciciosEnRutina: r.ejerciciosEnRutina ?? [],
  };
  if (![normalizado.rutinas, normalizado.dias, normalizado.ejerciciosEnRutina].every(Array.isArray)) {
    return fallo('Las rutinas están dañadas.');
  }
  const respaldo = normalizado as Respaldo;
  for (const regla of REGLAS) {
    const error = regla(respaldo);
    if (error) return fallo(error);
  }
  return exito(respaldo);
}

/** Lee el texto de un archivo de respaldo. No toca ningún dato. */
export function leerRespaldo(texto: string): Resultado<Respaldo> {
  if (texto.length > LIMITES.respaldoBytes) return fallo('El archivo es demasiado grande para ser un respaldo.');
  try {
    return validarRespaldo(JSON.parse(texto));
  } catch {
    return fallo('No se pudo leer el archivo: no es un JSON válido.');
  }
}

// ── Servicio ─────────────────────────────────────────────────

export class RespaldoService {
  constructor(
    private readonly repos: Repositorios,
    private readonly inicializador: InicializadorRutinas,
    private readonly reloj: Reloj,
    private readonly eventos: BusEventos,
  ) {}

  async crear(): Promise<Respaldo> {
    return {
      app: 'rutina-gym',
      version: 2,
      exportado: this.reloj.ahora().toISOString(),
      ...(await this.repos.respaldo.exportar()),
      preferencias: this.repos.preferencias.obtener(),
    };
  }

  /** Reemplaza todos los datos por los del respaldo (ya validado). */
  async restaurar(respaldo: Respaldo): Promise<void> {
    const { ejercicios, sesiones, series, rutinas = [], dias = [], ejerciciosEnRutina = [] } = respaldo;
    await this.repos.respaldo.importar({ ejercicios, sesiones, series, rutinas, dias, ejerciciosEnRutina });
    // Archivo viejo (sin rutinas): se arma "Rutina principal" y se le asignan las sesiones.
    // Archivo vacío: queda la rutina de ejemplo, para que la app tenga algo que mostrar.
    if ((await this.inicializador.inicializar()) === 'nueva') await this.inicializador.usarEjemplo();
    if (esColorValido(respaldo.preferencias?.color))
      this.repos.preferencias.guardar({ color: respaldo.preferencias.color });
    this.eventos.publicar(DATOS_CAMBIARON);
  }
}
