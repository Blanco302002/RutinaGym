package com.rutinagym.sync.api;

import com.rutinagym.respaldo.api.RespaldoDto.DiaJson;
import com.rutinagym.respaldo.api.RespaldoDto.EjercicioJson;
import com.rutinagym.respaldo.api.RespaldoDto.ItemJson;
import com.rutinagym.respaldo.api.RespaldoDto.RegistroJson;
import com.rutinagym.respaldo.api.RespaldoDto.RutinaJson;
import com.rutinagym.respaldo.api.RespaldoDto.SerieJson;
import com.rutinagym.respaldo.api.RespaldoDto.SesionJson;
import com.rutinagym.sync.api.SyncDtos.CambioJson;
import com.rutinagym.sync.application.Cambio;
import com.rutinagym.sync.application.Rechazo;
import com.rutinagym.sync.application.Tipo;
import jakarta.validation.Validator;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

/**
 * Lee los {@code datos} de cada cambio según su tipo y los valida con las
 * mismas reglas que el respaldo. Un cambio inválido no frena a los demás:
 * queda como rechazo.
 */
@Component
class TraductorCambios {

  record Traduccion(List<Cambio> validos, List<Rechazo> invalidos) {}

  private final ObjectMapper json;
  private final Validator validador;

  TraductorCambios(ObjectMapper json, Validator validador) {
    this.json = json;
    this.validador = validador;
  }

  Traduccion traducir(List<CambioJson> cambios) {
    var validos = new ArrayList<Cambio>();
    var invalidos = new ArrayList<Rechazo>();
    for (var c : cambios) {
      var tipo = Tipo.deClave(c.tipo()).orElseThrow(); // el @Pattern del pedido ya lo garantiza
      var actualizado = Instant.ofEpochMilli(c.actualizado());
      if (c.borrado()) {
        validos.add(Cambio.borrado(tipo, c.id(), actualizado));
        continue;
      }
      var problema = problema(c, tipo);
      if (problema.motivo() != null) {
        invalidos.add(Rechazo.sinActual(tipo, c.id(), problema.motivo()));
      } else {
        validos.add(Cambio.guardado(problema.registro().aEntidad(), actualizado));
      }
    }
    return new Traduccion(validos, invalidos);
  }

  private record Lectura(RegistroJson registro, String motivo) {}

  private Lectura problema(CambioJson c, Tipo tipo) {
    if (c.datos() == null || c.datos().isNull()) return new Lectura(null, "Faltan los datos.");
    RegistroJson registro;
    try {
      registro = json.treeToValue(c.datos(), clase(tipo));
    } catch (JacksonException e) {
      return new Lectura(null, "Los datos no tienen el formato esperado.");
    }
    var violaciones = validador.validate(registro);
    if (!violaciones.isEmpty()) {
      var v = violaciones.iterator().next();
      return new Lectura(null, v.getPropertyPath() + ": " + v.getMessage());
    }
    if (!c.id().equals(registro.id())) return new Lectura(null, "El id de los datos no coincide con el del cambio.");
    return new Lectura(registro, null);
  }

  private static Class<? extends RegistroJson> clase(Tipo tipo) {
    return switch (tipo) {
      case EJERCICIOS -> EjercicioJson.class;
      case RUTINAS -> RutinaJson.class;
      case DIAS -> DiaJson.class;
      case EJERCICIOS_EN_RUTINA -> ItemJson.class;
      case SESIONES -> SesionJson.class;
      case SERIES -> SerieJson.class;
    };
  }
}
