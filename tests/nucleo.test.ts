// Piezas base del dominio: Resultado, Reloj y el bus de eventos.
import { describe, expect, it, vi } from 'vitest';
import { BusEventos, DATOS_CAMBIARON } from '../src/dominio/eventos';
import { relojFijo } from '../src/dominio/reloj';
import { exito, fallo } from '../src/dominio/resultado';
import { baseVacia, dia } from './ayudantes';

describe('Resultado', () => {
  it('exito lleva el valor y fallo el error', () => {
    expect(exito(3)).toEqual({ ok: true, valor: 3 });
    expect(fallo('mal')).toEqual({ ok: false, error: 'mal' });
  });
});

describe('Reloj', () => {
  it('un reloj fijo devuelve copias: modificar la fecha no lo cambia', () => {
    const reloj = relojFijo(dia(2026, 12, 4));
    reloj.ahora().setFullYear(1999);
    expect(reloj.ahora().getFullYear()).toBe(2026);
  });

  it('con el reloj fijo, "hoy" del dominio es el del reloj', async () => {
    const reloj = relojFijo(dia(2028, 2, 29));
    const { entrenamiento } = await baseVacia({ reloj });
    const { serie } = await entrenamiento.guardarSerie(1, 'press_plano', 60, 8);
    expect(serie.fecha).toBe('2028-02-29');

    reloj.fijar(dia(2028, 3, 6)); // otra semana
    expect((await entrenamiento.semana()).lunes).toBe('2028-03-06');
  });
});

describe('Bus de eventos', () => {
  it('avisa a todos los suscriptos y deja de avisar al que se desuscribe', () => {
    const bus = new BusEventos();
    const a = vi.fn();
    const b = vi.fn();
    const salirA = bus.suscribir(a);
    bus.suscribir(b);
    bus.publicar(DATOS_CAMBIARON);
    salirA();
    bus.publicar(DATOS_CAMBIARON);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(2);
  });

  it('desuscribirse dos veces no rompe nada', () => {
    const bus = new BusEventos();
    const salir = bus.suscribir(() => undefined);
    salir();
    expect(() => salir()).not.toThrow();
  });

  it('un oyente que falla no impide avisar a los demás ni hace fallar al que publica', async () => {
    const bus = new BusEventos();
    const despues = vi.fn();
    bus.suscribir(() => {
      throw new Error('pantalla rota');
    });
    bus.suscribir(despues);

    const errores: unknown[] = [];
    const original = globalThis.queueMicrotask;
    globalThis.queueMicrotask = (cb) =>
      original(() => {
        try {
          cb();
        } catch (e) {
          errores.push(e);
        }
      });
    try {
      expect(() => bus.publicar(DATOS_CAMBIARON)).not.toThrow();
      await Promise.resolve();
    } finally {
      globalThis.queueMicrotask = original;
    }
    expect(despues).toHaveBeenCalledOnce();
    expect(errores).toHaveLength(1);
  });

  it('guardar una serie publica que cambiaron los datos', async () => {
    const { entrenamiento, eventos } = await baseVacia();
    const oyente = vi.fn();
    eventos.suscribir(oyente);
    await entrenamiento.guardarSerie(0, 'press_plano', 60, 8, dia(2026, 12, 7));
    expect(oyente).toHaveBeenCalledWith(DATOS_CAMBIARON);
  });
});
