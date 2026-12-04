import { describe, expect, it } from 'vitest';
import { LIMITES } from '../src/dominio/limites';
import { relojFijo } from '../src/dominio/reloj';
import { leerRespaldo, type RespaldoService } from '../src/dominio/respaldo';
import { baseVacia, dia, errorDe, valorDe } from './ayudantes';

async function cargarDatosDeEjemplo() {
  const base = await baseVacia();
  const { entrenamiento, repos } = base;
  await entrenamiento.registrarAnimo(0, 4, dia(2026, 10, 19));
  await entrenamiento.guardarSerie(0, 'press_plano', 60, 8, dia(2026, 10, 19));
  const { sesion } = await entrenamiento.guardarSerie(0, 'press_plano', 62.5, 6, dia(2026, 10, 19));
  await entrenamiento.calificar(sesion.id, 'press_plano', 'dudosa');
  await entrenamiento.alternarCompletado(0, 'cinta', dia(2026, 10, 19));
  repos.preferencias.guardar({ color: 'rojo' });
  return base;
}

/** Todo lo que guarda la app (sin la fecha de exportación), para comparar dos bases. */
async function contenido(respaldo: RespaldoService) {
  const { exportado: _, ...resto } = await respaldo.crear();
  return resto;
}

describe('Exportar e importar', () => {
  it('ida y vuelta: importar en una base vacía deja todo idéntico', async () => {
    const origen = await cargarDatosDeEjemplo();
    const texto = JSON.stringify(await origen.respaldo.crear());

    const destino = await baseVacia();
    await destino.respaldo.restaurar(valorDe(leerRespaldo(texto)));

    expect(await contenido(destino.respaldo)).toEqual(await contenido(origen.respaldo));
    const [sesion] = await destino.repos.sesiones.listar();
    expect(sesion.animo).toBe(4);
    expect(sesion.tecnica).toEqual({ press_plano: 'dudosa' });
    expect(sesion.completados).toEqual(['press_plano', 'cinta']);
    expect(destino.repos.preferencias.obtener().color).toBe('rojo');
  });

  it('importar reemplaza los datos que había', async () => {
    const origen = await cargarDatosDeEjemplo();
    const respaldo = await origen.respaldo.crear();

    const destino = await baseVacia();
    await destino.entrenamiento.guardarSerie(1, 'jalon_pecho', 40, 12, dia(2026, 10, 20));
    await destino.respaldo.restaurar(respaldo);

    expect(await destino.repos.series.obtenerHistorial('jalon_pecho')).toEqual([]);
    expect(await destino.repos.respaldo.contar()).toEqual({ sesiones: 1, series: 2, rutinas: 1 });
  });

  it('un JSON roto devuelve un error y no toca los datos', async () => {
    const { respaldo } = await cargarDatosDeEjemplo();
    const antes = await contenido(respaldo);

    expect(errorDe(leerRespaldo('{ esto no es json'))).toBe('No se pudo leer el archivo: no es un JSON válido.');
    expect(await contenido(respaldo)).toEqual(antes);
  });

  it('un archivo de otra app o incompleto se rechaza', () => {
    expect(errorDe(leerRespaldo(JSON.stringify({ hola: 'mundo' })))).toBe('El archivo no es un respaldo de esta app.');
    expect(errorDe(leerRespaldo(JSON.stringify({ app: 'rutina-gym', version: 1, sesiones: [] })))).toBe(
      'Al respaldo le faltan datos.',
    );
  });

  it('una sola serie con datos faltantes hace rechazar todo el archivo', async () => {
    const { respaldo: servicio } = await cargarDatosDeEjemplo();
    const respaldo = await servicio.crear();
    const roto = { ...respaldo, series: [...respaldo.series, { id: 'x', sesionId: 's', ejercicioId: 'e', peso: 50 }] };

    expect(errorDe(leerRespaldo(JSON.stringify(roto)))).toBe('Hay series inválidas.');
  });

  it('si la base falla a mitad de la importación, no se borra nada', async () => {
    const { repos, respaldo } = await cargarDatosDeEjemplo();
    const antes = await contenido(respaldo);
    const datos = await repos.respaldo.exportar();
    // Saltea la validación a propósito: una serie sin id hace fallar la escritura.
    const conError = { ...datos, series: [...datos.series, { peso: 1 } as never] };

    await expect(repos.respaldo.importar(conError)).rejects.toThrow();
    expect(await contenido(respaldo)).toEqual(antes);
  });

  it('un respaldo sin preferencias (versión anterior) mantiene el color actual', async () => {
    const origen = await cargarDatosDeEjemplo();
    const { preferencias: _, ...sinPreferencias } = await origen.respaldo.crear();

    const destino = await baseVacia(); // en Azul marino; el origen estaba en Rojo
    await destino.respaldo.restaurar(sinPreferencias);

    expect(destino.repos.preferencias.obtener().color).toBe('marino');
  });

  it('un color que ya no existe en el respaldo (ej. marrón) se ignora', async () => {
    const origen = await cargarDatosDeEjemplo();
    const respaldo = { ...(await origen.respaldo.crear()), preferencias: { color: 'marron' } };

    const destino = await baseVacia();
    await destino.respaldo.restaurar(respaldo);

    expect(destino.repos.preferencias.obtener().color).toBe('marino');
  });

  it('un respaldo vacío (sin entrenamientos) es válido y deja una rutina activa', async () => {
    const vacio = { app: 'rutina-gym', version: 2, ejercicios: [], sesiones: [], series: [] };
    const destino = await baseVacia();
    await destino.respaldo.restaurar(valorDe(leerRespaldo(JSON.stringify(vacio))));

    expect(await destino.repos.respaldo.contar()).toMatchObject({ sesiones: 0, series: 0 });
    expect(await destino.rutinas.activa()).toBeDefined();
  });

  it('un texto más grande que el límite se rechaza sin intentar leerlo', () => {
    const gigante = ' '.repeat(LIMITES.respaldoBytes + 1);
    expect(errorDe(leerRespaldo(gigante))).toBe('El archivo es demasiado grande para ser un respaldo.');
  });

  it('ids repetidos se rechazan', async () => {
    const { respaldo: servicio } = await cargarDatosDeEjemplo();
    const r = await servicio.crear();
    const repetido = { ...r, series: [...r.series, { ...r.series[0] }] };
    expect(errorDe(leerRespaldo(JSON.stringify(repetido)))).toBe('El respaldo tiene ids repetidos.');
  });

  it('referencias rotas se rechazan: serie de una sesión que no existe', async () => {
    const { respaldo: servicio } = await cargarDatosDeEjemplo();
    const r = await servicio.crear();
    const roto = { ...r, series: r.series.map((s) => ({ ...s, sesionId: 'no-existe' })) };
    expect(errorDe(leerRespaldo(JSON.stringify(roto)))).toBe('Hay series de sesiones que no existen.');
  });

  it('referencias rotas se rechazan: ejercicio de rutina en un día que no existe', async () => {
    const { respaldo: servicio } = await cargarDatosDeEjemplo();
    const r = await servicio.crear();
    const roto = { ...r, ejerciciosEnRutina: r.ejerciciosEnRutina.map((i) => ({ ...i, diaId: 'no-existe' })) };
    expect(errorDe(leerRespaldo(JSON.stringify(roto)))).toBe('Hay ejercicios de rutina en días que no existen.');
  });

  it.each([
    ['una fecha que no existe', { fecha: '2026-02-30' }],
    ['una fecha en otro formato', { fecha: '19/10/2026' }],
    ['peso negativo', { peso: -10 }],
    ['peso por encima del límite', { peso: LIMITES.pesoMax + 1 }],
    ['cero repeticiones', { reps: 0 }],
  ])('una serie con %s se rechaza', async (_, cambio) => {
    const { respaldo: servicio } = await cargarDatosDeEjemplo();
    const r = await servicio.crear();
    const roto = { ...r, series: [{ ...r.series[0], ...cambio }, ...r.series.slice(1)] };
    expect(errorDe(leerRespaldo(JSON.stringify(roto)))).toBe('Hay series inválidas.');
  });

  it('una sesión con un día fuera de lunes–domingo se rechaza', async () => {
    const { respaldo: servicio } = await cargarDatosDeEjemplo();
    const r = await servicio.crear();
    const roto = { ...r, sesiones: r.sesiones.map((s) => ({ ...s, dia: 7 })) };
    expect(errorDe(leerRespaldo(JSON.stringify(roto)))).toBe('Hay sesiones inválidas.');
  });

  it('un JSON que no es un objeto, o de una versión futura, se rechaza', () => {
    expect(errorDe(leerRespaldo('null'))).toBe('El archivo no es un respaldo válido.');
    expect(errorDe(leerRespaldo('[1,2,3]'))).toBe('El archivo no es un respaldo de esta app.');
    expect(errorDe(leerRespaldo(JSON.stringify({ app: 'rutina-gym', version: 3 })))).toBe(
      'Versión de respaldo no soportada (3).',
    );
  });

  it('el respaldo exportado lleva la fecha del reloj del dominio', async () => {
    const base = await baseVacia({ reloj: relojFijo(new Date(Date.UTC(2026, 11, 4, 12))) });
    expect((await base.respaldo.crear()).exportado).toBe('2026-12-04T12:00:00.000Z');
  });
});
