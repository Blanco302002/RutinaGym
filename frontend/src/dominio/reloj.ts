// Reloj inyectable: el dominio nunca llama a `new Date()` directo, así los
// tests pueden fijar "hoy" sin trucos.

export interface Reloj {
  ahora(): Date;
}

export const relojDelSistema: Reloj = { ahora: () => new Date() };

/** Para tests: siempre devuelve la misma fecha (o la que se le vaya pasando). */
export function relojFijo(fecha: Date): Reloj & { fijar(nueva: Date): void } {
  let actual = fecha;
  return {
    ahora: () => new Date(actual),
    fijar: (nueva) => {
      actual = nueva;
    },
  };
}
