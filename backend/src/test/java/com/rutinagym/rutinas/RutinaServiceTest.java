package com.rutinagym.rutinas;

import static com.rutinagym.Fijos.AHORA;
import static com.rutinagym.Fijos.RELOJ;
import static com.rutinagym.Fijos.USUARIO;
import static com.rutinagym.Fijos.repositorio;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.rutinagym.comun.ClaveUsuario;
import com.rutinagym.comun.ConflictoException;
import com.rutinagym.comun.NoEncontradoException;
import com.rutinagym.rutinas.application.GuardarDia;
import com.rutinagym.rutinas.application.GuardarItem;
import com.rutinagym.rutinas.application.GuardarRutina;
import com.rutinagym.rutinas.application.RutinaService;
import com.rutinagym.rutinas.domain.DiaRutina;
import com.rutinagym.rutinas.domain.DiaRutinaRepository;
import com.rutinagym.rutinas.domain.EjercicioEnRutina;
import com.rutinagym.rutinas.domain.EjercicioEnRutinaRepository;
import com.rutinagym.rutinas.domain.Rutina;
import com.rutinagym.rutinas.domain.RutinaRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Reglas de rutinas sin base: repositorios simulados y reloj fijo. */
class RutinaServiceTest {

  private RutinaRepository rutinas;
  private DiaRutinaRepository dias;
  private EjercicioEnRutinaRepository items;
  private RutinaService service;

  @BeforeEach
  void armar() {
    rutinas = repositorio(RutinaRepository.class);
    dias = repositorio(DiaRutinaRepository.class);
    items = repositorio(EjercicioEnRutinaRepository.class);
    service = new RutinaService(rutinas, dias, items, () -> USUARIO, RELOJ);
    when(rutinas.findById(any())).thenReturn(Optional.empty());
    when(rutinas.save(any())).thenAnswer(i -> i.getArgument(0));
    when(dias.findById(any())).thenReturn(Optional.empty());
    when(dias.save(any())).thenAnswer(i -> i.getArgument(0));
    when(items.findById(any())).thenReturn(Optional.empty());
    when(items.save(any())).thenAnswer(i -> i.getArgument(0));
  }

  private Rutina existente(String id, boolean activa) {
    var r = new Rutina(USUARIO, id, "Rutina " + id, activa, 1L);
    r.tocar(AHORA);
    when(rutinas.findById(new ClaveUsuario(USUARIO, id))).thenReturn(Optional.of(r));
    return r;
  }

  @Test
  void laPrimeraRutinaQuedaActivaYLaSegundaNo() {
    when(rutinas.existsByUsuarioIdAndActivaTrueAndDeletedAtIsNull(USUARIO)).thenReturn(false);
    assertThat(service.guardar("r1", new GuardarRutina("  Push Pull  ", null)).isActiva()).isTrue();

    when(rutinas.existsByUsuarioIdAndActivaTrueAndDeletedAtIsNull(USUARIO)).thenReturn(true);
    var segunda = service.guardar("r2", new GuardarRutina("Full body", 5L));
    assertThat(segunda.isActiva()).isFalse();
    assertThat(segunda.getCreada()).isEqualTo(5L);
  }

  @Test
  void elNombreSeGuardaSinEspaciosDeLosCostadosYSinCreadaUsaElReloj() {
    var r = service.guardar("r1", new GuardarRutina("  Push Pull  ", null));
    assertThat(r.getNombre()).isEqualTo("Push Pull");
    assertThat(r.getCreada()).isEqualTo(AHORA.toEpochMilli());
    assertThat(r.getUpdatedAt()).isEqualTo(AHORA);
  }

  @Test
  void renombrarNoCambiaCualEsLaActiva() {
    existente("r1", false);
    when(rutinas.existsByUsuarioIdAndActivaTrueAndDeletedAtIsNull(USUARIO)).thenReturn(false);
    assertThat(service.guardar("r1", new GuardarRutina("Otro nombre", null)).isActiva()).isFalse();
  }

  @Test
  void unaRutinaBorradaQueVuelveNoPisaALaActiva() {
    var borrada = existente("r1", true);
    borrada.borrar(AHORA);
    when(rutinas.existsByUsuarioIdAndActivaTrueAndDeletedAtIsNull(USUARIO)).thenReturn(true);

    var vuelta = service.guardar("r1", new GuardarRutina("Vuelve", null));

    assertThat(vuelta.borrada()).isFalse();
    assertThat(vuelta.isActiva()).isFalse();
  }

  @Test
  void noSePuedeEliminarLaUnicaRutina() {
    existente("r1", true);
    when(rutinas.countByUsuarioIdAndDeletedAtIsNull(USUARIO)).thenReturn(1L);
    assertThatThrownBy(() -> service.eliminar("r1"))
        .isInstanceOf(ConflictoException.class)
        .hasMessage("No se puede eliminar la única rutina.");
  }

  @Test
  void noSePuedeEliminarLaActiva() {
    existente("r1", true);
    when(rutinas.countByUsuarioIdAndDeletedAtIsNull(USUARIO)).thenReturn(2L);
    assertThatThrownBy(() -> service.eliminar("r1"))
        .isInstanceOf(ConflictoException.class)
        .hasMessageContaining("Activá otra primero");
    verify(dias, never()).borrarDeRutina(any(), any(), any());
  }

  @Test
  void eliminarUnaInactivaSeLlevaSusDiasYEjercicios() {
    var r = existente("r2", false);
    when(rutinas.countByUsuarioIdAndDeletedAtIsNull(USUARIO)).thenReturn(2L);

    service.eliminar("r2");

    assertThat(r.borrada()).isTrue();
    verify(items).borrarDeRutina(USUARIO, "r2", AHORA);
    verify(dias).borrarDeRutina(USUARIO, "r2", AHORA);
  }

  @Test
  void eliminarUnaQueNoExisteEsNoEncontrado() {
    assertThatThrownBy(() -> service.eliminar("nada")).isInstanceOf(NoEncontradoException.class);
  }

  @Test
  void activarApagaPrimeroLasOtras() {
    var r = existente("r2", false);

    service.activar("r2");

    var orden = inOrder(rutinas);
    orden.verify(rutinas).desactivarOtras(USUARIO, "r2", AHORA);
    assertThat(r.isActiva()).isTrue();
  }

  @Test
  void unDiaNoSePuedeMudarAOtraRutina() {
    existente("r1", true);
    var dia = new DiaRutina(USUARIO, "d1", "otra", 0, "descanso", "Descanso");
    when(dias.findById(new ClaveUsuario(USUARIO, "d1"))).thenReturn(Optional.of(dia));

    assertThatThrownBy(() -> service.guardarDia("r1", "d1", new GuardarDia(0, "entrenamiento", "Pecho")))
        .isInstanceOf(ConflictoException.class);
  }

  @Test
  void guardarUnDiaEnUnaRutinaQueNoExisteEsNoEncontrado() {
    assertThatThrownBy(() -> service.guardarDia("nada", "d1", new GuardarDia(0, "descanso", "Descanso")))
        .isInstanceOf(NoEncontradoException.class);
  }

  @Test
  void unEjercicioDeRutinaTomaLaRutinaDeSuDiaYNotasVaciasPorDefecto() {
    var dia = new DiaRutina(USUARIO, "d1", "r1", 0, "entrenamiento", "Pecho");
    dia.tocar(AHORA);
    when(dias.findById(new ClaveUsuario(USUARIO, "d1"))).thenReturn(Optional.of(dia));

    var item = service.guardarItem("i1", new GuardarItem("d1", "press_plano", 0, 4, " 6-10 ", null));

    assertThat(item.getRutinaId()).isEqualTo("r1");
    assertThat(item.getReps()).isEqualTo("6-10");
    assertThat(item.getNotas()).isEmpty();
  }

  @Test
  void laRutinaCompletaTraeDiasYEjercicios() {
    existente("r1", true);
    var d = new DiaRutina(USUARIO, "d1", "r1", 0, "entrenamiento", "Pecho");
    var i = new EjercicioEnRutina(USUARIO, "i1", "d1", "r1", "press_plano");
    when(dias.deRutina(USUARIO, "r1")).thenReturn(List.of(d));
    when(items.deRutina(USUARIO, "r1")).thenReturn(List.of(i));

    var completa = service.completa("r1");

    assertThat(completa.dias()).containsExactly(d);
    assertThat(completa.ejercicios()).containsExactly(i);
  }
}
