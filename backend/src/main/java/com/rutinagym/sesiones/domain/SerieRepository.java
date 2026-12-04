package com.rutinagym.sesiones.domain;

import com.rutinagym.comun.RepositorioDelUsuario;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface SerieRepository extends RepositorioDelUsuario<Serie> {

  @Query(
      "select count(s) > 0 from Serie s where s.usuarioId = :usuario and s.ejercicioId = :ejercicioId"
          + " and s.deletedAt is null")
  boolean tieneHistorial(UUID usuario, String ejercicioId);

  /** Todas las series de un ejercicio, en el orden en que se cargaron. */
  @Query(
      "select s from Serie s where s.usuarioId = :usuario and s.ejercicioId = :ejercicioId"
          + " and s.deletedAt is null order by s.fecha, s.creada")
  List<Serie> historial(UUID usuario, String ejercicioId);

  @Modifying(flushAutomatically = true)
  @Query(
      "update Serie s set s.deletedAt = :ahora, s.updatedAt = :ahora"
          + " where s.usuarioId = :usuario and s.sesionId = :sesionId and s.deletedAt is null")
  int borrarDeSesion(UUID usuario, String sesionId, Instant ahora);
}
