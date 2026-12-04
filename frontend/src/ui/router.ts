// Navegación por hash: funciona offline porque siempre es el mismo
// index.html. Las rutas en sí (leer y armar hashes) están en rutas.ts.

import { leerRuta, type Ruta } from './rutas';

export { destinoDe, esEditor, hash, leerRuta, type Ruta, type RutaDe } from './rutas';

// Pila propia para saber si "volver" tiene adónde ir (en la app instalada no
// hay botón atrás del navegador; en Android sí, y también pasa por acá).
const pila: string[] = [location.hash || '#/hoy'];
const oyentes: ((ruta: Ruta) => void)[] = [];
let pasosAtras = 0;

export function alCambiarRuta(oyente: (ruta: Ruta) => void): void {
  oyentes.push(oyente);
}

function avisar(): void {
  const ruta = leerRuta(location.hash);
  for (const oyente of oyentes) oyente(ruta);
}

window.addEventListener('hashchange', () => {
  const actual = location.hash || '#/hoy';
  if (pasosAtras > 0) {
    // Lo pidió volverA(): se sacan esos pasos de la pila.
    pila.splice(Math.max(1, pila.length - pasosAtras));
    pasosAtras = 0;
  } else {
    // Atrás del sistema (Android) o adelante: si la ruta ya estaba, se vuelve hasta ella.
    const anterior = pila.lastIndexOf(actual, pila.length - 2);
    if (anterior >= 0) pila.splice(anterior + 1);
    else pila.push(actual);
  }
  pila[pila.length - 1] = actual;
  avisar();
});

/** `reemplazar`: cambia de pantalla sin sumar un paso para "volver" (ej. pestañas). */
export function navegar(destino: string, { reemplazar = false } = {}): void {
  if (reemplazar) {
    pila[pila.length - 1] = destino;
    history.replaceState(null, '', destino);
    avisar();
  } else {
    location.hash = destino;
  }
}

/** Vuelve a la pantalla anterior, o a `alternativa` si se entró directo. */
export function volver(alternativa: string): void {
  if (pila.length > 1) history.back();
  else navegar(alternativa, { reemplazar: true });
}

/**
 * Vuelve hasta `destino` si está más atrás en la pila (ej. del formulario
 * de un ejercicio nuevo, salteando el buscador, al editor del día). Si no
 * está, va directo reemplazando la pantalla actual.
 */
export function volverA(destino: string): void {
  const i = pila.lastIndexOf(destino, pila.length - 2);
  if (i >= 0) {
    pasosAtras = pila.length - 1 - i;
    history.go(-pasosAtras);
  } else {
    navegar(destino, { reemplazar: true });
  }
}
