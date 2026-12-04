package com.rutinagym.sesiones.domain;

import com.rutinagym.comun.EntidadDelUsuario;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Un entrenamiento: un día de la rutina hecho en una fecha. */
@Entity
@Table(name = "sesiones")
public class Sesion extends EntidadDelUsuario {

  @Column(nullable = false)
  private LocalDate fecha;

  /** Día de la rutina que se entrenó (0 = lunes). */
  @Column(nullable = false)
  private int dia;

  /** Nombre del día al momento de entrenar (ej. "Pecho + tríceps"). */
  @Column(nullable = false)
  private String rutina;

  /** Rutina con la que se hizo. Puede ya no existir: es historial. */
  @Column(name = "rutina_id")
  private String rutinaId;

  private Integer animo;

  /** Técnica por ejercicio: ejercicioId → "bien" | "dudosa" | "mala". */
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(nullable = false, columnDefinition = "jsonb")
  private Map<String, String> tecnica = new LinkedHashMap<>();

  /** Ejercicios terminados (tachados) en esta sesión. */
  @JdbcTypeCode(SqlTypes.ARRAY)
  @Column(nullable = false, columnDefinition = "varchar(100)[]")
  private List<String> completados = new ArrayList<>();

  @Column(nullable = false)
  private long creada;

  protected Sesion() {}

  public Sesion(UUID usuarioId, String id) {
    super(usuarioId, id);
  }

  public LocalDate getFecha() {
    return fecha;
  }

  public int getDia() {
    return dia;
  }

  public String getRutina() {
    return rutina;
  }

  public String getRutinaId() {
    return rutinaId;
  }

  public Integer getAnimo() {
    return animo;
  }

  public Map<String, String> getTecnica() {
    return Map.copyOf(tecnica);
  }

  public List<String> getCompletados() {
    return List.copyOf(completados);
  }

  public long getCreada() {
    return creada;
  }

  public Sesion cambiar(
      LocalDate fecha,
      int dia,
      String rutina,
      String rutinaId,
      Integer animo,
      Map<String, String> tecnica,
      List<String> completados,
      long creada) {
    this.fecha = fecha;
    this.dia = dia;
    this.rutina = rutina;
    this.rutinaId = rutinaId;
    this.animo = animo;
    this.tecnica = new LinkedHashMap<>(tecnica);
    this.completados = new ArrayList<>(completados);
    this.creada = creada;
    return this;
  }
}
