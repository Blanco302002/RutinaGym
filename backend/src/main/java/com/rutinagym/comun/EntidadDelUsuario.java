package com.rutinagym.comun;

import jakarta.persistence.Column;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.MappedSuperclass;
import java.time.Instant;
import java.util.UUID;

/**
 * Base de todo lo que pertenece a un usuario: clave (usuario, id de la app),
 * cuándo cambió y borrado lógico (deletedAt), para que los borrados lleguen a
 * otros dispositivos cuando haya sincronización.
 */
@MappedSuperclass
@IdClass(ClaveUsuario.class)
public abstract class EntidadDelUsuario {

  @Id
  @Column(name = "usuario_id")
  private UUID usuarioId;

  @Id
  private String id;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  @Column(name = "deleted_at")
  private Instant deletedAt;

  /** Lo pone un trigger en cada cambio: es el cursor de la sincronización. */
  @Column(name = "change_seq", insertable = false, updatable = false)
  private Long changeSeq;

  protected EntidadDelUsuario() {}

  protected EntidadDelUsuario(UUID usuarioId, String id) {
    this.usuarioId = usuarioId;
    this.id = id;
  }

  public UUID getUsuarioId() {
    return usuarioId;
  }

  public String getId() {
    return id;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }

  public Instant getDeletedAt() {
    return deletedAt;
  }

  public Long getChangeSeq() {
    return changeSeq;
  }

  /** Gana la última escritura: un cambio hecho antes que lo guardado no lo pisa. */
  public boolean esMasNuevaQue(Instant cuando) {
    return updatedAt != null && updatedAt.isAfter(cuando);
  }

  public boolean borrada() {
    return deletedAt != null;
  }

  /** Se guardó un cambio. Si estaba borrada, vuelve (lo que llega de la app manda). */
  public void tocar(Instant ahora) {
    updatedAt = ahora;
    deletedAt = null;
  }

  public void borrar(Instant ahora) {
    updatedAt = ahora;
    deletedAt = ahora;
  }

  /** Para datos armados sin dueño (ej. un respaldo leído del JSON): se asigna una sola vez. */
  public void asignarA(UUID usuario) {
    if (usuarioId != null && !usuarioId.equals(usuario)) {
      throw new IllegalStateException("La entidad ya pertenece a otro usuario");
    }
    usuarioId = usuario;
  }
}
