# Arquitectura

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

## Capas

| Capa | Carpeta | Puede usar | No puede usar |
| --- | --- | --- | --- |
| Datos | `src/datos/` | IndexedDB, localStorage | dominio, UI |
| Dominio | `src/dominio/` | interfaces de `src/datos/`, `src/util/` | DOM, pantallas, `new Date()` directo |
| UI | `src/ui/`, `src/pantallas/` | dominio (a través del `Contexto`), DOM | IndexedDB directo |
| Composición | `src/main.ts` | todo | — |

El dominio no toca el DOM, así que sirve tal cual el día que la interfaz pase a Angular.

## Patrones de diseño

| Patrón | Dónde | Para qué |
| --- | --- | --- |
| Repository | `src/datos/repositorios.ts` | El resto de la app no sabe que hay IndexedDB. Un backend implementa las mismas interfaces. |
| Factory | `crearRepositorios()`, `crearDominio()`, `crearCarrusel()` | Un solo lugar decide qué implementación se usa y cómo se arma. |
| Inyección de dependencias | constructores de los servicios | Cada servicio recibe repositorios, reloj, eventos y semilla. Los tests le pasan un reloj fijo y una base en memoria. |
| Observer | `BusEventos` (`src/dominio/eventos.ts`) | Los servicios avisan `datos-cambiaron`; `main.ts` redibuja las otras pantallas. Las pantallas no deciden qué refrescar. |
| Strategy | modos del formulario de ejercicio (`pantallas/rutinas/modosFormulario.ts`), lectores de rutas (`ui/rutas.ts`), reglas de frases y de respaldo | Cada variante es un objeto o función chica, sin `if` encadenados. |
| Result | `Resultado<T, E>` (`src/dominio/resultado.ts`) | Las validaciones devuelven `{ ok, valor }` o `{ ok, error }` en vez de mezclar `string`, `undefined` y excepciones. |

## SOLID, en concreto

- **S (una responsabilidad):** el viejo `GestorRutinas` (~450 líneas) se partió en `RutinaService` (rutinas y días), `EjercicioService` (catálogo) e `InicializadorRutinas` (primer uso y migración). La pantalla de rutinas (~640 líneas) se partió en un archivo por pantalla.
- **O (abierto/cerrado):** agregar una regla de frases o de respaldo es agregar una función a una lista. Agregar una ruta es una entrada en `LECTORES`.
- **L (sustitución):** cualquier implementación de `Repositorios` sirve: IndexedDB en la app, `fake-indexeddb` en los tests y, en la fase 2, la API.
- **I (interfaces chicas):** `Entrenamiento` no depende de todo `RutinaService`, solo de `ProveedorRutinaActiva` (`activa()` y `activaCompleta()`).
- **D (inversión de dependencias):** el dominio depende de interfaces (`Repositorios`, `Reloj`) y no de IndexedDB ni del reloj del sistema.

## Límites

Todos los límites están en `src/dominio/limites.ts`: largo de nombres, notas y repeticiones objetivo, series por ejercicio, peso (0–999 kg), repeticiones por serie (1–999) y tamaño máximo del respaldo (5 MB). Los usan las validaciones, los steppers, el guardado de series (que acota por las dudas) y el validador de respaldos. En la fase 2 se repiten como restricciones de la base de datos.

## Calidad

| Comando | Qué hace |
| --- | --- |
| `npm run lint` | Biome: lint y formato. Complejidad cognitiva máxima 15 y 120 líneas por función. |
| `npm run format` | Aplica el formato y los arreglos seguros. |
| `npm test` | Vitest en Node, con `fake-indexeddb`. |
| `npm run coverage` | Cobertura del dominio, los datos y las utilidades, con umbral mínimo (85 % de líneas, 80 % de ramas). |
| `npm run build` | Tipos, lint, tests y el build de producción. |

Las decisiones de diseño están en [`docs/adr/`](adr/).
