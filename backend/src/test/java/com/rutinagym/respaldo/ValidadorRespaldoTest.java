package com.rutinagym.respaldo;

import static org.assertj.core.api.Assertions.assertThat;

import com.rutinagym.ejercicios.domain.Ejercicio;
import com.rutinagym.respaldo.application.DatosRespaldo;
import com.rutinagym.respaldo.application.ValidadorRespaldo;
import com.rutinagym.rutinas.domain.DiaRutina;
import com.rutinagym.rutinas.domain.EjercicioEnRutina;
import com.rutinagym.rutinas.domain.Rutina;
import com.rutinagym.sesiones.domain.Serie;
import com.rutinagym.sesiones.domain.Sesion;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ValidadorRespaldoTest {

  private static final LocalDate DIA = LocalDate.of(2026, 12, 4);

  private static Ejercicio ejercicio(String id) {
    return new Ejercicio(null, id, id);
  }

  private static Rutina rutina(String id, boolean activa) {
    return new Rutina(null, id, id, activa, 1L);
  }

  private static DiaRutina dia(String id, String rutinaId, int dia) {
    return new DiaRutina(null, id, rutinaId, dia, "entrenamiento", "Día");
  }

  private static EjercicioEnRutina item(String id, String diaId, String rutinaId, String ejercicioId) {
    return new EjercicioEnRutina(null, id, diaId, rutinaId, ejercicioId)
        .cambiar(diaId, rutinaId, ejercicioId, 0, 3, "8", "");
  }

  private static Sesion sesion(String id) {
    return new Sesion(null, id).cambiar(DIA, 0, "Pecho", "no-existe-mas", null, Map.of(), List.of(), 1L);
  }

  private static Serie serie(String id, String sesionId, String ejercicioId) {
    return new Serie(null, id).cambiar(sesionId, ejercicioId, 1, BigDecimal.ONE, 8, DIA, 1L);
  }

  /** Un respaldo válido mínimo; cada test lo rompe de una forma. */
  private static DatosRespaldo valido() {
    return new DatosRespaldo(
        new ArrayList<>(List.of(ejercicio("press"))),
        new ArrayList<>(List.of(rutina("r1", true))),
        new ArrayList<>(List.of(dia("d1", "r1", 0))),
        new ArrayList<>(List.of(item("i1", "d1", "r1", "press"))),
        new ArrayList<>(List.of(sesion("s1"))),
        new ArrayList<>(List.of(serie("x1", "s1", "press"))));
  }

  @Test
  void unRespaldoBienArmadoNoTieneProblemas() {
    assertThat(ValidadorRespaldo.problemas(valido())).isEmpty();
  }

  @Test
  void unRespaldoVacioEsValido() {
    var vacio = new DatosRespaldo(List.of(), List.of(), List.of(), List.of(), List.of(), List.of());
    assertThat(ValidadorRespaldo.problemas(vacio)).isEmpty();
  }

  @Test
  void unaSesionPuedeApuntarAUnaRutinaQueYaNoExiste() {
    // Es historial: la app borra la rutina y deja sus sesiones.
    assertThat(ValidadorRespaldo.problemas(valido())).isEmpty();
  }

  @Test
  void idsRepetidos() {
    var d = valido();
    d.series().add(serie("x1", "s1", "press"));
    assertThat(ValidadorRespaldo.problemas(d)).containsExactly("El respaldo tiene ids repetidos.");
  }

  @Test
  void serieDeUnaSesionQueNoExiste() {
    var d = valido();
    d.series().add(serie("x2", "nada", "press"));
    assertThat(ValidadorRespaldo.problemas(d)).containsExactly("Hay series de sesiones que no existen.");
  }

  @Test
  void serieDeUnEjercicioQueNoExiste() {
    var d = valido();
    d.series().add(serie("x2", "s1", "nada"));
    assertThat(ValidadorRespaldo.problemas(d)).containsExactly("Hay series de ejercicios que no existen.");
  }

  @Test
  void ejercicioDeRutinaEnUnDiaQueNoExiste() {
    var d = valido();
    d.ejerciciosEnRutina().add(item("i2", "nada", "r1", "press"));
    assertThat(ValidadorRespaldo.problemas(d)).containsExactly("Hay ejercicios de rutina en días que no existen.");
  }

  @Test
  void ejercicioDeRutinaConOtraRutinaQueLaDeSuDia() {
    var d = valido();
    d.rutinas().add(rutina("r2", false));
    d.ejerciciosEnRutina().add(item("i2", "d1", "r2", "press"));
    assertThat(ValidadorRespaldo.problemas(d))
        .containsExactly("Hay ejercicios de rutina que no coinciden con la rutina de su día.");
  }

  @Test
  void ejercicioDeRutinaQueNoEstaEnLaLista() {
    var d = valido();
    d.ejerciciosEnRutina().add(item("i2", "d1", "r1", "nada"));
    assertThat(ValidadorRespaldo.problemas(d))
        .containsExactly("Hay ejercicios de rutina que no están en la lista de ejercicios.");
  }

  @Test
  void diaDeUnaRutinaQueNoExiste() {
    var d = valido();
    d.dias().add(dia("d2", "nada", 1));
    assertThat(ValidadorRespaldo.problemas(d)).containsExactly("Hay días de rutina de rutinas que no existen.");
  }

  @Test
  void elMismoDiaDosVecesEnUnaRutina() {
    var d = valido();
    d.dias().add(dia("d2", "r1", 0));
    assertThat(ValidadorRespaldo.problemas(d)).containsExactly("Hay una rutina con el mismo día dos veces.");
  }

  @Test
  void ningunaODosRutinasActivas() {
    var d = valido();
    d.rutinas().add(rutina("r2", true));
    assertThat(ValidadorRespaldo.problemas(d)).containsExactly("Tiene que haber exactamente una rutina activa.");

    var sinActiva = valido();
    sinActiva.rutinas().set(0, rutina("r1", false));
    assertThat(ValidadorRespaldo.problemas(sinActiva))
        .containsExactly("Tiene que haber exactamente una rutina activa.");
  }

  @Test
  void informaTodosLosProblemasEnOrden() {
    var d = valido();
    d.series().add(serie("x2", "nada", "nada"));
    assertThat(ValidadorRespaldo.problemas(d))
        .containsExactly("Hay series de sesiones que no existen.", "Hay series de ejercicios que no existen.");
    assertThat(ValidadorRespaldo.tamanios(d)).containsEntry("series", 2);
  }
}
