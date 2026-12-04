// Carrusel de pantallas: las 4 pantallas de la barra, montadas una al lado
// de la otra. Se pasa de una a otra deslizando el dedo (sigue al dedo en
// tiempo real, como el carrete de fotos) o con irA() al tocar la barra.
//
// Solo se mueve el carril con transform: las pantallas nunca se vuelven a
// crear durante un cambio, así que no hay parpadeos.

export type Direccion = 'izquierda' | 'derecha';

export interface OpcionesCarrusel {
  cantidad: number;
  inicial: number;
  /** Posición "fraccionaria" (ej. 1.5 = mitad entre la 2.ª y la 3.ª), para la barra. */
  alMover(posicion: number, animado: boolean): void;
  /** El usuario terminó de deslizar hasta otra pantalla. */
  alCambiar(indice: number): void;
  /** Si este gesto puede mover el carrusel (ej. no sobre una tarjeta de ejercicio). */
  permitir(direccion: Direccion, origen: Element, indice: number): boolean;
}

export interface Carrusel {
  paneles: HTMLElement[];
  indice(): number;
  /** Va a la pantalla `indice` con la animación de desplazamiento (o directo). */
  irA(indice: number, animar?: boolean): Promise<void>;
  /** Hay un gesto o una animación en curso. */
  ocupado(): boolean;
  /** Se llama cada vez que el carrusel queda quieto. */
  alQuedarQuieto(callback: () => void): void;
}

const DURACION = 250;
const CURVA = 'cubic-bezier(0.25, 0.8, 0.35, 1)'; // ease-out suave
const UMBRAL_EJE = 10; // px para decidir si el gesto es horizontal o vertical
const VELOCIDAD_RAPIDA = 0.45; // px/ms: un "flick" corto también cambia de pantalla
const TOPE_ELASTICO = 90; // px máximos de resistencia en los extremos

/** En los extremos el carril se resiste: un tercio del recorrido del dedo, con tope. */
export function elastico(dx: number, actual: number, cantidad: number): number {
  const enExtremo = (actual === 0 && dx > 0) || (actual === cantidad - 1 && dx < 0);
  return enExtremo ? Math.sign(dx) * Math.min(Math.abs(dx) / 3, TOPE_ELASTICO) : dx;
}

/**
 * A qué pantalla ir al soltar. Se completa el cambio si se desplazó más de un
 * tercio del ancho o si fue un gesto rápido en esa dirección; si no, vuelve.
 * `velocidad` en px/ms (positiva = hacia la derecha).
 */
export function destinoAlSoltar(
  desplazamiento: number,
  velocidad: number,
  ancho: number,
  actual: number,
  cantidad: number,
): number {
  const vecino = actual - Math.sign(desplazamiento);
  if (desplazamiento === 0 || vecino < 0 || vecino >= cantidad) return actual;
  const lejos = Math.abs(desplazamiento) > ancho / 3;
  const rapido = Math.abs(velocidad) > VELOCIDAD_RAPIDA && Math.sign(velocidad) === Math.sign(desplazamiento);
  return lejos || rapido ? vecino : actual;
}

/**
 * Desplazamiento respecto de la pantalla `actual`, a partir de la posición
 * real del carril (para agarrarlo a mitad de una animación).
 */
export function desplazamientoActual(posicionCarril: number, actual: number, ancho: number): number {
  return posicionCarril + actual * ancho;
}

/** La pantalla que más se ve con el carril en esa posición. */
export function pantallaMasCercana(posicionCarril: number, ancho: number, cantidad: number): number {
  return Math.min(cantidad - 1, Math.max(0, Math.round(-posicionCarril / ancho)));
}

type Muestra = { x: number; t: number };

/** Velocidad en px/ms entre la primera y la última muestra (positiva = hacia la derecha). */
export function velocidadDe(muestras: readonly Muestra[]): number {
  const primera = muestras[0];
  const ultima = muestras[muestras.length - 1];
  return (ultima.x - primera.x) / Math.max(1, ultima.t - primera.t);
}

/** Lo que el carrusel hace con un gesto, venga del dedo o del mouse. */
interface ManejadorGesto {
  empezar(x: number, y: number, origen: Element, t: number): void;
  /** Devuelve true si el gesto es del carrusel (el que llama evita el scroll). */
  mover(x: number, y: number, t: number): boolean;
  soltar(cancelado: boolean): void;
}

/**
 * Teléfono: touch events, con preventDefault en cuanto se sabe que el gesto
 * es horizontal (Safari no puede cancelarlo a mitad de camino).
 */
function escucharToques(raiz: HTMLElement, m: ManejadorGesto): void {
  raiz.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) {
        m.soltar(true); // segundo dedo: se cancela el gesto
        return;
      }
      const t = e.touches[0];
      m.empezar(t.clientX, t.clientY, e.target as Element, e.timeStamp);
    },
    { passive: true },
  );
  raiz.addEventListener(
    'touchmove',
    (e) => {
      const t = e.touches[0];
      if (t && m.mover(t.clientX, t.clientY, e.timeStamp) && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
  raiz.addEventListener('touchend', () => m.soltar(false));
  raiz.addEventListener('touchcancel', () => m.soltar(true));
}

/** Compu: el mouse, con pointer events (el dedo ya lo manejan los touch events). */
function escucharMouse(raiz: HTMLElement, m: ManejadorGesto): void {
  let punteroMouse: number | undefined;
  raiz.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    punteroMouse = e.pointerId;
    m.empezar(e.clientX, e.clientY, e.target as Element, e.timeStamp);
  });
  raiz.addEventListener('pointermove', (e) => {
    if (e.pointerId !== punteroMouse) return;
    if (m.mover(e.clientX, e.clientY, e.timeStamp) && !raiz.hasPointerCapture(e.pointerId)) {
      try {
        raiz.setPointerCapture(e.pointerId);
      } catch {
        // Puntero ya liberado: se sigue igual.
      }
    }
  });
  const soltarMouse = (e: PointerEvent, cancelado: boolean) => {
    if (e.pointerId !== punteroMouse) return;
    punteroMouse = undefined;
    m.soltar(cancelado);
  };
  raiz.addEventListener('pointerup', (e) => soltarMouse(e, false));
  raiz.addEventListener('pointercancel', (e) => soltarMouse(e, true));
}

function armarCarril(contenedor: HTMLElement, cantidad: number) {
  const raiz = document.createElement('div');
  raiz.className = 'carrusel';
  const carril = document.createElement('div');
  carril.className = 'carril';
  const paneles = Array.from({ length: cantidad }, () => {
    const panel = document.createElement('div');
    panel.className = 'panel';
    carril.append(panel);
    return panel;
  });
  raiz.append(carril);
  contenedor.append(raiz);
  return { raiz, carril, paneles };
}

interface Gesto {
  x0: number;
  y0: number;
  origen: Element;
  eje: 'pendiente' | 'horizontal' | 'ignorar';
  /** clientX desde donde se mide (el punto donde se decidió el eje). */
  base: number;
  /** Dónde estaba el carril al tocar (si se agarró a mitad de una animación). */
  inicial: number;
  desplazamiento: number;
  muestras: Muestra[];
  /** Se cortó una animación al tocar: si el gesto no sigue, hay que terminarla. */
  interrumpido: boolean;
}

function bloqueado(): boolean {
  return document.body.classList.contains('modal-abierto') || document.body.classList.contains('dialogo-abierto');
}

class CarruselDeslizable implements Carrusel, ManejadorGesto {
  readonly paneles: HTMLElement[];
  private readonly raiz: HTMLElement;
  private readonly carril: HTMLElement;
  private actual: number;
  /** La pantalla que la app ya conoce (para avisarle solo cuando cambia). */
  private informado: number;
  private animando = false;
  private fin: number | undefined;
  private alLlegar: (() => void) | undefined;
  private readonly quietos: (() => void)[] = [];
  private gesto: Gesto | null = null;
  private cuadro = 0;
  private ignorarClick = false;

  constructor(
    contenedor: HTMLElement,
    private readonly op: OpcionesCarrusel,
  ) {
    ({ raiz: this.raiz, carril: this.carril, paneles: this.paneles } = armarCarril(contenedor, op.cantidad));
    this.actual = op.inicial;
    this.informado = op.inicial;

    escucharToques(this.raiz, this);
    escucharMouse(this.raiz, this);
    // Que soltar después de arrastrar no "toque" el botón que quedó abajo.
    this.raiz.addEventListener(
      'click',
      (e) => {
        if (!this.ignorarClick) return;
        e.preventDefault();
        e.stopPropagation();
      },
      true,
    );
    window.addEventListener('resize', () => this.pintar(0, false));

    this.pintar(0, false);
    this.marcarPaneles();
  }

  // ── API ──────────────────────────────────────────────────

  indice(): number {
    return this.actual;
  }

  irA(indice: number, animar = true): Promise<void> {
    this.informado = indice; // lo pide la app: ya lo sabe, no hace falta avisarle
    if (indice === this.actual && !this.animando) return Promise.resolve();
    if (animar) return this.animarA(indice);
    this.actual = indice;
    this.pintar(0, false);
    this.terminar();
    return Promise.resolve();
  }

  ocupado(): boolean {
    return this.animando || this.gesto?.eje === 'horizontal';
  }

  alQuedarQuieto(callback: () => void): void {
    this.quietos.push(callback);
  }

  // ── Gesto ────────────────────────────────────────────────

  empezar(x: number, y: number, origen: Element, t: number): void {
    if (bloqueado()) return;
    const interrumpido = this.animando;
    // Agarrarlo en movimiento: se frena donde está y el dedo sigue desde ahí.
    const inicial = interrumpido ? this.frenar() : 0;
    this.gesto = {
      x0: x,
      y0: y,
      origen,
      eje: 'pendiente',
      base: x,
      inicial,
      desplazamiento: inicial,
      muestras: [{ x, t }],
      interrumpido,
    };
  }

  mover(x: number, y: number, t: number): boolean {
    const g = this.gesto;
    if (!g || g.eje === 'ignorar') return false;
    const dx = x - g.x0;
    const dy = y - g.y0;
    if (g.eje === 'pendiente') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < UMBRAL_EJE) return false;
      if (!this.decidirEje(g, x, dx, dy)) return false;
    }
    this.seguirDedo(g, x, t);
    return true;
  }

  soltar(cancelado: boolean): void {
    const g = this.gesto;
    if (!g) return;
    this.gesto = null;
    if (g.eje !== 'horizontal') {
      // Un toque que frenó una animación: se termina de llegar a la pantalla.
      if (g.interrumpido && g.eje === 'pendiente') void this.animarA(this.actual);
      return;
    }

    cancelAnimationFrame(this.cuadro);
    this.cuadro = 0;
    this.raiz.classList.remove('carrusel--arrastrando');
    this.ignorarClick = true;
    window.setTimeout(() => {
      this.ignorarClick = false;
    }, 350);

    const destino = cancelado
      ? this.actual
      : destinoAlSoltar(g.desplazamiento, velocidadDe(g.muestras), this.ancho(), this.actual, this.op.cantidad);
    // La animación final sale desde donde quedó el dedo: el carril ya está ahí.
    // Al terminar, terminar() avisa la pantalla nueva (si cambió).
    void this.animarA(destino);
  }

  /** Frena la animación donde está y mide desde la pantalla que más se ve. Devuelve el desplazamiento. */
  private frenar(): number {
    this.cortarAnimacion();
    const posicion = new DOMMatrix(getComputedStyle(this.carril).transform).m41;
    this.actual = pantallaMasCercana(posicion, this.ancho(), this.op.cantidad);
    const desplazamiento = desplazamientoActual(posicion, this.actual, this.ancho());
    this.pintar(desplazamiento, false);
    return desplazamiento;
  }

  /** Primer movimiento claro: ¿es del carrusel (horizontal y permitido) o del scroll? */
  private decidirEje(g: Gesto, x: number, dx: number, dy: number): boolean {
    const direccion: Direccion = dx < 0 ? 'izquierda' : 'derecha';
    if (Math.abs(dx) <= Math.abs(dy) || !this.op.permitir(direccion, g.origen, this.actual)) {
      g.eje = 'ignorar'; // vertical: que scrollee normal
      if (g.interrumpido) void this.animarA(this.actual);
      return false;
    }
    g.eje = 'horizontal';
    g.base = x; // arranca a seguir desde acá: sin salto
    this.animando = false;
    this.raiz.classList.add('carrusel--arrastrando');
    for (const p of this.paneles) p.dataset.visible = 'true';
    return true;
  }

  /** El carril sigue al dedo (un pintado por cuadro) y se guardan los últimos 100 ms para la velocidad. */
  private seguirDedo(g: Gesto, x: number, t: number): void {
    g.desplazamiento = elastico(g.inicial + x - g.base, this.actual, this.op.cantidad);
    g.muestras.push({ x, t });
    while (g.muestras.length > 2 && t - g.muestras[0].t > 100) g.muestras.shift();
    if (this.cuadro) return;
    this.cuadro = requestAnimationFrame(() => {
      this.cuadro = 0;
      if (this.gesto?.eje === 'horizontal') this.pintar(this.gesto.desplazamiento, false);
    });
  }

  // ── Movimiento ───────────────────────────────────────────

  private ancho(): number {
    return this.raiz.clientWidth || window.innerWidth;
  }

  private pintar(desplazamiento: number, animado: boolean): void {
    this.carril.style.transition = animado ? `transform ${DURACION}ms ${CURVA}` : 'none';
    this.carril.style.transform = `translate3d(${-this.actual * this.ancho() + desplazamiento}px, 0, 0)`;
    this.op.alMover(this.actual - desplazamiento / this.ancho(), animado);
  }

  /** Solo la pantalla actual recibe foco y toques; las demás quedan inertes. */
  private marcarPaneles(): void {
    this.paneles.forEach((p, i) => {
      p.inert = i !== this.actual;
      p.dataset.visible = String(i === this.actual);
    });
  }

  /** Corta la espera de una animación en curso (la promesa igual se cumple). */
  private cortarAnimacion(): void {
    window.clearTimeout(this.fin);
    const pendiente = this.alLlegar;
    this.alLlegar = undefined;
    pendiente?.();
  }

  private terminar(): void {
    this.animando = false;
    this.marcarPaneles();
    // Se avisa la pantalla final una sola vez, cuando el carrusel quedó quieto.
    if (this.actual !== this.informado) {
      this.informado = this.actual;
      this.op.alCambiar(this.actual);
    }
    for (const cb of this.quietos) cb();
  }

  private animarA(indice: number): Promise<void> {
    this.cortarAnimacion();
    const desde = this.actual;
    this.actual = indice;
    // Mientras se mueve, se ven las dos pantallas (para el cronómetro, que se pinta solo si está visible).
    this.paneles[desde].dataset.visible = 'true';
    this.paneles[indice].dataset.visible = 'true';
    // La de destino ya recibe toques mientras llega (antes había que esperar la animación).
    this.paneles[indice].inert = false;
    this.animando = true;
    this.pintar(0, true);
    return new Promise((resolve) => {
      this.alLlegar = resolve;
      // setTimeout y no transitionend: si no hubo movimiento, transitionend no llega.
      this.fin = window.setTimeout(() => {
        this.alLlegar = undefined;
        this.terminar();
        resolve();
      }, DURACION + 30);
    });
  }
}

export function crearCarrusel(contenedor: HTMLElement, op: OpcionesCarrusel): Carrusel {
  return new CarruselDeslizable(contenedor, op);
}
