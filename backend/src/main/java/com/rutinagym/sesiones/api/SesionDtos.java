package com.rutinagym.sesiones.api;

import com.rutinagym.comun.Numeros;
import com.rutinagym.sesiones.domain.Serie;
import com.rutinagym.sesiones.domain.Sesion;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

final class SesionDtos {

  private SesionDtos() {}

  record SesionDto(
      String id,
      LocalDate fecha,
      int dia,
      String rutina,
      String rutinaId,
      Integer animo,
      Map<String, String> tecnica,
      List<String> completados,
      long creada) {
    static SesionDto from(Sesion s) {
      return new SesionDto(
          s.getId(), s.getFecha(), s.getDia(), s.getRutina(), s.getRutinaId(), s.getAnimo(), s.getTecnica(),
          s.getCompletados(), s.getCreada());
    }
  }

  record SerieDto(
      String id,
      String sesionId,
      String ejercicioId,
      int numero,
      BigDecimal peso,
      int reps,
      LocalDate fecha,
      long creada) {
    static SerieDto from(Serie s) {
      return new SerieDto(
          s.getId(), s.getSesionId(), s.getEjercicioId(), s.getNumero(), Numeros.plano(s.getPeso()), s.getReps(),
          s.getFecha(), s.getCreada());
    }
  }
}
