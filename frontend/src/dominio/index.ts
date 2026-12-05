// Raíz de composición del dominio: arma los servicios con sus dependencias
// (inyección por constructor). La UI y los tests piden el dominio acá y no
// construyen servicios por su cuenta.

import type { Repositorios } from '../datos';
import type { ClienteSync } from '../datos/repositorios';
import { Entrenamiento } from './entrenamiento';
import { BusEventos } from './eventos';
import { relojDelSistema, type Reloj } from './reloj';
import { RespaldoService } from './respaldo';
import { EjercicioService, InicializadorRutinas, RutinaService, SEMILLA_DEL_CODIGO, type Semilla } from './rutinas';
import { SyncService } from './sync';

export interface Dominio {
  eventos: BusEventos;
  reloj: Reloj;
  rutinas: RutinaService;
  ejercicios: EjercicioService;
  inicializador: InicializadorRutinas;
  entrenamiento: Entrenamiento;
  respaldo: RespaldoService;
  /** Solo si hay una API configurada. */
  sync?: SyncService;
}

export interface OpcionesDominio {
  reloj?: Reloj;
  semilla?: Semilla;
  /** La API con la que sincronizar; sin ella la app es solo local. */
  clienteSync?: ClienteSync;
}

export function crearDominio(repos: Repositorios, opciones: OpcionesDominio = {}): Dominio {
  const reloj = opciones.reloj ?? relojDelSistema;
  const eventos = new BusEventos();
  const ejercicios = new EjercicioService(repos, eventos);
  const rutinas = new RutinaService(repos, ejercicios, reloj, eventos, opciones.semilla ?? SEMILLA_DEL_CODIGO);
  const inicializador = new InicializadorRutinas(repos, rutinas);
  const respaldo = new RespaldoService(repos, inicializador, reloj, eventos);
  return {
    eventos,
    reloj,
    rutinas,
    ejercicios,
    inicializador,
    entrenamiento: new Entrenamiento(repos, rutinas, reloj, eventos),
    respaldo,
    sync: opciones.clienteSync && new SyncService(repos, opciones.clienteSync, respaldo, reloj, eventos),
  };
}
