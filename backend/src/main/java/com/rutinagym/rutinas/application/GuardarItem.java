package com.rutinagym.rutinas.application;

import com.rutinagym.comun.Largo;
import com.rutinagym.comun.Limites;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** Un ejercicio en un día de una rutina. {@code notas} es opcional. */
public record GuardarItem(
    @NotNull(message = "Falta el día.") @Pattern(regexp = Limites.ID) String diaId,
    @NotNull(message = "Falta el ejercicio.") @Pattern(regexp = Limites.ID) String ejercicioId,
    @NotNull(message = "Falta el orden.") @Min(value = 0, message = "El orden no puede ser negativo.") Integer orden,
    @NotNull(message = "Faltan las series.")
        @Min(value = Limites.SERIES_MIN, message = "Las series van de 1 a 10.")
        @Max(value = Limites.SERIES_MAX, message = "Las series van de 1 a 10.")
        Integer series,
    @NotBlank(message = "Poné las repeticiones (ej. 8-12).") @Largo(max = Limites.REPS) String reps,
    @Largo(max = Limites.NOTAS) String notas) {}
