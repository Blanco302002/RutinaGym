package com.rutinagym.ejercicios.application;

import com.rutinagym.comun.Largo;
import com.rutinagym.comun.Limites;
import jakarta.validation.constraints.NotBlank;

public record GuardarEjercicio(
    @NotBlank(message = "El nombre es obligatorio.") @Largo(max = Limites.NOMBRE) String nombre) {}
