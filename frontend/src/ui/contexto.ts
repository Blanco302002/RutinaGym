import type { Repositorios } from '../datos';
import type { Dominio } from '../dominio';
import type { Ruta } from './router';

/**
 * Lo que recibe cada pantalla: los servicios del dominio, los repositorios
 * (solo para leer) y dos acciones de la UI. Cuando un servicio cambia datos
 * avisa por el bus de eventos y las otras pantallas se ponen al día solas;
 * la pantalla actual pide `redibujar()` si se queda donde está.
 */
export interface Contexto extends Pick<Dominio, 'rutinas' | 'ejercicios' | 'entrenamiento' | 'respaldo' | 'sync'> {
  repos: Repositorios;
  /** Vuelve a dibujar la pantalla actual (manteniendo el scroll). */
  redibujar(): void;
  /** Lleva la pantalla actual arriba de todo. */
  arriba(): void;
}

/** Dibuja la pantalla dentro de `contenedor`. */
export type Pantalla<R extends Ruta = Ruta> = (contenedor: HTMLElement, ctx: Contexto, ruta: R) => Promise<void>;
