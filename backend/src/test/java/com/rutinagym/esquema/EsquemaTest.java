package com.rutinagym.esquema;

import static com.rutinagym.Fijos.AHORA;
import static com.rutinagym.Fijos.OTRO_USUARIO;
import static com.rutinagym.Fijos.USUARIO;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.rutinagym.PostgresDePrueba;
import com.rutinagym.ejercicios.domain.Ejercicio;
import com.rutinagym.ejercicios.domain.EjercicioRepository;
import com.rutinagym.rutinas.domain.DiaRutina;
import com.rutinagym.rutinas.domain.DiaRutinaRepository;
import com.rutinagym.rutinas.domain.EjercicioEnRutina;
import com.rutinagym.rutinas.domain.EjercicioEnRutinaRepository;
import com.rutinagym.rutinas.domain.Rutina;
import com.rutinagym.rutinas.domain.RutinaRepository;
import com.rutinagym.sesiones.domain.Serie;
import com.rutinagym.sesiones.domain.SerieRepository;
import com.rutinagym.sesiones.domain.Sesion;
import com.rutinagym.sesiones.domain.SesionRepository;
import com.rutinagym.usuarios.domain.Usuario;
import com.rutinagym.usuarios.domain.UsuarioRepository;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;

/**
 * El esquema de Flyway contra un Postgres de verdad: las restricciones frenan
 * lo que se escape de la validación de la API, justo en el borde.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(PostgresDePrueba.class)
class EsquemaTest {

  private static final LocalDate DIA = LocalDate.of(2026, 12, 4);

  @Autowired UsuarioRepository usuarios;
  @Autowired EjercicioRepository ejercicios;
  @Autowired RutinaRepository rutinas;
  @Autowired DiaRutinaRepository dias;
  @Autowired EjercicioEnRutinaRepository items;
  @Autowired SesionRepository sesiones;
  @Autowired SerieRepository series;
  @Autowired EntityManager em;

  @BeforeEach
  void usuarios() {
    usuarios.save(new Usuario(USUARIO, "a@rutina.test", "A", AHORA));
    usuarios.save(new Usuario(OTRO_USUARIO, "b@rutina.test", "B", AHORA));
    guardar(ejercicios, new Ejercicio(USUARIO, "press", "Press plano"));
    guardar(rutinas, new Rutina(USUARIO, "r1", "Push Pull", true, 1L));
    guardar(dias, new DiaRutina(USUARIO, "d1", "r1", 0, "entrenamiento", "Pecho"));
    guardar(sesiones, sesion("s1"));
    em.flush();
  }

  private static <T extends com.rutinagym.comun.EntidadDelUsuario> T guardar(
      org.springframework.data.repository.CrudRepository<T, ?> repo, T entidad) {
    entidad.tocar(AHORA);
    return repo.save(entidad);
  }

  private static Sesion sesion(String id) {
    return new Sesion(USUARIO, id).cambiar(DIA, 0, "Pecho", "rutina-borrada", 3, Map.of(), List.of(), 1L);
  }

  private static Serie serie(String id, String peso, int reps) {
    return new Serie(USUARIO, id).cambiar("s1", "press", 1, new BigDecimal(peso), reps, DIA, 1L);
  }

  private static EjercicioEnRutina item(String id, int series, String reps) {
    return new EjercicioEnRutina(USUARIO, id, "d1", "r1", "press").cambiar("d1", "r1", "press", 0, series, reps, "");
  }

  private void rechaza(Runnable guardado) {
    assertThatThrownBy(() -> {
          guardado.run();
          em.flush();
        })
        .isInstanceOfAny(DataIntegrityViolationException.class, org.hibernate.exception.ConstraintViolationException.class,
            jakarta.persistence.PersistenceException.class);
  }

  @ParameterizedTest
  @CsvSource({"0, 1", "999, 999", "998.99, 1", "0.25, 8"})
  void pesoYRepsEnElBordeEntran(String peso, int reps) {
    guardar(series, serie("x", peso, reps));
    em.flush();
  }

  @ParameterizedTest
  @CsvSource({"-0.01, 8", "1000, 8", "10, 0", "10, 1000"})
  void pesoYRepsFueraDelBordeNo(String peso, int reps) {
    rechaza(() -> guardar(series, serie("x", peso, reps)));
  }

  @Test
  void seriesDeLaRutinaDeUnoADiez() {
    guardar(items, item("i1", 1, "8"));
    guardar(items, item("i2", 10, "x".repeat(15)));
    em.flush();
    rechaza(() -> guardar(items, item("i3", 11, "8")));
  }

  @Test
  void ningunaSerieDeRutinaConCero() {
    rechaza(() -> guardar(items, item("i3", 0, "8")));
  }

  @Test
  void repsDeLaRutinaNoPuedenSerSoloEspacios() {
    rechaza(() -> guardar(items, item("i3", 3, "   ")));
  }

  @Test
  void nombreDeSesentaCaracteresEntraYDeSesentaYUnoNo() {
    guardar(ejercicios, new Ejercicio(USUARIO, "largo", "a".repeat(60)));
    em.flush();
    rechaza(() -> guardar(ejercicios, new Ejercicio(USUARIO, "muy_largo", "a".repeat(61))));
  }

  @Test
  void sesentaEmojisEntranEnLaBase() {
    // varchar(60) cuenta caracteres, no bytes ni unidades UTF-16.
    guardar(ejercicios, new Ejercicio(USUARIO, "emoji", "💪".repeat(60)));
    em.flush();
    em.clear();
    assertThat(ejercicios.buscar(USUARIO, "emoji")).get().extracting(Ejercicio::getNombre).isEqualTo("💪".repeat(60));
  }

  @Test
  void idsConCaracteresRarosNo() {
    rechaza(() -> guardar(ejercicios, new Ejercicio(USUARIO, "con espacio", "X")));
  }

  @Test
  void diaDeLaSemanaDeCeroASeis() {
    rechaza(() -> guardar(dias, new DiaRutina(USUARIO, "d7", "r1", 7, "descanso", "Descanso")));
  }

  @Test
  void tipoDeDiaSoloEntrenamientoODescanso() {
    rechaza(() -> guardar(dias, new DiaRutina(USUARIO, "d2", "r1", 1, "cardio", "X")));
  }

  @Test
  void animoDeUnoACinco() {
    rechaza(() -> guardar(sesiones,
        new Sesion(USUARIO, "s6").cambiar(DIA, 0, "Pecho", null, 6, Map.of(), List.of(), 1L)));
  }

  @Test
  void unaSolaRutinaActivaPorUsuario() {
    rechaza(() -> guardar(rutinas, new Rutina(USUARIO, "r2", "Otra", true, 2L)));
  }

  @Test
  void laActivaBorradaNoCuenta() {
    var r1 = rutinas.buscar(USUARIO, "r1").orElseThrow();
    r1.borrar(AHORA);
    em.flush();
    guardar(rutinas, new Rutina(USUARIO, "r2", "Otra", true, 2L));
    em.flush();
  }

  @Test
  void elMismoDiaDosVecesEnUnaRutinaNo() {
    rechaza(() -> guardar(dias, new DiaRutina(USUARIO, "d2", "r1", 0, "descanso", "Descanso")));
  }

  @Test
  void unaSerieDeUnaSesionQueNoExisteNo() {
    rechaza(() -> guardar(series,
        new Serie(USUARIO, "x").cambiar("nada", "press", 1, BigDecimal.TEN, 8, DIA, 1L)));
  }

  @Test
  void unEjercicioDeRutinaDeUnEjercicioQueNoExisteNo() {
    rechaza(() -> guardar(items,
        new EjercicioEnRutina(USUARIO, "i9", "d1", "r1", "nada").cambiar("d1", "r1", "nada", 0, 3, "8", "")));
  }

  @Test
  void noSePuedeReferenciarAlgoDeOtroUsuario() {
    // El ejercicio "press" es de USUARIO: OTRO_USUARIO no puede usarlo aunque sepa el id.
    guardar(sesiones, new Sesion(OTRO_USUARIO, "s1").cambiar(DIA, 0, "Pecho", null, null, Map.of(), List.of(), 1L));
    em.flush();
    rechaza(() -> guardar(series,
        new Serie(OTRO_USUARIO, "x").cambiar("s1", "press", 1, BigDecimal.TEN, 8, DIA, 1L)));
  }

  @Test
  void dosUsuariosPuedenUsarElMismoIdSinVerseEntreSi() {
    guardar(ejercicios, new Ejercicio(OTRO_USUARIO, "press", "Press del otro"));
    em.flush();
    em.clear();

    assertThat(ejercicios.vivas(USUARIO, Sort.by("nombre"))).extracting(Ejercicio::getNombre)
        .containsExactly("Press plano");
    assertThat(ejercicios.vivas(OTRO_USUARIO, Sort.by("nombre"))).extracting(Ejercicio::getNombre)
        .containsExactly("Press del otro");
    assertThat(ejercicios.buscar(OTRO_USUARIO, "press")).get().extracting(Ejercicio::getNombre)
        .isEqualTo("Press del otro");
  }

  @Test
  void loBorradoNoSeListaPeroSigueEnLaBase() {
    ejercicios.buscar(USUARIO, "press").orElseThrow().borrar(AHORA);
    em.flush();
    em.clear();

    assertThat(ejercicios.vivas(USUARIO, Sort.by("nombre"))).isEmpty();
    assertThat(ejercicios.buscarViva(USUARIO, "press")).isEmpty();
    assertThat(ejercicios.buscar(USUARIO, "press")).get().extracting(Ejercicio::borrada).isEqualTo(true);
  }

  @Test
  void cadaCambioAvanzaElCursorDeSincronizacion() {
    long antes = changeSeq("press");
    ejercicios.buscar(USUARIO, "press").orElseThrow().renombrar("Press banca");
    em.flush();
    assertThat(changeSeq("press")).isGreaterThan(antes);
  }

  @Test
  void borrarTodasEsLogicoYSoloDelUsuario() {
    guardar(ejercicios, new Ejercicio(OTRO_USUARIO, "remo", "Remo"));
    em.flush();
    ejercicios.borrarTodas(USUARIO, AHORA);

    assertThat(ejercicios.vivas(USUARIO, Sort.by("id"))).isEmpty();
    assertThat(ejercicios.buscar(USUARIO, "press")).isPresent();
    assertThat(ejercicios.vivas(OTRO_USUARIO, Sort.by("id"))).hasSize(1);
  }

  @Test
  void loQueCambioDesdeUnCursorEsSoloDelUsuarioEIncluyeBorrados() {
    long cursor = changeSeq("press");
    guardar(ejercicios, new Ejercicio(OTRO_USUARIO, "remo", "Remo"));
    guardar(ejercicios, new Ejercicio(USUARIO, "remo", "Remo"));
    ejercicios.buscar(USUARIO, "press").orElseThrow().borrar(AHORA);
    em.flush();
    em.clear();

    var cambiadas = ejercicios.cambiadasDesde(USUARIO, cursor);
    assertThat(cambiadas).extracting(Ejercicio::getId).containsExactly("remo", "press"); // en el orden del cursor
    assertThat(cambiadas.get(1).borrada()).isTrue();
    assertThat(cambiadas.get(1).getChangeSeq()).isGreaterThan(cambiadas.get(0).getChangeSeq());
    assertThat(ejercicios.cambiadasDesde(USUARIO, cambiadas.get(1).getChangeSeq())).isEmpty();
  }

  @Test
  void tecnicaYCompletadosIdaYVuelta() {
    guardar(sesiones, new Sesion(USUARIO, "s2")
        .cambiar(DIA, 1, "Espalda 💪", null, null, Map.of("press", "bien", "remo", "dudosa"), List.of("press", "remo"), 7L));
    em.flush();
    em.clear();

    var s = sesiones.buscar(USUARIO, "s2").orElseThrow();
    assertThat(s.getTecnica()).containsExactlyInAnyOrderEntriesOf(Map.of("press", "bien", "remo", "dudosa"));
    assertThat(s.getCompletados()).containsExactly("press", "remo");
    assertThat(s.getRutina()).isEqualTo("Espalda 💪");
  }

  @Test
  void unaSesionPuedeApuntarAUnaRutinaQueYaNoExiste() {
    assertThat(sesiones.buscar(USUARIO, "s1")).get().extracting(Sesion::getRutinaId).isEqualTo("rutina-borrada");
  }

  @Test
  void elPesoVuelveConSusDecimales() {
    guardar(series, serie("x", "62.5", 8));
    em.flush();
    em.clear();
    assertThat(series.buscar(USUARIO, "x").orElseThrow().getPeso()).isEqualByComparingTo("62.50");
  }

  @Test
  void historialYSesionesPorFecha() {
    guardar(series, serie("x", "60", 8));
    guardar(series, serie("y", "62.5", 6));
    em.flush();
    assertThat(series.tieneHistorial(USUARIO, "press")).isTrue();
    assertThat(series.historial(USUARIO, "press")).hasSize(2);
    assertThat(sesiones.entre(USUARIO, DIA, DIA)).hasSize(1);
    assertThat(sesiones.entre(USUARIO, DIA.plusDays(1), DIA.plusDays(9))).isEmpty();
    assertThat(series.tieneHistorial(OTRO_USUARIO, "press")).isFalse();
  }

  private long changeSeq(String id) {
    return ((Number) em.createNativeQuery("select change_seq from ejercicios where usuario_id = ?1 and id = ?2")
            .setParameter(1, USUARIO)
            .setParameter(2, id)
            .getSingleResult())
        .longValue();
  }

}
