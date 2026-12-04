package com.rutinagym.ejercicios.domain;

import com.rutinagym.comun.EntidadDelUsuario;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;

/** Identidad de un ejercicio. El historial (series) se cuelga de este id. */
@Entity
@Table(name = "ejercicios")
public class Ejercicio extends EntidadDelUsuario {

  @Column(nullable = false)
  private String nombre;

  protected Ejercicio() {}

  public Ejercicio(UUID usuarioId, String id, String nombre) {
    super(usuarioId, id);
    this.nombre = nombre;
  }

  public String getNombre() {
    return nombre;
  }

  public void renombrar(String nombre) {
    this.nombre = nombre;
  }
}
