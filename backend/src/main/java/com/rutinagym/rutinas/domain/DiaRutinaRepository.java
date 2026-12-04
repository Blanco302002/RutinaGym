package com.rutinagym.rutinas.domain;

import com.rutinagym.comun.RepositorioDelUsuario;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface DiaRutinaRepository extends RepositorioDelUsuario<DiaRutina> {

  @Query(
      "select d from DiaRutina d where d.usuarioId = :usuario and d.rutinaId = :rutinaId"
          + " and d.deletedAt is null order by d.dia")
  List<DiaRutina> deRutina(UUID usuario, String rutinaId);

  @Modifying(flushAutomatically = true)
  @Query(
      "update DiaRutina d set d.deletedAt = :ahora, d.updatedAt = :ahora"
          + " where d.usuarioId = :usuario and d.rutinaId = :rutinaId and d.deletedAt is null")
  int borrarDeRutina(UUID usuario, String rutinaId, Instant ahora);
}
