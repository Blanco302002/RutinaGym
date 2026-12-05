# 7. Sincronización: cola compactada, una transacción por cambio y cursor

- **Estado:** aceptada
- **Fecha:** 2026-12

## Contexto

[ADR 0002](0002-offline-con-sync.md) decidió offline primero, con una cola de cambios y "gana la última escritura". Faltaba bajar eso a un protocolo concreto que aguante:
- cortes de red a mitad de camino;
- reintentos;
- dos teléfonos del mismo usuario;
- el arranque lento de Render.

## Decisión

**Un solo endpoint, `POST /api/v1/sync`:** el teléfono manda su cursor (`desde`) y una tanda de cambios (hasta 500). Recibe:
- lo que cambió después de su cursor, borrados incluidos;
- el cursor nuevo (`hasta`, el mayor `change_seq` que vio);
- los cambios que no se aplicaron.

**En el teléfono:**
- **La cola es un store de IndexedDB** (`pendientes`), con clave `tipo:id`. Guardar diez veces el mismo registro deja un solo pendiente; el dato se lee de su store al subir, así viaja siempre el último estado.
- **Dato y pendiente se escriben en la misma transacción.** Un corte no puede dejar un cambio guardado y sin anotar.
- **Solo se anota con la sync prendida** (`VITE_API_URL`). Sin API no se junta una cola que nunca se va a subir.
- **Se sube en orden de referencias** (ejercicios → rutinas → días → ítems → sesiones → series): un ejercicio nuevo llega antes que sus series, aunque se haya renombrado después.
- **Al confirmar**, se saca de la cola solo lo subido que no volvió a cambiar mientras viajaba (compara un `orden` creciente). Lo que baja no pisa un registro con un pendiente nuevo.
- **Lo que llega del servidor** se escribe sin generar pendientes. Avisa `datos-sincronizados`, un evento distinto de `datos-cambiaron`, así no dispara otra subida.
- **Importar un respaldo** deja en la cola el reemplazo completo: borrados de lo que ya no está y guardados de todo lo nuevo.
- **Cuándo corre:** al abrir la app, al volver la conexión, al volver a la app y 2 s después de un cambio. Nunca corren dos a la vez: si se pide durante una, se repite al terminar.

**En el servidor:**
- **Cada cambio va en su propia transacción** (`REQUIRES_NEW`). Uno que choca con una restricción o no pasa la validación no frena a los demás: vuelve como rechazo con el estado actual del servidor (o sin estado, si no existe), y el teléfono se queda con eso. La cola nunca se traba.
- **Gana la última escritura:** un cambio se aplica si su `actualizado` (la hora del teléfono) es igual o posterior al `updated_at` guardado. Un borrado más nuevo borra; un guardado más nuevo revive.
- **Dentro de una tanda**, primero se aplican los borrados y las rutinas que dejan de ser la activa, para no chocar con el índice de una sola activa.
- **La vuelta incluye el eco** de lo que el teléfono acaba de subir. Aplicarlo de nuevo da lo mismo, y es más simple que filtrarlo.

**Primera vez de un teléfono** (sin cursor):
- **Servidor vacío:** el teléfono anota todo lo suyo y lo sube.
- **Servidor con datos:** el teléfono guarda una copia de lo suyo ("Datos de antes", descargable desde Ajustes) y queda igual al servidor.

## Consecuencias

- La app nunca espera al servidor, y una sync que falla deja la cola intacta para el próximo intento.
- Las reglas del negocio las sigue validando el teléfono. El servidor asegura la integridad (restricciones de la base) y los límites (las mismas validaciones del respaldo).
- **Límites conocidos, aceptables para un solo usuario:**
  - **El reloj de cada teléfono decide quién gana.** Un teléfono con la hora muy adelantada gana de más.
  - **Puede haber carrera de cursores.** Si dos teléfonos sincronizan exactamente a la vez, una transacción puede confirmar un `change_seq` menor que el que el otro ya usó como cursor. Ese cambio le llega recién con un cambio posterior del mismo registro.
  - **En un teléfono nuevo, la bienvenida aparece antes de la primera sync.** Si el servidor tiene datos, reemplazan lo elegido ahí (queda en "Datos de antes"). Con el login (fase 4) la primera pantalla va a ser otra.
