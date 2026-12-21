/* App instalable: manifiesto, íconos, service worker (abre sin internet), aviso de versión nueva y de sin señal. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { entorno, abrir, entrar, texto, espera } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

describe('Taller · app instalable', () => {
  it('el manifiesto y los íconos existen y son válidos', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    const man = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
    assert.equal(man.name, 'Cachas Taller');
    assert.equal(man.display, 'standalone');
    assert.equal(man.start_url, './#proyectos');
    for (const ic of [...man.icons.map(i => i.src), 'img/icon-180.png']) {
      const r = await page.evaluate(async u => { const x = await fetch(u); return [x.status, x.headers.get('content-type')]; }, ic);
      assert.deepEqual(r, [200, 'image/png'], ic);
    }
    assert.equal(await page.getAttribute('meta[name=robots]', 'content'), 'noindex, nofollow');
    await ctx.close();
  });

  it('el service worker guarda la app y abre sin internet', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos(), sw: true });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await espera(page, 500);
    assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'la página queda controlada por el service worker');
    await ctx.setOffline(true);
    await page.reload();
    assert.equal(await page.title(), 'Taller — Cachas House', 'la pantalla carga desde la copia guardada');
    assert.equal(await page.locator('#app-ver').count(), 1);
    await ctx.setOffline(false);
    await ctx.close();
  });

  it('cuando se publica una versión nueva aparece "Actualizar"', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    const local = JSON.parse(await readFile(new URL('../taller/version.json', import.meta.url), 'utf8')).version;
    await entrar(page, 'tomas');
    assert.match(await texto(page, '#app-ver'), new RegExp('versión ' + local.replace(/\./g, '\\.')));
    assert.ok(await page.isHidden('#update'));
    await ctx.route(/version\.json/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ version: '2099.01.01-1' }) }));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await espera(page, 400);
    assert.ok(await page.isVisible('#update'));
    await ctx.close();
  });

  it('muestra "Sin conexión" si se pierde la señal y lo quita al volver', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    assert.ok(await page.isHidden('#offline'));
    await page.evaluate(() => window.__mockDB.conectado(false));
    await espera(page, 3000);
    assert.ok(await page.isVisible('#offline'));
    await page.evaluate(() => window.__mockDB.conectado(true));
    await espera(page, 300);
    assert.ok(await page.isHidden('#offline'));
    await ctx.close();
  });
});
