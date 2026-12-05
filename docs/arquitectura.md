# Arquitectura

El repo es un monorepo con dos proyectos que todavía no se hablan:

| Carpeta | Qué es | Stack |
| --- | --- | --- |
| `frontend/` | La PWA que se usa hoy, offline, con los datos en el teléfono | TypeScript 7, Vite 8, Bootstrap, IndexedDB |
| `backend/` | La API que va a guardar los datos por usuario (fase 2) | Java 25, Spring Boot 4.2, Postgres 17, Flyway |

El frontend sigue funcionando offline y sincroniza con la API cuando hay conexión ([ADR 0002](adr/0002-offline-con-sync.md), [ADR 0007](adr/0007-sincronizacion.md)). Ver [Sincronización](#sincronización).

## Frontend

La app es una PWA offline: todo se guarda en el teléfono (IndexedDB) y funciona sin conexión. El código está en capas y cada capa solo conoce a la de abajo.

```mermaid
flowchart TD
    main["main.ts<br/>(raíz de composición)"]
    subgraph UI["Interfaz"]
        pantallas["pantallas/<br/>Rutina, Historial, Sesión, Evolución,<br/>Cronómetro, Ajustes, editores de rutinas"]
        ui["ui/<br/>coordinador, carrusel, barra, rutas/router,<br/>modal de series, stepper, diálogo"]
    end
    subgraph Dominio["Dominio (sin DOM)"]
        servicios["RutinaService · EjercicioService<br/>InicializadorRutinas · Entrenamiento<br/>RespaldoService"]
        puras["Reglas puras<br/>validación, estadísticas, frases,<br/>cronómetro, límites"]
        base["Resultado · Reloj · BusEventos"]
    end
    subgraph Datos["Datos"]
        interfaces["repositorios.ts<br/>(interfaces)"]
        idb["indexeddb/<br/>(implementación)"]
    end

    main --> UI
    main --> Dominio
    main --> Datos
    pantallas --> ui
    pantallas --> servicios
    servicios --> puras
    servicios --> base
    servicios --> interfaces
    idb -. implementa .-> interfaces
```

### Capas

| Capa | Carpeta | Puede usar | No puede usar |
| --- | --- | --- | --- |
| Datos | `frontend/src/datos/` | IndexedDB, localStorage | dominio, UI |
| Dominio | `frontend/src/dominio/` | interfaces de `frontend/src/datos/`, `frontend/src/util/` | DOM, pantallas, `new Date()` directo |
| UI | `frontend/src/ui/`, `frontend/src/pantallas/` | dominio (a través del `Contexto`), DOM | IndexedDB directo |
| Composición | `frontend/src/main.ts` | todo | — |

El dominio no toca el DOM, así que sirve tal cual el día que la interfaz pase a Angular.

### Patrones de diseño

| Patrón | Dónde | Para qué |
| --- | --- | --- |
| Repository | `frontend/src/datos/repositorios.ts` | El resto de la app no sabe que hay IndexedDB. Un backend implementa las mismas interfaces. |
| Factory | `crearRepositorios()`, `crearDominio()`, `crearCarrusel()` | Un solo lugar decide qué implementación se usa y cómo se arma. |
| Inyección de dependencias | constructores de los servicios | Cada servicio recibe repositorios, reloj, eventos y semilla. Los tests le pasan un reloj fijo y una base en memoria. |
| Observer | `BusEventos` (`frontend/src/dominio/eventos.ts`) | Los servicios avisan `datos-cambiaron`; `main.ts` redibuja las otras pantallas. Las pantallas no deciden qué refrescar. |
| Strategy | modos del formulario de ejercicio (`pantallas/rutinas/modosFormulario.ts`), lectores de rutas (`ui/rutas.ts`), reglas de frases y de respaldo | Cada variante es un objeto o función chica, sin `if` encadenados. |
| Result | `Resultado<T, E>` (`frontend/src/dominio/resultado.ts`) | Las validaciones devuelven `{ ok, valor }` o `{ ok, error }` en vez de mezclar `string`, `undefined` y excepciones. |

### SOLID, en concreto

- **S (una responsabilidad):** el viejo `GestorRutinas` (~450 líneas) se partió en `RutinaService` (rutinas y días), `EjercicioService` (catálogo) e `InicializadorRutinas` (primer uso y migración). La pantalla de rutinas (~640 líneas) se partió en un archivo por pantalla.
- **O (abierto/cerrado):** agregar una regla de frases o de respaldo es agregar una función a una lista. Agregar una ruta es una entrada en `LECTORES`.
- **L (sustitución):** cualquier implementación de `Repositorios` sirve: IndexedDB en la app, `fake-indexeddb` en los tests y, en la fase 2, la API.
- **I (interfaces chicas):** `Entrenamiento` no depende de todo `RutinaService`, solo de `ProveedorRutinaActiva` (`activa()` y `activaCompleta()`).
- **D (inversión de dependencias):** el dominio depende de interfaces (`Repositorios`, `Reloj`) y no de IndexedDB ni del reloj del sistema.

### Límites

Todos los límites están en `frontend/src/dominio/limites.ts`: largo de nombres, notas y repeticiones objetivo, series por ejercicio, peso (0–999 kg), repeticiones por serie (1–999) y tamaño máximo del respaldo (5 MB). Los usan las validaciones, los steppers, el guardado de series (que acota por las dudas) y el validador de respaldos. Se repiten en la API (`backend/.../comun/Limites.java`) y como restricciones `CHECK` de la base.

### Calidad

| Comando | Qué hace |
| --- | --- |
| `npm run lint` | Biome: lint y formato. Complejidad cognitiva máxima 15 y 120 líneas por función. |
| `npm run format` | Aplica el formato y los arreglos seguros. |
| `npm test` | Vitest en Node, con `fake-indexeddb`. |
| `npm run coverage` | Cobertura del dominio, los datos y las utilidades, con umbral mínimo (85 % de líneas, 80 % de ramas). |
| `npm run build` | Tipos, lint, tests y el build de producción. |

## Backend

API REST en `/api/v1` (documentada en Swagger UI, `/swagger-ui.html`). Guarda lo mismo que la app, por usuario, con los mismos ids que genera la app ([ADR 0005](adr/0005-ids-de-texto-por-usuario.md)).

```mermaid
flowchart LR
    subgraph feature["Cada feature: ejercicios, rutinas, sesiones, respaldo"]
        api["api/<br/>controllers + DTOs record"]
        app["application/<br/>services (reglas, transacciones)"]
        dom["domain/<br/>entidades JPA + repositorios"]
    end
    comun["comun/<br/>Limites, errores ProblemDetail,<br/>UsuarioActual, entidad base"]
    usuarios["usuarios/<br/>Usuario, UsuarioFijoLocal"]
    pg[("Postgres 17<br/>esquema de Flyway")]

    api --> app --> dom --> pg
    api --> comun
    app --> comun
    usuarios -. implementa UsuarioActual .-> comun
```

### Capas por feature

Los paquetes se arman por feature y, dentro, en tres capas ([ADR 0006](adr/0006-capas-por-feature.md)). [ArchUnit](../backend/src/test/java/com/rutinagym/arquitectura/ArquitecturaTest.java) las verifica en cada build:

| Capa | Puede usar | No puede usar |
| --- | --- | --- |
| `api` | `application`, `domain` (para armar DTOs), `comun` | repositorios |
| `application` | `domain`, `comun` | `api` |
| `domain` | `comun`, JPA | `api`, `application`, Spring Web |
| `comun` | — | ninguna feature |

Además, las features no tienen dependencias en ciclo.

### Reglas del negocio

Las mismas que en el frontend, en los services:
- La primera rutina queda activa; activar una apaga las demás (y un índice único parcial en la base lo garantiza).
- No se puede borrar la única rutina ni la activa.
- Borrar un ejercicio con historial lo saca de las rutinas pero lo conserva. Sin historial, se borra.
- Un día no se muda de rutina, y un ejercicio de rutina toma la rutina de su día.
- Una sesión puede apuntar a una rutina que ya no existe: es historial (por eso `sesiones.rutina_id` no tiene clave foránea).

### Base de datos

El esquema lo maneja solo Flyway (`backend/src/main/resources/db/migration/`); Hibernate solo lo valida al arrancar.

- **Clave primaria `(usuario_id, id)`** en todas las tablas, con el id de texto que genera la app. Las claves foráneas también son compuestas, así que un usuario no puede apuntar a datos de otro aunque sepa el id.
- **Borrado lógico:** `deleted_at` en vez de `DELETE`, para que un borrado llegue a los otros dispositivos.
- **Cursor de sincronización:** un trigger le pone a cada fila insertada o modificada un `change_seq` de una secuencia global. La sync pide "lo que cambió después de N".
- **Límites como `CHECK`:** los mismos de `limites.ts` (nombre ≤ 60 caracteres, series 1–10, peso 0–999 con 2 decimales, etc.). Si algo se escapa de la validación de la API, la base lo frena.
- `sesiones.tecnica` es `jsonb` y `sesiones.completados` es `varchar(100)[]`, igual que en la app.

### Errores

Todos salen como `ProblemDetail` (RFC 9457) con mensajes en castellano:

| Código | Cuándo | Ejemplo de `detail` |
| --- | --- | --- |
| 400 | Validación (con un mapa `errores` campo → mensaje) o respaldo inválido | "Hay series de ejercicios que no existen." |
| 404 | El id no existe (o está borrado) | "No existe un ejercicio con id «x»." |
| 409 | Una regla del negocio o una restricción de la base | "No se puede eliminar la rutina activa. Activá otra primero." |

### Usuario

Los services piden el usuario a `UsuarioActual`, una interfaz. Hoy, con el perfil `local`, la implementa `UsuarioFijoLocal` (un usuario de desarrollo). En la fase 4 la implementa el que lee el token de Google, sin tocar los services.

### Calidad

`./mvnw verify` corre todo:

| Qué | Cómo |
| --- | --- |
| Unitarios | Services con repositorios simulados (Mockito) y reloj fijo; validador de respaldos; límites. |
| Base real | `@DataJpaTest` con Testcontainers (Postgres 17): `CHECK` en el borde ±1, una sola rutina activa, claves foráneas, aislamiento entre usuarios, borrado lógico, `change_seq`, `jsonb` y arrays. |
| HTTP | `@WebMvcTest` con `MockMvcTester`: códigos, forma de los errores, emojis en el límite de 60. |
| Punta a punta | `@SpringBootTest` + Testcontainers: flujo completo, `PUT` idempotente, y un respaldo de la app que se importa y se vuelve a exportar igual. |
| Arquitectura | ArchUnit (ver arriba). |
| Cobertura | JaCoCo: el build falla si `application` + `domain` bajan del 80 % de líneas. |

## Sincronización

```mermaid
sequenceDiagram
    participant UI as Pantallas
    participant IDB as IndexedDB (datos + pendientes)
    participant S as SyncService (teléfono)
    participant API as POST /api/v1/sync
    participant PG as Postgres

    UI->>IDB: guardar (dato y pendiente, misma transacción)
    UI-->>S: datos-cambiaron (2 s después)
    S->>IDB: pendientes (en orden de referencias)
    S->>API: desde + cambios (tandas de 500)
    API->>PG: un cambio por transacción, gana la última escritura
    API->>PG: lo que tiene change_seq > desde
    API-->>S: cambios + hasta + rechazados
    S->>IDB: saca lo subido, aplica lo nuevo, guarda el cursor
    S-->>UI: datos-sincronizados (redibujar)
```

| Pieza | Dónde | Qué hace |
| --- | --- | --- |
| Cola y cursor | `frontend/src/datos/indexeddb/sync.ts`, `db.ts` | Store `pendientes` (uno por registro) y store `sync`. `poner`/`borrar` anotan en la misma transacción. |
| Cliente | `frontend/src/datos/sync/clienteHttp.ts` | `fetch` con 60 s de espera (Render se duerme). Implementa `ClienteSync`; los tests usan un servidor falso. |
| Orquestador | `frontend/src/dominio/sync.ts` | `SyncService`: primera vez, tandas, una sola corrida a la vez, estado para Ajustes. |
| Cuándo | `frontend/src/ui/sincronizacion.ts` | Al abrir, al volver la conexión, al volver a la app y 2 s después de un cambio. |
| API | `backend/.../sync/` | `SyncController` (lee y valida cada cambio con los records del respaldo) y `SyncService` (aplica y arma la vuelta). |

Sin `VITE_API_URL` no se arma nada de esto y la app es solo local, como antes.

Las decisiones de diseño están en [`docs/adr/`](adr/).
