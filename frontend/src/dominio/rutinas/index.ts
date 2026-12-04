// Punto de entrada del módulo de rutinas.

export { EjercicioService } from './ejercicioService';
export { InicializadorRutinas, type EstadoInicial } from './inicializador';
export {
  NOMBRES_DIAS,
  idDesdeNombre,
  objetivo,
  repsMinimas,
  type DiaCompleto,
  type EjercicioDelDia,
  type RutinaCompleta,
} from './modelo';
export { RutinaService, type ProveedorRutinaActiva } from './rutinaService';
export { SEMILLA_DEL_CODIGO, type Semilla } from './semilla';
export { hayErrores, validarEjercicio, validarNombre, type DatosEjercicio, type ErroresEjercicio } from './validacion';
