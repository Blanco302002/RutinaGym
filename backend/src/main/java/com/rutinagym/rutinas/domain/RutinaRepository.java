package com.rutinagym.rutinas.domain;

import com.rutinagym.comun.RepositorioDelUsuario;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface RutinaRepository extends RepositorioDelUsuario<Rutina> {

  boolean existsByUsuarioIdAndActivaTrueAndDeletedAtIsNull(UUID usuario);

  long countByUsuarioIdAndDeletedAtIsNull(UUID usuario);

  @Modifying(flushAutomatically = true)
  @Query(
      "update Rutina r set r.activa = false, r.updatedAt = :ahora"
          + " where r.usuarioId = :usuario and r.activa = true and r.id <> :id")
  int desactivarOtras(UUID usuario, String id, Instant ahora);
}
