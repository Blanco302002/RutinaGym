# Rutina API

API REST de Rutina: ejercicios, rutinas, sesiones y series por usuario. Java 25, Spring Boot 4.2, Postgres 17 y Flyway. Cómo está armada: [docs/arquitectura.md](../docs/arquitectura.md#backend).

## Qué hace falta

- **JDK 25 o más nuevo.** Si `java -version` muestra otro, apuntá `JAVA_HOME` a uno nuevo solo para esa terminal:
  ```powershell
  $env:JAVA_HOME = "C:\Program Files\Java\jdk-26.0.1"
  ```
- **Docker**, para el Postgres de desarrollo y para los tests (Testcontainers).
- Maven no: viene el wrapper (`mvnw`).

## Comandos

Desde `backend/`:

```bash
./mvnw verify          # compila, corre todos los tests, ArchUnit y el umbral de cobertura
./mvnw test            # solo los tests
./mvnw spring-boot:run -Dspring-boot.run.profiles=local   # la API en http://localhost:8080
```

Para `spring-boot:run` primero hay que levantar el Postgres, desde la raíz del repo:

```bash
docker compose up -d
```

El reporte de cobertura queda en `target/site/jacoco/index.html`.

## Con la API corriendo

| URL | Qué es |
| --- | --- |
| `/swagger-ui.html` | Swagger UI: todos los endpoints, para probar desde el navegador |
| `/v3/api-docs` | OpenAPI en JSON |
| `/actuator/health` | Estado (lo usa Render en la fase 5) |

Una prueba rápida: exportá un respaldo desde la app (Ajustes → Exportar) e importalo con `POST /api/v1/respaldo`.

## Configuración

| Variable | Para qué |
| --- | --- |
| `DB_URL` | JDBC de Postgres, ej. `jdbc:postgresql://host:5432/rutina` |
| `DB_USER` | Usuario de la base |
| `DB_PASSWORD` | Contraseña de la base |
| `CORS_ORIGINS` | Orígenes de la app que pueden llamar a la API, separados por coma (ej. `https://rutina.pages.dev`) |

No hay secretos en el repo. El perfil `local` permite la app en `localhost:5173`, `4173` y `4174`; este último sirve para probar un segundo "teléfono". El perfil `local` (`application-local.yml`) apunta al Postgres de `docker-compose.yml`, con credenciales que solo sirven para desarrollo, y usa un usuario fijo de desarrollo hasta que llegue el login con Google (fase 4).

La JVM corre en UTC (`-Duser.timezone=UTC` en el `pom.xml`). Postgres rechaza algunos nombres viejos de zona horaria, como `America/Buenos_Aires`, y además las fechas se guardan siempre en UTC.

## Endpoints

Todos bajo `/api/v1`. Escribir es `PUT` con el id que genera la app (crea o actualiza, idempotente). Borrar es lógico.

| Recurso | Endpoints |
| --- | --- |
| Ejercicios | `GET /ejercicios` · `PUT /ejercicios/{id}` · `DELETE /ejercicios/{id}` · `GET /ejercicios/{id}/series` (historial) |
| Rutinas | `GET /rutinas` · `GET /rutinas/{id}` (con días y ejercicios) · `PUT /rutinas/{id}` · `DELETE /rutinas/{id}` · `POST /rutinas/{id}/activar` |
| Días y ejercicios de rutina | `PUT /rutinas/{id}/dias/{diaId}` · `PUT /rutinas/items/{id}` · `DELETE /rutinas/items/{id}` |
| Sesiones y series | `GET /sesiones?desde=&hasta=` · `PUT /sesiones/{id}` · `DELETE /sesiones/{id}` · `PUT /series/{id}` · `DELETE /series/{id}` |
| Sincronización | `POST /sync`: sube la cola del teléfono y baja lo que cambió desde su cursor ([ADR 0007](../docs/adr/0007-sincronizacion.md)) |
| Respaldo | `GET /respaldo` (exporta, mismo formato que la app) · `POST /respaldo` (importa y reemplaza todo, en una transacción) |
