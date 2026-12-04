package com.rutinagym.rutinas.application;

import com.rutinagym.comun.Largo;
import com.rutinagym.comun.Limites;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record GuardarDia(
    @NotNull(message = "Falta el día.")
        @Min(value = Limites.DIA_MIN, message = "El día va de 0 (lunes) a 6 (domingo).")
        @Max(value = Limites.DIA_MAX, message = "El día va de 0 (lunes) a 6 (domingo).")
        Integer dia,
    @NotNull(message = "Falta el tipo.")
        @Pattern(regexp = Limites.TIPOS_DIA, message = "El tipo es entrenamiento o descanso.")
        String tipo,
    @NotNull(message = "Falta el nombre.") @Largo(max = Limites.NOMBRE) String nombre) {}
