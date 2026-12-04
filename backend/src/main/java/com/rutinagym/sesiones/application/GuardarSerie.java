package com.rutinagym.sesiones.application;

import com.rutinagym.comun.Limites;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.time.LocalDate;

/** {@code fecha} (si falta, la de la sesión) y {@code creada} son opcionales. */
public record GuardarSerie(
    @NotNull(message = "Falta la sesión.") @Pattern(regexp = Limites.ID) String sesionId,
    @NotNull(message = "Falta el ejercicio.") @Pattern(regexp = Limites.ID) String ejercicioId,
    @NotNull(message = "Falta el número de serie.") @Min(value = 1, message = "La serie arranca en 1.") Integer numero,
    @NotNull(message = "Falta el peso.")
        @DecimalMin(value = Limites.PESO_MIN, message = "El peso va de 0 a 999 kg.")
        @DecimalMax(value = Limites.PESO_MAX, message = "El peso va de 0 a 999 kg.")
        @Digits(integer = 3, fraction = 2, message = "El peso lleva hasta 2 decimales.")
        BigDecimal peso,
    @NotNull(message = "Faltan las repeticiones.")
        @Min(value = Limites.REPS_SERIE_MIN, message = "Las repeticiones van de 1 a 999.")
        @Max(value = Limites.REPS_SERIE_MAX, message = "Las repeticiones van de 1 a 999.")
        Integer reps,
    LocalDate fecha,
    Long creada) {}
