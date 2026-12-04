package com.rutinagym.comun;

/** El pedido es válido pero rompe una regla (ej. borrar la rutina activa). */
public class ConflictoException extends RuntimeException {

  public ConflictoException(String mensaje) {
    super(mensaje);
  }
}
