/* Páginas públicas del sitio: cargan sin errores, sin desbordarse en celular y con su navegación. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { entorno, abrir, CEL, PC, texto, espera } from './support/helpers.mjs';
import { equipo, conProyectos } from './support/seed.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

describe('Sitio público', () => {
  for (const ruta of ['/', '/galeria.html', '/proceso.html']) {
    for (const [nombre, vp] of [['celular', CEL], ['computador', PC]]) {
      it(`${ruta} carga bien en ${nombre}`, async () => {
        const { page, ctx, errores } = await abrir(env, ruta, { viewport: vp });
        await espera(page, 500);
        assert.deepEqual(errores, [], 'sin errores de JavaScript');
        const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
        assert.ok(ancho <= vp.width + 1, `sin desborde horizontal (${ancho}px)`);
        const enlaces = await page.$$eval('a[href]', a => a.map(x => x.getAttribute('href')));
        assert.ok(enlaces.some(h => /galeria\.html/.test(h)), 'enlace a la galería');
        await ctx.close();
      });
    }
  }

  it('el pie de página lleva al portal del equipo', async () => {
    const { page, ctx } = await abrir(env, '/');
    const href = await page.getAttribute('footer a[href="constructores.html"]', 'href');
    assert.equal(href, 'constructores.html');
    await ctx.close();
  });

  it('seguimiento muestra el proyecto del cliente con su código', async () => {
    const { page, ctx, errores } = await abrir(env, '/seguimiento.html?code=KTR-482', { seed: conProyectos() });
    await espera(page, 800);
    const cuerpo = await texto(page, 'body');
    assert.match(cuerpo, /Cocina Serena del Mar/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('el portal del equipo muestra la entrada con usuario y PIN', async () => {
    const { page, ctx, errores } = await abrir(env, '/constructores.html', { seed: equipo() });
    await page.waitForSelector('#login-user');
    assert.ok(await page.isVisible('#login-pin'));
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('el panel de administración carga sin errores', async () => {
    const { page, ctx, errores } = await abrir(env, '/admin.html', { seed: equipo() });
    await espera(page, 500);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('las páginas internas no se indexan (taller y portal del equipo)', async () => {
    for (const ruta of ['/taller/', '/constructores.html']) {
      const { page, ctx } = await abrir(env, ruta, { seed: equipo() });
      const robots = await page.getAttribute('meta[name="robots"]', 'content');
      assert.match(robots, /noindex/, ruta);
      await ctx.close();
    }
  });
});
