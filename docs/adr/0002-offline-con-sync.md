# 2. Offline primero, con sincronización

- **Estado:** aceptada; implementada en la fase 3 (detalle en [ADR 0007](0007-sincronizacion.md))
- **Fecha:** 2026-12

## Contexto

La app se usa en el gimnasio, muchas veces sin señal. Con el backend, los datos tienen que quedar también en el servidor (respaldo automático y varios dispositivos). El backend gratis de Render se duerme después de 15 minutos y tarda unos 30–60 s en despertar.

## Opciones

1. **Solo en línea:** cada acción va al servidor. Simple, pero no sirve sin señal y cada arranque en frío traba la app.
2. **Offline primero con sincronización:** todo se guarda en IndexedDB al instante y una cola de cambios se sube cuando hay conexión.

## Decisión

Opción 2.
- Cada cambio local se guarda también como comando en un store `pendientes` (patrón Command, *outbox*).
- Un `SyncService` sube lo pendiente y baja lo nuevo desde un cursor (`POST /api/v1/sync`).
- Los ids los genera el teléfono (ids de texto únicos por usuario, ver [ADR 0005](0005-ids-de-texto-por-usuario.md)), así reintentar no duplica (idempotente).
- Los borrados se marcan (`deleted_at`) para que lleguen a otros dispositivos.
- Conflictos: gana la última escritura según `updated_at`.

## Consecuencias

- La app nunca espera al servidor: el arranque en frío de Render no se nota.
- La base de IndexedDB pasa a v3 (la cola y el cursor). Los modelos del teléfono no cambian: la hora de cada cambio viaja en su pendiente, y el servidor guarda `updated_at`/`deleted_at`.
- "Gana la última escritura" puede pisar un cambio hecho en dos teléfonos a la vez. Para un solo usuario es aceptable.
