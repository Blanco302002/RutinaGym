// Conexión y helpers mínimos de IndexedDB (promesas sobre la API nativa).

export const STORES = {
  ejercicios: 'ejercicios',
  sesiones: 'sesiones',
  series: 'series',
  rutinas: 'rutinas',
  dias: 'dias',
  ejerciciosEnRutina: 'ejerciciosEnRutina',
} as const;
export type Store = (typeof STORES)[keyof typeof STORES];

/** Los stores en el orden de las referencias: lo referenciado primero (como en la API). */
export const ORDEN_STORES: readonly Store[] = [
  STORES.ejercicios,
  STORES.rutinas,
  STORES.dias,
  STORES.ejerciciosEnRutina,
  STORES.sesiones,
  STORES.series,
];

/** Cola de cambios para subir (uno por registro: el último gana) y estado de la sync. */
export const PENDIENTES = 'pendientes';
export const META_SYNC = 'sync';

/** Un cambio local que todavía no llegó al servidor. */
export interface Pendiente {
  /** `tipo:id`: guardar el mismo registro diez veces deja un solo pendiente. */
  clave: string;
  tipo: Store;
  id: string;
  borrado: boolean;
  /** Cuándo se hizo (ms): decide quién gana en el servidor. */
  actualizado: number;
  /** Creciente: dice si el pendiente cambió mientras se subía. */
  orden: number;
}

/**
 * La base abierta y si cada escritura deja su pendiente (solo con la
 * sincronización prendida: sin API no tiene sentido juntar una cola).
 */
export interface Conexion {
  db: IDBDatabase;
  registrarCambios: boolean;
}

const NOMBRE_DB = 'rutina-gym';
const VERSION = 3;

export function abrirDB(nombre = NOMBRE_DB): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open(nombre, VERSION);
    pedido.onupgradeneeded = (evento) => {
      const db = pedido.result;
      // Cada versión agrega lo suyo; una base vieja pasa por todas las que le faltan.
      if (evento.oldVersion < 1) {
        db.createObjectStore(STORES.ejercicios, { keyPath: 'id' });
        const sesiones = db.createObjectStore(STORES.sesiones, { keyPath: 'id' });
        sesiones.createIndex('fecha', 'fecha');
        const series = db.createObjectStore(STORES.series, { keyPath: 'id' });
        series.createIndex('ejercicioId', 'ejercicioId');
        series.createIndex('sesionId', 'sesionId');
      }
      if (evento.oldVersion < 2) {
        // v2: rutinas editables (antes estaban en el código).
        db.createObjectStore(STORES.rutinas, { keyPath: 'id' });
        const dias = db.createObjectStore(STORES.dias, { keyPath: 'id' });
        dias.createIndex('rutinaId', 'rutinaId');
        const items = db.createObjectStore(STORES.ejerciciosEnRutina, { keyPath: 'id' });
        items.createIndex('diaId', 'diaId');
        items.createIndex('rutinaId', 'rutinaId');
        items.createIndex('ejercicioId', 'ejercicioId');
      }
      if (evento.oldVersion < 3) {
        // v3: sincronización. Los datos no cambian; se agrega la cola y el cursor.
        db.createObjectStore(PENDIENTES, { keyPath: 'clave' });
        db.createObjectStore(META_SYNC);
      }
    };
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

export function resultado<T>(pedido: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
}

/** Resuelve cuando la transacción termina de escribir (o falla). */
export function terminada(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transacción cancelada'));
  });
}

export function leer(db: IDBDatabase, store: Store): IDBObjectStore {
  return db.transaction(store, 'readonly').objectStore(store);
}

export function obtener<T>(db: IDBDatabase, store: Store, id: string): Promise<T | undefined> {
  return resultado(leer(db, store).get(id));
}

export function todos<T>(db: IDBDatabase, store: Store): Promise<T[]> {
  return resultado(leer(db, store).getAll());
}

export function porIndice<T>(db: IDBDatabase, store: Store, indice: string, valor: string): Promise<T[]> {
  return resultado(leer(db, store).index(indice).getAll(valor));
}

let ultimoOrden = 0;

function siguienteOrden(): number {
  ultimoOrden = Math.max(Date.now(), ultimoOrden + 1);
  return ultimoOrden;
}

export function claveDe(tipo: Store, id: string): string {
  return `${tipo}:${id}`;
}

/**
 * Anota el cambio en la cola, dentro de la transacción del dato: o quedan
 * los dos, o ninguno.
 */
export function anotar(tx: IDBTransaction, tipo: Store, id: string, borrado: boolean): void {
  const pendiente: Pendiente = {
    clave: claveDe(tipo, id),
    tipo,
    id,
    borrado,
    actualizado: Date.now(),
    orden: siguienteOrden(),
  };
  tx.objectStore(PENDIENTES).put(pendiente);
}

/** Transacción de escritura sobre `stores` (más la cola, si se registran los cambios). */
export function escribir(c: Conexion, stores: Store[]): IDBTransaction {
  return c.db.transaction(c.registrarCambios ? [...stores, PENDIENTES] : stores, 'readwrite');
}

/** Guarda uno o varios registros en una sola transacción. */
export async function poner<T extends { id: string }>(c: Conexion, store: Store, items: T[]): Promise<void> {
  const tx = escribir(c, [store]);
  const destino = tx.objectStore(store);
  for (const item of items) {
    destino.put(item);
    if (c.registrarCambios) anotar(tx, store, item.id, false);
  }
  await terminada(tx);
}

export async function borrar(c: Conexion, store: Store, id: string): Promise<void> {
  const tx = escribir(c, [store]);
  tx.objectStore(store).delete(id);
  if (c.registrarCambios) anotar(tx, store, id, true);
  await terminada(tx);
}
