// Casos borde de las utilidades puras: fechas, formato, límites y stepper.
import { describe, expect, it } from 'vitest';
import { acotar, centesimas, LIMITES, serieDentroDeLimites } from '../src/dominio/limites';
import { ajustarValor } from '../src/ui/stepper';
import { diasEntre, fechaLarga, fechaTexto, indiceDia, lunesDe, sumarDias } from '../src/util/fechas';
import { escapar, largo, leerNumero, normalizar, numero, plural } from '../src/util/formato';
import { dia } from './ayudantes';

describe('Fechas en los bordes del calendario', () => {
  it('29 de febrero existe en año bisiesto y no en uno común', () => {
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
    expect(sumarDias('2027-02-28', 1)).toBe('2027-03-01');
    expect(diasEntre('2028-02-01', '2028-03-01')).toBe(29);
    expect(diasEntre('2027-02-01', '2027-03-01')).toBe(28);
  });

  it('el cambio de año suma y resta bien', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2027-01-01', -1)).toBe('2026-12-31');
    expect(diasEntre('2026-12-25', '2027-01-08')).toBe(14);
  });

  it('una semana que cruza meses o años arranca en el lunes correcto', () => {
    expect(lunesDe(dia(2026, 12, 3))).toBe('2026-11-30'); // jueves 3 dic → lunes 30 nov
    expect(lunesDe(dia(2027, 1, 3))).toBe('2026-12-28'); // domingo 3 ene → lunes del año anterior
    expect(lunesDe(dia(2026, 11, 30))).toBe('2026-11-30'); // un lunes es su propio lunes
  });

  it('el domingo es el último día de la semana (6) y el lunes el primero (0)', () => {
    expect(indiceDia(dia(2026, 12, 6))).toBe(6);
    expect(indiceDia(dia(2026, 12, 7))).toBe(0);
  });

  it('a las 23:59 y a las 00:00 la fecha es la del día local (sin saltos por UTC)', () => {
    expect(fechaTexto(dia(2026, 12, 31, 23, 59, 59))).toBe('2026-12-31');
    expect(fechaTexto(dia(2027, 1, 1, 0, 0, 0))).toBe('2027-01-01');
  });

  it('la fecha larga muestra el año solo si no es el actual', () => {
    expect(fechaLarga('2026-12-04', dia(2026, 12, 4))).toBe('Viernes 4 dic');
    expect(fechaLarga('2025-12-04', dia(2026, 12, 4))).toBe('Jueves 4 dic 2025');
  });

  it('diasEntre es negativo si la segunda fecha es anterior', () => {
    expect(diasEntre('2026-12-10', '2026-12-03')).toBe(-7);
    expect(diasEntre('2026-12-03', '2026-12-03')).toBe(0);
  });
});

describe('Formato de números y textos', () => {
  it('leerNumero acepta coma o punto y rechaza lo que no es un número', () => {
    expect(leerNumero('52,5')).toBe(52.5);
    expect(leerNumero(' 52.5 ')).toBe(52.5);
    expect(leerNumero('abc')).toBeNaN();
  });

  it('un campo vacío no es 0: es "no escribiste nada"', () => {
    expect(leerNumero('')).toBeNaN();
    expect(leerNumero('   ')).toBeNaN();
  });

  it('numero usa coma decimal y no muestra ceros de más', () => {
    expect(numero(52.5)).toBe('52,5');
    expect(numero(60)).toBe('60');
    expect(numero(0)).toBe('0');
    expect(numero(1.255)).toMatch(/^1,2[56]$/);
  });

  it('plural con 0, 1 y muchos', () => {
    expect(plural(0, 'serie')).toBe('0 series');
    expect(plural(1, 'serie')).toBe('1 serie');
    expect(plural(2, 'sesión', 'sesiones')).toBe('2 sesiones');
  });

  it('escapar neutraliza HTML (un nombre no puede inyectar código)', () => {
    const malicioso = '<img src=x onerror="alert(1)">';
    const escapado = escapar(malicioso);
    expect(escapado).not.toMatch(/[<>"]/);
    expect(escapado).toBe('&#60;img src=x onerror=&#34;alert(1)&#34;&#62;');
    expect(escapar("O'Brien & Co")).toBe('O&#39;Brien &#38; Co');
  });

  it('escapar no toca tildes ni emojis', () => {
    expect(escapar('Press inclinado 💪 ñandú')).toBe('Press inclinado 💪 ñandú');
  });

  it('normalizar ignora mayúsculas y tildes, pero no la ñ como letra distinta de n', () => {
    expect(normalizar('JALÓN al Pecho')).toBe('jalon al pecho');
    expect(normalizar('Ñandú')).toBe('nandu');
  });

  it('largo cuenta lo que ve una persona: un emoji o una letra con tilde son 1', () => {
    expect(largo('💪')).toBe(1);
    expect(largo('é')).toBe(1); // "é" armada con tilde combinada
    expect(largo('Sentadilla')).toBe(10);
  });
});

describe('Límites numéricos', () => {
  it('acotar deja igual lo que está dentro y lleva al borde lo que se pasa', () => {
    expect(acotar(5, 1, 10)).toBe(5);
    expect(acotar(0, 1, 10)).toBe(1);
    expect(acotar(11, 1, 10)).toBe(10);
    expect(acotar(1, 1, 10)).toBe(1);
    expect(acotar(10, 1, 10)).toBe(10);
  });

  it('centesimas corrige el error de coma flotante', () => {
    expect(centesimas(0.1 + 0.2)).toBe(0.3);
    expect(centesimas(62.499999)).toBe(62.5);
  });

  it('una serie se guarda siempre dentro de los límites', () => {
    expect(serieDentroDeLimites(-5, 0)).toEqual({ peso: LIMITES.pesoMin, reps: LIMITES.repsSerieMin });
    expect(serieDentroDeLimites(1000, 1000)).toEqual({ peso: LIMITES.pesoMax, reps: LIMITES.repsSerieMax });
    expect(serieDentroDeLimites(999, 999)).toEqual({ peso: 999, reps: 999 });
    expect(serieDentroDeLimites(0, 1)).toEqual({ peso: 0, reps: 1 });
  });

  it('reps decimales se redondean y lo que no es número cae al mínimo', () => {
    expect(serieDentroDeLimites(60, 7.6).reps).toBe(8);
    expect(serieDentroDeLimites(Number.NaN, Number.POSITIVE_INFINITY)).toEqual({ peso: 0, reps: LIMITES.repsSerieMin });
  });
});

describe('Stepper: valor al escribir o tocar − / +', () => {
  it('redondea a centésimas', () => {
    expect(ajustarValor(52.499, 50, 0, 999)).toBe(52.5);
    expect(ajustarValor(0.1 + 0.2, 0, 0, 999)).toBe(0.3);
  });

  it('no pasa del tope ni baja del mínimo', () => {
    expect(ajustarValor(1001.5, 997.5, 0, 999)).toBe(999);
    expect(ajustarValor(-2.5, 0, 0, 999)).toBe(0);
    expect(ajustarValor(0, 1, 1, 999)).toBe(1);
  });

  it('si lo escrito no es un número (o quedó vacío), deja el valor que había', () => {
    expect(ajustarValor(leerNumero(''), 60, 0, 999)).toBe(60);
    expect(ajustarValor(leerNumero('hola'), 60, 0, 999)).toBe(60);
    expect(ajustarValor(Number.POSITIVE_INFINITY, 60, 0, 999)).toBe(60);
  });
});
