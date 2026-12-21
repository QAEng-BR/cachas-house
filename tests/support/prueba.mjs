/* Mismos nombres de siempre (describe, it, before, after) sobre Playwright Test: archivos en paralelo, reintentos en CI, informe HTML y traza de lo que falle. */
import { test } from '@playwright/test';
export const describe = test.describe, it = test, before = fn => test.beforeAll(fn), after = fn => test.afterAll(fn);
export const navegador = () => { try { return test.info().project.use.browserName || 'chromium'; } catch (e) { return 'chromium'; } };
export const paralelo = () => test.describe.configure({ mode: 'parallel' });   // cada prueba del archivo puede ir en otro proceso
