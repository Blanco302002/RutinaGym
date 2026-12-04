// Lista de rutinas, con "+ Nueva rutina" (de cero o duplicando una existente).

import type { Rutina } from '../../datos';
import type { RutinaCompleta } from '../../dominio/rutinas';
import { escapar, plural } from '../../util/formato';
import { cabecera } from '../../ui/componentes';
import type { Contexto, Pantalla } from '../../ui/contexto';
import { icono } from '../../ui/iconos';
import { hash, navegar, type RutaDe } from '../../ui/router';
import { alVolver } from './comun';

function filaRutina(c: RutinaCompleta): string {
  const entrenamientos = c.dias.filter((d) => d.dia.tipo === 'entrenamiento').length;
  return `
    <li>
      <a class="fila-link" href="${hash('rutina', c.rutina.id)}">
        <span class="fila-link-texto">
          <span class="fila-link-titulo">${escapar(c.rutina.nombre)}</span>
          <span class="fila-link-sub">${plural(entrenamientos, 'día', 'días')} de entrenamiento</span>
        </span>
        ${c.rutina.activa ? '<span class="insignia-activa">Activa</span>' : ''}
        ${icono('chevronRight', 'fila-link-flecha')}
      </a>
    </li>`;
}

function opcionesNueva(rutinas: Rutina[]): string {
  const duplicables = rutinas
    .map(
      (r) =>
        `<button type="button" class="btn-opcion btn-opcion--simple" data-duplicar="${escapar(r.id)}">${escapar(r.nombre)}</button>`,
    )
    .join('');
  return `
    <div class="nueva-rutina">
      <button type="button" class="btn-accion btn-accion--ancho" data-accion="nueva" aria-expanded="false">
        ${icono('plus')}<span>Nueva rutina</span>
      </button>
      <div class="nueva-opciones" hidden>
        <button type="button" class="btn-opcion" data-accion="cero">
          ${icono('plus')}<span><strong>Empezar de cero</strong><small>Los 7 días en descanso, para armarla a tu gusto.</small></span>
        </button>
        <button type="button" class="btn-opcion" data-accion="duplicar">
          ${icono('history')}<span><strong>Duplicar una existente</strong><small>Copia días y ejercicios.</small></span>
        </button>
        <div class="duplicar-lista" hidden>
          <p class="seccion-titulo">¿Cuál querés duplicar?</p>
          ${duplicables}
        </div>
      </div>
    </div>`;
}

async function duplicarYAbrir(ctx: Contexto, rutinaId: string): Promise<void> {
  const copia = await ctx.rutinas.duplicar(rutinaId);
  navegar(hash('rutina', copia.id));
}

export const pantallaRutinas: Pantalla<RutaDe<'rutinas'>> = async (contenedor, ctx) => {
  const rutinas = await ctx.rutinas.listar();
  const completas = (await Promise.all(rutinas.map((r) => ctx.rutinas.completa(r.id)))).filter((c) => !!c);

  contenedor.innerHTML = `
    ${cabecera({ titulo: 'Rutinas', atras: true })}
    <main class="container contenido">
      <ul class="lista">${completas.map(filaRutina).join('')}</ul>
      ${opcionesNueva(rutinas)}
    </main>`;

  alVolver(contenedor, '#/ajustes');
  contenedor.addEventListener('click', async (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-accion], [data-duplicar]');
    if (!el) return;
    if (el.dataset.duplicar) return duplicarYAbrir(ctx, el.dataset.duplicar);
    switch (el.dataset.accion) {
      case 'nueva': {
        const opciones = contenedor.querySelector<HTMLElement>('.nueva-opciones')!;
        opciones.hidden = !opciones.hidden;
        el.setAttribute('aria-expanded', String(!opciones.hidden));
        return;
      }
      case 'cero': {
        const nueva = await ctx.rutinas.crearDesdeCero('Nueva rutina');
        return navegar(hash('rutina', nueva.id));
      }
      case 'duplicar':
        // Con una sola rutina no hay nada que elegir.
        if (rutinas.length === 1) return duplicarYAbrir(ctx, rutinas[0].id);
        contenedor.querySelector<HTMLElement>('.duplicar-lista')!.hidden = false;
    }
  });
};
