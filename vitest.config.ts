// Tests en Node (sin navegador). La cobertura mide el dominio y los datos,
// que es donde viven las reglas; la UI se prueba a mano en el iPhone.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/dominio/**', 'src/datos/**', 'src/util/**', 'src/ui/rutas.ts'],
      reporter: ['text-summary', 'html'],
      thresholds: { lines: 85, functions: 85, branches: 80, statements: 85 },
    },
  },
});
