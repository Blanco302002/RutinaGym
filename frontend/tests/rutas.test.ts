// Rutas desde el hash: las que existen, las raras y las mal escritas.
import { describe, expect, it } from 'vitest';
import { destinoDe, hash, leerRuta } from '../src/ui/rutas';

describe('Router', () => {
  it('vacío, "#" o "#/" es la Rutina', () => {
    expect(leerRuta('')).toEqual({ pantalla: 'hoy' });
    expect(leerRuta('#')).toEqual({ pantalla: 'hoy' });
    expect(leerRuta('#/')).toEqual({ pantalla: 'hoy' });
  });

  it('una sección que no existe es la Rutina', () => {
    expect(leerRuta('#/cualquiera/123')).toEqual({ pantalla: 'hoy' });
  });

  it('nombres del prototipo de Object no se confunden con secciones', () => {
    for (const raro of ['#/constructor', '#/__proto__', '#/toString', '#/hasOwnProperty']) {
      expect(leerRuta(raro)).toEqual({ pantalla: 'hoy' });
    }
  });

  it('sin id vuelve a la lista que corresponde', () => {
    expect(leerRuta('#/sesion')).toEqual({ pantalla: 'historial', pestana: 'sesiones' });
    expect(leerRuta('#/ejercicio')).toEqual({ pantalla: 'historial', pestana: 'ejercicios' });
    expect(leerRuta('#/rutina')).toEqual({ pantalla: 'rutinas' });
    expect(leerRuta('#/dia/')).toEqual({ pantalla: 'rutinas' });
    expect(leerRuta('#/nuevo')).toEqual({ pantalla: 'rutinas' });
  });

  it('historial: pestañas, editar y nuevo', () => {
    expect(leerRuta('#/historial')).toEqual({ pantalla: 'historial', pestana: 'sesiones' });
    expect(leerRuta('#/historial/ejercicios')).toEqual({ pantalla: 'historial', pestana: 'ejercicios' });
    expect(leerRuta('#/historial/otra')).toEqual({ pantalla: 'historial', pestana: 'sesiones' });
    expect(leerRuta('#/historial/editar/press')).toEqual({ pantalla: 'editarEjercicio', id: 'press' });
    expect(leerRuta('#/historial/editar')).toEqual({ pantalla: 'historial', pestana: 'sesiones' });
    expect(leerRuta('#/historial/nuevo')).toEqual({ pantalla: 'nuevoEjercicio' });
  });

  it('nuevo ejercicio en un día: por id existente o por nombre', () => {
    expect(leerRuta('#/nuevo/d1/e/press')).toEqual({ pantalla: 'nuevo', diaId: 'd1', ejercicioId: 'press' });
    expect(leerRuta('#/nuevo/d1/n/Remo')).toEqual({ pantalla: 'nuevo', diaId: 'd1', nombre: 'Remo' });
  });

  it('un hash mal codificado no rompe: la parte queda como está', () => {
    expect(leerRuta('#/ejercicio/%E0%A4%A')).toEqual({ pantalla: 'ejercicio', id: '%E0%A4%A' });
  });

  it('ida y vuelta con hash(): espacios, tildes, emojis y barras', () => {
    const nombre = 'Remo / con barra 💪 ñ';
    expect(leerRuta(hash('nuevo', 'dia_1', 'n', nombre))).toEqual({ pantalla: 'nuevo', diaId: 'dia_1', nombre });
    expect(leerRuta(hash('ejercicio', 'press plano'))).toEqual({ pantalla: 'ejercicio', id: 'press plano' });
  });

  it('cada pantalla cae en el ícono correcto de la barra', () => {
    expect(destinoDe(leerRuta('#/sesion/x'))).toBe('historial');
    expect(destinoDe(leerRuta('#/historial/nuevo'))).toBe('historial');
    expect(destinoDe(leerRuta('#/dia/x'))).toBe('ajustes');
    expect(destinoDe(leerRuta('#/cronometro'))).toBe('cronometro');
    expect(destinoDe(leerRuta('#/nada'))).toBe('hoy');
  });
});
