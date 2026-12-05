// Sincronización: la cola del teléfono, la subida y la bajada contra un
// servidor falso con las mismas reglas que la API, y dos teléfonos que
// terminan iguales.
import { describe, expect, it } from 'vitest';
import { crearClienteSync } from '../src/datos';
import { ClienteSyncHttp, ErrorSync } from '../src/datos/sync/clienteHttp';
import { TANDA } from '../src/dominio/sync';
import { haceCuanto } from '../src/util/fechas';
import { baseVacia, telefonoNuevo } from './ayudantes';
import { ServidorFalso } from './servidorFalso';

async function telefonoCon(servidor: ServidorFalso) {
  const t = await baseVacia({ clienteSync: servidor });
  return { ...t, sync: t.sync! };
}

async function sincronizados(servidor: ServidorFalso) {
  const a = await telefonoCon(servidor);
  await a.sync.sincronizar();
  const b = await telefonoCon(servidor);
  await b.sync.sincronizar();
  return { a, b };
}

const nombres = async (t: Awaited<ReturnType<typeof telefonoCon>>) =>
  (await t.repos.ejercicios.listar()).map((e) => e.nombre).sort();

describe('la cola de cambios', () => {
  it('sin API no hay sync ni cola', async () => {
    const t = await baseVacia();
    expect(t.sync).toBeUndefined();
    await t.repos.ejercicios.guardar({ id: 'press', nombre: 'Press' });
    expect(await t.repos.sync.contarPendientes()).toBe(0);
  });

  it('guardar lo mismo muchas veces deja un solo pendiente, con el último estado', async () => {
    const t = await telefonoCon(new ServidorFalso());
    const antes = await t.repos.sync.contarPendientes();
    for (const nombre of ['A', 'B', 'C']) await t.repos.ejercicios.guardar({ id: 'press', nombre });
    expect(await t.repos.sync.contarPendientes()).toBe(antes + 1);
    const pendiente = (await t.repos.sync.pendientes()).find((p) => p.id === 'press');
    expect(pendiente).toMatchObject({ tipo: 'ejercicios', borrado: false, datos: { id: 'press', nombre: 'C' } });
  });

  it('borrar una rutina anota la rutina, sus días y sus ejercicios', async () => {
    const t = await telefonoCon(new ServidorFalso());
    const otra = await t.rutinas.crearDesdeSemilla('Otra', false);
    const [dias, items] = await Promise.all([
      t.repos.dias.listarPorRutina(otra.id),
      t.repos.ejerciciosEnRutina.listarPorRutina(otra.id),
    ]);
    await t.repos.rutinas.eliminar(otra.id);
    const borrados = (await t.repos.sync.pendientes()).filter((p) => p.borrado).map((p) => p.id);
    expect(borrados).toEqual(expect.arrayContaining([otra.id, ...dias.map((d) => d.id), ...items.map((i) => i.id)]));
  });

  it('si la escritura falla, tampoco queda el pendiente', async () => {
    const t = await telefonoCon(new ServidorFalso());
    const antes = await t.repos.sync.contarPendientes();
    const roto = {
      ejercicios: [{ nombre: 'sin id' }],
      sesiones: [],
      series: [],
      rutinas: [],
      dias: [],
      ejerciciosEnRutina: [],
    };
    await expect(t.repos.respaldo.importar(roto as never)).rejects.toThrow();
    expect(await t.repos.sync.contarPendientes()).toBe(antes);
  });

  it('los pendientes salen en orden de referencias: el ejercicio antes que su serie', async () => {
    const t = await telefonoCon(new ServidorFalso());
    await t.repos.sesiones.guardar({
      id: 's1',
      fecha: '2026-12-05',
      dia: 4,
      rutina: 'Pecho',
      tecnica: {},
      completados: [],
      creada: 1,
    });
    await t.repos.series.guardarSerie({
      sesionId: 's1',
      ejercicioId: 'nuevo',
      numero: 1,
      peso: 60,
      reps: 8,
      fecha: '2026-12-05',
    });
    await t.repos.ejercicios.guardar({ id: 'nuevo', nombre: 'Nuevo' });
    const tipos = (await t.repos.sync.pendientes()).map((p) => p.tipo);
    expect(tipos.indexOf('ejercicios')).toBeLessThan(tipos.indexOf('sesiones'));
    expect(tipos.indexOf('sesiones')).toBeLessThan(tipos.indexOf('series'));
  });
});

describe('la primera vez', () => {
  it('con el servidor vacío, el teléfono sube todo', async () => {
    const servidor = new ServidorFalso();
    const a = await telefonoCon(servidor);
    await a.sync.sincronizar();

    const rutinas = await a.repos.rutinas.listar();
    expect(servidor.vivos('rutinas').map((f) => f.id)).toEqual(rutinas.map((r) => r.id));
    expect(servidor.vivos('ejercicios')).toHaveLength((await a.repos.ejercicios.listar()).length);
    expect(await a.repos.sync.contarPendientes()).toBe(0);
    const estado = await a.sync.estado();
    expect(estado).toMatchObject({ error: null, pendientes: 0, hayRespaldoPrevio: false, sincronizando: false });
    expect(estado.ultimaSync).not.toBeNull();
  });

  it('con datos en el servidor, el teléfono queda igual y guarda lo suyo aparte', async () => {
    const { a, b } = await sincronizados(new ServidorFalso());

    expect((await b.repos.rutinas.listar()).map((r) => r.id)).toEqual(
      (await a.repos.rutinas.listar()).map((r) => r.id),
    );
    expect(await nombres(b)).toEqual(await nombres(a));
    const previo = JSON.parse((await b.repos.sync.respaldoPrevio())!);
    expect(previo.app).toBe('rutina-gym');
    expect((await b.sync.estado()).hayRespaldoPrevio).toBe(true);
  });

  it('un teléfono sin datos no guarda copia previa', async () => {
    const servidor = new ServidorFalso();
    await (await telefonoCon(servidor)).sync.sincronizar();
    const nuevo = await telefonoNuevo({ clienteSync: servidor });
    await nuevo.sync!.sincronizar();
    expect(await nuevo.repos.sync.respaldoPrevio()).toBeUndefined();
    expect(await nuevo.repos.rutinas.listar()).not.toHaveLength(0);
  });
});

describe('subir y bajar', () => {
  it('lo que guarda un teléfono le llega al otro, y los borrados también', async () => {
    const { a, b } = await sincronizados(new ServidorFalso());
    let avisos = 0;
    b.eventos.suscribir((e) => {
      if (e.tipo === 'datos-sincronizados') avisos++;
    });

    await a.repos.ejercicios.guardar({ id: 'remo', nombre: 'Remo 💪' });
    await a.sync.sincronizar();
    await b.sync.sincronizar();
    expect(await b.repos.ejercicios.obtener('remo')).toEqual({ id: 'remo', nombre: 'Remo 💪' });
    expect(avisos).toBe(1);

    await a.repos.ejercicios.eliminar('remo');
    await a.sync.sincronizar();
    await b.sync.sincronizar();
    expect(await b.repos.ejercicios.obtener('remo')).toBeUndefined();
    expect(await nombres(b)).toEqual(await nombres(a));
  });

  it('sin cambios no avisa: el eco de lo propio no redibuja nada', async () => {
    const { a } = await sincronizados(new ServidorFalso());
    await a.repos.ejercicios.guardar({ id: 'remo', nombre: 'Remo' });
    let avisos = 0;
    a.eventos.suscribir(() => avisos++);
    await a.sync.sincronizar();
    expect(avisos).toBe(0);
  });

  it('un cambio hecho mientras viaja la subida no se pierde', async () => {
    const servidor = new ServidorFalso();
    const { a } = await sincronizados(servidor);
    await a.repos.ejercicios.guardar({ id: 'remo', nombre: 'Primero' });
    servidor.mientras = async () => {
      servidor.mientras = undefined;
      await a.repos.ejercicios.guardar({ id: 'remo', nombre: 'Segundo' });
    };

    await a.sync.sincronizar();

    expect(await a.repos.ejercicios.obtener('remo')).toEqual({ id: 'remo', nombre: 'Segundo' });
    expect(await a.repos.sync.contarPendientes()).toBe(1);
    await a.sync.sincronizar();
    expect(servidor.fila('ejercicios', 'remo')?.datos).toEqual({ id: 'remo', nombre: 'Segundo' });
    expect(await a.repos.sync.contarPendientes()).toBe(0);
  });

  it('si el servidor tiene algo más nuevo, el teléfono se queda con eso', async () => {
    const servidor = new ServidorFalso();
    const { a } = await sincronizados(servidor);
    await a.repos.ejercicios.guardar({ id: 'remo', nombre: 'Del teléfono' });
    servidor.poner('ejercicios', { id: 'remo', nombre: 'Del otro, más nuevo' } as never, Date.now() + 60_000);

    await a.sync.sincronizar();

    expect(await a.repos.ejercicios.obtener('remo')).toEqual({ id: 'remo', nombre: 'Del otro, más nuevo' });
    expect(await a.repos.sync.contarPendientes()).toBe(0);
  });

  it('lo que el servidor rechaza y no tiene, el teléfono lo borra', async () => {
    const { a } = await sincronizados(new ServidorFalso());
    const serie = await a.repos.series.guardarSerie({
      sesionId: 'no-existe',
      ejercicioId: 'press_plano',
      numero: 1,
      peso: 60,
      reps: 8,
      fecha: '2026-12-05',
    });
    await a.sync.sincronizar();
    expect(await a.repos.series.obtenerPorSesion('no-existe')).toEqual([]);
    expect(serie.id).toBeTruthy();
  });

  it('sin conexión la cola espera, y sube cuando vuelve', async () => {
    const servidor = new ServidorFalso();
    const { a } = await sincronizados(servidor);
    await a.repos.ejercicios.guardar({ id: 'remo', nombre: 'Remo' });
    servidor.caido = true;

    await a.sync.sincronizar(); // no tira: el error queda en el estado
    expect(await a.sync.estado()).toMatchObject({ error: 'Sin conexión con el servidor.', pendientes: 1 });

    servidor.caido = false;
    await a.sync.sincronizar();
    expect(await a.sync.estado()).toMatchObject({ error: null, pendientes: 0 });
    expect(servidor.fila('ejercicios', 'remo')).toBeDefined();
  });

  it('nunca corren dos a la vez: los pedidos del medio se juntan en uno', async () => {
    const servidor = new ServidorFalso();
    const { a } = await sincronizados(servidor);
    const antes = servidor.pedidos.length;
    await Promise.all([a.sync.sincronizar(), a.sync.sincronizar(), a.sync.sincronizar()]);
    expect(servidor.pedidos.length - antes).toBe(2); // la que corría y una más
  });

  it('una cola grande sube en tandas', async () => {
    const servidor = new ServidorFalso();
    const { a } = await sincronizados(servidor);
    const muchos = Array.from({ length: TANDA * 2 + 10 }, (_, i) => ({ id: `e${i}`, nombre: `Ejercicio ${i}` }));
    const datos = await a.repos.respaldo.exportar();
    await a.repos.respaldo.importar({ ...datos, ejercicios: [...datos.ejercicios, ...muchos] });
    const antes = servidor.pedidos.length;

    await a.sync.sincronizar();

    const tandas = servidor.pedidos.slice(antes);
    expect(tandas).toHaveLength(3);
    expect(Math.max(...tandas.map((p) => p.cambios.length))).toBeLessThanOrEqual(TANDA);
    expect(servidor.vivos('ejercicios').length).toBeGreaterThanOrEqual(muchos.length);
  });

  it('importar un respaldo reemplaza también en el servidor (y en el otro teléfono)', async () => {
    const servidor = new ServidorFalso();
    const { a, b } = await sincronizados(servidor);
    const datos = await a.repos.respaldo.exportar();
    const quedan = datos.ejercicios.slice(0, 1);
    await a.respaldo.restaurar({
      app: 'rutina-gym',
      version: 2,
      exportado: '',
      ...datos,
      ejercicios: quedan,
      ejerciciosEnRutina: [],
    });

    await a.sync.sincronizar();
    await b.sync.sincronizar();

    expect(servidor.vivos('ejercicios').map((f) => f.id)).toEqual(quedan.map((e) => e.id));
    expect(await nombres(b)).toEqual(quedan.map((e) => e.nombre));
    expect(await b.repos.ejerciciosEnRutina.listarPorRutina((await b.rutinas.activa())!.id)).toEqual([]);
  });

  it('dos teléfonos que cambian cosas distintas sin conexión terminan iguales', async () => {
    const servidor = new ServidorFalso();
    const { a, b } = await sincronizados(servidor);
    await a.repos.ejercicios.guardar({ id: 'de_a', nombre: 'De A' });
    await b.repos.ejercicios.guardar({ id: 'de_b', nombre: 'De B' });
    await b.repos.ejercicios.eliminar((await b.repos.ejercicios.listar())[0].id);

    for (const t of [a, b, a]) await t.sync.sincronizar();

    expect(await nombres(a)).toEqual(await nombres(b));
    expect(await nombres(a)).toEqual(expect.arrayContaining(['De A', 'De B']));
  });
});

describe('el cliente HTTP', () => {
  const respuesta = { hasta: 3, cambios: [], rechazados: [], servidorVacio: false };

  it('hace POST a /api/v1/sync con el pedido en JSON', async () => {
    const llamadas: [string, RequestInit][] = [];
    const cliente = new ClienteSyncHttp('http://api.test/', async (url, init) => {
      llamadas.push([String(url), init!]);
      return new Response(JSON.stringify(respuesta), { status: 200 });
    });
    expect(await cliente.sincronizar({ desde: 2, cambios: [] })).toEqual(respuesta);
    expect(llamadas[0][0]).toBe('http://api.test/api/v1/sync');
    expect(llamadas[0][1].method).toBe('POST');
    expect(JSON.parse(String(llamadas[0][1].body))).toEqual({ desde: 2, cambios: [] });
  });

  it('un error del servidor o de red se explica en castellano', async () => {
    const conError = new ClienteSyncHttp('http://api.test', async () => new Response('', { status: 500 }));
    await expect(conError.sincronizar({ desde: 0, cambios: [] })).rejects.toThrow(
      new ErrorSync('El servidor respondió con un error (500).'),
    );
    const sinRed = new ClienteSyncHttp('http://api.test', async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(sinRed.sincronizar({ desde: 0, cambios: [] })).rejects.toThrow('Sin conexión con el servidor.');
  });

  it('sin VITE_API_URL no hay cliente', () => {
    expect(crearClienteSync(undefined)).toBeUndefined();
    expect(crearClienteSync('')).toBeUndefined();
    expect(crearClienteSync('http://localhost:8080')).toBeInstanceOf(ClienteSyncHttp);
  });
});

describe('haceCuanto', () => {
  const ahora = new Date(2026, 11, 5, 18, 0).getTime();
  it.each([
    [ahora - 30_000, 'recién'],
    [ahora - 5 * 60_000, 'hace 5 min'],
    [ahora - 3 * 3_600_000, 'hace 3 h'],
    [new Date(2026, 11, 4, 10, 0).getTime(), 'el 4/12'],
  ])('%s → %s', (momento, texto) => {
    expect(haceCuanto(momento, ahora)).toBe(texto);
  });
});
