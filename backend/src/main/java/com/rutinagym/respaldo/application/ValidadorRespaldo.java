package com.rutinagym.respaldo.application;

import com.rutinagym.comun.EntidadDelUsuario;
import com.rutinagym.rutinas.domain.DiaRutina;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Reglas entre entidades de un respaldo (los campos sueltos ya los valida Bean
 * Validation). Las mismas que validarRespaldo() del frontend, más las que la
 * base exige. Puro: no toca datos.
 */
public final class ValidadorRespaldo {

  private ValidadorRespaldo() {}

  /** Los problemas encontrados, en orden; vacío si se puede importar. */
  public static List<String> problemas(DatosRespaldo d) {
    var problemas = new ArrayList<String>();
    if (hayIdsRepetidos(d)) problemas.add("El respaldo tiene ids repetidos.");

    var rutinas = ids(d.rutinas());
    var dias = d.dias().stream().collect(Collectors.toMap(DiaRutina::getId, Function.identity(), (a, b) -> a));
    var ejercicios = ids(d.ejercicios());
    var sesiones = ids(d.sesiones());

    if (!d.dias().stream().allMatch(x -> rutinas.contains(x.getRutinaId()))) {
      problemas.add("Hay días de rutina de rutinas que no existen.");
    }
    if (diaRepetidoEnRutina(d.dias())) problemas.add("Hay una rutina con el mismo día dos veces.");
    if (!d.ejerciciosEnRutina().stream().allMatch(i -> dias.containsKey(i.getDiaId()))) {
      problemas.add("Hay ejercicios de rutina en días que no existen.");
    } else if (!d.ejerciciosEnRutina().stream()
        .allMatch(i -> dias.get(i.getDiaId()).getRutinaId().equals(i.getRutinaId()))) {
      problemas.add("Hay ejercicios de rutina que no coinciden con la rutina de su día.");
    }
    if (!d.ejerciciosEnRutina().stream().allMatch(i -> ejercicios.contains(i.getEjercicioId()))) {
      problemas.add("Hay ejercicios de rutina que no están en la lista de ejercicios.");
    }
    if (!d.series().stream().allMatch(s -> sesiones.contains(s.getSesionId()))) {
      problemas.add("Hay series de sesiones que no existen.");
    }
    if (!d.series().stream().allMatch(s -> ejercicios.contains(s.getEjercicioId()))) {
      problemas.add("Hay series de ejercicios que no existen.");
    }
    long activas = d.rutinas().stream().filter(r -> r.isActiva()).count();
    if (!d.rutinas().isEmpty() && activas != 1) problemas.add("Tiene que haber exactamente una rutina activa.");
    return problemas;
  }

  private static boolean hayIdsRepetidos(DatosRespaldo d) {
    return List.of(d.ejercicios(), d.rutinas(), d.dias(), d.ejerciciosEnRutina(), d.sesiones(), d.series())
        .stream()
        .anyMatch(lista -> ids(lista).size() != lista.size());
  }

  private static boolean diaRepetidoEnRutina(List<DiaRutina> dias) {
    Set<String> vistos = new HashSet<>();
    return !dias.stream().allMatch(x -> vistos.add(x.getRutinaId() + "#" + x.getDia()));
  }

  private static Set<String> ids(Collection<? extends EntidadDelUsuario> lista) {
    return lista.stream().map(EntidadDelUsuario::getId).collect(Collectors.toSet());
  }

  /** Para mensajes y tests: cuántas entidades trae cada lista. */
  public static Map<String, Integer> tamanios(DatosRespaldo d) {
    return Map.of(
        "ejercicios", d.ejercicios().size(),
        "rutinas", d.rutinas().size(),
        "dias", d.dias().size(),
        "ejerciciosEnRutina", d.ejerciciosEnRutina().size(),
        "sesiones", d.sesiones().size(),
        "series", d.series().size());
  }
}
