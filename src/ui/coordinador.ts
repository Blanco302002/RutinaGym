// Coordina las 4 pantallas de la barra: el carrusel, qué ruta muestra cada
// una y cuándo se redibujan. Las pantallas no se reemplazan mientras el
// carrusel se mueve (sin parpadeos) y el cronómetro no se redibuja desde
// afuera (su estado vive en su pantalla; redibujarlo podía comerse un toque).

import { crearCarrusel, type Carrusel } from './carrusel';
import { ITEMS, crearBarraNavegacion, indiceDe, type BarraNavegacion } from './navbar';
import { destinoDe, esEditor, leerRuta, navegar, type Ruta } from './router';

const CRONOMETRO = indiceDe('cronometro');

export type Dibujar = (contenedor: HTMLElement, ruta: Ruta) => Promise<void>;

export class CoordinadorPantallas {
  /** La ruta que muestra cada panel (ej. Historial puede estar en el detalle de una sesión). */
  private readonly rutaDePanel = ITEMS.map((item) => item.href);
  private readonly turnos = ITEMS.map(() => 0);
  private esperando: (() => void)[] = [];
  private readonly barra: BarraNavegacion;
  private readonly carrusel: Carrusel;

  constructor(
    marco: HTMLElement,
    private readonly dibujar: Dibujar,
    indiceInicial: number,
  ) {
    this.barra = crearBarraNavegacion(marco, (destino) => this.alTocarBarra(indiceDe(destino)));
    this.carrusel = crearCarrusel(marco, {
      cantidad: ITEMS.length,
      inicial: indiceInicial,
      alMover: (posicion, animado) => this.barra.posicionar(posicion, animado),
      alCambiar: (i) => {
        this.barra.marcarActivo(ITEMS[i].destino);
        navegar(this.rutaDePanel[i], { reemplazar: true });
      },
      // En los editores no se desliza entre pantallas. En Rutina, deslizar a la
      // derecha sobre un ejercicio abre la carga de series (hoy.ts).
      permitir: (direccion, origen, i) =>
        !esEditor(leerRuta(this.rutaDePanel[i])) &&
        !(ITEMS[i].destino === 'hoy' && direccion === 'derecha' && origen.closest('.ejercicio')),
    });
    this.carrusel.alQuedarQuieto(() => {
      const listos = this.esperando;
      this.esperando = [];
      for (const r of listos) r();
    });
    this.barra.marcarActivo(ITEMS[indiceInicial].destino);
  }

  /** Primera vez: la pantalla pedida y, por detrás, las otras tres en su inicio. */
  async arrancar(hashInicial: string): Promise<void> {
    const inicial = this.carrusel.indice();
    await this.renderizar(inicial, hashInicial);
    ITEMS.forEach((item, i) => {
      if (i !== inicial) void this.renderizar(i, item.href);
    });
  }

  /** Muestra la ruta del hash: dentro del mismo panel, o deslizando hasta el suyo. */
  async mostrar(hash: string): Promise<void> {
    const i = indiceDe(destinoDe(leerRuta(hash)));
    this.barra.marcarActivo(ITEMS[i].destino);
    if (i === this.carrusel.indice()) {
      if (this.rutaDePanel[i] !== hash) await this.renderizar(i, hash, true);
      return;
    }
    // El panel de destino se prepara antes de moverse (todavía no se ve).
    if (this.rutaDePanel[i] !== hash) await this.renderizar(i, hash);
    await this.carrusel.irA(i);
  }

  redibujarActual(): void {
    const i = this.carrusel.indice();
    if (i !== CRONOMETRO) void this.renderizar(i, this.rutaDePanel[i]);
  }

  /** Las que no se ven (cambiaron datos): al deslizar hacia ellas ya están al día. */
  redibujarOtras(): void {
    ITEMS.forEach((_, i) => {
      if (i !== this.carrusel.indice() && i !== CRONOMETRO) void this.renderizar(i, this.rutaDePanel[i]);
    });
  }

  redibujarTodas(): void {
    this.redibujarActual();
    this.redibujarOtras();
  }

  arriba(): void {
    this.carrusel.paneles[this.carrusel.indice()].scrollTo({ top: 0 });
  }

  /** Tocar el ícono de la pantalla actual vuelve a su inicio (ej. del detalle a la lista). */
  private alTocarBarra(i: number): void {
    navegar(i === this.carrusel.indice() ? ITEMS[i].href : this.rutaDePanel[i], { reemplazar: true });
  }

  private quieto(): Promise<void> {
    return this.carrusel.ocupado() ? new Promise((resolve) => this.esperando.push(resolve)) : Promise.resolve();
  }

  /** Dibuja una ruta en su panel. Se arma fuera del documento y se cambia de una vez. */
  private async renderizar(i: number, hash: string, entrando = false): Promise<void> {
    const turno = ++this.turnos[i];
    const pantalla = document.createElement('div');
    pantalla.className = entrando ? 'pantalla pantalla--entrando' : 'pantalla';
    await this.dibujar(pantalla, leerRuta(hash));
    await this.quieto();
    if (turno !== this.turnos[i]) return; // llegó otra versión mientras tanto
    const panel = this.carrusel.paneles[i];
    panel.replaceChildren(pantalla);
    if (entrando) panel.scrollTo({ top: 0 });
    this.rutaDePanel[i] = hash;
  }
}
