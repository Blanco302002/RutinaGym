// Formulario de ejercicio: nombre, series, repeticiones y notas. Qué hace
// al guardar o eliminar lo decide el modo (ver modosFormulario.ts).

import { LIMITES } from '../../dominio/limites';
import type { DatosEjercicio, ErroresEjercicio } from '../../dominio/rutinas';
import { escapar } from '../../util/formato';
import { cabecera } from '../../ui/componentes';
import type { Pantalla } from '../../ui/contexto';
import { confirmar } from '../../ui/dialogo';
import { icono } from '../../ui/iconos';
import { hash } from '../../ui/router';
import { crearStepper, type Stepper } from '../../ui/stepper';
import { alVolver, error, noEncontrado } from './comun';
import { resolverModo, type ModoFormulario } from './modosFormulario';

function htmlAviso(modo: ModoFormulario): string {
  if (!modo.aviso) return '';
  return modo.aviso.destacado
    ? `<p class="aviso">${icono('pencil')}<span>${escapar(modo.aviso.texto)}</span></p>`
    : `<p class="campo-ayuda">${escapar(modo.aviso.texto)}</p>`;
}

function htmlDetalle(modo: ModoFormulario): string {
  if (!modo.base) return '';
  return `
    <div class="campo" data-campo-series>
      <span data-error="series"></span>
    </div>
    <label class="campo">
      <span class="campo-etiqueta">Repeticiones</span>
      <input class="campo-input" type="text" data-campo="reps" maxlength="${LIMITES.reps}"
             value="${escapar(modo.base.reps)}" placeholder="Ej. 6-10, al fallo" autocomplete="off" enterkeyhint="next">
      <span data-error="reps"></span>
    </label>
    <label class="campo">
      <span class="campo-etiqueta campo-etiqueta--con-contador">Notas
        <span class="contador" data-contador>0/${LIMITES.notas}</span></span>
      <textarea class="campo-input campo-textarea" data-campo="notas" maxlength="${LIMITES.notas}" rows="3"
                placeholder="Opcional. Ej. Subí la pelvis al final.">${escapar(modo.base.notas)}</textarea>
      <span data-error="notas"></span>
    </label>`;
}

function htmlEliminar(modo: ModoFormulario): string {
  if (!modo.eliminacion) return '';
  const { etiqueta, ayuda } = modo.eliminacion;
  return `<button type="button" class="btn-peligro" data-accion="eliminar">${icono('trash')}<span>${escapar(etiqueta)}</span></button>
          <p class="campo-ayuda">${escapar(ayuda)}</p>`;
}

function htmlFormulario(modo: ModoFormulario): string {
  return `
    ${cabecera({ titulo: modo.titulo, atras: true })}
    <main class="container contenido formulario">
      ${htmlAviso(modo)}
      <label class="campo">
        <span class="campo-etiqueta">Nombre</span>
        <input class="campo-input" type="text" data-campo="nombre" maxlength="${LIMITES.nombre}"
               value="${escapar(modo.nombreInicial)}" autocomplete="off" enterkeyhint="next">
        <p class="campo-ayuda campo-ayuda--aviso" data-aviso-nombre hidden>
          El nombre cambia en todas las rutinas y en el historial.</p>
        <span data-error="nombre"></span>
      </label>
      ${htmlDetalle(modo)}
      <div class="acciones-pie">
        <button type="button" class="btn-principal" data-accion="guardar">${icono('check')}<span>Guardar</span></button>
        ${htmlEliminar(modo)}
      </div>
    </main>`;
}

/** Campos vivos del formulario. */
class Campos {
  readonly nombre: HTMLInputElement;
  private readonly reps?: HTMLInputElement;
  private readonly notas?: HTMLTextAreaElement;
  private readonly series?: Stepper;

  constructor(
    private readonly contenedor: HTMLElement,
    modo: ModoFormulario,
  ) {
    const campo = <T extends HTMLElement>(n: string) => contenedor.querySelector<T>(`[data-campo="${n}"]`) ?? undefined;
    this.nombre = campo<HTMLInputElement>('nombre')!;
    this.reps = campo<HTMLInputElement>('reps');
    this.notas = campo<HTMLTextAreaElement>('notas');
    if (modo.base) {
      this.series = crearStepper({
        etiqueta: 'Series',
        valor: modo.base.series,
        paso: 1,
        min: LIMITES.seriesMin,
        max: LIMITES.seriesMax,
        teclado: 'numeric',
      });
      contenedor.querySelector('[data-campo-series]')!.prepend(this.series.elemento);
    }
    this.conectarAvisos(modo);
  }

  /** Aviso al renombrar uno que existe, y contador de las notas. */
  private conectarAvisos(modo: ModoFormulario): void {
    const aviso = this.contenedor.querySelector<HTMLElement>('[data-aviso-nombre]')!;
    this.nombre.addEventListener('input', () => {
      aviso.hidden = !modo.nombreExistente || this.nombre.value.trim() === modo.nombreExistente;
    });
    const contador = this.contenedor.querySelector<HTMLElement>('[data-contador]');
    const contar = () => {
      if (contador && this.notas) contador.textContent = `${this.notas.value.length}/${LIMITES.notas}`;
    };
    this.notas?.addEventListener('input', contar);
    contar();
  }

  datos(): DatosEjercicio {
    return {
      nombre: this.nombre.value,
      series: this.series?.valor() ?? 1,
      reps: this.reps?.value ?? '',
      notas: this.notas?.value ?? '',
    };
  }

  mostrarErrores(errores: ErroresEjercicio): void {
    for (const el of this.contenedor.querySelectorAll<HTMLElement>('[data-error]')) {
      el.innerHTML = error(errores[el.dataset.error as keyof ErroresEjercicio]);
    }
    this.contenedor.querySelector('.campo-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

export const pantallaFormEjercicio: Pantalla = async (contenedor, ctx, ruta) => {
  const modo = await resolverModo(ctx, ruta);
  if (!modo) {
    const atras = ruta.pantalla === 'editarEjercicio' ? hash('ejercicio', ruta.id) : '#/rutinas';
    return noEncontrado(contenedor, 'Ejercicio', atras);
  }

  contenedor.innerHTML = htmlFormulario(modo);
  alVolver(contenedor, modo.atras);
  const campos = new Campos(contenedor, modo);

  contenedor.addEventListener('click', async (e) => {
    const accion = (e.target as HTMLElement).closest<HTMLElement>('[data-accion]')?.dataset.accion;
    if (accion === 'guardar') {
      const resultado = await modo.guardar(campos.datos());
      if (!resultado.ok) campos.mostrarErrores(resultado.error);
    } else if (accion === 'eliminar' && modo.eliminacion) {
      if (await confirmar(modo.eliminacion.confirmacion)) await modo.eliminacion.ejecutar();
    }
  });
};
