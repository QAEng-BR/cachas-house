/* App del taller: entrada, permisos por rol y cierre de sesión. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { entorno, abrir, entrar, texto, espera, PIN } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });
const pestanas = page => page.$$eval('.tabbar button:not(.hidden)', b => b.map(x => [...x.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim()));

describe('Taller · acceso', () => {
  it('PIN incorrecto muestra el error y no entra', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await page.fill('#login-user', 'tomas'); await page.fill('#login-pin', '000000'); await page.click('#login-btn');
    await espera(page, 200);
    assert.equal(await texto(page, '#login-err'), 'Usuario o PIN incorrecto.');
    assert.ok(await page.isHidden('#v-app'));
    await ctx.close();
  });

  it('un usuario desactivado no puede entrar', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await page.fill('#login-user', 'inactivo'); await page.fill('#login-pin', PIN); await page.click('#login-btn');
    await espera(page, 300);
    assert.match(await texto(page, '#login-err'), /no tiene acceso/);
    await ctx.close();
  });

  it('un jefe ve 4 pestañas (Historial va dentro de Inventario; Cotizar solo jefes) y puede crear proyectos', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    assert.deepEqual(await pestanas(page), ['Proyectos', 'Inventario', 'Costos', 'Cotizar']);
    assert.ok(await page.isVisible('#p-add'));
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('cualquier ★ jefe (no solo "nicolas") ve Costos', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'ale');
    assert.ok((await pestanas(page)).includes('Costos'));
    await ctx.close();
  });

  it('un constructor ve 2 pestañas, sin Costos ni botones de jefe', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    assert.deepEqual(await pestanas(page), ['Proyectos', 'Inventario']);
    assert.ok(await page.isHidden('#p-add'));
    await page.click('[data-code="KTR-482"]'); await espera(page);
    for (const sel of ['#p-edit', '#d-stage-sel', '#d-entregar', '#d-csv', '#av-add']) assert.ok(!(await page.isVisible(sel)), sel + ' oculto');
    await ctx.close();
  });

  it('un constructor no entra a Costos ni con el enlace directo', async () => {
    const { page, ctx } = await abrir(env, '/taller/#costos', { seed: conProyectos() });
    await entrar(page, 'wilmer');
    assert.equal(await texto(page, '#top-title'), 'Proyectos');
    assert.ok(await page.isHidden('#t-costos'));
    await ctx.close();
  });

  it('el admin entra con Google y ve todo', async () => {
    const google = { uid: 'g-admin', email: 'brahianrinconsanchez01@gmail.com', emailVerified: true, displayName: 'Brahian' };
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos(), google });
    await page.click('#login-google');
    await page.waitForSelector('#v-app:not(.hidden)');
    assert.ok((await pestanas(page)).includes('Costos'));
    assert.match(await texto(page, '#top-sub'), /admin/);
    await ctx.close();
  });

  it('salir vuelve a la pantalla de entrada', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    await page.click('#btn-logout'); await espera(page);
    assert.ok(await page.isVisible('#login-form'));
    await ctx.close();
  });
});
