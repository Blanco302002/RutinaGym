// Resultado de una operación que puede fallar por una regla de negocio
// (validación, "no se puede eliminar la rutina activa"…). Las fallas
// esperables se devuelven, no se lanzan: las excepciones quedan para lo
// inesperado (la base no responde, un bug).

export type Resultado<T, E = string> = { ok: true; valor: T } | { ok: false; error: E };

export function exito<T>(valor: T): Resultado<T, never>;
export function exito(): Resultado<void, never>;
export function exito<T>(valor?: T): Resultado<T | undefined, never> {
  return { ok: true, valor };
}

export function fallo<E>(error: E): Resultado<never, E> {
  return { ok: false, error };
}
