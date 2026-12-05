// Implementación de los repositorios sobre IndexedDB.

import type {
  DatosGuardados,
  DiaRutina,
  Ejercicio,
  EjercicioEnRutina,
  NuevaSerie,
  ResumenSesion,
  Rutina,
  Serie,
  Sesion,
} from '../modelos';
import type {
  CronometroRepository,
  DiaRutinaRepository,
  EjercicioEnRutinaRepository,
  EjercicioRepository,
  PreferenciasRepository,
  Repositorios,
  RespaldoRepository,
  RutinaRepository,
  SerieRepository,
  SesionRepository,
} from '../repositorios';
import {
  type Conexion,
  ORDEN_STORES,
  PENDIENTES,
  STORES,
  type Store,
  abrirDB,
  anotar,
  borrar,
  escribir,
  leer,
  obtener,
  poner,
  porIndice,
  resultado,
  terminada,
  todos,
} from './db';
import { SyncRepositoryIDB } from './sync';

class EjercicioRepositoryIDB implements EjercicioRepository {
  constructor(private readonly c: Conexion) {}

  obtener(id: string): Promise<Ejercicio | undefined> {
    return obtener(this.c.db, STORES.ejercicios, id);
  }

  listar(): Promise<Ejercicio[]> {
    return todos(this.c.db, STORES.ejercicios);
  }

  guardar(ejercicio: Ejercicio): Promise<void> {
    return poner(this.c, STORES.ejercicios, [{ id: ejercicio.id, nombre: ejercicio.nombre }]);
  }

  eliminar(id: string): Promise<void> {
    return borrar(this.c, STORES.ejercicios, id);
  }
}

class RutinaRepositoryIDB implements RutinaRepository {
  constructor(private readonly c: Conexion) {}

  obtener(id: string): Promise<Rutina | undefined> {
    return obtener(this.c.db, STORES.rutinas, id);
  }

  async listar(): Promise<Rutina[]> {
    const rutinas = await todos<Rutina>(this.c.db, STORES.rutinas);
    return rutinas.sort((a, b) => a.creada - b.creada);
  }

  guardar(rutina: Rutina): Promise<void> {
    return poner(this.c, STORES.rutinas, [rutina]);
  }

  async activar(id: string): Promise<void> {
    const rutinas = await this.listar();
    await poner(
      this.c,
      STORES.rutinas,
      rutinas.map((r) => ({ ...r, activa: r.id === id })),
    );
  }

  async eliminar(id: string): Promise<void> {
    // Todo junto: la rutina, sus días y sus ejercicios. Las sesiones y series quedan.
    const [dias, items] = await Promise.all([
      porIndice<DiaRutina>(this.c.db, STORES.dias, 'rutinaId', id),
      porIndice<EjercicioEnRutina>(this.c.db, STORES.ejerciciosEnRutina, 'rutinaId', id),
    ]);
    const tx = escribir(this.c, [STORES.rutinas, STORES.dias, STORES.ejerciciosEnRutina]);
    const quitar = (store: Store, idQuitado: string) => {
      tx.objectStore(store).delete(idQuitado);
      if (this.c.registrarCambios) anotar(tx, store, idQuitado, true);
    };
    quitar(STORES.rutinas, id);
    for (const d of dias) quitar(STORES.dias, d.id);
    for (const i of items) quitar(STORES.ejerciciosEnRutina, i.id);
    await terminada(tx);
  }
}

class DiaRutinaRepositoryIDB implements DiaRutinaRepository {
  constructor(private readonly c: Conexion) {}

  obtener(id: string): Promise<DiaRutina | undefined> {
    return obtener(this.c.db, STORES.dias, id);
  }

  async listarPorRutina(rutinaId: string): Promise<DiaRutina[]> {
    const dias = await porIndice<DiaRutina>(this.c.db, STORES.dias, 'rutinaId', rutinaId);
    return dias.sort((a, b) => a.dia - b.dia);
  }

  guardar(dia: DiaRutina): Promise<void> {
    return poner(this.c, STORES.dias, [dia]);
  }
}

function porPosicion(a: EjercicioEnRutina, b: EjercicioEnRutina): number {
  return a.orden - b.orden;
}

class EjercicioEnRutinaRepositoryIDB implements EjercicioEnRutinaRepository {
  constructor(private readonly c: Conexion) {}

  obtener(id: string): Promise<EjercicioEnRutina | undefined> {
    return obtener(this.c.db, STORES.ejerciciosEnRutina, id);
  }

  async listarPorDia(diaId: string): Promise<EjercicioEnRutina[]> {
    return (await porIndice<EjercicioEnRutina>(this.c.db, STORES.ejerciciosEnRutina, 'diaId', diaId)).sort(porPosicion);
  }

  async listarPorRutina(rutinaId: string): Promise<EjercicioEnRutina[]> {
    const items = await porIndice<EjercicioEnRutina>(this.c.db, STORES.ejerciciosEnRutina, 'rutinaId', rutinaId);
    return items.sort(porPosicion);
  }

  listarPorEjercicio(ejercicioId: string): Promise<EjercicioEnRutina[]> {
    return porIndice(this.c.db, STORES.ejerciciosEnRutina, 'ejercicioId', ejercicioId);
  }

  guardar(...items: EjercicioEnRutina[]): Promise<void> {
    return poner(this.c, STORES.ejerciciosEnRutina, items);
  }

  eliminar(id: string): Promise<void> {
    return borrar(this.c, STORES.ejerciciosEnRutina, id);
  }
}

function porFechaDesc(a: Sesion, b: Sesion): number {
  return b.fecha.localeCompare(a.fecha) || b.creada - a.creada;
}

class SesionRepositoryIDB implements SesionRepository {
  constructor(private readonly c: Conexion) {}

  obtener(id: string): Promise<Sesion | undefined> {
    return obtener(this.c.db, STORES.sesiones, id);
  }

  guardar(...sesiones: Sesion[]): Promise<void> {
    return poner(this.c, STORES.sesiones, sesiones);
  }

  async listar(): Promise<Sesion[]> {
    return (await todos<Sesion>(this.c.db, STORES.sesiones)).sort(porFechaDesc);
  }

  async listarEntre(desde: string, hasta: string): Promise<Sesion[]> {
    const indice = leer(this.c.db, STORES.sesiones).index('fecha');
    const sesiones: Sesion[] = await resultado(indice.getAll(IDBKeyRange.bound(desde, hasta)));
    return sesiones.sort(porFechaDesc);
  }
}

function porOrden(a: Serie, b: Serie): number {
  return a.fecha.localeCompare(b.fecha) || a.creada - b.creada || a.numero - b.numero;
}

let ultimaCreada = 0;

class SerieRepositoryIDB implements SerieRepository {
  constructor(private readonly c: Conexion) {}

  async guardarSerie(nueva: NuevaSerie): Promise<Serie> {
    // Siempre creciente, aunque se guarden dos en el mismo milisegundo: define el orden.
    ultimaCreada = Math.max(Date.now(), ultimaCreada + 1);
    const serie: Serie = { ...nueva, id: crypto.randomUUID(), creada: ultimaCreada };
    await poner(this.c, STORES.series, [serie]);
    return serie;
  }

  eliminarSerie(id: string): Promise<void> {
    return borrar(this.c, STORES.series, id);
  }

  async obtenerHistorial(ejercicioId: string): Promise<Serie[]> {
    return (await porIndice<Serie>(this.c.db, STORES.series, 'ejercicioId', ejercicioId)).sort(porOrden);
  }

  async obtenerPorSesion(sesionId: string): Promise<Serie[]> {
    return (await porIndice<Serie>(this.c.db, STORES.series, 'sesionId', sesionId)).sort(porOrden);
  }

  async resumenPorSesion(): Promise<Record<string, ResumenSesion>> {
    const series = await todos<Serie>(this.c.db, STORES.series);
    series.sort(porOrden); // ejercicios en el orden en que se cargaron (no el de los ids)
    const resumen: Record<string, ResumenSesion> = {};
    for (const s of series) {
      resumen[s.sesionId] ??= { series: 0, ejercicios: [] };
      const r = resumen[s.sesionId];
      r.series++;
      if (!r.ejercicios.includes(s.ejercicioId)) r.ejercicios.push(s.ejercicioId);
    }
    return resumen;
  }
}

const TODOS_LOS_STORES = [...ORDEN_STORES];

/** En orden de referencias (así se suben): borrados de lo que no vino, guardados de todo lo nuevo. */
function anotarReemplazo(
  tx: IDBTransaction,
  grupos: [Store, { id: string }[]][],
  antes: Map<Store, Set<string>>,
): void {
  const porStore = new Map(grupos);
  for (const store of ORDEN_STORES) {
    const nuevos = porStore.get(store) ?? [];
    const quedan = new Set(nuevos.map((x) => x.id));
    for (const id of antes.get(store) ?? []) if (!quedan.has(id)) anotar(tx, store, id, true);
    for (const item of nuevos) anotar(tx, store, item.id, false);
  }
}

class RespaldoRepositoryIDB implements RespaldoRepository {
  constructor(private readonly c: Conexion) {}

  async exportar(): Promise<DatosGuardados> {
    const tx = this.c.db.transaction(TODOS_LOS_STORES, 'readonly');
    const leerTodo = (store: string) => resultado(tx.objectStore(store).getAll());
    const [ejercicios, sesiones, series, rutinas, dias, ejerciciosEnRutina] = await Promise.all([
      leerTodo(STORES.ejercicios),
      leerTodo(STORES.sesiones),
      leerTodo(STORES.series),
      leerTodo(STORES.rutinas),
      leerTodo(STORES.dias),
      leerTodo(STORES.ejerciciosEnRutina),
    ]);
    return { ejercicios, sesiones, series, rutinas, dias, ejerciciosEnRutina };
  }

  async importar(datos: DatosGuardados): Promise<void> {
    // Una sola transacción: o se reemplaza todo, o no cambia nada.
    const tx = escribir(this.c, TODOS_LOS_STORES);
    const fin = terminada(tx);
    // Con la sync prendida: lo que había y ya no está se borra en el servidor, lo nuevo se sube.
    const antes = this.c.registrarCambios ? await this.idsPorStore(tx) : undefined;
    try {
      const grupos: [Store, { id: string }[]][] = [
        [STORES.ejercicios, datos.ejercicios],
        [STORES.sesiones, datos.sesiones],
        [STORES.series, datos.series],
        [STORES.rutinas, datos.rutinas],
        [STORES.dias, datos.dias],
        [STORES.ejerciciosEnRutina, datos.ejerciciosEnRutina],
      ];
      if (antes) tx.objectStore(PENDIENTES).clear();
      for (const [nombre, items] of grupos) {
        const store = tx.objectStore(nombre);
        store.clear();
        for (const item of items) store.put(item);
      }
      if (antes) anotarReemplazo(tx, grupos, antes);
    } catch (error) {
      // Un registro inválido tira acá: se cancela todo, incluido el clear().
      tx.abort();
      await fin.catch(() => undefined);
      throw error;
    }
    await fin;
  }

  /** Los ids de cada store, leídos dentro de la transacción del reemplazo. */
  private async idsPorStore(tx: IDBTransaction): Promise<Map<Store, Set<string>>> {
    const ids = new Map<Store, Set<string>>();
    for (const store of TODOS_LOS_STORES) {
      const claves = await resultado(tx.objectStore(store).getAllKeys());
      ids.set(store, new Set(claves.map(String)));
    }
    return ids;
  }

  async contar(): Promise<{ sesiones: number; series: number; rutinas: number }> {
    const tx = this.c.db.transaction([STORES.sesiones, STORES.series, STORES.rutinas], 'readonly');
    const [sesiones, series, rutinas] = await Promise.all([
      resultado(tx.objectStore(STORES.sesiones).count()),
      resultado(tx.objectStore(STORES.series).count()),
      resultado(tx.objectStore(STORES.rutinas).count()),
    ]);
    return { sesiones, series, rutinas };
  }
}

/** Lo que no va en IndexedDB porque se lee de forma síncrona (localStorage). */
export interface DatosDelTelefono {
  preferencias: PreferenciasRepository;
  cronometro: CronometroRepository;
}

export interface OpcionesIDB {
  nombreDB?: string;
  /** Con la sincronización prendida, cada escritura deja su pendiente para subir. */
  registrarCambios?: boolean;
}

export async function crearRepositoriosIDB(
  telefono: DatosDelTelefono,
  { nombreDB, registrarCambios = false }: OpcionesIDB = {},
): Promise<Repositorios> {
  const db = await abrirDB(nombreDB);
  const c: Conexion = { db, registrarCambios };
  return {
    ejercicios: new EjercicioRepositoryIDB(c),
    rutinas: new RutinaRepositoryIDB(c),
    dias: new DiaRutinaRepositoryIDB(c),
    ejerciciosEnRutina: new EjercicioEnRutinaRepositoryIDB(c),
    sesiones: new SesionRepositoryIDB(c),
    series: new SerieRepositoryIDB(c),
    respaldo: new RespaldoRepositoryIDB(c),
    sync: new SyncRepositoryIDB(db),
    ...telefono,
  };
}
