package com.rutinagym.rutinas.application;

import com.rutinagym.comun.ConflictoException;
import com.rutinagym.comun.NoEncontradoException;
import com.rutinagym.comun.UsuarioActual;
import com.rutinagym.rutinas.domain.DiaRutina;
import com.rutinagym.rutinas.domain.DiaRutinaRepository;
import com.rutinagym.rutinas.domain.EjercicioEnRutina;
import com.rutinagym.rutinas.domain.EjercicioEnRutinaRepository;
import com.rutinagym.rutinas.domain.Rutina;
import com.rutinagym.rutinas.domain.RutinaRepository;
import java.time.Clock;
import java.util.List;
import java.util.Objects;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Rutinas, sus días y sus ejercicios. Las mismas reglas que RutinaService del frontend. */
@Service
@Transactional
public class RutinaService {

  private final RutinaRepository rutinas;
  private final DiaRutinaRepository dias;
  private final EjercicioEnRutinaRepository items;
  private final UsuarioActual usuario;
  private final Clock reloj;

  public RutinaService(
      RutinaRepository rutinas,
      DiaRutinaRepository dias,
      EjercicioEnRutinaRepository items,
      UsuarioActual usuario,
      Clock reloj) {
    this.rutinas = rutinas;
    this.dias = dias;
    this.items = items;
    this.usuario = usuario;
    this.reloj = reloj;
  }

  @Transactional(readOnly = true)
  public List<Rutina> listar() {
    return rutinas.vivas(usuario.id(), Sort.by("creada"));
  }

  @Transactional(readOnly = true)
  public RutinaCompleta completa(String id) {
    var u = usuario.id();
    return new RutinaCompleta(viva(id), dias.deRutina(u, id), items.deRutina(u, id));
  }

  /**
   * Crea o renombra. Una rutina nueva (o que vuelve después de borrada) queda
   * activa solo si no hay otra activa: siempre hay una y nunca dos.
   */
  public Rutina guardar(String id, GuardarRutina datos) {
    var u = usuario.id();
    var nombre = datos.nombre().strip();
    var existente = rutinas.buscar(u, id);
    var rutina = existente.orElseGet(
        () -> new Rutina(u, id, nombre, false, Objects.requireNonNullElseGet(datos.creada(), reloj::millis)));
    if (existente.isEmpty() || rutina.borrada()) {
      rutina.marcarActiva(!rutinas.existsByUsuarioIdAndActivaTrueAndDeletedAtIsNull(u));
    }
    rutina.renombrar(nombre);
    rutina.tocar(reloj.instant());
    return rutinas.save(rutina);
  }

  /** Se va con sus días y ejercicios; las sesiones hechas con ella quedan en el historial. */
  public void eliminar(String id) {
    var u = usuario.id();
    var rutina = viva(id);
    if (rutinas.countByUsuarioIdAndDeletedAtIsNull(u) == 1) {
      throw new ConflictoException("No se puede eliminar la única rutina.");
    }
    if (rutina.isActiva()) {
      throw new ConflictoException("No se puede eliminar la rutina activa. Activá otra primero.");
    }
    var ahora = reloj.instant();
    items.borrarDeRutina(u, id, ahora);
    dias.borrarDeRutina(u, id, ahora);
    rutina.borrar(ahora);
  }

  public Rutina activar(String id) {
    var rutina = viva(id);
    var ahora = reloj.instant();
    // Primero se apagan las otras: el índice único no admite dos activas ni por un instante.
    rutinas.desactivarOtras(usuario.id(), id, ahora);
    rutina.marcarActiva(true);
    rutina.tocar(ahora);
    return rutina;
  }

  public DiaRutina guardarDia(String rutinaId, String diaId, GuardarDia datos) {
    var u = usuario.id();
    viva(rutinaId);
    var dia = dias.buscar(u, diaId)
        .orElseGet(() -> new DiaRutina(u, diaId, rutinaId, datos.dia(), datos.tipo(), datos.nombre()));
    if (!dia.getRutinaId().equals(rutinaId)) {
      throw new ConflictoException("Ese día pertenece a otra rutina.");
    }
    dia.cambiar(datos.dia(), datos.tipo(), datos.nombre().strip());
    dia.tocar(reloj.instant());
    return dias.save(dia);
  }

  public EjercicioEnRutina guardarItem(String id, GuardarItem datos) {
    var u = usuario.id();
    var dia = dias.buscarViva(u, datos.diaId())
        .orElseThrow(() -> new NoEncontradoException("un día de rutina", datos.diaId()));
    var item = items.buscar(u, id)
        .orElseGet(() -> new EjercicioEnRutina(u, id, dia.getId(), dia.getRutinaId(), datos.ejercicioId()))
        .cambiar(
            dia.getId(),
            dia.getRutinaId(),
            datos.ejercicioId(),
            datos.orden(),
            datos.series(),
            datos.reps().strip(),
            Objects.requireNonNullElse(datos.notas(), ""));
    item.tocar(reloj.instant());
    return items.save(item);
  }

  public void eliminarItem(String id) {
    items.buscarViva(usuario.id(), id)
        .orElseThrow(() -> new NoEncontradoException("un ejercicio de rutina", id))
        .borrar(reloj.instant());
  }

  private Rutina viva(String id) {
    return rutinas.buscarViva(usuario.id(), id).orElseThrow(() -> new NoEncontradoException("una rutina", id));
  }
}
