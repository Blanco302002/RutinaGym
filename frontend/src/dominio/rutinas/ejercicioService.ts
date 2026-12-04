// Ejercicios: catálogo, alta, edición y baja, con las reglas que los conectan
// con el historial.

import type { Ejercicio, EjercicioEnRutina, Repositorios } from '../../datos';
import { type BusEventos, DATOS_CAMBIARON } from '../eventos';
import { exito, fallo, type Resultado } from '../resultado';
import { normalizar } from '../../util/formato';
import { idDesdeNombre, nuevoId } from './modelo';
import { hayErrores, validarEjercicio, validarNombre, type DatosEjercicio, type ErroresEjercicio } from './validacion';

export class EjercicioService {
  constructor(
    private readonly repos: Repositorios,
    private readonly eventos: BusEventos,
  ) {}

  /** Busca un ejercicio por nombre (sin importar mayúsculas ni tildes). */
  async buscarPorNombre(nombre: string): Promise<Ejercicio | undefined> {
    const buscado = normalizar(nombre.trim());
    return (await this.repos.ejercicios.listar()).find((e) => normalizar(e.nombre) === buscado);
  }

  /**
   * Crea un ejercicio suelto, sin agregarlo a ninguna rutina (Historial →
   * Ejercicios → "+ Nuevo ejercicio"). Después se agrega a un día desde Rutinas.
   */
  async crear(nombre: string): Promise<Resultado<Ejercicio>> {
    const error = validarNombre(nombre);
    if (error) return fallo(error);
    if (await this.buscarPorNombre(nombre)) return fallo('Ya existe un ejercicio con ese nombre.');
    const ejercicio = await this.guardarNuevo(nombre.trim());
    this.eventos.publicar(DATOS_CAMBIARON);
    return exito(ejercicio);
  }

  /**
   * Agrega un ejercicio a un día. Con `ejercicioId` usa uno existente (su
   * historial se conecta solo); si no, crea uno nuevo con ese nombre (o reusa
   * el que ya se llame igual).
   */
  async agregarADia(
    diaId: string,
    datos: DatosEjercicio & { ejercicioId?: string },
  ): Promise<Resultado<EjercicioEnRutina, ErroresEjercicio>> {
    const errores = validarEjercicio(datos);
    if (hayErrores(errores)) return fallo(errores);
    const dia = await this.repos.dias.obtener(diaId);
    if (!dia) return fallo({ nombre: 'El día no existe.' });

    const ejercicio = await this.obtenerOCrear(datos.ejercicioId, datos.nombre);
    const actuales = await this.repos.ejerciciosEnRutina.listarPorDia(diaId);
    const item: EjercicioEnRutina = {
      id: nuevoId('item'),
      diaId,
      rutinaId: dia.rutinaId,
      ejercicioId: ejercicio.id,
      orden: actuales.reduce((max, x) => Math.max(max, x.orden + 1), 0),
      series: datos.series,
      reps: datos.reps.trim(),
      notas: datos.notas.trim(),
    };
    await this.repos.ejerciciosEnRutina.guardar(item);
    this.eventos.publicar(DATOS_CAMBIARON);
    return exito(item);
  }

  /** El elegido por id, el que ya se llame así o uno nuevo. Si cambió el nombre, lo actualiza. */
  private async obtenerOCrear(ejercicioId: string | undefined, nombre: string): Promise<Ejercicio> {
    const limpio = nombre.trim();
    const existente =
      (ejercicioId ? await this.repos.ejercicios.obtener(ejercicioId) : undefined) ??
      (await this.buscarPorNombre(limpio));
    if (!existente) return this.guardarNuevo(limpio);
    if (existente.nombre !== limpio) await this.repos.ejercicios.guardar({ ...existente, nombre: limpio });
    return existente;
  }

  /** Cambia series, reps y notas en esta rutina; el nombre cambia en todas las rutinas y en el historial. */
  async actualizarEnRutina(itemId: string, datos: DatosEjercicio): Promise<Resultado<void, ErroresEjercicio>> {
    const errores = validarEjercicio(datos);
    if (hayErrores(errores)) return fallo(errores);
    const item = await this.repos.ejerciciosEnRutina.obtener(itemId);
    if (!item) return fallo({ nombre: 'El ejercicio ya no está en la rutina.' });
    await this.repos.ejerciciosEnRutina.guardar({
      ...item,
      series: datos.series,
      reps: datos.reps.trim(),
      notas: datos.notas.trim(),
    });
    const renombrado = await this.renombrar(item.ejercicioId, datos.nombre);
    this.eventos.publicar(DATOS_CAMBIARON);
    return renombrado.ok ? exito() : fallo({ nombre: renombrado.error });
  }

  async renombrar(ejercicioId: string, nombre: string): Promise<Resultado<void>> {
    const error = validarNombre(nombre);
    if (error) return fallo(error);
    const ejercicio = await this.repos.ejercicios.obtener(ejercicioId);
    if (ejercicio && ejercicio.nombre !== nombre.trim()) {
      await this.repos.ejercicios.guardar({ ...ejercicio, nombre: nombre.trim() });
      this.eventos.publicar(DATOS_CAMBIARON);
    }
    return exito();
  }

  /**
   * Saca el ejercicio de ese día de la rutina. Si tiene series registradas se
   * conserva (con todo su historial). Si no tiene historial y no está en
   * ninguna otra rutina, se borra del todo.
   */
  async quitarDeRutina(itemId: string): Promise<'quitado' | 'borrado'> {
    const item = await this.repos.ejerciciosEnRutina.obtener(itemId);
    if (!item) return 'quitado';
    await this.repos.ejerciciosEnRutina.eliminar(itemId);
    const borrado = await this.borrarSiSobra(item.ejercicioId);
    this.eventos.publicar(DATOS_CAMBIARON);
    return borrado ? 'borrado' : 'quitado';
  }

  /**
   * Eliminar desde Historial: lo saca de todas las rutinas. Si tiene series
   * registradas se conserva (sigue en Historial con todo su historial); si no,
   * se borra del todo.
   */
  async eliminar(ejercicioId: string): Promise<'conservado' | 'borrado'> {
    for (const item of await this.repos.ejerciciosEnRutina.listarPorEjercicio(ejercicioId)) {
      await this.repos.ejerciciosEnRutina.eliminar(item.id);
    }
    const borrado = await this.borrarSiSobra(ejercicioId);
    this.eventos.publicar(DATOS_CAMBIARON);
    return borrado ? 'borrado' : 'conservado';
  }

  /** De estos ejercicios, borra los que quedaron sin historial y sin rutina (ej. al borrar una rutina). */
  async limpiarHuerfanos(ejercicioIds: Iterable<string>): Promise<void> {
    for (const id of ejercicioIds) await this.borrarSiSobra(id);
  }

  /** Borra un ejercicio que no tiene historial ni está en ninguna rutina. */
  private async borrarSiSobra(ejercicioId: string): Promise<boolean> {
    const [series, usos] = await Promise.all([
      this.repos.series.obtenerHistorial(ejercicioId),
      this.repos.ejerciciosEnRutina.listarPorEjercicio(ejercicioId),
    ]);
    if (series.length || usos.length) return false;
    await this.repos.ejercicios.eliminar(ejercicioId);
    return true;
  }

  /** Da de alta un ejercicio con un id libre sacado del nombre ("Press plano" → "press_plano", "press_plano_2"…). */
  private async guardarNuevo(nombre: string): Promise<Ejercicio> {
    const ejercicio: Ejercicio = { id: await this.idLibre(idDesdeNombre(nombre)), nombre };
    await this.repos.ejercicios.guardar(ejercicio);
    return ejercicio;
  }

  private async idLibre(base: string): Promise<string> {
    let id = base;
    for (let n = 2; await this.repos.ejercicios.obtener(id); n++) id = `${base}_${n}`;
    return id;
  }
}
