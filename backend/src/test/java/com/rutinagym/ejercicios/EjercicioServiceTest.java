package com.rutinagym.ejercicios;

import static com.rutinagym.Fijos.AHORA;
import static com.rutinagym.Fijos.RELOJ;
import static com.rutinagym.Fijos.USUARIO;
import static com.rutinagym.Fijos.repositorio;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.rutinagym.comun.ClaveUsuario;
import com.rutinagym.comun.NoEncontradoException;
import com.rutinagym.ejercicios.application.EjercicioService;
import com.rutinagym.ejercicios.application.Eliminacion;
import com.rutinagym.ejercicios.application.GuardarEjercicio;
import com.rutinagym.ejercicios.domain.Ejercicio;
import com.rutinagym.ejercicios.domain.EjercicioRepository;
import com.rutinagym.rutinas.domain.EjercicioEnRutinaRepository;
import com.rutinagym.sesiones.domain.SerieRepository;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class EjercicioServiceTest {

  private EjercicioRepository ejercicios;
  private EjercicioEnRutinaRepository items;
  private SerieRepository series;
  private EjercicioService service;

  @BeforeEach
  void armar() {
    ejercicios = repositorio(EjercicioRepository.class);
    items = repositorio(EjercicioEnRutinaRepository.class);
    series = repositorio(SerieRepository.class);
    service = new EjercicioService(ejercicios, items, series, () -> USUARIO, RELOJ);
    when(ejercicios.findById(any())).thenReturn(Optional.empty());
    when(ejercicios.save(any())).thenAnswer(i -> i.getArgument(0));
  }

  private Ejercicio existente(String id) {
    var e = new Ejercicio(USUARIO, id, "Press plano");
    e.tocar(AHORA);
    when(ejercicios.findById(new ClaveUsuario(USUARIO, id))).thenReturn(Optional.of(e));
    return e;
  }

  @Test
  void conHistorialSeSacaDeLasRutinasPeroSeConserva() {
    var e = existente("press_plano");
    when(series.tieneHistorial(USUARIO, "press_plano")).thenReturn(true);

    assertThat(service.eliminar("press_plano")).isEqualTo(Eliminacion.CONSERVADO);
    assertThat(e.borrada()).isFalse();
    verify(items).borrarDeEjercicio(USUARIO, "press_plano", AHORA);
  }

  @Test
  void sinHistorialSeBorraDelTodo() {
    var e = existente("remo");
    when(series.tieneHistorial(USUARIO, "remo")).thenReturn(false);

    assertThat(service.eliminar("remo")).isEqualTo(Eliminacion.BORRADO);
    assertThat(e.borrada()).isTrue();
    verify(items).borrarDeEjercicio(USUARIO, "remo", AHORA);
  }

  @Test
  void eliminarUnoQueNoExisteEsNoEncontrado() {
    assertThatThrownBy(() -> service.eliminar("nada")).isInstanceOf(NoEncontradoException.class);
  }

  @Test
  void guardarConElMismoIdLoRevive() {
    var e = existente("press_plano");
    e.borrar(AHORA);

    var guardado = service.guardar("press_plano", new GuardarEjercicio("  Press inclinado 💪 "));

    assertThat(guardado).isSameAs(e);
    assertThat(guardado.borrada()).isFalse();
    assertThat(guardado.getNombre()).isEqualTo("Press inclinado 💪");
  }
}
