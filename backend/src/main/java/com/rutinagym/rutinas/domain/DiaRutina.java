package com.rutinagym.rutinas.domain;

import com.rutinagym.comun.EntidadDelUsuario;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;

/** Un día de la semana dentro de una rutina (0 = lunes … 6 = domingo). */
@Entity
@Table(name = "dias_rutina")
public class DiaRutina extends EntidadDelUsuario {

  @Column(name = "rutina_id", nullable = false)
  private String rutinaId;

  @Column(nullable = false)
  private int dia;

  /** "entrenamiento" o "descanso". */
  @Column(nullable = false)
  private String tipo;

  /** Ej. "Pecho + tríceps". */
  @Column(nullable = false)
  private String nombre;

  protected DiaRutina() {}

  public DiaRutina(UUID usuarioId, String id, String rutinaId, int dia, String tipo, String nombre) {
    super(usuarioId, id);
    this.rutinaId = rutinaId;
    this.dia = dia;
    this.tipo = tipo;
    this.nombre = nombre;
  }

  public String getRutinaId() {
    return rutinaId;
  }

  public int getDia() {
    return dia;
  }

  public String getTipo() {
    return tipo;
  }

  public String getNombre() {
    return nombre;
  }

  public void cambiar(int dia, String tipo, String nombre) {
    this.dia = dia;
    this.tipo = tipo;
    this.nombre = nombre;
  }
}
