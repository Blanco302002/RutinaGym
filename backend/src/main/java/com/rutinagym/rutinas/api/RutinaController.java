package com.rutinagym.rutinas.api;

import com.rutinagym.comun.Limites;
import com.rutinagym.rutinas.api.RutinaDtos.DiaDto;
import com.rutinagym.rutinas.api.RutinaDtos.ItemDto;
import com.rutinagym.rutinas.api.RutinaDtos.RutinaCompletaDto;
import com.rutinagym.rutinas.api.RutinaDtos.RutinaDto;
import com.rutinagym.rutinas.application.GuardarDia;
import com.rutinagym.rutinas.application.GuardarItem;
import com.rutinagym.rutinas.application.GuardarRutina;
import com.rutinagym.rutinas.application.RutinaService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/rutinas")
public class RutinaController {

  private final RutinaService service;

  public RutinaController(RutinaService service) {
    this.service = service;
  }

  @GetMapping
  public List<RutinaDto> listar() {
    return service.listar().stream().map(RutinaDto::from).toList();
  }

  @GetMapping("/{id}")
  public RutinaCompletaDto completa(@PathVariable @Pattern(regexp = Limites.ID) String id) {
    return RutinaCompletaDto.from(service.completa(id));
  }

  @PutMapping("/{id}")
  public RutinaDto guardar(@PathVariable @Pattern(regexp = Limites.ID) String id, @Valid @RequestBody GuardarRutina datos) {
    return RutinaDto.from(service.guardar(id, datos));
  }

  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void eliminar(@PathVariable @Pattern(regexp = Limites.ID) String id) {
    service.eliminar(id);
  }

  @PostMapping("/{id}/activar")
  public RutinaDto activar(@PathVariable @Pattern(regexp = Limites.ID) String id) {
    return RutinaDto.from(service.activar(id));
  }

  @PutMapping("/{id}/dias/{diaId}")
  public DiaDto guardarDia(
      @PathVariable @Pattern(regexp = Limites.ID) String id,
      @PathVariable @Pattern(regexp = Limites.ID) String diaId,
      @Valid @RequestBody GuardarDia datos) {
    return DiaDto.from(service.guardarDia(id, diaId, datos));
  }

  @PutMapping("/items/{itemId}")
  public ItemDto guardarItem(
      @PathVariable @Pattern(regexp = Limites.ID) String itemId, @Valid @RequestBody GuardarItem datos) {
    return ItemDto.from(service.guardarItem(itemId, datos));
  }

  @DeleteMapping("/items/{itemId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void eliminarItem(@PathVariable @Pattern(regexp = Limites.ID) String itemId) {
    service.eliminarItem(itemId);
  }
}
