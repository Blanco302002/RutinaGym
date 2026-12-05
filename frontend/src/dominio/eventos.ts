// Bus de eventos de dominio (patrón Observer). Los servicios avisan que
// cambiaron datos; la UI se suscribe y decide qué redibujar. Así el dominio
// no conoce pantallas y las pantallas no deciden qué refrescar.

/**
 * `datos-cambiaron`: un cambio hecho en este teléfono (dispara la sync).
 * `datos-sincronizados`: llegaron cambios del servidor (solo redibujar).
 */
export type EventoDominio = { tipo: 'datos-cambiaron' } | { tipo: 'datos-sincronizados' };

export type Oyente = (evento: EventoDominio) => void;

export class BusEventos {
  private readonly oyentes = new Set<Oyente>();

  /** Devuelve la función para desuscribirse. */
  suscribir(oyente: Oyente): () => void {
    this.oyentes.add(oyente);
    return () => {
      this.oyentes.delete(oyente);
    };
  }

  /**
   * Avisa a todos. Si un oyente falla, los demás igual se enteran y el que
   * publicó no se entera del error (sus datos ya se guardaron): el error se
   * relanza aparte para que quede en la consola.
   */
  publicar(evento: EventoDominio): void {
    for (const oyente of [...this.oyentes]) {
      try {
        oyente(evento);
      } catch (error) {
        queueMicrotask(() => {
          throw error;
        });
      }
    }
  }
}

export const DATOS_CAMBIARON: EventoDominio = { tipo: 'datos-cambiaron' };
export const DATOS_SINCRONIZADOS: EventoDominio = { tipo: 'datos-sincronizados' };
