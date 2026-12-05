// Lado del teléfono de la sincronización: la cola de pendientes, el cursor
// y la aplicación de lo que llega del servidor (sin generar pendientes).

import type { CambioRemoto, EstadoLocalSync, PendienteSubida, SyncRepository } from '../repositorios';
import {
  META_SYNC,
  ORDEN_STORES,
  PENDIENTES,
  type Pendiente,
  type Store,
  anotar,
  claveDe,
  resultado,
  terminada,
} from './db';

const CURSOR = 'cursor';
const ULTIMA_SYNC = 'ultimaSync';
const RESPALDO_PREVIO = 'respaldoPrevio';

const posicion = (tipo: Store) => ORDEN_STORES.indexOf(tipo);

/** Igualdad de registros planos, sin importar el orden de las claves ni las ausentes. */
function iguales(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalizar(a)) === JSON.stringify(normalizar(b));
}

function normalizar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(normalizar);
  if (valor === null || typeof valor !== 'object') return valor;
  return Object.fromEntries(
    Object.entries(valor)
      .filter(([, v]) => v !== undefined && v !== null)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, normalizar(v)]),
  );
}

export class SyncRepositoryIDB implements SyncRepository {
  constructor(private readonly db: IDBDatabase) {}

  async estado(): Promise<EstadoLocalSync> {
    const tx = this.db.transaction(META_SYNC, 'readonly');
    const meta = tx.objectStore(META_SYNC);
    const [cursor, ultimaSync] = await Promise.all([resultado(meta.get(CURSOR)), resultado(meta.get(ULTIMA_SYNC))]);
    return { cursor: (cursor as number | undefined) ?? null, ultimaSync: (ultimaSync as number | undefined) ?? null };
  }

  contarPendientes(): Promise<number> {
    return resultado(this.db.transaction(PENDIENTES, 'readonly').objectStore(PENDIENTES).count());
  }

  async pendientes(): Promise<PendienteSubida[]> {
    const tx = this.db.transaction([PENDIENTES, ...ORDEN_STORES], 'readonly');
    const cola: Pendiente[] = await resultado(tx.objectStore(PENDIENTES).getAll());
    const conDatos = await Promise.all(
      cola.map(async (p): Promise<PendienteSubida> => {
        const base = { tipo: p.tipo, id: p.id, actualizado: p.actualizado, orden: p.orden };
        if (p.borrado) return { ...base, borrado: true };
        const datos: unknown = await resultado(tx.objectStore(p.tipo).get(p.id));
        // Si el registro ya no está (no debería pasar), lo que corresponde es borrarlo.
        return datos === undefined ? { ...base, borrado: true } : { ...base, borrado: false, datos };
      }),
    );
    // Lo referenciado primero: un ejercicio nuevo sube antes que sus series.
    return conDatos.sort((a, b) => posicion(a.tipo) - posicion(b.tipo) || a.orden - b.orden);
  }

  async anotarTodo(): Promise<void> {
    const tx = this.db.transaction([PENDIENTES, ...ORDEN_STORES], 'readwrite');
    const fin = terminada(tx);
    for (const store of ORDEN_STORES) {
      const ids = await resultado(tx.objectStore(store).getAllKeys());
      for (const id of ids) anotar(tx, store, String(id), false);
    }
    await fin;
  }

  async confirmar(
    subidos: PendienteSubida[],
    remotos: CambioRemoto[],
    cursor: number,
    ahora: number,
  ): Promise<boolean> {
    const tx = this.db.transaction([PENDIENTES, META_SYNC, ...ORDEN_STORES], 'readwrite');
    const fin = terminada(tx);
    const cola = tx.objectStore(PENDIENTES);

    const actuales = new Map(((await resultado(cola.getAll())) as Pendiente[]).map((p) => [p.clave, p]));
    for (const subido of subidos) {
      const clave = claveDe(subido.tipo, subido.id);
      // Si se volvió a cambiar mientras se subía, queda para la próxima.
      if (actuales.get(clave)?.orden === subido.orden) {
        cola.delete(clave);
        actuales.delete(clave);
      }
    }

    let cambio = false;
    for (const remoto of remotos) {
      // Un cambio local que todavía no subió es más nuevo: se queda el del teléfono.
      if (actuales.has(claveDe(remoto.tipo, remoto.id))) continue;
      const store = tx.objectStore(remoto.tipo);
      const local: unknown = await resultado(store.get(remoto.id));
      if (remoto.borrado) {
        if (local !== undefined) {
          store.delete(remoto.id);
          cambio = true;
        }
      } else if (!iguales(local, remoto.datos)) {
        store.put(remoto.datos);
        cambio = true;
      }
    }

    this.guardarCursorEn(tx, cursor, ahora);
    await fin;
    return cambio;
  }

  async reemplazarTodo(remotos: CambioRemoto[], cursor: number, ahora: number): Promise<void> {
    const tx = this.db.transaction([PENDIENTES, META_SYNC, ...ORDEN_STORES], 'readwrite');
    const fin = terminada(tx);
    tx.objectStore(PENDIENTES).clear();
    for (const store of ORDEN_STORES) tx.objectStore(store).clear();
    for (const r of remotos) if (!r.borrado) tx.objectStore(r.tipo).put(r.datos);
    this.guardarCursorEn(tx, cursor, ahora);
    await fin;
  }

  async guardarRespaldoPrevio(json: string): Promise<void> {
    const tx = this.db.transaction(META_SYNC, 'readwrite');
    tx.objectStore(META_SYNC).put(json, RESPALDO_PREVIO);
    await terminada(tx);
  }

  async respaldoPrevio(): Promise<string | undefined> {
    return resultado(this.db.transaction(META_SYNC, 'readonly').objectStore(META_SYNC).get(RESPALDO_PREVIO));
  }

  private guardarCursorEn(tx: IDBTransaction, cursor: number, ahora: number): void {
    const meta = tx.objectStore(META_SYNC);
    meta.put(cursor, CURSOR);
    meta.put(ahora, ULTIMA_SYNC);
  }
}
