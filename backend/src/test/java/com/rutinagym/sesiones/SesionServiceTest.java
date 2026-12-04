package com.rutinagym.sesiones;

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
import com.rutinagym.sesiones.application.GuardarSerie;
import com.rutinagym.sesiones.application.GuardarSesion;
import com.rutinagym.sesiones.application.SesionService;
import com.rutinagym.sesiones.domain.Serie;
import com.rutinagym.sesiones.domain.SerieRepository;
import com.rutinagym.sesiones.domain.Sesion;
import com.rutinagym.sesiones.domain.SesionRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class SesionServiceTest {

  private static final LocalDate DIA = LocalDate.of(2028, 2, 29);

  private SesionRepository sesiones;
  private SerieRepository series;
  private SesionService service;

  @BeforeEach
  void armar() {
    sesiones = repositorio(SesionRepository.class);
    series = repositorio(SerieRepository.class);
    service = new SesionService(sesiones, series, () -> USUARIO, RELOJ);
    when(sesiones.findById(any())).thenReturn(Optional.empty());
    when(sesiones.save(any())).thenAnswer(i -> i.getArgument(0));
    when(series.findById(any())).thenReturn(Optional.empty());
    when(series.save(any())).thenAnswer(i -> i.getArgument(0));
  }

  private Sesion existente(String id) {
    var s = new Sesion(USUARIO, id).cambiar(DIA, 1, "Pecho", "r1", null, Map.of(), List.of(), 1L);
    s.tocar(AHORA);
    when(sesiones.findById(new ClaveUsuario(USUARIO, id))).thenReturn(Optional.of(s));
    return s;
  }

  @Test
  void unaSesionSinTecnicaNiCompletadosQuedaConListasVacias() {
    var s = service.guardar("s1", new GuardarSesion(DIA, 1, " Pecho ", null, null, null, null, null));
    assertThat(s.getTecnica()).isEmpty();
    assertThat(s.getCompletados()).isEmpty();
    assertThat(s.getRutina()).isEqualTo("Pecho");
    assertThat(s.getCreada()).isEqualTo(AHORA.toEpochMilli());
  }

  @Test
  void unaSerieSinFechaTomaLaDeSuSesion() {
    existente("s1");
    var serie = service.guardarSerie(
        "x1", new GuardarSerie("s1", "press_plano", 1, new BigDecimal("62.5"), 8, null, 10L));
    assertThat(serie.getFecha()).isEqualTo(DIA);
    assertThat(serie.getCreada()).isEqualTo(10L);
  }

  @Test
  void unaSerieDeUnaSesionQueNoExisteEsNoEncontrado() {
    assertThatThrownBy(() -> service.guardarSerie(
            "x1", new GuardarSerie("nada", "press_plano", 1, BigDecimal.TEN, 8, null, null)))
        .isInstanceOf(NoEncontradoException.class);
  }

  @Test
  void eliminarUnaSesionSeLlevaSusSeries() {
    var s = existente("s1");
    service.eliminar("s1");
    assertThat(s.borrada()).isTrue();
    verify(series).borrarDeSesion(USUARIO, "s1", AHORA);
  }

  @Test
  void eliminarUnaSerieQueNoExisteEsNoEncontrado() {
    assertThatThrownBy(() -> service.eliminarSerie("nada")).isInstanceOf(NoEncontradoException.class);
  }

  @Test
  void eliminarUnaSerieLaMarcaBorrada() {
    var serie = new Serie(USUARIO, "x1");
    serie.tocar(AHORA);
    when(series.findById(new ClaveUsuario(USUARIO, "x1"))).thenReturn(Optional.of(serie));
    service.eliminarSerie("x1");
    assertThat(serie.borrada()).isTrue();
  }

  @Test
  void sinFechasListaTodo() {
    service.listar(null, null);
    verify(sesiones).entre(USUARIO, LocalDate.of(1970, 1, 1), LocalDate.of(9999, 12, 31));
  }
}
