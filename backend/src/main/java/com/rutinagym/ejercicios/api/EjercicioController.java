package com.rutinagym.ejercicios.api;

import com.rutinagym.comun.Limites;
import com.rutinagym.ejercicios.application.EjercicioService;
import com.rutinagym.ejercicios.application.Eliminacion;
import com.rutinagym.ejercicios.application.GuardarEjercicio;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ejercicios")
public class EjercicioController {

  private final EjercicioService service;

  public EjercicioController(EjercicioService service) {
    this.service = service;
  }

  @GetMapping
  public List<EjercicioDto> listar() {
    return service.listar().stream().map(EjercicioDto::from).toList();
  }

  @PutMapping("/{id}")
  public EjercicioDto guardar(
      @PathVariable @Pattern(regexp = Limites.ID) String id, @Valid @RequestBody GuardarEjercicio datos) {
    return EjercicioDto.from(service.guardar(id, datos));
  }

  public record ResultadoEliminacion(Eliminacion resultado) {}

  @DeleteMapping("/{id}")
  public ResultadoEliminacion eliminar(@PathVariable @Pattern(regexp = Limites.ID) String id) {
    return new ResultadoEliminacion(service.eliminar(id));
  }
}
