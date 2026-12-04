// Editor de rutina: nombre, los 7 días, "Usar esta rutina" y "Eliminar rutina".

import type { Rutina } from '../../datos';
import { LIMITES } from '../../dominio/limites';
import { NOMBRES_DIAS, type DiaCompleto } from '../../dominio/rutinas';
import { escapar, plural } from '../../util/formato';
import { cabecera } from '../../ui/componentes';
import type { Pantalla } from '../../ui/contexto';
import { confirmar } from '../../ui/dialogo';
import { icono } from '../../ui/iconos';
import { hash, type RutaDe, volverA } from '../../ui/router';
import { alConfirmar, alVolver, error, mensajeDe, noEncontrado } from './comun';

// Mensaje del último intento fallido, para mostrarlo al redibujar.
let mensajeRutina: string | undefined;

function filaDia({ dia, ejercicios }: DiaCompleto): string {
  const descanso = dia.tipo === 'descanso';
  const detalle = descanso ? 'Descanso' : `${escapar(dia.nombre)} · ${plural(ejercicios.length, 'ejercicio')}`;
  return `
    <li>
      <a class="fila-link" href="${hash('dia', dia.id)}">
        <span class="fila-link-letra" aria-hidden="true">${NOMBRES_DIAS[dia.dia][0]}</span>
        <span class="fila-link-texto">
          <span class="fila-link-titulo">${NOMBRES_DIAS[dia.dia]}</span>
          <span class="fila-link-sub ${descanso ? 'fila-link-sub--descanso' : ''}">${detalle}</span>
        </span>
        ${icono('chevronRight', 'fila-link-flecha')}
      </a>
    </li>`;
}

/** Por qué no se puede eliminar (o vacío si se puede). */
function motivoNoBorrar(rutina: Rutina, cantidad: number): string {
  if (cantidad === 1) return 'Es la única rutina: no se puede eliminar.';
  return rutina.activa ? 'Es la rutina activa: activá otra para poder eliminarla.' : '';
}

function acciones(rutina: Rutina, motivo: string): string {
  const usar = rutina.activa
    ? `<p class="aviso-ok">${icono('check')}<span>Esta es la rutina que ves en la pantalla Rutina.</span></p>`
    : `<button type="button" class="btn-principal" data-accion="usar">${icono('check')}<span>Usar esta rutina</span></button>`;
  return `
    <div class="acciones-pie">
      ${usar}
      <button type="button" class="btn-peligro" data-accion="eliminar" ${motivo ? 'disabled' : ''}>
        ${icono('trash')}<span>Eliminar rutina</span>
      </button>
      ${motivo ? `<p class="campo-ayuda">${motivo}</p>` : ''}
    </div>`;
}

export const pantallaEditorRutina: Pantalla<RutaDe<'rutina'>> = async (contenedor, ctx, ruta) => {
  const [completa, todas] = await Promise.all([ctx.rutinas.completa(ruta.id), ctx.rutinas.listar()]);
  if (!completa) return noEncontrado(contenedor, 'Rutina', '#/rutinas');
  const { rutina, dias } = completa;

  contenedor.innerHTML = `
    ${cabecera({ titulo: rutina.nombre, atras: true, subtitulo: rutina.activa ? 'Rutina activa' : 'Rutina' })}
    <main class="container contenido">
      <label class="campo">
        <span class="campo-etiqueta">Nombre</span>
        <input class="campo-input" type="text" data-campo="nombre" maxlength="${LIMITES.nombre}"
               value="${escapar(rutina.nombre)}" autocomplete="off" enterkeyhint="done">
        ${error(mensajeRutina)}
      </label>

      <h2 class="seccion-titulo">Días</h2>
      <ul class="lista">${dias.map(filaDia).join('')}</ul>
      ${acciones(rutina, motivoNoBorrar(rutina, todas.length))}
    </main>`;
  mensajeRutina = undefined;

  alVolver(contenedor, '#/rutinas');

  alConfirmar(contenedor.querySelector<HTMLInputElement>('[data-campo="nombre"]')!, async (valor) => {
    mensajeRutina = mensajeDe(await ctx.rutinas.renombrar(rutina.id, valor));
    ctx.redibujar();
  });

  contenedor.addEventListener('click', async (e) => {
    const accion = (e.target as HTMLElement).closest<HTMLElement>('[data-accion]')?.dataset.accion;
    if (accion === 'usar') {
      await ctx.rutinas.activar(rutina.id);
      return ctx.redibujar();
    }
    if (accion !== 'eliminar') return;
    const ok = await confirmar({
      titulo: `¿Eliminar "${rutina.nombre}"?`,
      mensaje: 'Se borran sus días y ejercicios. Tu historial de entrenamientos no se toca.',
      confirmar: 'Eliminar',
      peligro: true,
    });
    if (!ok) return;
    const resultado = await ctx.rutinas.eliminar(rutina.id);
    if (resultado.ok) return volverA('#/rutinas');
    mensajeRutina = resultado.error;
    ctx.redibujar();
  });
};
