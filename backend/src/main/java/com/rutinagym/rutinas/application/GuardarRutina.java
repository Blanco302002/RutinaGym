package com.rutinagym.rutinas.application;

import com.rutinagym.comun.Largo;
import com.rutinagym.comun.Limites;
import jakarta.validation.constraints.NotBlank;

/** {@code creada}: momento de creación en ms (opcional: si falta, ahora). */
public record GuardarRutina(
    @NotBlank(message = "El nombre es obligatorio.") @Largo(max = Limites.NOMBRE) String nombre, Long creada) {}
