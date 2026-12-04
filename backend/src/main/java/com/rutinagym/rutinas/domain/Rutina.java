package com.rutinagym.rutinas.domain;

import com.rutinagym.comun.EntidadDelUsuario;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "rutinas")
public class Rutina extends EntidadDelUsuario {

  @Column(nullable = false)
  private String nombre;

  /** Solo una rutina viva es la activa (índice único en la base). */
  @Column(nullable = false)
  private boolean activa;

  /** Momento de creación en ms, como lo guarda la app. */
  @Column(nullable = false)
  private long creada;

  protected Rutina() {}

  public Rutina(UUID usuarioId, String id, String nombre, boolean activa, long creada) {
    super(usuarioId, id);
    this.nombre = nombre;
    this.activa = activa;
    this.creada = creada;
  }

  public String getNombre() {
    return nombre;
  }

  public boolean isActiva() {
    return activa;
  }

  public long getCreada() {
    return creada;
  }

  public void renombrar(String nombre) {
    this.nombre = nombre;
  }

  public void marcarActiva(boolean activa) {
    this.activa = activa;
  }
}
