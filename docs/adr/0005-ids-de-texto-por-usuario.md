# 5. Ids de texto de la app, únicos por usuario

- **Estado:** aceptada
- **Fecha:** 2026-12

## Contexto

La app genera sus propios ids, y no son UUID: `press_plano`, `rutina-1a2b3c4d`, `rutina-1a2b3c4d_0` o `2026-12-04_0_rutina-1a2b3c4d`. Algunos tienen significado (el de una sesión arma fecha, día y rutina), y el historial de cada ejercicio cuelga de esos ids desde la primera versión.

En la fase 3 la app va a sincronizar con la API sin dejar de funcionar offline. Los datos se crean primero en el teléfono, sin conexión, y después suben.

## Decisión

La base guarda los ids tal como los genera la app, como `varchar(100)` con formato `^[A-Za-z0-9_-]{1,100}$`. La clave primaria de cada tabla es **`(usuario_id, id)`**, y las claves foráneas también son compuestas.

La escritura es un `PUT` con el id del cliente: si no existe, se crea; si existe, se actualiza; si estaba borrado, vuelve.

## Alternativas descartadas

- **UUID generado por el servidor:** la app tendría que esperar al servidor para saber el id de lo que crea offline, o llevar una tabla de equivalencias local ↔ servidor. Además habría que reescribir los ids que ya existen en los teléfonos.
- **Id de texto como clave única global:** dos usuarios tienen `press_plano`. Con un prefijo por usuario se arreglaría, pero sería el id de la app modificado y habría que traducirlo en cada viaje.

## Consecuencias

- La sincronización es directa e idempotente: subir dos veces lo mismo deja lo mismo.
- Un usuario no puede apuntar a datos de otro aunque sepa el id: la clave foránea compuesta incluye el usuario.
- En JPA, la clave es un `@IdClass` (`ClaveUsuario`). Las entidades no tienen relaciones `@ManyToOne`: llevan los ids como texto, igual que en la app, y la integridad la asegura la base.
- El id es visible y predecible (`press_plano`). No es un problema de seguridad porque todo se filtra por el usuario del token (fase 4), pero hay que mantener ese filtro en cada consulta. Los tests de aislamiento lo cubren.
