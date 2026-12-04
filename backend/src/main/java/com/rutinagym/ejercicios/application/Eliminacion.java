package com.rutinagym.ejercicios.application;

/** Qué pasó al eliminar un ejercicio. */
public enum Eliminacion {
  /** Tenía historial: se sacó de las rutinas pero sigue existiendo. */
  CONSERVADO,
  /** No tenía historial: se borró del todo. */
  BORRADO
}
