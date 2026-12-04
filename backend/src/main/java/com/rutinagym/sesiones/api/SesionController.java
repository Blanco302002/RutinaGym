package com.rutinagym.sesiones.api;

import com.rutinagym.comun.Limites;
import com.rutinagym.sesiones.api.SesionDtos.SerieDto;
import com.rutinagym.sesiones.api.SesionDtos.SesionDto;
import com.rutinagym.sesiones.application.GuardarSerie;
import com.rutinagym.sesiones.application.GuardarSesion;
import com.rutinagym.sesiones.application.SesionService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class SesionController {

  private final SesionService service;

  public SesionController(SesionService service) {
    this.service = service;
  }

  @GetMapping("/sesiones")
  public List<SesionDto> listar(
      @RequestParam(required = false) LocalDate desde, @RequestParam(required = false) LocalDate hasta) {
    return service.listar(desde, hasta).stream().map(SesionDto::from).toList();
  }

  @PutMapping("/sesiones/{id}")
  public SesionDto guardar(@PathVariable @Pattern(regexp = Limites.ID) String id, @Valid @RequestBody GuardarSesion datos) {
    return SesionDto.from(service.guardar(id, datos));
  }

  @DeleteMapping("/sesiones/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void eliminar(@PathVariable @Pattern(regexp = Limites.ID) String id) {
    service.eliminar(id);
  }

  @PutMapping("/series/{id}")
  public SerieDto guardarSerie(@PathVariable @Pattern(regexp = Limites.ID) String id, @Valid @RequestBody GuardarSerie datos) {
    return SerieDto.from(service.guardarSerie(id, datos));
  }

  @DeleteMapping("/series/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void eliminarSerie(@PathVariable @Pattern(regexp = Limites.ID) String id) {
    service.eliminarSerie(id);
  }

  /** Historial de un ejercicio: todas sus series, en orden. */
  @GetMapping("/ejercicios/{id}/series")
  public List<SerieDto> historial(@PathVariable @Pattern(regexp = Limites.ID) String id) {
    return service.historial(id).stream().map(SerieDto::from).toList();
  }
}
