# 4. Biome para lint y formato

- **Estado:** aceptada
- **Fecha:** 2026-12

## Contexto

Se quería lint con reglas de complejidad y un formato automático. La opción habitual es ESLint con typescript-eslint y Prettier, pero typescript-eslint todavía no soporta TypeScript 7, que es el que usa el proyecto.

## Decisión

Biome (`biome.json`), una sola herramienta para lint y formato, con estas reglas además de las recomendadas:
- `noExcessiveCognitiveComplexity`: máximo 15.
- `noExcessiveLinesPerFunction`: máximo 120 líneas, sin contar las vacías.

`noDescendingSpecificity` (CSS) está apagada: reordenar 2000 líneas de estilos para cumplirla no aporta y puede romper la cascada.

## Consecuencias

- Una dependencia en vez de cuatro, y bastante más rápida.
- Las funciones que pasaron el tope se partieron: `leerRuta` pasó a una tabla de lectores, las frases a reglas, el carrusel a una clase, y los handlers de la Rutina y del modal de series a funciones por acción.
- Si más adelante typescript-eslint soporta TS 7 y hace falta alguna regla con información de tipos, se puede sumar sin sacar Biome.
