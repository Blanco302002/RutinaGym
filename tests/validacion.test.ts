// Límites exactos (y ±1) de cada validación, nombres raros y rutinas vacías.
import { describe, expect, it } from 'vitest';
import { LIMITES } from '../src/dominio/limites';
import { hayErrores, validarEjercicio, validarNombre } from '../src/dominio/rutinas';
import { baseVacia, dia, errorDe, telefonoNuevo, valorDe } from './ayudantes';

const VALIDO = { nombre: 'Press plano', series: 3, reps: '8-10', notas: '' };

describe('Validación de nombres', () => {
  it('vacío o solo espacios es obligatorio', () => {
    expect(validarNombre('')).toBe('El nombre es obligatorio.');
    expect(validarNombre('   \t ')).toBe('El nombre es obligatorio.');
  });

  it(`exactamente ${LIMITES.nombre} caracteres entra; uno más, no`, () => {
    expect(validarNombre('a'.repeat(LIMITES.nombre))).toBeUndefined();
    expect(validarNombre('a'.repeat(LIMITES.nombre + 1))).toBe(`Máximo ${LIMITES.nombre} caracteres.`);
  });

  it('los espacios de los costados no cuentan', () => {
    expect(validarNombre(`  ${'a'.repeat(LIMITES.nombre)}  `)).toBeUndefined();
  });

  it('tildes y emojis cuentan como un carácter cada uno', () => {
    expect(validarNombre('💪'.repeat(LIMITES.nombre))).toBeUndefined();
    expect(validarNombre('é'.repeat(LIMITES.nombre + 1))).toBeDefined();
  });
});

describe('Validación de ejercicios', () => {
  it('un ejercicio normal no tiene errores', () => {
    expect(hayErrores(validarEjercicio(VALIDO))).toBe(false);
  });

  it(`series: ${LIMITES.seriesMin} y ${LIMITES.seriesMax} entran; 0, ${LIMITES.seriesMax + 1} y decimales no`, () => {
    expect(validarEjercicio({ ...VALIDO, series: LIMITES.seriesMin }).series).toBeUndefined();
    expect(validarEjercicio({ ...VALIDO, series: LIMITES.seriesMax }).series).toBeUndefined();
    expect(validarEjercicio({ ...VALIDO, series: LIMITES.seriesMin - 1 }).series).toBeDefined();
    expect(validarEjercicio({ ...VALIDO, series: LIMITES.seriesMax + 1 }).series).toBeDefined();
    expect(validarEjercicio({ ...VALIDO, series: 2.5 }).series).toBeDefined();
    expect(validarEjercicio({ ...VALIDO, series: Number.NaN }).series).toBeDefined();
  });

  it(`reps: obligatorias y hasta ${LIMITES.reps} caracteres`, () => {
    expect(validarEjercicio({ ...VALIDO, reps: ' ' }).reps).toBeDefined();
    expect(validarEjercicio({ ...VALIDO, reps: 'x'.repeat(LIMITES.reps) }).reps).toBeUndefined();
    expect(validarEjercicio({ ...VALIDO, reps: 'x'.repeat(LIMITES.reps + 1) }).reps).toBeDefined();
  });

  it(`notas: opcionales y hasta ${LIMITES.notas} caracteres`, () => {
    expect(validarEjercicio({ ...VALIDO, notas: 'n'.repeat(LIMITES.notas) }).notas).toBeUndefined();
    expect(validarEjercicio({ ...VALIDO, notas: 'n'.repeat(LIMITES.notas + 1) }).notas).toBeDefined();
  });

  it('junta todos los errores a la vez (no corta en el primero)', () => {
    const errores = validarEjercicio({ nombre: '', series: 0, reps: '', notas: 'n'.repeat(LIMITES.notas + 1) });
    expect(Object.keys(errores).sort()).toEqual(['nombre', 'notas', 'reps', 'series']);
  });
});

describe('Nombres raros en la base', () => {
  it('un ejercicio con tildes, espacios y emoji se crea y se encuentra sin tildes', async () => {
    const { ejercicios } = await telefonoNuevo();
    const creado = valorDe(await ejercicios.crear('  Jalón al pecho 💪  '));
    expect(creado.nombre).toBe('Jalón al pecho 💪');
    expect((await ejercicios.buscarPorNombre('jalon al pecho 💪'))?.id).toBe(creado.id);
  });

  it('dos nombres que solo difieren en tildes o mayúsculas son el mismo ejercicio', async () => {
    const { ejercicios } = await telefonoNuevo();
    valorDe(await ejercicios.crear('Remo con barra'));
    expect(errorDe(await ejercicios.crear('REMO CÓN BARRA'))).toBeTruthy();
  });

  it('renombrar una rutina a solo espacios no se permite', async () => {
    const { rutinas, rutina } = await baseVacia();
    expect(errorDe(await rutinas.renombrar(rutina.id, '   '))).toBe('El nombre es obligatorio.');
    expect((await rutinas.activa())?.nombre).toBe('Rutina principal');
  });
});

describe('Rutinas vacías', () => {
  it('una rutina nueva tiene 7 días de descanso y ningún ejercicio', async () => {
    const { rutinas } = await telefonoNuevo();
    const nueva = await rutinas.crearDesdeCero('Vacía', true);
    const completa = (await rutinas.completa(nueva.id))!;
    expect(completa.dias).toHaveLength(7);
    expect(completa.dias.every((d) => d.dia.tipo === 'descanso' && d.ejercicios.length === 0)).toBe(true);
  });

  it('se puede entrenar igual en un día sin ejercicios (la sesión queda con el nombre del día)', async () => {
    const { rutinas, entrenamiento } = await telefonoNuevo();
    await rutinas.crearDesdeCero('Vacía', true);
    const sesion = await entrenamiento.asegurarSesion(2, dia(2026, 12, 9));
    expect(sesion.rutina).toBe('Descanso');
    expect((await entrenamiento.estadoDeCarga(2, 'algo', dia(2026, 12, 9))).numero).toBe(1);
  });

  it('sin ninguna rutina activa, la sesión se guarda igual (sin rutina)', async () => {
    const { entrenamiento } = await telefonoNuevo();
    const sesion = await entrenamiento.asegurarSesion(0, dia(2026, 12, 7));
    expect(sesion.rutinaId).toBeUndefined();
    expect(sesion.id).toContain('sin-rutina');
  });

  it('guardar una serie con valores fuera de rango la deja dentro de los límites', async () => {
    const { entrenamiento } = await baseVacia();
    const { serie } = await entrenamiento.guardarSerie(0, 'press_plano', 5000, 0, dia(2026, 12, 7));
    expect(serie.peso).toBe(LIMITES.pesoMax);
    expect(serie.reps).toBe(LIMITES.repsSerieMin);
  });
});
