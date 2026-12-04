// Modal a pantalla completa para cargar una serie de un ejercicio.

import type { Serie, Tecnica } from '../datos';
import type { EstadoDeCarga } from '../dominio/entrenamiento';
import { type OpcionesResumen, precarga, type ResumenEjercicio, resumenEjercicio } from '../dominio/estadisticas';
import { LIMITES } from '../dominio/limites';
import { objetivo, repsMinimas } from '../dominio/rutinas';
import { fechaConDia } from '../util/fechas';
import { escapar, numero } from '../util/formato';
import { NOMBRE_TECNICA } from './componentes';
import type { Contexto } from './contexto';
import { confirmar } from './dialogo';
import { icono, type NombreIcono } from './iconos';
import { crearStepper, type Stepper } from './stepper';

/** El ejercicio tal como está en la rutina activa. */
export interface EjercicioParaCargar {
  id: string;
  nombre: string;
  series: number;
  reps: string;
  notas: string;
}

export interface OpcionesModal {
  ctx: Contexto;
  dia: number;
  ejercicio: EjercicioParaCargar;
  /** Se llama al cerrar. `cambios`: si se guardó algo. */
  alCerrar(cambios: boolean): void;
  /** Tocar el nombre: ir a la evolución del ejercicio. */
  alVerEvolucion(ejercicioId: string): void;
}

const PASO_PESO = 2.5;

function serieCorta(s: Pick<Serie, 'peso' | 'reps'>): string {
  return `${numero(s.peso)}×${s.reps}`;
}

function htmlEncabezado(ejercicio: EjercicioParaCargar): string {
  return `
    <div class="modal-barra">
      <button type="button" class="btn-redondo" data-accion="cerrar" aria-label="Cerrar">${icono('x')}</button>
    </div>
    <button type="button" class="modal-titulo" data-accion="evolucion">
      <span>${escapar(ejercicio.nombre)}</span>
      <span class="modal-titulo-link">Ver evolución ${icono('arrowRight')}</span>
    </button>
    <p class="modal-objetivo"><span class="series">${escapar(objetivo(ejercicio))}</span>
      ${ejercicio.notas ? `<span class="nota">${escapar(ejercicio.notas)}</span>` : ''}</p>`;
}

function htmlMarca(s: Pick<Serie, 'peso' | 'reps'> | undefined): string {
  return s ? `${numero(s.peso)} kg <small>×${s.reps}</small>` : '—';
}

/** Inicial, máximo y la última vez: lo que se mira antes de cargar la serie. */
function htmlReferencias(resumen: ResumenEjercicio): string {
  const ultimaVez = resumen.ultimaVez
    ? `<div class="dato dato--ancho">
         <span class="dato-etiqueta">Última vez · ${fechaConDia(resumen.ultimaVez.fecha)}</span>
         <span class="chips">${resumen.ultimaVez.series
           .map((s) => `<span class="chip"><small>${s.numero}</small>${serieCorta(s)}</span>`)
           .join('')}</span>
       </div>`
    : `<div class="dato dato--ancho"><span class="dato-etiqueta">Última vez</span>
         <span class="dato-valor dato-valor--tenue">Primera vez que lo cargás</span></div>`;
  return `
    <section class="datos" aria-label="Referencias">
      <div class="dato">
        <span class="dato-etiqueta">Inicial</span>
        <span class="dato-valor">${htmlMarca(resumen.inicial?.serie)}</span>
      </div>
      <div class="dato">
        <span class="dato-etiqueta">Máximo</span>
        <span class="dato-valor">${htmlMarca(resumen.maximo)}</span>
      </div>
      ${ultimaVez}
    </section>`;
}

export function abrirModalSerie(op: OpcionesModal): void {
  const { ctx, dia, ejercicio } = op;
  const total = ejercicio.series;

  const modal = document.createElement('div');
  modal.className = 'modal-serie';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', `Cargar serie: ${ejercicio.nombre}`);
  document.body.append(modal);
  document.body.classList.add('modal-abierto');

  let cambios = false;
  let stepperPeso: Stepper | undefined;
  let stepperReps: Stepper | undefined;
  let sesionId: string | undefined;

  function cerrar(): void {
    modal.classList.add('modal-serie--saliendo');
    document.body.classList.remove('modal-abierto');
    window.setTimeout(() => modal.remove(), 180);
    op.alCerrar(cambios);
  }

  // Para el peso inicial: la 1.ª serie hecha con la rutina activa.
  let opcionesResumen: OpcionesResumen | undefined;

  async function cargar(): Promise<void> {
    const [estado, sesiones, activa] = await Promise.all([
      ctx.entrenamiento.estadoDeCarga(dia, ejercicio.id),
      ctx.repos.sesiones.listar(),
      ctx.rutinas.activa(),
    ]);
    opcionesResumen = { sesiones: new Map(sesiones.map((s) => [s.id, s])), rutinaId: activa?.id };
    sesionId = estado.sesionId;
    // Ya cargó todas las series pero no calificó: directo a la técnica.
    if (!estado.completado && estado.deHoy.length >= total) {
      dibujarTecnica();
      return;
    }
    dibujarCarga(estado);
  }

  function dibujarCarga({ historial, deHoy, completado, numero: numeroSerie }: EstadoDeCarga): void {
    const resumen = resumenEjercicio(historial, sesionId, opcionesResumen);
    const valores = precarga(historial, sesionId, numeroSerie, repsMinimas(ejercicio.reps) ?? 10);
    const extra = numeroSerie > total;

    modal.innerHTML = `
      <div class="modal-contenido container">
        ${htmlEncabezado(ejercicio)}
        ${htmlReferencias(resumen)}

        <div class="serie-actual">
          <span class="serie-actual-numero">${extra ? `Serie extra ${numeroSerie}` : `Serie ${numeroSerie} <small>de ${total}</small>`}</span>
          ${
            deHoy.length
              ? `<span class="serie-actual-hoy">Hoy: ${deHoy.map(serieCorta).join(' · ')}
                   <button type="button" class="btn-texto" data-accion="borrar">${icono('trash')} Borrar última</button></span>`
              : ''
          }
        </div>

        <div class="steppers"></div>
      </div>
      <div class="modal-pie container">
        <button type="button" class="btn-principal" data-accion="guardar">${icono('check')} Guardar serie ${numeroSerie}</button>
        ${
          deHoy.length && !completado
            ? '<button type="button" class="btn-secundario" data-accion="terminar">Terminar ejercicio</button>'
            : ''
        }
      </div>`;

    stepperPeso = crearStepper({
      etiqueta: 'Peso',
      valor: valores.peso,
      paso: PASO_PESO,
      sufijo: 'kg',
      min: LIMITES.pesoMin,
      max: LIMITES.pesoMax,
      teclado: 'decimal',
    });
    stepperReps = crearStepper({
      etiqueta: 'Repeticiones',
      valor: valores.reps,
      paso: 1,
      min: LIMITES.repsSerieMin,
      max: LIMITES.repsSerieMax,
      teclado: 'numeric',
    });
    modal.querySelector('.steppers')!.append(stepperPeso.elemento, stepperReps.elemento);
  }

  function dibujarTecnica(): void {
    const opciones: [Tecnica, NombreIcono][] = [
      ['bien', 'check'],
      ['dudosa', 'minus'],
      ['mala', 'x'],
    ];
    modal.innerHTML = `
      <div class="modal-contenido container">
        ${htmlEncabezado(ejercicio)}
        <div class="tecnica-pregunta">
          <h2>¿Cómo estuvo la técnica?</h2>
          <div class="tecnica-opciones">
            ${opciones
              .map(
                ([valor, ic]) => `
              <button type="button" class="btn-tecnica btn-tecnica--${valor}" data-tecnica="${valor}">
                ${icono(ic)}<span>${NOMBRE_TECNICA[valor]}</span>
              </button>`,
              )
              .join('')}
          </div>
        </div>
      </div>`;
  }

  async function guardar(boton: HTMLElement): Promise<void> {
    if (!stepperPeso || !stepperReps) return;
    (boton as HTMLButtonElement).disabled = true;
    const { sesion, cantidad } = await ctx.entrenamiento.guardarSerie(
      dia,
      ejercicio.id,
      stepperPeso.valor(),
      stepperReps.valor(),
    );
    cambios = true;
    sesionId = sesion.id;
    // Última serie: calificar técnica antes de cerrar.
    if (cantidad === total && !sesion.completados.includes(ejercicio.id)) dibujarTecnica();
    else cerrar();
  }

  async function borrarUltima(): Promise<void> {
    if (!sesionId) return;
    const ok = await confirmar({
      titulo: '¿Borrar la última serie?',
      mensaje: 'Se borra la última serie que cargaste hoy en este ejercicio.',
      confirmar: 'Borrar',
      peligro: true,
    });
    if (!ok) return;
    await ctx.entrenamiento.borrarUltimaSerie(sesionId, ejercicio.id);
    cambios = true;
    await cargar();
  }

  async function calificar(tecnica: Tecnica): Promise<void> {
    const sesion = sesionId ?? (await ctx.entrenamiento.asegurarSesion(dia)).id;
    await ctx.entrenamiento.calificar(sesion, ejercicio.id, tecnica);
    cambios = true;
    cerrar();
  }

  const ACCIONES: Record<string, (boton: HTMLElement) => void | Promise<void>> = {
    cerrar,
    evolucion: () => {
      cerrar();
      op.alVerEvolucion(ejercicio.id);
    },
    guardar,
    terminar: dibujarTecnica,
    borrar: borrarUltima,
  };

  modal.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-accion], [data-tecnica]');
    if (!el) return;
    if (el.dataset.tecnica) void calificar(el.dataset.tecnica as Tecnica);
    else if (el.dataset.accion && Object.hasOwn(ACCIONES, el.dataset.accion)) void ACCIONES[el.dataset.accion](el);
  });

  void cargar();
}
