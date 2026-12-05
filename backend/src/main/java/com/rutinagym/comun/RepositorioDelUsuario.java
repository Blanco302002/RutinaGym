package com.rutinagym.comun;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.NoRepositoryBean;

/** Consultas comunes a todo lo que es de un usuario. Cada consulta filtra por usuario. */
@NoRepositoryBean
public interface RepositorioDelUsuario<T extends EntidadDelUsuario> extends JpaRepository<T, ClaveUsuario> {

  /** Incluye las borradas: para guardar con el mismo id (y revivirla si hace falta). */
  default Optional<T> buscar(UUID usuario, String id) {
    return findById(new ClaveUsuario(usuario, id));
  }

  default Optional<T> buscarViva(UUID usuario, String id) {
    return buscar(usuario, id).filter(e -> !e.borrada());
  }

  @Query("select e from #{#entityName} e where e.usuarioId = :usuario and e.deletedAt is null")
  List<T> vivas(UUID usuario, Sort orden);

  /** Para la sincronización: lo que cambió después del cursor, incluidos los borrados. */
  @Query("select e from #{#entityName} e where e.usuarioId = :usuario and e.changeSeq > :desde order by e.changeSeq")
  List<T> cambiadasDesde(UUID usuario, long desde);

  boolean existsByUsuarioIdAndDeletedAtIsNull(UUID usuario);

  /** Borrado lógico de todo lo del usuario (al importar un respaldo, que reemplaza). */
  @Modifying(clearAutomatically = true, flushAutomatically = true)
  @Query(
      "update #{#entityName} e set e.deletedAt = :ahora, e.updatedAt = :ahora"
          + " where e.usuarioId = :usuario and e.deletedAt is null")
  int borrarTodas(UUID usuario, Instant ahora);
}
