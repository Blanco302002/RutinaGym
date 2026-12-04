// Modos del formulario de ejercicio (patrón Strategy). Cada modo sabe su
// título, a dónde vuelve, qué campos muestra, cómo guarda y cómo elimina;
// la pantalla solo dibuja y delega.

import type { Ejercicio, EjercicioEnRutina } from '../../datos';
import { exito, fallo, type Resultado } from '../../dominio/resultado';
import type { DatosEjercicio, ErroresEjercicio } from '../../dominio/rutinas';
import type { Contexto } from '../../ui/contexto';
import type { OpcionesConfirmar } from '../../ui/dialogo';
import { hash, type Ruta, type RutaDe, volver, volverA } from '../../ui/router';

export interface Eliminacion {
  etiqueta: string;
  ayuda: string;
  confirmacion: OpcionesConfirmar;
  ejecutar(): Promise<void>;
}

export interface ModoFormulario {
  titulo: string;
  /** Destino del botón "← Atrás" si no hay historial de navegación. */
  atras: string;
  nombreInicial: string;
  /** Nombre del ejercicio que ya existe (para avisar que renombrarlo cambia todo). */
  nombreExistente?: string;
  /** Valores iniciales de series, reps y notas. Sin esto, el formulario es solo el nombre. */
  base?: Pick<EjercicioEnRutina, 'series' | 'reps' | 'notas'>;
  /** Texto de ayuda o aviso arriba del formulario. */
  aviso?: { texto: string; destacado: boolean };
  eliminacion?: Eliminacion;
  guardar(datos: DatosEjercicio): Promise<Resultado<void, ErroresEjercicio>>;
}

const BASE_NUEVA = { series: 3, reps: '8-12', notas: '' };

/** Pasa un error de nombre (string) al formato de errores por campo. */
function enCampoNombre(resultado: Resultado<unknown>): Resultado<void, ErroresEjercicio> {
  return resultado.ok ? exito() : fallo({ nombre: resultado.error });
}

/** Historial → Ejercicios → "+ Nuevo ejercicio": solo el nombre, sin rutina. */
function modoCrear(ctx: Contexto): ModoFormulario {
  const atras = '#/historial/ejercicios';
  return {
    titulo: 'Nuevo ejercicio',
    atras,
    nombreInicial: '',
    aviso: {
      texto: 'Se crea en tu lista de ejercicios. Para entrenarlo, agregalo a un día desde Ajustes → Rutinas.',
      destacado: false,
    },
    guardar: async (datos) => {
      const r = enCampoNombre(await ctx.ejercicios.crear(datos.nombre));
      if (r.ok) volver(atras);
      return r;
    },
  };
}

/** Agregar a un día (desde el buscador): uno que existe o uno nuevo por nombre. */
async function modoNuevo(ctx: Contexto, ruta: RutaDe<'nuevo'>): Promise<ModoFormulario> {
  const ejercicio = ruta.ejercicioId ? await ctx.repos.ejercicios.obtener(ruta.ejercicioId) : undefined;
  // Si ya está en alguna rutina, se proponen las mismas series, reps y notas.
  const usos = ejercicio ? await ctx.repos.ejerciciosEnRutina.listarPorEjercicio(ejercicio.id) : [];
  return {
    titulo: 'Nuevo ejercicio',
    atras: hash('agregar', ruta.diaId),
    nombreInicial: ejercicio?.nombre ?? ruta.nombre ?? '',
    nombreExistente: ejercicio?.nombre,
    base: usos[0] ?? BASE_NUEVA,
    guardar: async (datos) => {
      const r = await ctx.ejercicios.agregarADia(ruta.diaId, { ...datos, ejercicioId: ejercicio?.id });
      if (!r.ok) return r;
      volverA(hash('dia', ruta.diaId)); // saltea el buscador
      return exito();
    },
  };
}

/**
 * Editar en la rutina. Desde Ajustes, "Eliminar" lo saca de ese día; desde
 * Historial, lo saca de todas las rutinas.
 */
function modoEditar(
  ctx: Contexto,
  item: EjercicioEnRutina,
  ejercicio: Ejercicio,
  desdeHistorial: boolean,
): ModoFormulario {
  const atras = desdeHistorial ? hash('ejercicio', ejercicio.id) : hash('dia', item.diaId);
  return {
    titulo: 'Editar ejercicio',
    atras,
    nombreInicial: ejercicio.nombre,
    nombreExistente: ejercicio.nombre,
    base: item,
    eliminacion: desdeHistorial
      ? eliminarDeTodas(ctx, ejercicio)
      : {
          etiqueta: 'Eliminar',
          ayuda: 'Eliminar lo saca de este día de la rutina. Si tiene series registradas, su historial se conserva.',
          confirmacion: {
            titulo: `¿Sacar "${ejercicio.nombre}" de la rutina?`,
            mensaje: 'Se saca de este día. Si tiene series registradas, se conserva con todo su historial.',
            confirmar: 'Eliminar',
            peligro: true,
          },
          ejecutar: async () => {
            await ctx.ejercicios.quitarDeRutina(item.id);
            volverA(atras);
          },
        },
    guardar: async (datos) => {
      const r = await ctx.ejercicios.actualizarEnRutina(item.id, datos);
      if (r.ok) volver(atras);
      return r;
    },
  };
}

/** Desde Historial, cuando el ejercicio no está en la rutina activa: solo el nombre. */
function modoSoloNombre(ctx: Contexto, ejercicio: Ejercicio): ModoFormulario {
  const atras = hash('ejercicio', ejercicio.id);
  return {
    titulo: 'Editar ejercicio',
    atras,
    nombreInicial: ejercicio.nombre,
    nombreExistente: ejercicio.nombre,
    aviso: { texto: 'Este ejercicio no está en la rutina activa: solo podés cambiarle el nombre.', destacado: true },
    eliminacion: eliminarDeTodas(ctx, ejercicio),
    guardar: async (datos) => {
      const r = enCampoNombre(await ctx.ejercicios.renombrar(ejercicio.id, datos.nombre));
      if (r.ok) volver(atras);
      return r;
    },
  };
}

function eliminarDeTodas(ctx: Contexto, ejercicio: Ejercicio): Eliminacion {
  return {
    etiqueta: 'Eliminar ejercicio',
    ayuda: 'Se saca de todas las rutinas. Si tiene series registradas, su historial se conserva.',
    confirmacion: {
      titulo: `¿Eliminar "${ejercicio.nombre}"?`,
      mensaje: 'Se saca de todas las rutinas. Si tiene series registradas, su historial se conserva.',
      confirmar: 'Eliminar',
      peligro: true,
    },
    ejecutar: async () => {
      await ctx.ejercicios.eliminar(ejercicio.id);
      volverA('#/historial/ejercicios'); // saltea la evolución
    },
  };
}

/** Desde Historial → Editar: el primer uso en la rutina activa, o solo el nombre. */
async function modoDesdeHistorial(ctx: Contexto, ejercicioId: string): Promise<ModoFormulario | undefined> {
  const ejercicio = await ctx.repos.ejercicios.obtener(ejercicioId);
  if (!ejercicio) return undefined;
  const activa = await ctx.rutinas.activa();
  const usos = (await ctx.repos.ejerciciosEnRutina.listarPorEjercicio(ejercicio.id)).filter(
    (i) => i.rutinaId === activa?.id,
  );
  const item = usos.sort((a, b) => a.diaId.localeCompare(b.diaId) || a.orden - b.orden)[0];
  return item ? modoEditar(ctx, item, ejercicio, true) : modoSoloNombre(ctx, ejercicio);
}

/** Elige el modo según la ruta (o undefined si lo pedido ya no existe). */
export async function resolverModo(ctx: Contexto, ruta: Ruta): Promise<ModoFormulario | undefined> {
  switch (ruta.pantalla) {
    case 'nuevoEjercicio':
      return modoCrear(ctx);
    case 'nuevo':
      return modoNuevo(ctx, ruta);
    case 'editarEjercicio':
      return modoDesdeHistorial(ctx, ruta.id);
    case 'item': {
      const item = await ctx.repos.ejerciciosEnRutina.obtener(ruta.id);
      const ejercicio = item && (await ctx.repos.ejercicios.obtener(item.ejercicioId));
      return item && ejercicio ? modoEditar(ctx, item, ejercicio, false) : undefined;
    }
    default:
      return undefined;
  }
}
