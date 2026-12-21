/* Suite de pruebas de Cachas House.   npm test · npm run rapido (sin 3D ni pantallas) · npm run ver (informe) · npm run safari (WebKit, el motor del iPhone)
   Cada archivo abre su propio servidor y su Firebase simulado (con las reglas reales), por eso pueden correr a la vez sin estorbarse. */
import { defineConfig } from '@playwright/test';

const CI = !!process.env.CI;
export default defineConfig({
  testDir: '.', testMatch: '*.test.mjs',
  timeout: 150_000, fullyParallel: false, workers: process.env.WORKERS ? Number(process.env.WORKERS) : CI ? 4 : undefined,
  retries: CI ? 1 : 0, forbidOnly: CI,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'informe' }]],
  outputDir: 'resultados',
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'chrome', use: { browserName: 'chromium' } },
    /* lo que más se usa en el iPhone y el iPad del taller, en el motor de Safari */
    { name: 'safari', use: { browserName: 'webkit' }, testMatch: /(02|05|08|10|12|14|15|18)-.*\.test\.mjs/ },
  ],
});
