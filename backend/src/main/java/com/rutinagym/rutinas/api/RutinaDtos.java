package com.rutinagym.rutinas.api;

import com.rutinagym.rutinas.application.RutinaCompleta;
import com.rutinagym.rutinas.domain.DiaRutina;
import com.rutinagym.rutinas.domain.EjercicioEnRutina;
import com.rutinagym.rutinas.domain.Rutina;
import java.util.List;

/** Respuestas de la API de rutinas (los mismos nombres de campo que la app). */
final class RutinaDtos {

  private RutinaDtos() {}

  record RutinaDto(String id, String nombre, boolean activa, long creada) {
    static RutinaDto from(Rutina r) {
      return new RutinaDto(r.getId(), r.getNombre(), r.isActiva(), r.getCreada());
    }
  }

  record DiaDto(String id, String rutinaId, int dia, String tipo, String nombre) {
    static DiaDto from(DiaRutina d) {
      return new DiaDto(d.getId(), d.getRutinaId(), d.getDia(), d.getTipo(), d.getNombre());
    }
  }

  record ItemDto(
      String id, String diaId, String rutinaId, String ejercicioId, int orden, int series, String reps, String notas) {
    static ItemDto from(EjercicioEnRutina i) {
      return new ItemDto(
          i.getId(), i.getDiaId(), i.getRutinaId(), i.getEjercicioId(), i.getOrden(), i.getSeries(), i.getReps(),
          i.getNotas());
    }
  }

  record DiaConEjercicios(String id, int dia, String tipo, String nombre, List<ItemDto> ejercicios) {}

  /** La rutina con sus 7 días y los ejercicios de cada uno, como la arma la app. */
  record RutinaCompletaDto(String id, String nombre, boolean activa, long creada, List<DiaConEjercicios> dias) {
    static RutinaCompletaDto from(RutinaCompleta c) {
      var dias = c.dias().stream()
          .map(d -> new DiaConEjercicios(
              d.getId(),
              d.getDia(),
              d.getTipo(),
              d.getNombre(),
              c.ejercicios().stream().filter(i -> i.getDiaId().equals(d.getId())).map(ItemDto::from).toList()))
          .toList();
      var r = c.rutina();
      return new RutinaCompletaDto(r.getId(), r.getNombre(), r.isActiva(), r.getCreada(), dias);
    }
  }
}
