package com.rutinagym.sync.application;

import com.rutinagym.comun.EntidadDelUsuario;
import com.rutinagym.ejercicios.domain.Ejercicio;
import com.rutinagym.rutinas.domain.DiaRutina;
import com.rutinagym.rutinas.domain.EjercicioEnRutina;
import com.rutinagym.rutinas.domain.Rutina;
import com.rutinagym.sesiones.domain.Serie;
import com.rutinagym.sesiones.domain.Sesion;
import java.util.Arrays;
import java.util.Optional;

/**
 * Qué se sincroniza, con el nombre del store de IndexedDB de la app.
 * El orden es el de las claves foráneas: lo referenciado primero.
 */
public enum Tipo {
  EJERCICIOS("ejercicios"),
  RUTINAS("rutinas"),
  DIAS("dias"),
  EJERCICIOS_EN_RUTINA("ejerciciosEnRutina"),
  SESIONES("sesiones"),
  SERIES("series");

  /** Para validar el campo "tipo" del pedido. */
  public static final String CLAVES = "ejercicios|rutinas|dias|ejerciciosEnRutina|sesiones|series";

  private final String clave;

  Tipo(String clave) {
    this.clave = clave;
  }

  public String clave() {
    return clave;
  }

  public static Optional<Tipo> deClave(String clave) {
    return Arrays.stream(values()).filter(t -> t.clave.equals(clave)).findFirst();
  }

  public static Tipo de(EntidadDelUsuario entidad) {
    return switch (entidad) {
      case Ejercicio e -> EJERCICIOS;
      case Rutina r -> RUTINAS;
      case DiaRutina d -> DIAS;
      case EjercicioEnRutina i -> EJERCICIOS_EN_RUTINA;
      case Sesion s -> SESIONES;
      case Serie s -> SERIES;
      default -> throw new IllegalArgumentException("No se sincroniza: " + entidad.getClass());
    };
  }
}
