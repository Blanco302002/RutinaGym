package com.rutinagym.sync.api;

import com.rutinagym.comun.Limites;
import com.rutinagym.respaldo.api.RespaldoDto.RegistroJson;
import com.rutinagym.sync.application.Rechazo;
import com.rutinagym.sync.application.ResultadoSync;
import com.rutinagym.sync.application.Tipo;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.List;
import tools.jackson.databind.JsonNode;

/** El protocolo de POST /api/v1/sync (ver docs/adr/0007-sincronizacion.md). */
final class SyncDtos {

  /** Tope por pedido: la app manda la cola en tandas. */
  static final int MAX_CAMBIOS = 500;

  private SyncDtos() {}

  record PedidoSync(
      @PositiveOrZero Long desde,
      @NotNull(message = "Faltan los cambios.")
          @Size(max = MAX_CAMBIOS, message = "Son demasiados cambios para un pedido.")
          List<@NotNull @Valid CambioJson> cambios) {}

  /**
   * {@code datos} tiene la forma del registro en el respaldo; se lee según
   * el tipo. En un borrado no hace falta.
   */
  record CambioJson(
      @NotNull @Pattern(regexp = Tipo.CLAVES) String tipo,
      @NotNull @Pattern(regexp = Limites.ID) String id,
      boolean borrado,
      @NotNull @Positive Long actualizado,
      JsonNode datos) {}

  record RespuestaSync(
      long hasta, List<CambioSalida> cambios, List<RechazoSalida> rechazados, boolean servidorVacio) {

    static RespuestaSync from(ResultadoSync r) {
      return new RespuestaSync(
          r.hasta(),
          r.cambiadas().stream()
              .map(e -> new CambioSalida(
                  Tipo.de(e).clave(), e.getId(), e.borrada(), e.borrada() ? null : RegistroJson.de(e)))
              .toList(),
          r.rechazados().stream().map(RechazoSalida::from).toList(),
          r.servidorVacio());
    }
  }

  record CambioSalida(String tipo, String id, boolean borrado, RegistroJson datos) {}

  /** Sin {@code actual}: en el servidor no existe, el teléfono lo borra. */
  record RechazoSalida(String tipo, String id, String motivo, RegistroJson actual) {

    static RechazoSalida from(Rechazo r) {
      return new RechazoSalida(
          r.tipo().clave(), r.id(), r.motivo(), r.actual() == null ? null : RegistroJson.de(r.actual()));
    }
  }
}
