# 3. Interfaz sin framework (por ahora)

- **Estado:** aceptada; se revisa al migrar a Angular
- **Fecha:** 2026-12

## Contexto

La interfaz está hecha con TypeScript, plantillas de texto e `innerHTML`, sin framework. Está previsto pasarla a Angular más adelante, para aprenderlo.

## Decisión

En esta pasada no se cambia de framework. El trabajo va a que el **dominio** quede independiente de la interfaz: servicios sin DOM, inyección de dependencias, eventos de dominio y `Resultado`. Así, el día de la migración se reescriben las pantallas y el dominio se reusa entero (los servicios pasan a ser `@Injectable` casi sin cambios).

## Consecuencias

- Todo texto que escribe el usuario se inserta con `escapar()`. Es la defensa contra XSS mientras se use `innerHTML`, y tiene tests.
- El redibujado es manual: el `CoordinadorPantallas` decide qué panel se redibuja y cuándo (nunca el cronómetro, nunca mientras el carrusel se mueve).
- Hay más código de "pegamento" en la interfaz que con un framework. Es el precio de no sumar una dependencia grande antes de tiempo.
