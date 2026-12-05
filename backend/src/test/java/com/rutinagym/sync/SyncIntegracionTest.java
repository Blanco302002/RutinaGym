package com.rutinagym.sync;

import static org.assertj.core.api.Assertions.assertThat;

import com.rutinagym.PostgresDePrueba;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** POST /api/v1/sync contra Postgres: lo que hacen dos teléfonos del mismo usuario. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
@Import(PostgresDePrueba.class)
class SyncIntegracionTest {

  @Autowired MockMvcTester mvc;
  @Autowired JdbcTemplate jdbc;
  @Autowired ObjectMapper json;

  @BeforeEach
  void limpiar() {
    jdbc.execute("truncate series, sesiones, ejercicios_en_rutina, dias_rutina, rutinas, ejercicios");
  }

  // --- armado de pedidos

  private static String ejercicio(String id, String nombre, long cuando) {
    return guardado("ejercicios", id, cuando, "{\"id\":\"" + id + "\",\"nombre\":\"" + nombre + "\"}");
  }

  private static String rutina(String id, boolean activa, long cuando) {
    return guardado("rutinas", id, cuando,
        "{\"id\":\"" + id + "\",\"nombre\":\"Rutina " + id + "\",\"activa\":" + activa + ",\"creada\":1}");
  }

  private static String sesion(String id, long cuando) {
    return guardado("sesiones", id, cuando,
        "{\"id\":\"" + id + "\",\"fecha\":\"2026-12-05\",\"dia\":4,\"rutina\":\"Pecho\",\"rutinaId\":\"rutina-borrada\","
            + "\"tecnica\":{\"press\":\"bien\"},\"completados\":[\"press\"],\"creada\":1}");
  }

  private static String serie(String id, String sesionId, String peso, long cuando) {
    return guardado("series", id, cuando,
        "{\"id\":\"" + id + "\",\"sesionId\":\"" + sesionId + "\",\"ejercicioId\":\"press\",\"numero\":1,"
            + "\"peso\":" + peso + ",\"reps\":8,\"fecha\":\"2026-12-05\",\"creada\":1}");
  }

  private static String guardado(String tipo, String id, long cuando, String datos) {
    return "{\"tipo\":\"" + tipo + "\",\"id\":\"" + id + "\",\"borrado\":false,\"actualizado\":" + cuando
        + ",\"datos\":" + datos + "}";
  }

  private static String borrado(String tipo, String id, long cuando) {
    return "{\"tipo\":\"" + tipo + "\",\"id\":\"" + id + "\",\"borrado\":true,\"actualizado\":" + cuando + "}";
  }

  private JsonNode sync(Long desde, String... cambios) {
    var cuerpo = "{\"desde\":" + desde + ",\"cambios\":[" + String.join(",", cambios) + "]}";
    var respuesta = mvc.post().uri("/api/v1/sync").contentType(MediaType.APPLICATION_JSON).content(cuerpo).exchange();
    assertThat(respuesta).hasStatusOk();
    return json.readTree(respuesta.getResponse().getContentAsByteArray());
  }

  private static List<String> ids(JsonNode respuesta) {
    var ids = new ArrayList<String>();
    respuesta.get("cambios").forEach(c -> ids.add(c.get("tipo").asString() + ":" + c.get("id").asString()));
    return ids;
  }

  // --- casos

  @Test
  void laPrimeraVezConElServidorVacioLoDice() {
    var r = sync(null);
    assertThat(r.get("servidorVacio").asBoolean()).isTrue();
    assertThat(r.get("cambios")).isEmpty();
    assertThat(r.get("hasta").asLong()).isZero();
  }

  @Test
  void loQueSubeUnTelefonoLoBajaElOtro() {
    var a = sync(null);
    var b = sync(null);

    var subida = sync(a.get("hasta").asLong(), ejercicio("press", "Press plano 💪", 1000), rutina("r1", true, 1000));
    assertThat(subida.get("rechazados")).isEmpty();
    assertThat(ids(subida)).containsExactly("ejercicios:press", "rutinas:r1"); // el eco, en orden de claves

    var bajada = sync(b.get("hasta").asLong());
    assertThat(ids(bajada)).containsExactly("ejercicios:press", "rutinas:r1");
    assertThat(bajada.get("cambios").get(0).get("datos").get("nombre").asString()).isEqualTo("Press plano 💪");

    // Con el cursor nuevo no vuelve nada.
    assertThat(sync(bajada.get("hasta").asLong()).get("cambios")).isEmpty();
  }

  @Test
  void laPrimeraVezConDatosBajaSoloLoVivoYNoEstaVacio() {
    sync(0L, ejercicio("press", "Press", 1000), ejercicio("remo", "Remo", 1000));
    sync(0L, borrado("ejercicios", "remo", 2000));

    var r = sync(null);
    assertThat(r.get("servidorVacio").asBoolean()).isFalse();
    assertThat(ids(r)).containsExactly("ejercicios:press");
  }

  @Test
  void ganaLaUltimaEscritura() {
    sync(0L, ejercicio("press", "Nuevo", 2000));

    var r = sync(0L, ejercicio("press", "Viejo", 1000));

    var rechazo = r.get("rechazados").get(0);
    assertThat(rechazo.get("motivo").asString()).contains("más nuevo");
    assertThat(rechazo.get("actual").get("nombre").asString()).isEqualTo("Nuevo");
    assertThat(jdbc.queryForObject("select nombre from ejercicios where id = 'press'", String.class)).isEqualTo("Nuevo");
  }

  @Test
  void repetirLaMismaSubidaNoCambiaNada() {
    var primera = sync(0L, ejercicio("press", "Press", 1000));
    var segunda = sync(primera.get("hasta").asLong(), ejercicio("press", "Press", 1000));
    assertThat(segunda.get("rechazados")).isEmpty();
    assertThat(jdbc.queryForObject("select count(*) from ejercicios", Integer.class)).isEqualTo(1);
  }

  @Test
  void losBorradosViajanYSePuedenDeshacerConAlgoMasNuevo() {
    var antes = sync(0L, ejercicio("press", "Press", 1000));
    var borrar = sync(antes.get("hasta").asLong(), borrado("ejercicios", "press", 2000));
    var cambio = borrar.get("cambios").get(0);
    assertThat(cambio.get("borrado").asBoolean()).isTrue();
    assertThat(cambio.has("datos")).isFalse();
    assertThat(jdbc.queryForObject("select deleted_at is not null from ejercicios", Boolean.class)).isTrue();

    // Un borrado viejo no pisa, y un guardado más nuevo lo revive.
    sync(0L, ejercicio("press", "Press otra vez", 3000));
    assertThat(jdbc.queryForObject("select deleted_at is null from ejercicios", Boolean.class)).isTrue();
  }

  @Test
  void unCambioQueRompeUnaReferenciaSeRechazaSinFrenarAlResto() {
    var r = sync(0L, serie("x1", "no-existe", "60", 1000), ejercicio("press", "Press", 1000));

    assertThat(ids(r)).containsExactly("ejercicios:press");
    var rechazo = r.get("rechazados").get(0);
    assertThat(rechazo.get("id").asString()).isEqualTo("x1");
    assertThat(rechazo.has("actual")).isFalse(); // en el servidor no existe: el teléfono la borra
  }

  @Test
  void datosFueraDeLosLimitesSeRechazanConElEstadoDelServidor() {
    sync(0L, ejercicio("press", "Press", 1000), sesion("s1", 1000), serie("x1", "s1", "60", 1000));

    var r = sync(0L, serie("x1", "s1", "1000", 2000));

    var rechazo = r.get("rechazados").get(0);
    assertThat(rechazo.get("motivo").asString()).startsWith("peso");
    assertThat(rechazo.get("actual").get("peso").asInt()).isEqualTo(60);
  }

  @Test
  void datosQueFaltanONoCoincidenSeRechazan() {
    var sinDatos = "{\"tipo\":\"ejercicios\",\"id\":\"a\",\"borrado\":false,\"actualizado\":1}";
    var otroId = guardado("ejercicios", "a", 1, "{\"id\":\"b\",\"nombre\":\"X\"}");
    var roto = guardado("ejercicios", "a", 1, "{\"id\":\"a\",\"nombre\":[1,2]}");

    var r = sync(0L, sinDatos, otroId, roto);

    var motivos = new ArrayList<String>();
    r.get("rechazados").forEach(x -> motivos.add(x.get("motivo").asString()));
    assertThat(motivos).containsExactly(
        "Faltan los datos.", "El id de los datos no coincide con el del cambio.", "Los datos no tienen el formato esperado.");
  }

  @Test
  void cambiarDeRutinaActivaEnUnaSolaSubida() {
    sync(0L, rutina("r1", true, 1000));

    // Llega primero la que se activa: el servidor apaga antes la otra.
    var r = sync(0L, rutina("r2", true, 2000), rutina("r1", false, 2000));

    assertThat(r.get("rechazados")).isEmpty();
    assertThat(jdbc.queryForList("select id from rutinas where activa", String.class)).containsExactly("r2");
  }

  @Test
  void sesionesConTecnicaYCompletadosIdaYVuelta() {
    var r = sync(0L, sesion("s1", 1000));
    var datos = r.get("cambios").get(0).get("datos");
    assertThat(datos.get("tecnica").get("press").asString()).isEqualTo("bien");
    assertThat(datos.get("completados").get(0).asString()).isEqualTo("press");
    assertThat(datos.get("rutinaId").asString()).isEqualTo("rutina-borrada");
  }

  @Test
  void unPedidoMalArmadoEs400() {
    var tipoInventado = "{\"desde\":0,\"cambios\":[{\"tipo\":\"usuarios\",\"id\":\"a\",\"borrado\":true,\"actualizado\":1}]}";
    assertThat(mvc.post().uri("/api/v1/sync").contentType(MediaType.APPLICATION_JSON).content(tipoInventado))
        .hasStatus(HttpStatus.BAD_REQUEST);

    var demasiados = new ArrayList<String>();
    for (int i = 0; i < 501; i++) demasiados.add(borrado("ejercicios", "e" + i, 1));
    var cuerpo = "{\"desde\":0,\"cambios\":[" + String.join(",", demasiados) + "]}";
    assertThat(mvc.post().uri("/api/v1/sync").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
        .hasStatus(HttpStatus.BAD_REQUEST);
  }
}
