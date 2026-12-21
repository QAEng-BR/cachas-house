/* Cada parte de la app funciona sola (config.js → MODULOS): cotizador, inventario, costos o proyectos. La marca sale de config.js (MARCA). */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { entorno, abrir, entrar, texto, espera, db } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { conCotizacion, cotLista } from './support/cotizacion.mjs';

let env, config;
before(async () => { env = await entorno(); config = await readFile(new URL('../taller/config.js', import.meta.url), 'utf8'); });
after(async () => { await env.cerrar(); });

async function con(partes, { usuario = 'nicolas', cot = { ...cotLista(), espacios: [cotLista().espacios[2]] }, marca } = {}) {
  const r = await abrir(env, '/taller/', { seed: conProyectos() }); await conCotizacion(r.ctx, { cot });
  let c = config.replace(/MODULOS: \{[^}]*\}/, 'MODULOS: ' + JSON.stringify(Object.fromEntries(['proyectos', 'inventario', 'costos', 'cotizar'].map(k => [k, partes.includes(k)]))));
  if (marca) c = c.replace("nombre: 'Cachas House'", `nombre: '${marca}'`);
  await r.ctx.route('**/taller/config.js', x => x.fulfill({ contentType: 'text/javascript', body: c }));
  await r.page.reload(); await entrar(r.page, usuario); await espera(r.page, 200); return r;
}
const pestanas = page => page.$$eval('.tabbar [data-tab]', l => l.filter(b => !b.classList.contains('hidden')).map(b => b.dataset.tab));

describe('Partes de la app por separado', () => {
  it('solo cotizador: abre en cotizaciones, se finaliza y el presupuesto queda ahí mismo', async () => {
    const { page, ctx, errores } = await con(['cotizar'], { marca: 'Maderas Prueba' });
    assert.deepEqual(await pestanas(page), ['cotizar']); assert.equal(await page.isVisible('.tabbar'), false); assert.ok(await page.isVisible('#cz-nueva'));
    await page.evaluate(() => { location.hash = 'q-cotprueba/propuestas'; }); await espera(page, 300);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#pz-fin')]); assert.ok(dl);
    await page.click('[data-ir="c-cotprueba"]'); await espera(page, 300); assert.match(await texto(page, '.op-nums'), /Total para el cliente/); assert.equal(await page.$('[data-opasar]'), null, 'sin Proyectos no hay a dónde pasarla');
    assert.match(decodeURIComponent(await page.getAttribute('.op-link .btn-wa', 'href')), /Maderas Prueba/); assert.equal(JSON.parse(Object.values(await db(page, 'taller-ver'))[0].datos).marca, 'Maderas Prueba');
    await page.click('.cz-back'); await espera(page); assert.match(await texto(page, '#cz-lista'), /Cotización creada/);
    await page.evaluate(() => { location.hash = 'p-KTR-482'; }); await espera(page); assert.equal(await page.isVisible('#t-proyecto'), false, 'una parte apagada no abre ni con el enlace');
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('solo inventario: el equipo entra directo al inventario', async () => {
    const { page, ctx, errores } = await con(['inventario'], { usuario: 'tomas' });
    assert.ok(await page.isVisible('#t-inventario')); assert.deepEqual(await pestanas(page), ['inventario']); assert.equal(await page.$eval('#m-proj-f', e => e.hidden), true);
    await page.evaluate(() => { location.hash = 'historial'; }); await espera(page); assert.ok(await page.isVisible('#i-hist')); assert.deepEqual(errores, []); await ctx.close();
  });
  it('solo costos: crea el proyecto y le pone el valor sin salir de Costos', async () => {
    const { page, ctx, errores } = await con(['costos']);
    assert.ok(await page.isVisible('#t-costos')); assert.equal(await page.isVisible('#c-precios'), false); await page.click('#c-nuevo'); await page.fill('#np-name', 'Mesa de prueba'); await page.click('#np-save'); await espera(page, 400);
    assert.ok(await page.isVisible('#t-costos')); await page.click('#c-list [data-cost]:has-text("Mesa de prueba")'); assert.match(await texto(page, '#co-title'), /Mesa de prueba/); assert.deepEqual(errores, []); await ctx.close();
  });
  it('solo proyectos: sin costos, cotizaciones ni sobrantes', async () => {
    const { page, ctx, errores } = await con(['proyectos'], { cot: { ...cotLista(), estado: 'pendiente', movido: 5 } });
    assert.ok(await page.isVisible('#t-proyectos')); assert.equal(await page.$('.recs, .op-card'), null); await page.click('#p-list [data-code]'); await espera(page); assert.ok(await page.isVisible('#d-avance')); assert.equal(await page.isVisible('#d-coti'), false);
    assert.deepEqual(errores, []); await ctx.close();
  });
});
