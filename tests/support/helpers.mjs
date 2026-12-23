/* Utilidades comunes de las pruebas. */
import * as pw from '@playwright/test';
import { navegador } from './prueba.mjs';
import { iniciarServidor } from './server.mjs';

export const PIN = '123456';
export const CEL = { width: 390, height: 844 };
export const PC = { width: 1280, height: 860 };

/* Abre el navegador y el servidor una vez por archivo de pruebas. */
export async function entorno() {
  const srv = await iniciarServidor();
  const browser = await pw[navegador()].launch();
  return { srv, browser, cerrar: async () => { await browser.close(); await srv.cerrar(); } };
}

/* Abre una página con datos iniciales propios. Devuelve { page, errores }. */
export async function abrir(env, ruta, { seed = {}, viewport = CEL, google = null, sw = false, ctxOpts = {}, todo = false, antes = null } = {}) {
  const ctx = await env.browser.newContext({ viewport, serviceWorkers: sw ? 'allow' : 'block', acceptDownloads: true, ...ctxOpts });
  await ctx.addInitScript(([s, g]) => { window.__CH_SEED__ = s; if (g) window.__CH_GOOGLE__ = g; }, [seed, google]);
  if (todo) await ctx.addInitScript(() => { try { if (!localStorage.getItem('ch-cz-todo')) localStorage.setItem('ch-cz-todo', '1'); } catch (x) { /* página sin almacenamiento */ } });   // cotizar: todas las tarjetas a la vista
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());          // nada sale a internet (fuentes, etc.)
  if (antes) await antes(ctx);
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  page.on('dialog', d => d.accept());
  page.on('console', m => { if (m.text().startsWith('[reglas]')) errores.push(m.text()); });
  await page.goto(ruta.startsWith('about:') ? ruta : env.srv.url + ruta);
  /* al cerrar, la prueba falla si la app intentó algo que las reglas reales de Firebase rechazan */
  const cerrar = ctx.close.bind(ctx);
  ctx.close = async () => {
    const r = await page.evaluate(() => window.__mockDB_rechazos || []).catch(() => []);
    await cerrar();
    if (r.length) throw new Error('Firebase rechazaría estas escrituras con las reglas publicadas: ' + r.join(' | '));
  };
  return { page, ctx, errores };
}

export async function entrar(page, usuario, pin = PIN) {
  await page.waitForSelector('#login-user');
  await page.fill('#login-user', usuario);
  await page.fill('#login-pin', pin);
  await page.click('#login-btn');
  await page.waitForSelector('#v-app:not(.hidden)', { timeout: 5000 });
  await page.waitForTimeout(150);
}

export const texto = async (page, sel) => ((await page.textContent(sel)) || '').replace(/\s+/g, ' ').trim();
export const espera = (page, ms = 200) => page.waitForTimeout(ms);
/* "$1.234.567" → 1234567 */
export const pesos = s => parseInt(String(s).replace(/[^0-9-]/g, ''), 10);
export const db = (page, ruta) => page.evaluate(r => window.__mockDB.get(r), ruta);
export const dbPush = (page, ruta, valor) => page.evaluate(([r, v]) => window.__mockDB.push(r, v), [ruta, valor]);
export const dbSet = (page, ruta, valor) => page.evaluate(([r, v]) => window.__mockDB.set(r, v), [ruta, valor]);
