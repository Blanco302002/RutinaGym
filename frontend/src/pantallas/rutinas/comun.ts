// Piezas compartidas por las pantallas de gestión de rutinas.

import type { Resultado } from '../../dominio/resultado';
import { escapar } from '../../util/formato';
import { cabecera, vacio } from '../../ui/componentes';
import { volver } from '../../ui/router';

/** Conecta el botón "← Atrás" de la cabecera. */
export function alVolver(contenedor: HTMLElement, alternativa: string): void {
  contenedor.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-accion="volver"]')) volver(alternativa);
  });
}

/** Campo que se guarda al terminar de escribir: con Enter (cierra el teclado) o al salir del campo. */
export function alConfirmar(input: HTMLInputElement, guardar: (valor: string) => Promise<void>): void {
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') input.blur();
  });
  input.addEventListener('change', () => void guardar(input.value));
}

export function noEncontrado(contenedor: HTMLElement, titulo: string, alternativa: string): void {
  contenedor.innerHTML = `${cabecera({ titulo, atras: true })}
    <main class="container contenido">${vacio('No encontrado', 'Puede que se haya eliminado.')}</main>`;
  alVolver(contenedor, alternativa);
}

/** Mensaje de error de un campo (vacío si no hay error). */
export function error(texto?: string): string {
  return texto ? `<p class="campo-error" role="alert">${escapar(texto)}</p>` : '';
}

/** El mensaje de un resultado fallido, o undefined si salió bien. */
export function mensajeDe(resultado: Resultado<unknown>): string | undefined {
  return resultado.ok ? undefined : resultado.error;
}
