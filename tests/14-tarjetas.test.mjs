/* Cotizar por tarjetas: se llena por partes con Atrás / Siguiente, se puede volver a cualquiera y tocar el dibujo lleva a la tarjeta del mueble. */
import { describe, it, before, after } from './support/prueba.mjs';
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
  it('medidas: el plano muestra anchos, alto de los cajones y espacio entre entrepaños; el 3D solo lo general', async () => {
    const { page, ctx, errores } = await en('ecl');
    await page.click('[data-paso=frente]'); assert.equal(await page.$$eval('.ct', l => l.length), 0);
    await page.check('[data-cotas]'); await espera(page, 60);
    const r = await page.evaluate(() => { const e = CHCotizar.int.cotAbierta().espacios[1], m = CHPropuestas.escena(e).marcos[0]; return { c: CHCotas.de(m, 2400), t: [...document.querySelectorAll('.ct-t')].map(x => x.textContent) }; });
    for (const x of r.c.x.concat(r.c.y)) { const s = x.p.slice(1).reduce((a, v, i) => a + v - x.p[i], 0); assert.equal(s, r.c.x.includes(x) ? 3000 : 2400, 'cada línea de cotas suma el total'); }
    assert.deepEqual(r.c.dentro.map(d => d.w).filter((w, i, a) => a.indexOf(w) === i).length > 0, true);
    const caj = r.c.dentro.flatMap(d => d.p.filter(q => q[2] === 'cajon').map(q => Math.round(q[1] - q[0]))); assert.deepEqual(caj, [180, 180, 180, 180]);
    for (const v of ['3.000', '2.400', '973', '180', '1.900']) assert.ok(r.t.includes(v), 'falta la medida ' + v);
    await page.check('[data-clp]'); await espera(page, 60); assert.equal(await page.$$eval('.ct-t.caj', l => l.length), 0, 'con puertas no se acota por dentro');
    await page.click('[data-v3d]'); await page.waitForFunction(() => CHPropuestas.visor(), null, { timeout: 20000 });
    await page.click('[data-c3=medidas]'); assert.equal(await page.evaluate(() => CHPropuestas.visor().estado().medidas), true); assert.equal(await page.getAttribute('[data-c3=medidas]', 'aria-pressed'), 'true');
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('luz del closet: dos cintas verticales por cuerpo, en los laterales, y se cotizan esos metros', async () => {
    const { page, ctx, errores } = await en('ecl');
    const r = await page.evaluate(() => { const e = CHCotizar.int.cotAbierta().espacios[1], m = CHPropuestas.escena(e).marcos[0], d = CHPropuestas.partesDe(e);
      return { led: m.extras.filter(x => x.k === 'led').map(x => [x.x, x.w, x.h]), cuerpos: m.mods.filter(x => x.y < 500).map(x => [x.x, x.w, x.h]), m: d.partes.flatMap(p => p.d.herrajes).find(h => /^Cinta LED en los laterales/.test(h.nombre)).cant }; });
    assert.equal(r.led.length, r.cuerpos.length * 2);
    r.cuerpos.forEach(([x, w, h], i) => { const [a, b] = r.led.slice(i * 2, i * 2 + 2); assert.equal(a[0], x + 15); assert.equal(b[0] + b[1], x + w - 15); assert.ok(a[2] > h - 100 && a[1] < 20); });
    assert.equal(r.m, Math.round(r.cuerpos.reduce((a, c) => a + 2 * (c[2] - 30), 0) / 10) / 100);
    await page.click('[data-paso=frente]'); assert.equal(await page.$$eval('.cz-cuerpo .cz-led', l => l.length), r.cuerpos.length);
    assert.deepEqual(errores, []); await ctx.close();
  });
});
