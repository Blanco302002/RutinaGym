package com.rutinagym.comun;

/** Datos con la forma correcta pero inconsistentes entre sí (ej. un respaldo con referencias rotas). */
public class DatosInvalidosException extends RuntimeException {

  public DatosInvalidosException(String mensaje) {
    super(mensaje);
  }
}
