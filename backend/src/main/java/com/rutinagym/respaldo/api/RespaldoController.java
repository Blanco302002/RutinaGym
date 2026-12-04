package com.rutinagym.respaldo.api;

import com.rutinagym.respaldo.application.RespaldoService;
import jakarta.validation.Valid;
import java.time.Clock;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** El mismo JSON que Ajustes → Exportar / Importar de la app. */
@RestController
@RequestMapping("/api/v1/respaldo")
public class RespaldoController {

  private final RespaldoService service;
  private final Clock reloj;

  public RespaldoController(RespaldoService service, Clock reloj) {
    this.service = service;
    this.reloj = reloj;
  }

  @GetMapping
  public RespaldoDto exportar() {
    return RespaldoDto.from(service.exportar(), reloj.instant());
  }

  /** Reemplaza todo lo del usuario por el contenido del archivo. */
  @PostMapping
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void importar(@Valid @RequestBody RespaldoDto respaldo) {
    service.importar(respaldo.aDatos());
  }
}
