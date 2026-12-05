package com.rutinagym.sync.api;

import com.rutinagym.sync.api.SyncDtos.PedidoSync;
import com.rutinagym.sync.api.SyncDtos.RespuestaSync;
import com.rutinagym.sync.application.SyncService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Sube la cola de cambios del teléfono y baja lo que cambió desde su cursor. */
@RestController
@RequestMapping("/api/v1/sync")
public class SyncController {

  private final SyncService service;
  private final TraductorCambios traductor;

  SyncController(SyncService service, TraductorCambios traductor) {
    this.service = service;
    this.traductor = traductor;
  }

  @PostMapping
  RespuestaSync sincronizar(@Valid @RequestBody PedidoSync pedido) {
    var traduccion = traductor.traducir(pedido.cambios());
    return RespuestaSync.from(service.sincronizar(pedido.desde(), traduccion.validos(), traduccion.invalidos()));
  }
}
