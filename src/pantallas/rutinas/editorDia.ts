// Editor de día: Entrenamiento / Descanso, nombre y lista de ejercicios
// con flechas ↑ ↓ para reordenar.

import type { DiaRutina, Ejercicio, EjercicioEnRutina, TipoDia } from '../../datos';
import { LIMITES } from '../../dominio/limites';
import { NOMBRES_DIAS, objetivo, type EjercicioDelDia } from '../../dominio/rutinas';
import { escapar, plural } from '../../util/formato';
import { cabecera, vacio } from '../../ui/componentes';
import type { Contexto, Pantalla } from '../../ui/contexto';
import { icono } from '../../ui/iconos';
import { hash, type RutaDe } from '../../ui/router';
import { alConfirmar, alVolver, error, mensajeDe, noEncontrado } from './comun';

let mensajeDia: string | undefined;

const TIPOS: [TipoDia, string][] = [
  ['entrenamiento', 'Entrenamiento'],
  ['descanso', 'Descanso'],
];

function filaItem(item: EjercicioEnRutina, ejercicio: Ejercicio, i: number, total: number): string {
  return `
    <li class="item-editable" data-item="${escapar(item.id)}">
      <a class="item-abrir" href="${hash('item', item.id)}">
        <span class="fila-link-titulo">${escapar(ejercicio.nombre)}</span>
        <span class="fila-link-sub">${escapar(objetivo(item))}</span>
      </a>
      <div class="item-flechas">
        <button type="button" class="btn-flecha" data-mover="-1" aria-label="Subir ${escapar(ejercicio.nombre)}"
                ${i === 0 ? 'hidden' : ''}>${icono('arrowUp')}</button>
        <button type="button" class="btn-flecha" data-mover="1" aria-label="Bajar ${escapar(ejercicio.nombre)}"
                ${i === total - 1 ? 'hidden' : ''}>${icono('arrowDown')}</button>
      </div>
    </li>`;
}

/** Muestra u oculta las flechas según la posición (sin ↑ en el primero ni ↓ en el último). */
function actualizarFlechas(lista: HTMLElement): void {
  const filas = [...lista.querySelectorAll<HTMLElement>('[data-item]')];
  filas.forEach((fila, i) => {
    fila.querySelector<HTMLButtonElement>('[data-mover="-1"]')!.hidden = i === 0;
    fila.querySelector<HTMLButtonElement>('[data-mover="1"]')!.hidden = i === filas.length - 1;
  });
}

/** Intercambia dos filas con una animación simple (FLIP: se mueven desde donde estaban). */
function intercambiar(lista: HTMLElement, fila: HTMLElement, delta: number): void {
  const otra = (delta < 0 ? fila.previousElementSibling : fila.nextElementSibling) as HTMLElement | null;
  if (!otra) return;
  const antes = new Map([fila, otra].map((el) => [el, el.getBoundingClientRect().top]));
  if (delta < 0) lista.insertBefore(fila, otra);
  else lista.insertBefore(otra, fila);
  for (const [el, top] of antes) {
    const dy = top - el.getBoundingClientRect().top;
    el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], {
      duration: 200,
      easing: 'ease-out',
    });
  }
  actualizarFlechas(lista);
}

function selectorTipo(dia: DiaRutina): string {
  const opciones = TIPOS.map(
    ([valor, texto]) => `
      <button type="button" role="radio" class="segmento ${dia.tipo === valor ? 'activo' : ''}"
              aria-checked="${dia.tipo === valor}" data-tipo="${valor}">
        ${icono(valor === 'entrenamiento' ? 'dumbbell' : 'bed')}<span>${texto}</span></button>`,
  ).join('');
  return `<div class="segmentado segmentado--dos" role="radiogroup" aria-label="Tipo de día">${opciones}</div>`;
}

function cuerpoEntrenamiento(dia: DiaRutina, ejercicios: EjercicioDelDia[]): string {
  const lista = ejercicios.length
    ? `<ul class="lista lista-editable">${ejercicios
        .map(({ item, ejercicio }, i) => filaItem(item, ejercicio, i, ejercicios.length))
        .join('')}</ul>`
    : vacio('Sin ejercicios', 'Agregá el primero.');
  return `
    <label class="campo">
      <span class="campo-etiqueta">Nombre del día</span>
      <input class="campo-input" type="text" data-campo="nombre" maxlength="${LIMITES.nombre}"
             value="${escapar(dia.nombre)}" placeholder="Ej. Pecho + tríceps" autocomplete="off" enterkeyhint="done">
      ${error(mensajeDia)}
    </label>
    <h2 class="seccion-titulo">Ejercicios</h2>
    ${lista}
    <a class="btn-accion btn-accion--ancho" href="${hash('agregar', dia.id)}">${icono('plus')}<span>Agregar ejercicio</span></a>`;
}

function cuerpoDescanso(cantidad: number): string {
  const guardados = cantidad
    ? ` Sus ${plural(cantidad, 'ejercicio')} quedan guardados por si lo volvés a entrenamiento.`
    : '';
  return `<div class="descanso descanso--chico">${icono('bed')}<p>Este día es de descanso.${guardados}</p></div>`;
}

async function cambiarTipo(ctx: Contexto, dia: DiaRutina, tipo: TipoDia): Promise<void> {
  // De descanso a entrenamiento hace falta un nombre: se arranca con uno genérico.
  const nombre = tipo === 'entrenamiento' && dia.tipo === 'descanso' ? 'Entrenamiento' : dia.nombre;
  mensajeDia = mensajeDe(await ctx.rutinas.guardarDia(dia.id, { tipo, nombre }));
  ctx.redibujar();
}

async function mover(ctx: Contexto, boton: HTMLElement): Promise<void> {
  const fila = boton.closest<HTMLElement>('[data-item]')!;
  const delta = Number(boton.dataset.mover) as -1 | 1;
  if (await ctx.rutinas.mover(fila.dataset.item!, delta)) intercambiar(fila.parentElement!, fila, delta);
}

export const pantallaEditorDia: Pantalla<RutaDe<'dia'>> = async (contenedor, ctx, ruta) => {
  const dia = await ctx.repos.dias.obtener(ruta.id);
  const completa = dia && (await ctx.rutinas.completa(dia.rutinaId));
  const delDia = completa?.dias.find((d) => d.dia.id === ruta.id);
  if (!dia || !completa || !delDia) return noEncontrado(contenedor, 'Día', '#/rutinas');

  contenedor.innerHTML = `
    ${cabecera({ titulo: NOMBRES_DIAS[dia.dia], atras: true, subtitulo: escapar(completa.rutina.nombre) })}
    <main class="container contenido">
      ${selectorTipo(dia)}
      ${dia.tipo === 'entrenamiento' ? cuerpoEntrenamiento(dia, delDia.ejercicios) : cuerpoDescanso(delDia.ejercicios.length)}
    </main>`;
  mensajeDia = undefined;

  alVolver(contenedor, hash('rutina', dia.rutinaId));

  // Solo los días de entrenamiento tienen nombre.
  const nombre = contenedor.querySelector<HTMLInputElement>('[data-campo="nombre"]');
  if (nombre) {
    alConfirmar(nombre, async (valor) => {
      mensajeDia = mensajeDe(await ctx.rutinas.guardarDia(dia.id, { tipo: dia.tipo, nombre: valor }));
      ctx.redibujar();
    });
  }

  contenedor.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tipo], [data-mover]');
    if (el?.dataset.tipo && el.dataset.tipo !== dia.tipo) void cambiarTipo(ctx, dia, el.dataset.tipo as TipoDia);
    else if (el?.dataset.mover) void mover(ctx, el);
  });
};
