package com.rutinagym.sesiones.application;

import com.rutinagym.comun.Largo;
import com.rutinagym.comun.Limites;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** {@code rutinaId}, {@code animo}, {@code tecnica}, {@code completados} y {@code creada} son opcionales. */
public record GuardarSesion(
    @NotNull(message = "Falta la fecha.") LocalDate fecha,
    @NotNull(message = "Falta el día.")
        @Min(value = Limites.DIA_MIN, message = "El día va de 0 (lunes) a 6 (domingo).")
        @Max(value = Limites.DIA_MAX, message = "El día va de 0 (lunes) a 6 (domingo).")
        Integer dia,
    @NotNull(message = "Falta el nombre del día.") @Largo(max = Limites.NOMBRE) String rutina,
    @Pattern(regexp = Limites.ID) String rutinaId,
    @Min(value = Limites.ANIMO_MIN, message = "El ánimo va de 1 a 5.")
        @Max(value = Limites.ANIMO_MAX, message = "El ánimo va de 1 a 5.")
        Integer animo,
    Map<
            @Pattern(regexp = Limites.ID) String,
            @NotNull @Pattern(regexp = Limites.TECNICAS, message = "La técnica es bien, dudosa o mala.") String>
        tecnica,
    List<@NotNull @Pattern(regexp = Limites.ID) String> completados,
    Long creada) {}
