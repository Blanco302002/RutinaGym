# 6. Backend en capas por feature, sin hexagonal completo

- **Estado:** aceptada
- **Fecha:** 2026-12

## Contexto

La API tiene cuatro áreas (ejercicios, rutinas, sesiones y respaldo) con reglas simples, y casi todo es guardar y leer. Se quería que el código muestre una arquitectura clara, verificable en los tests, pero sin ceremonia que no se paga sola.

## Decisión

Paquetes **por feature** (`ejercicios`, `rutinas`, `sesiones`, `respaldo`, `usuarios`) más `comun`. Cada feature tiene tres capas:

- `api`: controllers y DTOs (`record` con Bean Validation). La conversión es a mano (`from(entidad)`), sin librerías de mapeo.
- `application`: services con las reglas y las transacciones.
- `domain`: entidades JPA y repositorios de Spring Data.

Las dependencias van `api → application → domain`, nunca al revés. Ningún controller usa un repositorio. `comun` no conoce a ninguna feature. Todo eso lo verifica ArchUnit en cada build.

La inversión de dependencias se usa donde algo va a cambiar de verdad: `UsuarioActual` es una interfaz porque el usuario de desarrollo se reemplaza por el del token de Google en la fase 4. El reloj (`Clock`) se inyecta para que los tests sean deterministas.

## Alternativas descartadas

- **Hexagonal completo (puertos y adaptadores):** un modelo de dominio puro, sin JPA, y otro modelo para la persistencia con mapeos entre los dos. Con reglas tan simples, duplica cada entidad sin ganar nada que hoy se pueda probar.
- **Paquetes por capa (`controllers/`, `services/`, `repositories/`):** mezcla features no relacionadas y hace más difícil ver qué se toca al cambiar una.

## Consecuencias

- Una feature nueva es una carpeta con las mismas tres capas.
- Las entidades tienen anotaciones de JPA. Si algún día el dominio crece y necesita independizarse de la persistencia, el paso es sacar `domain` a interfaces y mover JPA a un adaptador, feature por feature.
- Hay dependencias entre features (por ejemplo, `ejercicios` consulta las series para saber si hay historial). ArchUnit verifica que no formen ciclos.
