package com.rutinagym.sesiones.application;

import com.rutinagym.comun.NoEncontradoException;
import com.rutinagym.comun.UsuarioActual;
import com.rutinagym.sesiones.domain.Serie;
import com.rutinagym.sesiones.domain.SerieRepository;
import com.rutinagym.sesiones.domain.Sesion;
import com.rutinagym.sesiones.domain.SesionRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Sesiones (entrenamientos) y sus series. */
@Service
@Transactional
public class SesionService {

  private static final LocalDate DESDE_SIEMPRE = LocalDate.of(1970, 1, 1);
  private static final LocalDate HASTA_SIEMPRE = LocalDate.of(9999, 12, 31);

  private final SesionRepository sesiones;
  private final SerieRepository series;
  private final UsuarioActual usuario;
  private final Clock reloj;

  public SesionService(SesionRepository sesiones, SerieRepository series, UsuarioActual usuario, Clock reloj) {
    this.sesiones = sesiones;
    this.series = series;
    this.usuario = usuario;
    this.reloj = reloj;
  }

  /** Las sesiones entre dos fechas (inclusive); sin fechas, todas. */
  @Transactional(readOnly = true)
  public List<Sesion> listar(LocalDate desde, LocalDate hasta) {
    return sesiones.entre(
        usuario.id(),
        Objects.requireNonNullElse(desde, DESDE_SIEMPRE),
        Objects.requireNonNullElse(hasta, HASTA_SIEMPRE));
  }

  public Sesion guardar(String id, GuardarSesion datos) {
    var u = usuario.id();
    var sesion = sesiones.buscar(u, id)
        .orElseGet(() -> new Sesion(u, id))
        .cambiar(
            datos.fecha(),
            datos.dia(),
            datos.rutina().strip(),
            datos.rutinaId(),
            datos.animo(),
            Objects.requireNonNullElse(datos.tecnica(), Map.of()),
            Objects.requireNonNullElse(datos.completados(), List.of()),
            Objects.requireNonNullElseGet(datos.creada(), reloj::millis));
    sesion.tocar(reloj.instant());
    return sesiones.save(sesion);
  }

  /** Se va con sus series. */
  public void eliminar(String id) {
    var u = usuario.id();
    var sesion = sesiones.buscarViva(u, id).orElseThrow(() -> new NoEncontradoException("una sesión", id));
    var ahora = reloj.instant();
    series.borrarDeSesion(u, id, ahora);
    sesion.borrar(ahora);
  }

  public Serie guardarSerie(String id, GuardarSerie datos) {
    var u = usuario.id();
    var sesion = sesiones.buscarViva(u, datos.sesionId())
        .orElseThrow(() -> new NoEncontradoException("una sesión", datos.sesionId()));
    var serie = series.buscar(u, id)
        .orElseGet(() -> new Serie(u, id))
        .cambiar(
            sesion.getId(),
            datos.ejercicioId(),
            datos.numero(),
            datos.peso(),
            datos.reps(),
            Objects.requireNonNullElse(datos.fecha(), sesion.getFecha()),
            Objects.requireNonNullElseGet(datos.creada(), reloj::millis));
    serie.tocar(reloj.instant());
    return series.save(serie);
  }

  public void eliminarSerie(String id) {
    series.buscarViva(usuario.id(), id)
        .orElseThrow(() -> new NoEncontradoException("una serie", id))
        .borrar(reloj.instant());
  }

  @Transactional(readOnly = true)
  public List<Serie> historial(String ejercicioId) {
    return series.historial(usuario.id(), ejercicioId);
  }
}
