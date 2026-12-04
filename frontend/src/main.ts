// Punto de entrada: arma datos, dominio y UI, y los conecta.

import 'bootstrap/dist/css/bootstrap.min.css';
import 'virtual:temas-color.css';
import './style.css';

import { crearRepositorios } from './datos';
import { crearDominio, type Dominio } from './dominio';
import { dibujarPantalla } from './pantallas';
import { aplicarTema, seguirSistema } from './tema';
import { mostrarBienvenida } from './ui/bienvenida';
import { aplicarColor } from './ui/colorApp';
import type { Contexto } from './ui/contexto';
import { CoordinadorPantallas } from './ui/coordinador';
import { indiceDe } from './ui/navbar';
import { alCambiarRuta, destinoDe, hash, leerRuta, navegar } from './ui/router';
import { fechaTexto } from './util/fechas';

aplicarTema();
seguirSistema();

const app = document.getElementById('app')!;

/** Hash actual normalizado ("" y "#/" son la Rutina). */
function hashActual(): string {
  const h = location.hash;
  return !h || h === '#' || h === '#/' ? '#/hoy' : h;
}

/**
 * Con datos de antes se migra la rutina del código ("Rutina principal"); en
 * un teléfono sin nada, se pregunta cómo empezar. Devuelve dónde arrancar.
 */
async function prepararRutinas(dominio: Dominio): Promise<string> {
  if ((await dominio.inicializador.inicializar()) !== 'nueva') return hashActual();
  if ((await mostrarBienvenida(app)) === 'ejemplo') {
    await dominio.inicializador.usarEjemplo();
    return hashActual();
  }
  const nueva = await dominio.rutinas.crearDesdeCero('Mi rutina', true, true);
  const editor = hash('rutina', nueva.id); // directo a su editor
  navegar(editor, { reemplazar: true });
  return editor;
}

/** Cuando el dominio avisa que cambiaron datos, las otras pantallas se ponen al día (una vez por tanda). */
function escucharCambios(dominio: Dominio, coordinador: CoordinadorPantallas): void {
  let pendiente = false;
  dominio.eventos.suscribir(() => {
    if (pendiente) return;
    pendiente = true;
    queueMicrotask(() => {
      pendiente = false;
      coordinador.redibujarOtras();
    });
  });
}

/**
 * Al volver a la app (queda abierta en segundo plano) se redibuja solo si
 * cambió el día: así pasa de día o de semana sola, pero bloquear y
 * desbloquear entre series no rehace las pantallas mientras las tocás.
 */
function redibujarAlCambiarDeDia(coordinador: CoordinadorPantallas): void {
  let diaDibujado = fechaTexto(new Date());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || document.body.classList.contains('modal-abierto')) return;
    const hoy = fechaTexto(new Date());
    if (hoy === diaDibujado) return;
    diaDibujado = hoy;
    coordinador.redibujarTodas();
  });
}

async function iniciar(): Promise<void> {
  const repos = await crearRepositorios();
  aplicarColor(repos.preferencias.obtener().color);
  // Pide que el sistema no borre los datos si falta espacio.
  navigator.storage?.persist?.().catch(() => undefined);

  const dominio = crearDominio(repos);
  const hashInicial = await prepararRutinas(dominio);

  // Marco de 100dvh con el carrusel y la barra adentro: llegan hasta el borde inferior.
  const marco = document.createElement('div');
  marco.className = 'app-marco';
  app.append(marco);

  const { rutinas, ejercicios, entrenamiento, respaldo } = dominio;
  let ctx: Contexto | undefined;
  const coordinador = new CoordinadorPantallas(
    marco,
    (contenedor, ruta) => dibujarPantalla(contenedor, ctx!, ruta),
    indiceDe(destinoDe(leerRuta(hashInicial))),
  );
  ctx = {
    repos,
    rutinas,
    ejercicios,
    entrenamiento,
    respaldo,
    redibujar: () => coordinador.redibujarActual(),
    arriba: () => coordinador.arriba(),
  };

  escucharCambios(dominio, coordinador);
  redibujarAlCambiarDeDia(coordinador);
  alCambiarRuta(() => void coordinador.mostrar(hashActual()));
  await coordinador.arrancar(hashInicial);
}

iniciar().catch((error: unknown) => {
  console.error(error);
  app.innerHTML = `
    <div class="container contenido">
      <div class="aviso-error">
        <h2>No se pudieron abrir los datos</h2>
        <p>Cerrá la app y volvé a abrirla. Si sigue pasando, revisá que el iPhone tenga espacio libre.</p>
      </div>
    </div>`;
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const habiaVersion = Boolean(navigator.serviceWorker.controller);
  // Cuando se instala una versión nueva, recargamos una vez para usarla.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (habiaVersion && !document.body.classList.contains('modal-abierto')) window.location.reload();
  });
  // updateViaCache 'none': el iPhone siempre pide sw.js nuevo (sin caché HTTP), así
  // detecta enseguida cada versión publicada.
  void navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((registro) => {
    // Al volver a la app, buscar versión nueva (la app instalada casi nunca se recarga).
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void registro.update().catch(() => undefined);
    });
  });
}
