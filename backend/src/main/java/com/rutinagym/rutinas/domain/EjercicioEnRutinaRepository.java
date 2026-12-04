package com.rutinagym.rutinas.domain;

import com.rutinagym.comun.RepositorioDelUsuario;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface EjercicioEnRutinaRepository extends RepositorioDelUsuario<EjercicioEnRutina> {

  @Query(
      "select i from EjercicioEnRutina i where i.usuarioId = :usuario and i.rutinaId = :rutinaId"
          + " and i.deletedAt is null order by i.orden")
  List<EjercicioEnRutina> deRutina(UUID usuario, String rutinaId);

  @Modifying(flushAutomatically = true)
  @Query(
      "update EjercicioEnRutina i set i.deletedAt = :ahora, i.updatedAt = :ahora"
          + " where i.usuarioId = :usuario and i.rutinaId = :rutinaId and i.deletedAt is null")
  int borrarDeRutina(UUID usuario, String rutinaId, Instant ahora);

  /** Saca un ejercicio de todas las rutinas. */
  @Modifying(flushAutomatically = true)
  @Query(
      "update EjercicioEnRutina i set i.deletedAt = :ahora, i.updatedAt = :ahora"
          + " where i.usuarioId = :usuario and i.ejercicioId = :ejercicioId and i.deletedAt is null")
  int borrarDeEjercicio(UUID usuario, String ejercicioId, Instant ahora);
}
