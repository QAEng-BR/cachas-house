/* Cotizar por tarjetas: se llena por partes con Atrás / Siguiente, se puede volver a cualquiera y tocar el dibujo lleva a la tarjeta del mueble. */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { entorno, abrir, entrar, texto, espera } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { conCotizacion } from './support/cotizacion.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

async function en(esp) {
  const a = await abrir(env, '/taller/', { seed: conProyectos() });
  await conCotizacion(a.ctx); await a.page.reload(); await espera(a.page);
  await entrar(a.page, 'nicolas');
  await a.page.evaluate(h => { location.hash = h; }, 'q-cotprueba/' + esp); await espera(a.page);
  return a;
}
const titulo = page => texto(page, '.cz-prog b');
const visibles = page => page.$$eval('.cz-sec', l => l.filter(x => x.offsetParent).map(x => x.dataset.sec));
const sig = async page => { await page.click('[data-sig]'); await espera(page, 60); };

describe('Cotizar · tarjetas', () => {
  it('cocina en L: planta, las dos paredes parte por parte y al final «medido»', async () => {
    const { page, ctx, errores } = await en('eco');
    assert.equal(await titulo(page), 'Medidas de las paredes'); assert.equal(await page.isVisible('.cz-pal'), false, 'los elementos fijos van en la otra tarjeta');
    await sig(page); assert.equal(await titulo(page), 'Lo que ya está fijo'); assert.ok(await page.isVisible('.cz-pal'));
    const vistos = [];
    for (let i = 0; i < 14 && await page.$('[data-sig]'); i++) { await sig(page); vistos.push(await texto(page, '.cz-chips .on').then(t => t.slice(0, 2)) + ' ' + await titulo(page)); assert.equal((await visibles(page)).length, 1, 'una tarjeta a la vez'); }
    const T = ['La pared', 'Muebles de abajo', 'Alacenas', 'Colores', 'Módulos sueltos', 'Resumen'];
    assert.deepEqual(vistos, [...T.map(t => 'P1 ' + t), ...T.map(t => 'P2 ' + t)]);
    assert.ok(await page.isVisible('#cz-medido'), 'al final se marca medido');
    await page.click('[data-card=altos]'); assert.equal(await titulo(page), 'Alacenas', 'se puede volver a cualquiera');
    await page.click('[data-atr]'); assert.equal(await titulo(page), 'Muebles de abajo');
    await page.click('.cz-modg.ka .cz-cnum'); assert.equal(await titulo(page), 'Alacenas', 'tocar el dibujo lleva a su tarjeta');
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('closet: por dentro va un cuerpo a la vez', async () => {
    const { page, ctx, errores } = await en('ecl');
    await page.click('[data-paso=frente]'); await sig(page); await sig(page);
    assert.equal(await titulo(page), 'Por dentro');
    const cuerpo = () => page.$$eval('.cz-clc', l => l.filter(x => x.offsetParent).map(x => x.dataset.foco));
    assert.deepEqual(await cuerpo(), ['c0']); await sig(page); assert.deepEqual(await cuerpo(), ['c1']); await sig(page); assert.deepEqual(await cuerpo(), ['c2']);
    await page.selectOption('[data-cdist="2"]', 'zapatero'); assert.equal(await titulo(page), 'Por dentro');
    await page.click('[data-atr]'); assert.deepEqual(await cuerpo(), ['c1']); await sig(page); await sig(page);
    assert.equal(await titulo(page), 'Colores');
    await page.selectOption('[data-color1]', 'Capri'); assert.equal(await page.inputValue('[data-color1]'), 'Capri');
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('mueble de TV: tocar el TV o el mueble abre su tarjeta, y «Ver todo junto» queda guardado', async () => {
    const { page, ctx, errores } = await en('etv');
    await page.click('[data-paso=frente]');
    await page.click('[data-tvfoco=tv]'); assert.equal(await titulo(page), 'El TV');
    await page.click('[data-tvm="1"]'); assert.equal(await titulo(page), 'Módulos');
    await page.click('[data-todo]'); assert.equal((await visibles(page)).length, 9);
    assert.equal(await page.evaluate(() => localStorage.getItem('ch-cz-todo')), '1');
    await page.evaluate(() => { location.hash = 'q-cotprueba/ecl'; }); await espera(page); await page.click('[data-paso=frente]');
    assert.equal((await visibles(page)).length, 6, 'vale para todos los espacios');
    assert.deepEqual(errores, []); await ctx.close();
  });
});
