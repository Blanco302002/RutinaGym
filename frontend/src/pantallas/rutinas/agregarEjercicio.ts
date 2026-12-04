// Agregar ejercicio a un día: buscador sobre los que ya existen (así su
// historial se conecta solo) o "Crear ejercicio nuevo".

import type { Ejercicio } from '../../datos';
import { LIMITES } from '../../dominio/limites';
import { NOMBRES_DIAS } from '../../dominio/rutinas';
import { escapar, normalizar } from '../../util/formato';
import { cabecera, vacio } from '../../ui/componentes';
import type { Pantalla } from '../../ui/contexto';
import { icono } from '../../ui/iconos';
import { hash, navegar, type RutaDe } from '../../ui/router';
import { alVolver, noEncontrado } from './comun';

let busqueda = '';

function filaEjercicio(e: Ejercicio, yaEsta: boolean): string {
  return `
    <li>
      <button type="button" class="fila-link fila-link--boton" data-elegir="${escapar(e.id)}">
        <span class="fila-link-texto">
          <span class="fila-link-titulo">${escapar(e.nombre)}</span>
          ${yaEsta ? '<span class="fila-link-sub">Ya está en este día</span>' : ''}
        </span>
        ${icono('plus', 'fila-link-flecha')}
      </button>
    </li>`;
}

function botonCrear(texto: string): string {
  return `<button type="button" class="btn-opcion btn-opcion--crear" data-crear>
    ${icono('plus')}<span><strong>Crear ejercicio nuevo</strong><small>"${escapar(texto)}"</small></span>
  </button>`;
}

/** Resultados de la búsqueda: "crear" si no hay uno igual, y los que coinciden. */
export function resultados(ejercicios: Ejercicio[], yaEstan: Set<string>, texto: string): string {
  const q = texto.trim();
  const nq = normalizar(q);
  const filtrados = ejercicios.filter((e) => !nq || normalizar(e.nombre).includes(nq));
  const hayExacto = ejercicios.some((e) => normalizar(e.nombre) === nq);
  const crear = q && !hayExacto ? botonCrear(q) : '';
  if (filtrados.length) {
    return `${crear}<ul class="lista">${filtrados.map((e) => filaEjercicio(e, yaEstan.has(e.id))).join('')}</ul>`;
  }
  return crear || vacio('Todavía no hay ejercicios', 'Escribí el nombre para crear el primero.');
}

export const pantallaAgregarEjercicio: Pantalla<RutaDe<'agregar'>> = async (contenedor, ctx, ruta) => {
  const dia = await ctx.repos.dias.obtener(ruta.diaId);
  if (!dia) return noEncontrado(contenedor, 'Agregar ejercicio', '#/rutinas');
  const [ejercicios, delDia] = await Promise.all([
    ctx.repos.ejercicios.listar(),
    ctx.repos.ejerciciosEnRutina.listarPorDia(dia.id),
  ]);
  const yaEstan = new Set(delDia.map((i) => i.ejercicioId));
  ejercicios.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  contenedor.innerHTML = `
    ${cabecera({ titulo: 'Agregar ejercicio', atras: true, subtitulo: `${NOMBRES_DIAS[dia.dia]} · ${escapar(dia.nombre)}` })}
    <main class="container contenido">
      <p class="campo-ayuda">Elegí uno que ya existe para que su historial se conecte solo, o creá uno nuevo.</p>
      <label class="buscador">
        ${icono('search')}
        <input type="search" placeholder="Buscar o escribir un nombre" value="${escapar(busqueda)}"
               aria-label="Buscar ejercicio" autocomplete="off" enterkeyhint="search" maxlength="${LIMITES.nombre}">
      </label>
      <div class="resultados">${resultados(ejercicios, yaEstan, busqueda)}</div>
    </main>`;

  alVolver(contenedor, hash('dia', dia.id));
  const input = contenedor.querySelector<HTMLInputElement>('.buscador input')!;
  input.addEventListener('input', () => {
    busqueda = input.value;
    contenedor.querySelector('.resultados')!.innerHTML = resultados(ejercicios, yaEstan, busqueda);
  });
  contenedor.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-elegir], [data-crear]');
    if (!el) return;
    const destino = el.dataset.elegir
      ? hash('nuevo', dia.id, 'e', el.dataset.elegir)
      : hash('nuevo', dia.id, 'n', busqueda.trim());
    busqueda = '';
    navegar(destino);
  });
};
