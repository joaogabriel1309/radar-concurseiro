import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolve os aliases de caminho declarados no tsconfig.json, incluindo os
  // criados por `nest g library`. Requer o Vite 8, que traz essa opção.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
  },
});
