package com.rutinagym.sync.application;

import com.rutinagym.comun.EntidadDelUsuario;

/**
 * Un cambio que no se aplicó. {@code actual} es cómo está en el servidor
 * (null si no existe o está borrado): el teléfono se queda con eso.
 */
public record Rechazo(Tipo tipo, String id, String motivo, EntidadDelUsuario actual) {

  public static Rechazo sinActual(Tipo tipo, String id, String motivo) {
    return new Rechazo(tipo, id, motivo, null);
  }

  Rechazo conActual(EntidadDelUsuario actual) {
    return new Rechazo(tipo, id, motivo, actual);
  }
}
