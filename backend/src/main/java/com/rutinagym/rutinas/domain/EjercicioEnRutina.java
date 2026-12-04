package com.rutinagym.rutinas.domain;

import com.rutinagym.comun.EntidadDelUsuario;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;

/** Cómo se hace un ejercicio en un día de una rutina. */
@Entity
@Table(name = "ejercicios_en_rutina")
public class EjercicioEnRutina extends EntidadDelUsuario {

  @Column(name = "dia_id", nullable = false)
  private String diaId;

  /** Repetido del día, para buscar rápido por rutina. */
  @Column(name = "rutina_id", nullable = false)
  private String rutinaId;

  @Column(name = "ejercicio_id", nullable = false)
  private String ejercicioId;

  @Column(nullable = false)
  private int orden;

  @Column(nullable = false)
  private int series;

  /** Texto corto: "6-10", "al fallo". */
  @Column(nullable = false)
  private String reps;

  @Column(nullable = false)
  private String notas;

  protected EjercicioEnRutina() {}

  public EjercicioEnRutina(UUID usuarioId, String id, String diaId, String rutinaId, String ejercicioId) {
    super(usuarioId, id);
    this.diaId = diaId;
    this.rutinaId = rutinaId;
    this.ejercicioId = ejercicioId;
  }

  public String getDiaId() {
    return diaId;
  }

  public String getRutinaId() {
    return rutinaId;
  }

  public String getEjercicioId() {
    return ejercicioId;
  }

  public int getOrden() {
    return orden;
  }

  public int getSeries() {
    return series;
  }

  public String getReps() {
    return reps;
  }

  public String getNotas() {
    return notas;
  }

  /** Mover de día (o de ejercicio) y cambiar cómo se hace. */
  public EjercicioEnRutina cambiar(
      String diaId, String rutinaId, String ejercicioId, int orden, int series, String reps, String notas) {
    this.diaId = diaId;
    this.rutinaId = rutinaId;
    this.ejercicioId = ejercicioId;
    this.orden = orden;
    this.series = series;
    this.reps = reps;
    this.notas = notas;
    return this;
  }
}
