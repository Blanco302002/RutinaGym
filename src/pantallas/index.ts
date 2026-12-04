// Qué pantalla dibuja cada ruta.

import type { Contexto, Pantalla } from '../ui/contexto';
import type { Ruta, RutaDe } from '../ui/router';
import { pantallaAjustes } from './ajustes';
import { pantallaCronometro } from './cronometro';
import { pantallaEvolucion } from './evolucion';
import { pantallaHistorial } from './historial';
import { pantallaHoy } from './hoy';
import {
  pantallaAgregarEjercicio,
  pantallaEditorDia,
  pantallaEditorRutina,
  pantallaFormEjercicio,
  pantallaRutinas,
} from './rutinas';
import { pantallaSesion } from './sesion';

type TablaDePantallas = { [P in Ruta['pantalla']]: Pantalla<RutaDe<P>> };

const PANTALLAS: TablaDePantallas = {
  hoy: pantallaHoy,
  historial: pantallaHistorial,
  sesion: pantallaSesion,
  ejercicio: pantallaEvolucion,
  cronometro: pantallaCronometro,
  ajustes: pantallaAjustes,
  rutinas: pantallaRutinas,
  rutina: pantallaEditorRutina,
  dia: pantallaEditorDia,
  agregar: pantallaAgregarEjercicio,
  item: pantallaFormEjercicio,
  nuevo: pantallaFormEjercicio,
  editarEjercicio: pantallaFormEjercicio,
  nuevoEjercicio: pantallaFormEjercicio,
};

export function dibujarPantalla(contenedor: HTMLElement, ctx: Contexto, ruta: Ruta): Promise<void> {
  const pantalla = PANTALLAS[ruta.pantalla] as Pantalla;
  return pantalla(contenedor, ctx, ruta);
}
