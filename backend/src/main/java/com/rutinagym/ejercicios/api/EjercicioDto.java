package com.rutinagym.ejercicios.api;

import com.rutinagym.ejercicios.domain.Ejercicio;

public record EjercicioDto(String id, String nombre) {

  static EjercicioDto from(Ejercicio e) {
    return new EjercicioDto(e.getId(), e.getNombre());
  }
}
