import { defineConfig } from 'vitest/config';

// O e2e sobe o AppModule inteiro: precisa do .env (banco, Redis, JWT_SEGREDO).
try {
  process.loadEnvFile('.env');
} catch {
  // sem .env: usa as variáveis do ambiente
}

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});
