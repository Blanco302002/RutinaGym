package com.rutinagym.web;

import static com.rutinagym.Fijos.AHORA;
import static com.rutinagym.Fijos.RELOJ;
import static com.rutinagym.Fijos.USUARIO;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.rutinagym.comun.ConflictoException;
import com.rutinagym.comun.NoEncontradoException;
import com.rutinagym.ejercicios.api.EjercicioController;
import com.rutinagym.ejercicios.application.EjercicioService;
import com.rutinagym.ejercicios.application.Eliminacion;
import com.rutinagym.ejercicios.domain.Ejercicio;
import com.rutinagym.respaldo.api.RespaldoController;
import com.rutinagym.respaldo.application.RespaldoService;
import com.rutinagym.rutinas.api.RutinaController;
import com.rutinagym.rutinas.application.RutinaService;
import com.rutinagym.sesiones.api.SesionController;
import com.rutinagym.sesiones.application.SesionService;
import com.rutinagym.sesiones.domain.Serie;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** La capa HTTP sola: códigos, forma de los errores y validación, con los services simulados. */
@WebMvcTest({EjercicioController.class, RutinaController.class, SesionController.class, RespaldoController.class})
@Import(ApiWebTest.Reloj.class)
class ApiWebTest {

  @TestConfiguration
  static class Reloj {
    @Bean
    Clock reloj() {
      return RELOJ;
    }
  }

  @Autowired MockMvcTester mvc;
  @MockitoBean EjercicioService ejercicios;
  @MockitoBean RutinaService rutinas;
  @MockitoBean SesionService sesiones;
  @MockitoBean RespaldoService respaldo;

  private MockMvcTester.MockMvcRequestBuilder put(String url, String json) {
    return mvc.put().uri(url).contentType(MediaType.APPLICATION_JSON).content(json);
  }

  @Test
  void guardarUnEjercicioDevuelveLoGuardado() {
    when(ejercicios.guardar(eq("press_plano"), any())).thenReturn(new Ejercicio(USUARIO, "press_plano", "Press plano"));

    assertThat(put("/api/v1/ejercicios/press_plano", "{\"nombre\":\"Press plano\"}"))
        .hasStatusOk()
        .bodyJson()
        .isLenientlyEqualTo("{\"id\":\"press_plano\",\"nombre\":\"Press plano\"}");
  }

  @Test
  void nombreVacioEs400ConElCampo() {
    assertThat(put("/api/v1/ejercicios/press_plano", "{\"nombre\":\"   \"}"))
        .hasStatus(HttpStatus.BAD_REQUEST)
        .bodyJson()
        .satisfies(json -> {
          assertThat(json).extractingPath("$.title").isEqualTo("Datos inválidos");
          assertThat(json).extractingPath("$.errores.nombre").isNotNull();
        });
    verifyNoInteractions(ejercicios);
  }

  @Test
  void sesentaEmojisEntranYSesentaYUnoNo() {
    when(ejercicios.guardar(any(), any())).thenReturn(new Ejercicio(USUARIO, "e", "x"));
    assertThat(put("/api/v1/ejercicios/e", "{\"nombre\":\"" + "💪".repeat(60) + "\"}")).hasStatusOk();
    assertThat(put("/api/v1/ejercicios/e", "{\"nombre\":\"" + "💪".repeat(61) + "\"}"))
        .hasStatus(HttpStatus.BAD_REQUEST);
  }

  @Test
  void unIdConCaracteresRarosEs400() {
    assertThat(put("/api/v1/ejercicios/con espacio", "{\"nombre\":\"X\"}"))
        .hasStatus(HttpStatus.BAD_REQUEST)
        .bodyJson()
        .extractingPath("$.errores.id")
        .isEqualTo("Tiene un formato inválido.");
    verifyNoInteractions(ejercicios);
  }

  @Test
  void jsonRotoEs400() {
    assertThat(put("/api/v1/ejercicios/x", "{\"nombre\":")).hasStatus(HttpStatus.BAD_REQUEST);
  }

  @Test
  void loQueNoExisteEs404ConProblemDetail() {
    when(ejercicios.eliminar("nada")).thenThrow(new NoEncontradoException("un ejercicio", "nada"));

    assertThat(mvc.delete().uri("/api/v1/ejercicios/nada"))
        .hasStatus(HttpStatus.NOT_FOUND)
        .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
        .bodyJson()
        .extractingPath("$.detail")
        .isEqualTo("No existe un ejercicio con id «nada».");
  }

  @Test
  void eliminarUnEjercicioDiceSiSeConservo() {
    when(ejercicios.eliminar("press")).thenReturn(Eliminacion.CONSERVADO);
    assertThat(mvc.delete().uri("/api/v1/ejercicios/press"))
        .hasStatusOk()
        .bodyJson()
        .extractingPath("$.resultado")
        .isEqualTo("CONSERVADO");
  }

  @Test
  void unaReglaDeNegocioEs409() {
    when(rutinas.completa("r1")).thenReturn(null);
    org.mockito.Mockito.doThrow(new ConflictoException("No se puede eliminar la única rutina."))
        .when(rutinas).eliminar("r1");

    assertThat(mvc.delete().uri("/api/v1/rutinas/r1"))
        .hasStatus(HttpStatus.CONFLICT)
        .bodyJson()
        .extractingPath("$.detail")
        .isEqualTo("No se puede eliminar la única rutina.");
  }

  @Test
  void eliminarUnaRutinaEs204() {
    assertThat(mvc.delete().uri("/api/v1/rutinas/r2")).hasStatus(HttpStatus.NO_CONTENT);
  }

  @Test
  void diaFueraDeRangoYTipoInventado() {
    assertThat(put("/api/v1/rutinas/r1/dias/d1", "{\"dia\":7,\"tipo\":\"cardio\",\"nombre\":\"X\"}"))
        .hasStatus(HttpStatus.BAD_REQUEST)
        .bodyJson()
        .satisfies(json -> {
          assertThat(json).extractingPath("$.errores.dia").isNotNull();
          assertThat(json).extractingPath("$.errores.tipo").isNotNull();
        });
  }

  @Test
  void pesoEnElBorde() {
    var serie = new Serie(USUARIO, "x").cambiar("s1", "press", 1, new BigDecimal("999.00"), 1, LocalDate.of(2026, 12, 4), 1L);
    serie.tocar(AHORA);
    when(sesiones.guardarSerie(eq("x"), any())).thenReturn(serie);

    assertThat(put("/api/v1/series/x", serie("999", 1))).hasStatusOk().bodyJson().extractingPath("$.peso").isEqualTo(999);
    assertThat(put("/api/v1/series/x", serie("999.01", 1))).hasStatus(HttpStatus.BAD_REQUEST);
    assertThat(put("/api/v1/series/x", serie("-0.01", 1))).hasStatus(HttpStatus.BAD_REQUEST);
    assertThat(put("/api/v1/series/x", serie("10.125", 1))).hasStatus(HttpStatus.BAD_REQUEST);
    assertThat(put("/api/v1/series/x", serie("10", 0))).hasStatus(HttpStatus.BAD_REQUEST);
    assertThat(put("/api/v1/series/x", serie("10", 1000))).hasStatus(HttpStatus.BAD_REQUEST);
  }

  private static String serie(String peso, int reps) {
    return "{\"sesionId\":\"s1\",\"ejercicioId\":\"press\",\"numero\":1,\"peso\":" + peso + ",\"reps\":" + reps + "}";
  }

  @Test
  void tecnicaInventadaEs400() {
    var json = "{\"fecha\":\"2026-12-04\",\"dia\":0,\"rutina\":\"Pecho\",\"tecnica\":{\"press\":\"excelente\"}}";
    assertThat(put("/api/v1/sesiones/s1", json)).hasStatus(HttpStatus.BAD_REQUEST);
  }

  @Test
  void fechaImposibleEs400() {
    var json = "{\"fecha\":\"2026-02-30\",\"dia\":0,\"rutina\":\"Pecho\"}";
    assertThat(put("/api/v1/sesiones/s1", json)).hasStatus(HttpStatus.BAD_REQUEST);
  }

  @Test
  void unRespaldoDeOtraAppEs400() {
    var json = "{\"app\":\"otra\",\"version\":2,\"ejercicios\":[],\"sesiones\":[],\"series\":[]}";
    assertThat(mvc.post().uri("/api/v1/respaldo").contentType(MediaType.APPLICATION_JSON).content(json))
        .hasStatus(HttpStatus.BAD_REQUEST);
    verifyNoInteractions(respaldo);
  }

  @Test
  void unRespaldoVersionUnoPideImportarloEnLaApp() {
    var json = "{\"app\":\"rutina-gym\",\"version\":1,\"ejercicios\":[],\"sesiones\":[],\"series\":[]}";
    assertThat(mvc.post().uri("/api/v1/respaldo").contentType(MediaType.APPLICATION_JSON).content(json))
        .hasStatus(HttpStatus.BAD_REQUEST)
        .bodyJson()
        .extractingPath("$.detail")
        .asString()
        .contains("versión 1");
  }

  @Test
  void listarEjercicios() {
    when(ejercicios.listar()).thenReturn(List.of(new Ejercicio(USUARIO, "a", "Á"), new Ejercicio(USUARIO, "b", "B")));
    assertThat(mvc.get().uri("/api/v1/ejercicios")).hasStatusOk().bodyJson().extractingPath("$.length()").isEqualTo(2);
  }
}
