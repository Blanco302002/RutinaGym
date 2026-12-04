package com.rutinagym.respaldo.application;

import com.rutinagym.comun.DatosInvalidosException;
import com.rutinagym.comun.EntidadDelUsuario;
import com.rutinagym.comun.RepositorioDelUsuario;
import com.rutinagym.comun.UsuarioActual;
import com.rutinagym.ejercicios.domain.EjercicioRepository;
import com.rutinagym.rutinas.domain.DiaRutinaRepository;
import com.rutinagym.rutinas.domain.EjercicioEnRutinaRepository;
import com.rutinagym.rutinas.domain.RutinaRepository;
import com.rutinagym.sesiones.domain.SerieRepository;
import com.rutinagym.sesiones.domain.SesionRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Exportar e importar todo lo del usuario, con el mismo formato que el
 * respaldo de la app. Importar reemplaza: lo que no está en el archivo queda
 * borrado (borrado lógico) y todo pasa en una sola transacción.
 */
@Service
@Transactional
public class RespaldoService {

  private final EjercicioRepository ejercicios;
  private final RutinaRepository rutinas;
  private final DiaRutinaRepository dias;
  private final EjercicioEnRutinaRepository items;
  private final SesionRepository sesiones;
  private final SerieRepository series;
  private final UsuarioActual usuario;
  private final Clock reloj;

  public RespaldoService(
      EjercicioRepository ejercicios,
      RutinaRepository rutinas,
      DiaRutinaRepository dias,
      EjercicioEnRutinaRepository items,
      SesionRepository sesiones,
      SerieRepository series,
      UsuarioActual usuario,
      Clock reloj) {
    this.ejercicios = ejercicios;
    this.rutinas = rutinas;
    this.dias = dias;
    this.items = items;
    this.sesiones = sesiones;
    this.series = series;
    this.usuario = usuario;
    this.reloj = reloj;
  }

  @Transactional(readOnly = true)
  public DatosRespaldo exportar() {
    var u = usuario.id();
    return new DatosRespaldo(
        ejercicios.vivas(u, Sort.by("id")),
        rutinas.vivas(u, Sort.by("creada", "id")),
        dias.vivas(u, Sort.by("rutinaId", "dia")),
        items.vivas(u, Sort.by("diaId", "orden")),
        sesiones.vivas(u, Sort.by("fecha", "creada")),
        series.vivas(u, Sort.by("fecha", "creada")));
  }

  public void importar(DatosRespaldo datos) {
    var problemas = ValidadorRespaldo.problemas(datos);
    if (!problemas.isEmpty()) throw new DatosInvalidosException(problemas.getFirst());

    var u = usuario.id();
    var ahora = reloj.instant();
    for (var repo : List.of(series, sesiones, items, dias, rutinas, ejercicios)) repo.borrarTodas(u, ahora);

    // En el orden de las claves foráneas: lo referenciado primero.
    guardarTodas(ejercicios, datos.ejercicios(), u, ahora);
    guardarTodas(rutinas, datos.rutinas(), u, ahora);
    guardarTodas(dias, datos.dias(), u, ahora);
    guardarTodas(items, datos.ejerciciosEnRutina(), u, ahora);
    guardarTodas(sesiones, datos.sesiones(), u, ahora);
    guardarTodas(series, datos.series(), u, ahora);
  }

  /** Con el id de la app: si ya existía (aunque esté borrada) se actualiza, si no se crea. */
  private static <T extends EntidadDelUsuario> void guardarTodas(
      RepositorioDelUsuario<T> repo, List<T> lista, UUID usuario, Instant ahora) {
    for (T entidad : lista) {
      entidad.asignarA(usuario);
      entidad.tocar(ahora);
    }
    repo.saveAll(lista);
    repo.flush();
  }
}
