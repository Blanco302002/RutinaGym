// Ajustes: rutinas, tema, color y respaldo de datos (exportar / importar JSON).

import { LIMITES } from '../dominio/limites';
import { leerRespaldo } from '../dominio/respaldo';
import { fallo } from '../dominio/resultado';
import { elegirTema, temaActual, type Tema } from '../tema';
import { TEMAS_COLOR } from '../temas-color';
import { fechaTexto } from '../util/fechas';
import { escapar, plural } from '../util/formato';
import { aplicarColor } from '../ui/colorApp';
import { cabecera } from '../ui/componentes';
import { confirmar } from '../ui/dialogo';
import type { Contexto, Pantalla } from '../ui/contexto';
import { icono, type NombreIcono } from '../ui/iconos';

const TEMAS: [Tema, string, NombreIcono][] = [
  ['auto', 'Auto', 'auto'],
  ['claro', 'Claro', 'sun'],
  ['oscuro', 'Oscuro', 'moon'],
];

let mensaje: { texto: string; error?: boolean } | undefined;

async function crearArchivoRespaldo(ctx: Contexto): Promise<File> {
  const respaldo = await ctx.respaldo.crear();
  const nombre = `rutina-respaldo-${fechaTexto(new Date())}.json`;
  return new File([JSON.stringify(respaldo, null, 2)], nombre, { type: 'application/json' });
}

/**
 * En el iPhone abre la hoja de compartir ("Guardar en Archivos", AirDrop…).
 * El archivo ya viene armado: Safari solo deja compartir si se llama
 * directo desde el toque, sin esperas de por medio.
 */
function exportar(archivo: File): void {
  const descargar = () => {
    const url = URL.createObjectURL(archivo);
    Object.assign(document.createElement('a'), { href: url, download: archivo.name }).click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  if (navigator.canShare?.({ files: [archivo] })) {
    navigator.share({ files: [archivo], title: 'Respaldo de Rutina' }).catch((e: DOMException) => {
      if (e.name !== 'AbortError') descargar();
    });
  } else {
    descargar();
  }
}

async function importar(ctx: Contexto, archivo: File): Promise<void> {
  // Se corta antes de leerlo: un archivo enorme no es un respaldo y colgaría la app.
  const leido =
    archivo.size > LIMITES.respaldoBytes
      ? fallo('El archivo es demasiado grande para ser un respaldo.')
      : leerRespaldo(await archivo.text());
  if (!leido.ok) {
    mensaje = { texto: leido.error, error: true };
    return;
  }
  const respaldo = leido.valor;

  const actuales = await ctx.repos.respaldo.contar();
  if (actuales.sesiones + actuales.series > 0) {
    const ok = await confirmar({
      titulo: '¿Reemplazar tus datos?',
      mensaje:
        `Se borran tus datos actuales (${plural(actuales.sesiones, 'sesión', 'sesiones')}, ` +
        `${plural(actuales.series, 'serie')} y tus rutinas) y se cargan los del archivo ` +
        `(${plural(respaldo.sesiones.length, 'sesión', 'sesiones')}, ${plural(respaldo.series.length, 'serie')}).`,
      confirmar: 'Reemplazar',
      peligro: true,
    });
    if (!ok) return;
  }
  try {
    await ctx.respaldo.restaurar(respaldo);
  } catch {
    mensaje = { texto: 'No se pudo importar. Tus datos quedaron como estaban.', error: true };
    return;
  }
  aplicarColor(ctx.repos.preferencias.obtener().color);
  mensaje = {
    texto: `Listo: importadas ${plural(respaldo.sesiones.length, 'sesión', 'sesiones')} y ${plural(respaldo.series.length, 'serie')}.`,
  };
}

export const pantallaAjustes: Pantalla = async (contenedor, ctx) => {
  const [{ sesiones, series }, archivo, activa] = await Promise.all([
    ctx.repos.respaldo.contar(),
    crearArchivoRespaldo(ctx),
    ctx.rutinas.activa(),
  ]);
  const tema = temaActual();
  const color = ctx.repos.preferencias.obtener().color;

  contenedor.innerHTML = `
    ${cabecera({ titulo: 'Ajustes' })}
    <main class="container contenido">
      <section class="ajuste">
        <h2 class="seccion-titulo">Entrenamiento</h2>
        <a class="fila-link" href="#/rutinas">
          <span class="fila-link-icono" aria-hidden="true">${icono('dumbbell')}</span>
          <span class="fila-link-texto">
            <span class="fila-link-titulo">Rutinas</span>
            <span class="fila-link-sub">${activa ? `Activa: ${escapar(activa.nombre)}` : 'Ninguna activa'}</span>
          </span>
          ${icono('chevronRight', 'fila-link-flecha')}
        </a>
      </section>

      <section class="ajuste">
        <h2 class="seccion-titulo">Tema</h2>
        <div class="segmentado" role="radiogroup" aria-label="Tema">
          ${TEMAS.map(
            ([valor, texto, ic]) => `
            <button type="button" role="radio" class="segmento ${tema === valor ? 'activo' : ''}"
                    aria-checked="${tema === valor}" data-tema-modo="${valor}">${icono(ic)}<span>${texto}</span></button>`,
          ).join('')}
        </div>
      </section>

      <section class="ajuste">
        <h2 class="seccion-titulo">Color de la app</h2>
        <div class="colores" role="radiogroup" aria-label="Color de la app">
          ${TEMAS_COLOR.map(
            (t) => `
            <button type="button" role="radio" class="color-muestra ${color === t.id ? 'activo' : ''}"
                    data-tema="${t.id}" data-color="${t.id}" aria-checked="${color === t.id}"
                    aria-label="${t.nombre}">${icono('check')}</button>`,
          ).join('')}
        </div>
      </section>

      <section class="ajuste">
        <h2 class="seccion-titulo">Tus datos</h2>
        <p class="ajuste-texto">${plural(sesiones, 'sesión', 'sesiones')} y ${plural(series, 'serie')} guardadas en este teléfono.
          Exportá un respaldo cada tanto y guardalo en Archivos.</p>
        ${mensaje ? `<p class="mensaje ${mensaje.error ? 'mensaje--error' : ''}" role="status">${escapar(mensaje.texto)}</p>` : ''}
        <div class="ajuste-botones">
          <button type="button" class="btn-grande" data-accion="exportar">${icono('download')}<span>Exportar</span></button>
          <button type="button" class="btn-grande" data-accion="importar">${icono('upload')}<span>Importar</span></button>
        </div>
        <input type="file" accept="application/json,.json" class="d-none" data-archivo>
      </section>

      <p class="version">Versión ${__VERSION_APP__} UTC</p>
    </main>`;
  mensaje = undefined;

  const input = contenedor.querySelector<HTMLInputElement>('[data-archivo]')!;
  input.addEventListener('change', async () => {
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;
    await importar(ctx, archivo);
    ctx.redibujar();
  });

  contenedor.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-accion], [data-tema-modo], [data-color]');
    if (!el) return;
    if (el.dataset.color) {
      ctx.repos.preferencias.guardar({ color: el.dataset.color });
      aplicarColor(el.dataset.color);
      ctx.redibujar();
    } else if (el.dataset.temaModo) {
      elegirTema(el.dataset.temaModo as Tema);
      ctx.redibujar();
    } else if (el.dataset.accion === 'exportar') {
      exportar(archivo);
    } else if (el.dataset.accion === 'importar') {
      input.click();
    }
  });
};
