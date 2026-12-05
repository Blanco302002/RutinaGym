// Ayudantes compartidos por los tests: base IndexedDB falsa en memoria
// (fake-indexeddb), preferencias en memoria y el dominio armado igual que
// en la app (crearDominio). Corren en Node, sin navegador.
import 'fake-indexeddb/auto';
import type { Serie } from '../src/datos/modelos';
import { crearRepositoriosIDB } from '../src/datos/indexeddb/repositorios';
import { CronometroEnMemoria, PreferenciasEnMemoria } from '../src/datos/preferencias';
import { crearDominio, type OpcionesDominio } from '../src/dominio';

let contadorDB = 0;

/** Un teléfono recién instalado: la base existe pero no tiene nada. */
export async function telefonoNuevo(opciones: OpcionesDominio = {}) {
  const repos = await crearRepositoriosIDB(
    { preferencias: new PreferenciasEnMemoria(), cronometro: new CronometroEnMemoria() },
    // Con un cliente de sync, cada escritura deja su pendiente (como en la app).
    { nombreDB: `test-${contadorDB++}`, registrarCambios: opciones.clienteSync !== undefined },
  );
  return { repos, ...crearDominio(repos, opciones) };
}

/** Base sin entrenamientos pero con la rutina de ejemplo activa (lo más común en los tests). */
export async function baseVacia(opciones: OpcionesDominio = {}) {
  const base = await telefonoNuevo(opciones);
  const rutina = await base.rutinas.crearDesdeSemilla('Rutina principal', true);
  return { ...base, rutina };
}

/** Fecha local: dia(2026, 10, 19) es el 19 de octubre de 2026 (mes 1-12). */
export function dia(anio: number, mes: number, d: number, hora = 18, minuto = 0, segundo = 0): Date {
  return new Date(anio, mes - 1, d, hora, minuto, segundo);
}

let contadorSerie = 0;

/** Serie armada a mano para tests de cálculo (sin base). */
export function serie(sesionId: string, fecha: string, numero: number, peso: number, reps: number): Serie {
  contadorSerie++;
  return {
    id: `s${contadorSerie}`,
    sesionId,
    ejercicioId: 'press_plano',
    numero,
    peso,
    reps,
    fecha,
    creada: contadorSerie,
  };
}

/** El valor de un Resultado que se espera exitoso (si falla, el test falla con el error). */
export function valorDe<T>(resultado: { ok: true; valor: T } | { ok: false; error: unknown }): T {
  if (!resultado.ok) throw new Error(`Se esperaba éxito y falló: ${JSON.stringify(resultado.error)}`);
  return resultado.valor;
}

/** El error de un Resultado que se espera fallido. */
export function errorDe<E>(resultado: { ok: true } | { ok: false; error: E }): E {
  if (resultado.ok) throw new Error('Se esperaba un error y salió bien.');
  return resultado.error;
}

/** localStorage falso (en Node no hay): un Map con la misma interfaz. */
export function localStorageFalso(inicial: Record<string, string> = {}): Storage {
  const datos = new Map(Object.entries(inicial));
  return {
    get length() {
      return datos.size;
    },
    clear: () => datos.clear(),
    getItem: (k) => datos.get(k) ?? null,
    key: (i) => [...datos.keys()][i] ?? null,
    removeItem: (k) => void datos.delete(k),
    setItem: (k, v) => void datos.set(k, String(v)),
  };
}
