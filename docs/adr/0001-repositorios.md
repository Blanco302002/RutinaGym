# 1. Acceso a datos con repositorios

- **Estado:** aceptada
- **Fecha:** 2026-11

## Contexto

La app guarda todo en IndexedDB. Está previsto sumar un backend (Spring + Postgres) sin reescribir las reglas, y los tests tienen que correr en Node, sin navegador.

## Decisión

El resto de la app habla solo con las interfaces de `src/datos/repositorios.ts` (`RepoEjercicios`, `RepoSesiones`, `RepoSeries`, `RepoRutinas`, etc.). La implementación se elige en un solo lugar, `crearRepositorios()` en `src/datos/index.ts`. Hoy es IndexedDB (`src/datos/indexeddb/`). Los tests usan la misma implementación sobre `fake-indexeddb`.

## Consecuencias

- Cambiar de almacenamiento no toca ni el dominio ni la interfaz.
- Las operaciones que tienen que ser atómicas (importar un respaldo, borrar en cascada) son métodos del repositorio, para que cada implementación use su propia transacción.
- Hay una capa más para recorrer al leer el código. Es aceptable por lo que se gana en tests y en la migración.
