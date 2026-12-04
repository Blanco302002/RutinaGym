package com.rutinagym.respaldo.api;

import com.rutinagym.comun.DatosInvalidosException;
import com.rutinagym.comun.Largo;
import com.rutinagym.comun.Limites;
import com.rutinagym.comun.Numeros;
import com.rutinagym.ejercicios.domain.Ejercicio;
import com.rutinagym.respaldo.application.DatosRespaldo;
import com.rutinagym.rutinas.domain.DiaRutina;
import com.rutinagym.rutinas.domain.EjercicioEnRutina;
import com.rutinagym.rutinas.domain.Rutina;
import com.rutinagym.sesiones.domain.Serie;
import com.rutinagym.sesiones.domain.Sesion;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * El archivo de respaldo de la app (versión 2), tal cual. Las preferencias del
 * teléfono (color) no se guardan en el servidor: se ignoran al importar.
 */
public record RespaldoDto(
    @NotNull @Pattern(regexp = "rutina-gym", message = "El archivo no es un respaldo de esta app.") String app,
    @NotNull Integer version,
    String exportado,
    @NotNull(message = "Al respaldo le faltan datos.") List<@NotNull @Valid EjercicioJson> ejercicios,
    @NotNull(message = "Al respaldo le faltan datos.") List<@NotNull @Valid SesionJson> sesiones,
    @NotNull(message = "Al respaldo le faltan datos.") List<@NotNull @Valid SerieJson> series,
    List<@NotNull @Valid RutinaJson> rutinas,
    List<@NotNull @Valid DiaJson> dias,
    List<@NotNull @Valid ItemJson> ejerciciosEnRutina) {

  static final int VERSION = 2;

  public record EjercicioJson(
      @NotNull @Pattern(regexp = Limites.ID) String id, @NotBlank @Largo(max = Limites.NOMBRE) String nombre) {}

  public record RutinaJson(
      @NotNull @Pattern(regexp = Limites.ID) String id,
      @NotBlank @Largo(max = Limites.NOMBRE) String nombre,
      boolean activa,
      long creada) {}

  public record DiaJson(
      @NotNull @Pattern(regexp = Limites.ID) String id,
      @NotNull @Pattern(regexp = Limites.ID) String rutinaId,
      @Min(Limites.DIA_MIN) @Max(Limites.DIA_MAX) int dia,
      @NotNull @Pattern(regexp = Limites.TIPOS_DIA) String tipo,
      @NotNull @Largo(max = Limites.NOMBRE) String nombre) {}

  public record ItemJson(
      @NotNull @Pattern(regexp = Limites.ID) String id,
      @NotNull @Pattern(regexp = Limites.ID) String diaId,
      @NotNull @Pattern(regexp = Limites.ID) String rutinaId,
      @NotNull @Pattern(regexp = Limites.ID) String ejercicioId,
      @Min(0) int orden,
      @Min(Limites.SERIES_MIN) @Max(Limites.SERIES_MAX) int series,
      @NotBlank @Largo(max = Limites.REPS) String reps,
      @NotNull @Largo(max = Limites.NOTAS) String notas) {}

  public record SesionJson(
      @NotNull @Pattern(regexp = Limites.ID) String id,
      @NotNull LocalDate fecha,
      @Min(Limites.DIA_MIN) @Max(Limites.DIA_MAX) int dia,
      @NotNull @Largo(max = Limites.NOMBRE) String rutina,
      @Pattern(regexp = Limites.ID) String rutinaId,
      @Min(Limites.ANIMO_MIN) @Max(Limites.ANIMO_MAX) Integer animo,
      @NotNull Map<@Pattern(regexp = Limites.ID) String, @NotNull @Pattern(regexp = Limites.TECNICAS) String> tecnica,
      @NotNull List<@NotNull @Pattern(regexp = Limites.ID) String> completados,
      long creada) {}

  public record SerieJson(
      @NotNull @Pattern(regexp = Limites.ID) String id,
      @NotNull @Pattern(regexp = Limites.ID) String sesionId,
      @NotNull @Pattern(regexp = Limites.ID) String ejercicioId,
      @Min(1) int numero,
      @NotNull @DecimalMin(Limites.PESO_MIN) @DecimalMax(Limites.PESO_MAX) @Digits(integer = 3, fraction = 2)
          BigDecimal peso,
      @Min(Limites.REPS_SERIE_MIN) @Max(Limites.REPS_SERIE_MAX) int reps,
      @NotNull LocalDate fecha,
      long creada) {}

  /** Entidades sin dueño todavía: el service las asigna al usuario actual. */
  DatosRespaldo aDatos() {
    if (version == 1) {
      throw new DatosInvalidosException(
          "Los respaldos de la versión 1 se importan primero en la app (Ajustes → Importar).");
    }
    if (version != VERSION) throw new DatosInvalidosException("Versión de respaldo no soportada (" + version + ").");
    if (rutinas == null || dias == null || ejerciciosEnRutina == null) {
      throw new DatosInvalidosException("Las rutinas están dañadas.");
    }
    return new DatosRespaldo(
        ejercicios.stream().map(e -> new Ejercicio(null, e.id(), e.nombre().strip())).toList(),
        rutinas.stream().map(r -> new Rutina(null, r.id(), r.nombre().strip(), r.activa(), r.creada())).toList(),
        dias.stream().map(d -> new DiaRutina(null, d.id(), d.rutinaId(), d.dia(), d.tipo(), d.nombre())).toList(),
        ejerciciosEnRutina.stream()
            .map(i -> new EjercicioEnRutina(null, i.id(), i.diaId(), i.rutinaId(), i.ejercicioId())
                .cambiar(i.diaId(), i.rutinaId(), i.ejercicioId(), i.orden(), i.series(), i.reps(), i.notas()))
            .toList(),
        sesiones.stream()
            .map(s -> new Sesion(null, s.id())
                .cambiar(
                    s.fecha(), s.dia(), s.rutina(), s.rutinaId(), s.animo(), s.tecnica(), s.completados(),
                    s.creada()))
            .toList(),
        series.stream()
            .map(s -> new Serie(null, s.id())
                .cambiar(s.sesionId(), s.ejercicioId(), s.numero(), s.peso(), s.reps(), s.fecha(), s.creada()))
            .toList());
  }

  static RespaldoDto from(DatosRespaldo d, Instant exportado) {
    return new RespaldoDto(
        "rutina-gym",
        VERSION,
        exportado.toString(),
        d.ejercicios().stream().map(e -> new EjercicioJson(e.getId(), e.getNombre())).toList(),
        d.sesiones().stream()
            .map(s -> new SesionJson(
                s.getId(), s.getFecha(), s.getDia(), s.getRutina(), s.getRutinaId(), s.getAnimo(), s.getTecnica(),
                s.getCompletados(), s.getCreada()))
            .toList(),
        d.series().stream()
            .map(s -> new SerieJson(
                s.getId(), s.getSesionId(), s.getEjercicioId(), s.getNumero(), Numeros.plano(s.getPeso()),
                s.getReps(), s.getFecha(), s.getCreada()))
            .toList(),
        d.rutinas().stream()
            .map(r -> new RutinaJson(r.getId(), r.getNombre(), r.isActiva(), r.getCreada()))
            .toList(),
        d.dias().stream()
            .map(x -> new DiaJson(x.getId(), x.getRutinaId(), x.getDia(), x.getTipo(), x.getNombre()))
            .toList(),
        d.ejerciciosEnRutina().stream()
            .map(i -> new ItemJson(
                i.getId(), i.getDiaId(), i.getRutinaId(), i.getEjercicioId(), i.getOrden(), i.getSeries(),
                i.getReps(), Objects.requireNonNullElse(i.getNotas(), "")))
            .toList());
  }
}
