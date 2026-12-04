package com.rutinagym.sesiones.domain;

import com.rutinagym.comun.RepositorioDelUsuario;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;

public interface SesionRepository extends RepositorioDelUsuario<Sesion> {

  @Query(
      "select s from Sesion s where s.usuarioId = :usuario and s.deletedAt is null"
          + " and s.fecha between :desde and :hasta order by s.fecha, s.creada")
  List<Sesion> entre(UUID usuario, LocalDate desde, LocalDate hasta);
}
