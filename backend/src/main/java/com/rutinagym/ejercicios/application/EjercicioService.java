package com.rutinagym.ejercicios.application;

import com.rutinagym.comun.NoEncontradoException;
import com.rutinagym.comun.UsuarioActual;
import com.rutinagym.ejercicios.domain.Ejercicio;
import com.rutinagym.ejercicios.domain.EjercicioRepository;
import com.rutinagym.rutinas.domain.EjercicioEnRutinaRepository;
import com.rutinagym.sesiones.domain.SerieRepository;
import java.time.Clock;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Catálogo de ejercicios del usuario. Las mismas reglas que EjercicioService del frontend. */
@Service
@Transactional
public class EjercicioService {

  private final EjercicioRepository ejercicios;
  private final EjercicioEnRutinaRepository items;
  private final SerieRepository series;
  private final UsuarioActual usuario;
  private final Clock reloj;

  public EjercicioService(
      EjercicioRepository ejercicios,
      EjercicioEnRutinaRepository items,
      SerieRepository series,
      UsuarioActual usuario,
      Clock reloj) {
    this.ejercicios = ejercicios;
    this.items = items;
    this.series = series;
    this.usuario = usuario;
    this.reloj = reloj;
  }

  @Transactional(readOnly = true)
  public List<Ejercicio> listar() {
    return ejercicios.vivas(usuario.id(), Sort.by("nombre"));
  }

  /** Crea o actualiza con el id de la app: repetir el mismo pedido da el mismo resultado. */
  public Ejercicio guardar(String id, GuardarEjercicio datos) {
    var u = usuario.id();
    var nombre = datos.nombre().strip();
    var ejercicio = ejercicios.buscar(u, id).orElseGet(() -> new Ejercicio(u, id, nombre));
    ejercicio.renombrar(nombre);
    ejercicio.tocar(reloj.instant());
    return ejercicios.save(ejercicio);
  }

  /** Siempre sale de las rutinas; si tiene historial, el ejercicio se conserva. */
  public Eliminacion eliminar(String id) {
    var u = usuario.id();
    var ejercicio = ejercicios.buscarViva(u, id).orElseThrow(() -> new NoEncontradoException("un ejercicio", id));
    var ahora = reloj.instant();
    items.borrarDeEjercicio(u, id, ahora);
    if (series.tieneHistorial(u, id)) return Eliminacion.CONSERVADO;
    ejercicio.borrar(ahora);
    return Eliminacion.BORRADO;
  }
}
