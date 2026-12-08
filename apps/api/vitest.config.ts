import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'unitario',
          include: ['src/**/*.spec.ts', 'test/suporte/**/*.spec.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integracao',
          include: ['test/integracao/**/*.int.spec.ts'],
          // Um Postgres 16 real é criado uma vez para toda a suíte de integração
          globalSetup: ['test/suporte/global-setup.ts'],
          testTimeout: 30_000,
          hookTimeout: 180_000,
        },
      },
    ],
  },
});
