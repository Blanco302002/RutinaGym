// La API de verdad: POST /api/v1/sync con fetch.

import type { CambioSubida, ClienteSync, RespuestaSync } from '../repositorios';

/** Por qué no se pudo sincronizar, en palabras para Ajustes. */
export class ErrorSync extends Error {}

/** Render (plan gratis) tarda hasta un minuto en despertar. */
const ESPERA_MS = 60_000;

export class ClienteSyncHttp implements ClienteSync {
  constructor(
    private readonly baseUrl: string,
    private readonly hacerFetch: typeof fetch = (...args) => fetch(...args),
    private readonly esperaMs = ESPERA_MS,
  ) {}

  async sincronizar(pedido: { desde: number | null; cambios: CambioSubida[] }): Promise<RespuestaSync> {
    let respuesta: Response;
    try {
      respuesta = await this.hacerFetch(`${this.baseUrl.replace(/\/+$/, '')}/api/v1/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pedido),
        signal: AbortSignal.timeout(this.esperaMs),
      });
    } catch {
      throw new ErrorSync('Sin conexión con el servidor.');
    }
    if (!respuesta.ok) throw new ErrorSync(`El servidor respondió con un error (${respuesta.status}).`);
    return (await respuesta.json()) as RespuestaSync;
  }
}
