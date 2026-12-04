package com.rutinagym.usuarios.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "usuarios")
public class Usuario {

  @Id
  private UUID id;

  /** El "sub" del token de Google (fase 4). */
  @Column(name = "google_sub")
  private String googleSub;

  @Column(nullable = false)
  private String email;

  private String nombre;

  @Column(nullable = false)
  private Instant creado;

  protected Usuario() {}

  public Usuario(UUID id, String email, String nombre, Instant creado) {
    this.id = id;
    this.email = email;
    this.nombre = nombre;
    this.creado = creado;
  }

  public UUID getId() {
    return id;
  }

  public String getGoogleSub() {
    return googleSub;
  }

  public String getEmail() {
    return email;
  }

  public String getNombre() {
    return nombre;
  }

  public Instant getCreado() {
    return creado;
  }
}
