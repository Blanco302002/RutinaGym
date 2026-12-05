// Contratos de acceso a datos. La app solo conoce estas interfaces.
// Las implementa IndexedDB (./indexeddb): la app funciona siempre offline.
// La API se usa para sincronizar (SyncRepository + ClienteSync), no para leer.
// Todo es async a propósito: así una implementación remota encaja igual.

import type { EstadoCronometro } from '../dominio/cronometro';
import type {
  DatosGuardados,
  DiaRutina,
  Ejercicio,
  EjercicioEnRutina,
  NuevaSerie,
  Preferencias,
  ResumenSesion,
  Rutina,
  Serie,
  Sesion,
} from './modelos';

export interface EjercicioRepository {
  obtener(id: string): Promise<Ejercicio | undefined>;
  listar(): Promise<Ejercicio[]>;
  guardar(ejercicio: Ejercicio): Promise<void>;
  /** Solo para ejercicios sin historial (las reglas están en dominio/rutinas.ts). */
  eliminar(id: string): Promise<void>;
}

export interface RutinaRepository {
  obtener(id: string): Promise<Rutina | undefined>;
  /** Por fecha de creación. */
  listar(): Promise<Rutina[]>;
  guardar(rutina: Rutina): Promise<void>;
  /** Marca esta como activa y todas las demás como no activas, de una vez. */
  activar(id: string): Promise<void>;
  /** Borra la rutina con sus días y ejercicios. No toca el historial. */
  eliminar(id: string): Promise<void>;
}

export interface DiaRutinaRepository {
  obtener(id: string): Promise<DiaRutina | undefined>;
  /** Los días de una rutina, de lunes a domingo. */
  listarPorRutina(rutinaId: string): Promise<DiaRutina[]>;
  guardar(dia: DiaRutina): Promise<void>;
}

export interface EjercicioEnRutinaRepository {
  obtener(id: string): Promise<EjercicioEnRutina | undefined>;
  /** En orden. */
  listarPorDia(diaId: string): Promise<EjercicioEnRutina[]>;
  listarPorRutina(rutinaId: string): Promise<EjercicioEnRutina[]>;
  /** En qué rutinas y días aparece un ejercicio. */
  listarPorEjercicio(ejercicioId: string): Promise<EjercicioEnRutina[]>;
  /** Guarda varios de una vez (ej. al reordenar o al duplicar una rutina). */
  guardar(...items: EjercicioEnRutina[]): Promise<void>;
  eliminar(id: string): Promise<void>;
}

export interface SesionRepository {
  obtener(id: string): Promise<Sesion | undefined>;
  guardar(...sesiones: Sesion[]): Promise<void>;
  /** Todas, de la más reciente a la más vieja. */
  listar(): Promise<Sesion[]>;
  /** Sesiones con fecha entre `desde` y `hasta` (AAAA-MM-DD, ambos incluidos). */
  listarEntre(desde: string, hasta: string): Promise<Sesion[]>;
}

export interface SerieRepository {
  guardarSerie(serie: NuevaSerie): Promise<Serie>;
  eliminarSerie(id: string): Promise<void>;
  /** Todas las series de un ejercicio, de la más vieja a la más nueva. */
  obtenerHistorial(ejercicioId: string): Promise<Serie[]>;
  /** Series de una sesión, en el orden en que se guardaron. */
  obtenerPorSesion(sesionId: string): Promise<Serie[]>;
  /** Cantidad de series y de ejercicios distintos por sesión. */
  resumenPorSesion(): Promise<Record<string, ResumenSesion>>;
}

export interface RespaldoRepository {
  exportar(): Promise<DatosGuardados>;
  /** Reemplaza todos los datos. Si algo falla, no cambia nada. */
  importar(datos: DatosGuardados): Promise<void>;
  contar(): Promise<{ sesiones: number; series: number; rutinas: number }>;
}

/**
 * Preferencias del teléfono. Síncrono a propósito: se leen antes de
 * dibujar la primera pantalla (para no parpadear con otro color).
 */
export interface PreferenciasRepository {
  obtener(): Preferencias;
  guardar(cambios: Partial<Preferencias>): void;
}

/** Estado del cronómetro: sobrevive a cerrar y volver a abrir la app. */
export interface CronometroRepository {
  obtener(): EstadoCronometro;
  guardar(estado: EstadoCronometro): void;
}

// ── Sincronización (fase 3) ─────────────────────────────────

/** Qué se sincroniza: el nombre de cada store (es el mismo "tipo" que usa la API). */
export type TipoSync = 'ejercicios' | 'rutinas' | 'dias' | 'ejerciciosEnRutina' | 'sesiones' | 'series';

/** Un cambio del teléfono listo para subir: el último estado del registro. */
export interface CambioSubida {
  tipo: TipoSync;
  id: string;
  borrado: boolean;
  actualizado: number;
  /** El registro tal como está guardado (no va en los borrados). */
  datos?: unknown;
}

/** Un pendiente leído de la cola: lo que se sube y con qué orden se anotó. */
export interface PendienteSubida extends CambioSubida {
  orden: number;
}

/** Lo que manda el servidor: un registro nuevo o cambiado, o un borrado. */
export interface CambioRemoto {
  tipo: TipoSync;
  id: string;
  borrado: boolean;
  datos?: unknown;
}

export interface EstadoLocalSync {
  /** null: nunca se sincronizó este teléfono. */
  cursor: number | null;
  ultimaSync: number | null;
}

/** El lado del teléfono de la sincronización: la cola de cambios y el cursor. */
export interface SyncRepository {
  estado(): Promise<EstadoLocalSync>;
  contarPendientes(): Promise<number>;
  /** Toda la cola, en orden de referencias (lo referenciado primero), con el estado actual de cada registro. */
  pendientes(): Promise<PendienteSubida[]>;
  /** Anota todo lo que hay como pendiente (primera vez contra un servidor vacío). */
  anotarTodo(): Promise<void>;
  /**
   * De una vez: saca de la cola lo subido (si no volvió a cambiar), aplica lo
   * que vino del servidor (salvo lo que tiene un cambio local más nuevo) y
   * guarda el cursor. Devuelve si cambió algún dato del teléfono.
   */
  confirmar(subidos: PendienteSubida[], remotos: CambioRemoto[], cursor: number, ahora: number): Promise<boolean>;
  /** Primera vez contra un servidor con datos: el teléfono queda igual al servidor. */
  reemplazarTodo(remotos: CambioRemoto[], cursor: number, ahora: number): Promise<void>;
  /** Copia de lo que había antes de reemplazarlo (JSON de un respaldo). */
  guardarRespaldoPrevio(json: string): Promise<void>;
  respaldoPrevio(): Promise<string | undefined>;
}

/** El otro lado: la API. La implementa `fetch` en la app y un servidor falso en los tests. */
export interface ClienteSync {
  sincronizar(pedido: { desde: number | null; cambios: CambioSubida[] }): Promise<RespuestaSync>;
}

export interface RespuestaSync {
  hasta: number;
  cambios: CambioRemoto[];
  rechazados: { tipo: TipoSync; id: string; motivo: string; actual?: unknown }[];
  servidorVacio: boolean;
}

export interface Repositorios {
  ejercicios: EjercicioRepository;
  rutinas: RutinaRepository;
  dias: DiaRutinaRepository;
  ejerciciosEnRutina: EjercicioEnRutinaRepository;
  sesiones: SesionRepository;
  series: SerieRepository;
  respaldo: RespaldoRepository;
  preferencias: PreferenciasRepository;
  cronometro: CronometroRepository;
  sync: SyncRepository;
}
