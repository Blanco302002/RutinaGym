package com.rutinagym.sesiones.domain;

import com.rutinagym.comun.EntidadDelUsuario;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "series")
public class Serie extends EntidadDelUsuario {

  @Column(name = "sesion_id", nullable = false)
  private String sesionId;

  @Column(name = "ejercicio_id", nullable = false)
  private String ejercicioId;

  /** 1, 2, 3… dentro de la sesión y el ejercicio. */
  @Column(nullable = false)
  private int numero;

  /** Kilos con hasta 2 decimales. 0 = peso corporal. */
  @Column(nullable = false, precision = 5, scale = 2)
  private BigDecimal peso;

  @Column(nullable = false)
  private int reps;

  @Column(nullable = false)
  private LocalDate fecha;

  /** Momento en que se guardó (ms): define el orden. */
  @Column(nullable = false)
  private long creada;

  protected Serie() {}

  public Serie(UUID usuarioId, String id) {
    super(usuarioId, id);
  }

  public String getSesionId() {
    return sesionId;
  }

  public String getEjercicioId() {
    return ejercicioId;
  }

  public int getNumero() {
    return numero;
  }

  public BigDecimal getPeso() {
    return peso;
  }

  public int getReps() {
    return reps;
  }

  public LocalDate getFecha() {
    return fecha;
  }

  public long getCreada() {
    return creada;
  }

  public Serie cambiar(
      String sesionId, String ejercicioId, int numero, BigDecimal peso, int reps, LocalDate fecha, long creada) {
    this.sesionId = sesionId;
    this.ejercicioId = ejercicioId;
    this.numero = numero;
    this.peso = peso;
    this.reps = reps;
    this.fecha = fecha;
    this.creada = creada;
    return this;
  }
}
