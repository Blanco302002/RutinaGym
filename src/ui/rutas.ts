// Rutas de la app como datos: leer un hash (#/hoy, #/historial,
// #/ejercicio/press_plano…) y armarlo. Puro: no toca location ni history,
// así se puede probar en Node.

import type { Destino } from './navbar';

export type Ruta =
  | { pantalla: 'hoy' }
  | { pantalla: 'historial'; pestana: 'sesiones' | 'ejercicios' }
  | { pantalla: 'sesion'; id: string }
  | { pantalla: 'ejercicio'; id: string }
  | { pantalla: 'editarEjercicio'; id: string }
  | { pantalla: 'nuevoEjercicio' }
  | { pantalla: 'cronometro' }
  | { pantalla: 'ajustes' }
  // Gestión de rutinas (dentro de Ajustes)
  | { pantalla: 'rutinas' }
  | { pantalla: 'rutina'; id: string }
  | { pantalla: 'dia'; id: string }
  | { pantalla: 'agregar'; diaId: string }
  | { pantalla: 'item'; id: string }
  | { pantalla: 'nuevo'; diaId: string; ejercicioId?: string; nombre?: string };

/** La ruta de una pantalla en particular: RutaDe<'dia'> → { pantalla: 'dia'; id: string }. */
export type RutaDe<P extends Ruta['pantalla']> = Extract<Ruta, { pantalla: P }>;

type Partes = [a: string, b: string, c: string];

const HISTORIAL: Ruta = { pantalla: 'historial', pestana: 'sesiones' };
const RUTINAS: Ruta = { pantalla: 'rutinas' };

/** Con id, la pantalla pedida; sin id, a dónde volver. */
function conId(armar: (id: string) => Ruta, sinId: Ruta) {
  return ([a]: Partes): Ruta => (a ? armar(a) : sinId);
}

function leerHistorial([a, b]: Partes): Ruta {
  if (a === 'editar' && b) return { pantalla: 'editarEjercicio', id: b };
  if (a === 'nuevo') return { pantalla: 'nuevoEjercicio' };
  return { pantalla: 'historial', pestana: a === 'ejercicios' ? 'ejercicios' : 'sesiones' };
}

function leerNuevo([a, b, c]: Partes): Ruta {
  if (!a) return RUTINAS;
  return b === 'e' ? { pantalla: 'nuevo', diaId: a, ejercicioId: c } : { pantalla: 'nuevo', diaId: a, nombre: c };
}

/** Cómo se lee cada sección del hash (Strategy). Lo que no está acá es la Rutina. */
const LECTORES: Record<string, (partes: Partes) => Ruta> = {
  historial: leerHistorial,
  sesion: conId((id) => ({ pantalla: 'sesion', id }), HISTORIAL),
  ejercicio: conId((id) => ({ pantalla: 'ejercicio', id }), { pantalla: 'historial', pestana: 'ejercicios' }),
  cronometro: () => ({ pantalla: 'cronometro' }),
  ajustes: () => ({ pantalla: 'ajustes' }),
  rutinas: () => RUTINAS,
  rutina: conId((id) => ({ pantalla: 'rutina', id }), RUTINAS),
  dia: conId((id) => ({ pantalla: 'dia', id }), RUTINAS),
  agregar: conId((diaId) => ({ pantalla: 'agregar', diaId }), RUTINAS),
  item: conId((id) => ({ pantalla: 'item', id }), RUTINAS),
  nuevo: leerNuevo,
};

/** Decodifica una parte del hash; si viene mal codificada (ej. "%E0"), queda como está. */
function decodificar(parte: string): string {
  try {
    return decodeURIComponent(parte);
  } catch {
    return parte;
  }
}

export function leerRuta(hash: string): Ruta {
  const [seccion = '', a = '', b = '', c = ''] = hash.replace(/^#\/?/, '').split('/').map(decodificar);
  // hasOwn: "#/constructor" o "#/toString" no tienen que encontrar nada del prototipo.
  const lector = Object.hasOwn(LECTORES, seccion) ? LECTORES[seccion] : undefined;
  return lector ? lector([a, b, c]) : { pantalla: 'hoy' };
}

/** Arma un hash con partes codificadas: hash('dia', id) → "#/dia/…". */
export function hash(...partes: string[]): string {
  return `#/${partes.map(encodeURIComponent).join('/')}`;
}

/** Qué ícono de la barra (y qué panel del carrusel) le corresponde a cada pantalla. */
export function destinoDe(ruta: Ruta): Destino {
  switch (ruta.pantalla) {
    case 'hoy':
    case 'cronometro':
    case 'ajustes':
      return ruta.pantalla;
    case 'rutinas':
    case 'rutina':
    case 'dia':
    case 'agregar':
    case 'item':
    case 'nuevo':
      return 'ajustes';
    default:
      return 'historial'; // historial, detalle de sesión, evolución y su edición
  }
}

/** Pantallas de edición: ahí no se cambia de pantalla deslizando. */
export function esEditor(ruta: Ruta): boolean {
  return ['rutinas', 'rutina', 'dia', 'agregar', 'item', 'nuevo', 'editarEjercicio', 'nuevoEjercicio'].includes(
    ruta.pantalla,
  );
}
