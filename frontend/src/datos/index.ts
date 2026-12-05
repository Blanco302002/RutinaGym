// Único lugar que decide qué implementaciones usa la app: IndexedDB siempre
// (la app es offline primero) y la API para sincronizar, si está configurada.

import type { ClienteSync, Repositorios } from './repositorios';
import { crearRepositoriosIDB } from './indexeddb/repositorios';
import { CronometroLocalStorage, PreferenciasLocalStorage } from './preferencias';
import { ClienteSyncHttp } from './sync/clienteHttp';

export type { Repositorios } from './repositorios';
export * from './modelos';

/**
 * La API de VITE_API_URL (ej. en .env.development.local). Sin esa variable
 * no hay sincronización: la app queda solo en el teléfono, como siempre.
 */
export function crearClienteSync(url: string | undefined = import.meta.env.VITE_API_URL): ClienteSync | undefined {
  return url ? new ClienteSyncHttp(url) : undefined;
}

export function crearRepositorios(opciones: { registrarCambios: boolean }): Promise<Repositorios> {
  return crearRepositoriosIDB(
    { preferencias: new PreferenciasLocalStorage(), cronometro: new CronometroLocalStorage() },
    opciones,
  );
}
