// Cuándo se sincroniza: al abrir, al volver la conexión, al volver a la app
// y un rato después de cada cambio (una sola vez por tanda de cambios).

import type { BusEventos } from '../dominio/eventos';
import type { SyncService } from '../dominio/sync';

/** Espera después de un cambio: varios toques seguidos suben juntos. */
export const ESPERA_TRAS_CAMBIO_MS = 2000;

export function programarSync(sync: SyncService, eventos: BusEventos): void {
  const ahora = () => void sync.sincronizar();
  let espera: number | undefined;

  eventos.suscribir((evento) => {
    // Lo que llegó del servidor no se vuelve a subir.
    if (evento.tipo !== 'datos-cambiaron') return;
    window.clearTimeout(espera);
    espera = window.setTimeout(ahora, ESPERA_TRAS_CAMBIO_MS);
  });
  window.addEventListener('online', ahora);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') ahora();
  });
  ahora();
}
