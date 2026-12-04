package com.rutinagym.integracion;

import static org.assertj.core.api.Assertions.assertThat;

import com.rutinagym.PostgresDePrueba;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** La API entera contra Postgres, con el usuario de desarrollo del perfil local. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
@Import(PostgresDePrueba.class)
class ApiIntegracionTest {

  @Autowired MockMvcTester mvc;
  @Autowired JdbcTemplate jdbc;

  /** No es @Transactional: cada pedido confirma su transacción, como en producción. */
  @BeforeEach
  void limpiar() {
    jdbc.execute("truncate series, sesiones, ejercicios_en_rutina, dias_rutina, rutinas, ejercicios");
  }

  private MockMvcTester.MockMvcRequestBuilder put(String url, String json) {
    return mvc.put().uri(url).contentType(MediaType.APPLICATION_JSON).content(json);
  }

  private static String recurso(String nombre) throws IOException {
    return new ClassPathResource(nombre).getContentAsString(StandardCharsets.UTF_8);
  }

  @Test
  void unaSemanaDeEntrenamientoDePuntaAPunta() {
    assertThat(put("/api/v1/ejercicios/press", "{\"nombre\":\"Press plano\"}")).hasStatusOk();
    assertThat(put("/api/v1/rutinas/r1", "{\"nombre\":\"Push Pull\"}"))
        .hasStatusOk().bodyJson().extractingPath("$.activa").isEqualTo(true);
    assertThat(put("/api/v1/rutinas/r1/dias/r1_0", "{\"dia\":0,\"tipo\":\"entrenamiento\",\"nombre\":\"Pecho\"}"))
        .hasStatusOk();
    assertThat(put("/api/v1/rutinas/items/r1_0_0",
            "{\"diaId\":\"r1_0\",\"ejercicioId\":\"press\",\"orden\":0,\"series\":4,\"reps\":\"6-10\"}"))
        .hasStatusOk().bodyJson().extractingPath("$.rutinaId").isEqualTo("r1");

    assertThat(mvc.get().uri("/api/v1/rutinas/r1"))
        .hasStatusOk().bodyJson().extractingPath("$.dias[0].ejercicios[0].ejercicioId").isEqualTo("press");

    assertThat(put("/api/v1/sesiones/s1",
            "{\"fecha\":\"2026-12-04\",\"dia\":4,\"rutina\":\"Pecho\",\"rutinaId\":\"r1\","
                + "\"tecnica\":{\"press\":\"bien\"},\"completados\":[\"press\"]}"))
        .hasStatusOk().bodyJson().extractingPath("$.tecnica.press").isEqualTo("bien");
    assertThat(put("/api/v1/series/x1",
            "{\"sesionId\":\"s1\",\"ejercicioId\":\"press\",\"numero\":1,\"peso\":62.5,\"reps\":8}"))
        .hasStatusOk().bodyJson().extractingPath("$.fecha").isEqualTo("2026-12-04");

    assertThat(mvc.get().uri("/api/v1/ejercicios/press/series"))
        .hasStatusOk().bodyJson().extractingPath("$[0].peso").isEqualTo(62.5);

    // Con historial, borrar el ejercicio lo saca de la rutina pero lo conserva.
    assertThat(mvc.delete().uri("/api/v1/ejercicios/press"))
        .hasStatusOk().bodyJson().extractingPath("$.resultado").isEqualTo("CONSERVADO");
    assertThat(mvc.get().uri("/api/v1/rutinas/r1"))
        .hasStatusOk().bodyJson().extractingPath("$.dias[0].ejercicios.length()").isEqualTo(0);
  }

  @Test
  void repetirElMismoPutNoDuplica() {
    for (int i = 0; i < 3; i++) {
      assertThat(put("/api/v1/ejercicios/press", "{\"nombre\":\"Press plano\"}")).hasStatusOk();
    }
    assertThat(mvc.get().uri("/api/v1/ejercicios")).hasStatusOk().bodyJson().extractingPath("$.length()").isEqualTo(1);
  }

  @Test
  void laUnicaRutinaNoSeBorra() {
    assertThat(put("/api/v1/rutinas/r1", "{\"nombre\":\"Única\"}")).hasStatusOk();
    assertThat(mvc.delete().uri("/api/v1/rutinas/r1")).hasStatus(HttpStatus.CONFLICT);
  }

  @Test
  void activarOtraRutinaApagaLaAnterior() {
    assertThat(put("/api/v1/rutinas/r1", "{\"nombre\":\"Una\"}")).hasStatusOk();
    assertThat(put("/api/v1/rutinas/r2", "{\"nombre\":\"Otra\"}"))
        .hasStatusOk().bodyJson().extractingPath("$.activa").isEqualTo(false);
    assertThat(mvc.post().uri("/api/v1/rutinas/r2/activar")).hasStatusOk();
    assertThat(mvc.get().uri("/api/v1/rutinas"))
        .hasStatusOk().bodyJson().extractingPath("$[?(@.activa == true)].id").asArray().containsExactly("r2");
    // Ahora r1 se puede borrar.
    assertThat(mvc.delete().uri("/api/v1/rutinas/r1")).hasStatus(HttpStatus.NO_CONTENT);
  }

  @Test
  void unaSerieQueApuntaAUnEjercicioInexistenteEs404() {
    assertThat(put("/api/v1/sesiones/s1", "{\"fecha\":\"2026-12-04\",\"dia\":4,\"rutina\":\"Pecho\"}")).hasStatusOk();
    assertThat(put("/api/v1/series/x1",
            "{\"sesionId\":\"s1\",\"ejercicioId\":\"nada\",\"numero\":1,\"peso\":10,\"reps\":8}"))
        .hasStatus(HttpStatus.CONFLICT);
  }

  @Test
  void unRespaldoDeLaAppVuelveASalirIgual() throws IOException {
    var original = recurso("respaldo-app.json");

    assertThat(mvc.post().uri("/api/v1/respaldo").contentType(MediaType.APPLICATION_JSON).content(original))
        .hasStatus(HttpStatus.NO_CONTENT);

    // Mismos datos (las preferencias del teléfono y la fecha de exportación no viajan).
    var sinPreferencias = original
        .replaceAll(",\\s*\"preferencias\": \\{[^}]*\\}", "")
        .replace("\"exportado\": \"2026-12-03T21:15:00.000Z\",", "");
    assertThat(mvc.get().uri("/api/v1/respaldo"))
        .hasStatusOk()
        .bodyJson()
        .isLenientlyEqualTo(sinPreferencias);
  }

  @Test
  void importarDosVecesReemplazaSinDuplicar() throws IOException {
    var original = recurso("respaldo-app.json");
    for (int i = 0; i < 2; i++) {
      assertThat(mvc.post().uri("/api/v1/respaldo").contentType(MediaType.APPLICATION_JSON).content(original))
          .hasStatus(HttpStatus.NO_CONTENT);
    }
    assertThat(mvc.get().uri("/api/v1/respaldo")).hasStatusOk().bodyJson().extractingPath("$.series.length()").isEqualTo(2);
  }

  @Test
  void unRespaldoRotoNoTocaNada() throws IOException {
    assertThat(put("/api/v1/ejercicios/propio", "{\"nombre\":\"Lo que ya tenía\"}")).hasStatusOk();
    var roto = recurso("respaldo-app.json").replace("\"ejercicioId\": \"remo\",\n      \"numero\"", "\"ejercicioId\": \"nada\",\n      \"numero\"");
    assertThat(roto).contains("\"nada\"");

    assertThat(mvc.post().uri("/api/v1/respaldo").contentType(MediaType.APPLICATION_JSON).content(roto))
        .hasStatus(HttpStatus.BAD_REQUEST)
        .bodyJson()
        .extractingPath("$.detail")
        .asString()
        .contains("ejercicios que no existen");
    assertThat(mvc.get().uri("/api/v1/ejercicios"))
        .hasStatusOk().bodyJson().extractingPath("$[0].id").isEqualTo("propio");
  }

  @Test
  void saludParaRender() {
    assertThat(mvc.get().uri("/actuator/health")).hasStatusOk().bodyJson().extractingPath("$.status").isEqualTo("UP");
  }
}
