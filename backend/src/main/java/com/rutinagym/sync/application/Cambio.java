package com.rutinagym.sync.application;

import com.rutinagym.comun.EntidadDelUsuario;
import java.time.Instant;

/**
 * Un cambio hecho en el teléfono. {@code entidad} es lo que quedó guardado
 * (sin dueño todavía); si es null, el cambio es un borrado.
 */
public record Cambio(Tipo tipo, String id, Instant actualizado, EntidadDelUsuario entidad) {

  public static Cambio guardado(EntidadDelUsuario entidad, Instant actualizado) {
    return new Cambio(Tipo.de(entidad), entidad.getId(), actualizado, entidad);
  }

  public static Cambio borrado(Tipo tipo, String id, Instant actualizado) {
    return new Cambio(tipo, id, actualizado, null);
  }

  public boolean esBorrado() {
    return entidad == null;
  }
}
