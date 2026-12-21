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
  it('colores: se marcan varios módulos (casilla, «Marcar todos» o tocando el dibujo) y cambian a la vez en 2D, 3D y despiece', async () => {
    const { page, ctx, errores } = await en('eco'); await page.click('[data-paso=frente]');
    const col = i => page.evaluate(i => { const e = CHCotizar.int.cotAbierta().espacios[i]; return CHCotizar.int.partesPared(e, CHCotizar.int.paredes(e)[0]).filter(x => x.k).map(x => [x.cod, x.color]); }, i);
    await page.click('[data-card=bajos]'); assert.equal(await page.isVisible('.cz-sec.on .cz-aplica'), false); await page.check('.cz-sec.on [data-marc] >> nth=0'); await page.check('.cz-sec.on [data-marc] >> nth=2');
    assert.match(await texto(page, '.cz-sec.on .cz-aplica'), /2 marcados/); await page.selectOption('.cz-sec.on [data-mcolor]', 'Capri'); await espera(page, 80);
    let c = await col(0); assert.deepEqual(c.filter(x => x[0][0] === 'B').map(x => x[1]), ['Capri', 'Taupe', 'Capri', 'Taupe']);
    await page.click('[data-card=colores]'); await page.click('.cz-sec.on .cz-mg:has-text("Alacenas") [data-mgrupo]'); await page.selectOption('.cz-sec.on [data-mcolor]', 'Duna'); await espera(page, 80);
    c = await col(0); assert.ok(c.filter(x => x[0][0] === 'A').every(x => x[1] === 'Duna'));
    await page.click('#cz-svgf .cz-modg.kb .cz-cnum >> nth=1'); await espera(page, 60); assert.match(await texto(page, '.cz-sec.on .cz-aplica'), /1 marcado/, 'tocar el dibujo marca'); assert.equal(await page.isVisible('[data-sec=colores]'), true);
    await page.selectOption('.cz-sec.on [data-mcolor]', 'Rovere'); await espera(page, 80); assert.equal((await col(0))[1][1], 'Rovere');
    await page.check('.cz-sec.on [data-marc] >> nth=1'); await page.selectOption('.cz-sec.on [data-mcolor]', '-'); await espera(page, 80); assert.equal((await col(0))[1][1], 'Taupe', 'vuelve al color del espacio');
    const tres = await page.evaluate(() => { const e = CHCotizar.int.cotAbierta().espacios[0]; return [CHPropuestas.escena(e).marcos[0].mods.map(m => m.color), CHPropuestas.partesDe(e).partes.map(p => p.color), CHCotizar.int.despiecePared(e, CHCotizar.int.paredes(e)[0])]; });
    assert.ok(tres[0].includes('Capri') && tres[0].includes('Duna')); assert.ok(tres[1].includes('Capri') && tres[1].includes('Duna')); assert.match(tres[2], /Capri · bajos/);
    /* closet y TV también, cada mueble con su casilla */
    await page.evaluate(() => { location.hash = 'q-cotprueba/ecl'; }); await espera(page); await page.click('[data-paso=frente]'); await page.click('[data-card=colores]'); await page.click('#cz-svgf [data-cuerpo="1"] .cz-cnum'); await page.click('.cz-sec.on .cz-mg:has-text("Maleteros") [data-mgrupo]');
    assert.match(await texto(page, '.cz-sec.on .cz-aplica'), /4 marcados/); await page.selectOption('.cz-sec.on [data-mcolor]', 'Nácar'); await espera(page, 80); assert.deepEqual((await col(1)).map(x => x[1]), ['Rovere', 'Nácar', 'Rovere', 'Nácar', 'Nácar', 'Nácar']);
    await page.evaluate(() => { location.hash = 'q-cotprueba/etv'; }); await espera(page); await page.click('[data-paso=frente]'); await page.click('[data-card=colores]'); await page.click('#cz-svgf [data-tvfoco=tabla] rect', { position: { x: 4, y: 4 } }); await page.selectOption('.cz-sec.on [data-mcolor]', 'Capri'); await espera(page, 80);
    assert.deepEqual((await col(2)).find(x => x[0] === 'T'), ['T', 'Capri']); assert.deepEqual(errores, []); await ctx.close();
  });
  it('cajones del closet: suben y bajan, el borde de arriba no pasa de 90 cm; con dos empiezan arriba y queda libre abajo', async () => {
    const { page, ctx, errores } = await en('ecl'); await page.click('[data-paso=frente]'); await page.click('[data-card=dentro]'); await page.click('[data-cver="1"]');
    const plan = () => page.evaluate(() => { const Q = CHCotizar.int, e = Q.cotAbierta().espacios[1], p = Q.paredes(e)[0], l = Q.closetDe(e, p, Q.zonasDe(e, p.s)), c = l.cuerpos[1], q = CHBiblio.planCloset(c.dist, l.alto - 30, c.opt); return { y0: q.y0, top: q.y0 + q.nCaj * q.hf, n: q.nCaj, yMax: q.yMax, tubo: q.it.some(x => x.k === 'tubo'), base: q.it.some(x => x.k === 'entrepano' && x.y === q.y0 - 15) }; });
    assert.deepEqual((({ y0, n }) => [y0, n])(await plan()), [0, 4], 'cuatro van en el piso');
    await page.click('[data-ccj="1"][data-cd="-1"]'); await page.click('[data-ccj="1"][data-cd="-1"]'); let q = await plan(); assert.equal(q.n, 2); assert.equal(q.y0, q.yMax); assert.ok(q.top <= 900 && q.top > 850, 'arriba: ' + q.top); assert.ok(q.base && q.tubo, 'con tablero debajo y sin perder el tubo');
    assert.ok(await page.isDisabled('.cz-clc.act [data-ccy][data-cd="1"]')); const y = q.y0; await page.click('.cz-clc.act [data-ccy][data-cd="-1"]'); q = await plan(); assert.ok(q.y0 < y && q.y0 % 50 === 0);
    for (let i = 0; i < 15 && !(await page.isDisabled('.cz-clc.act [data-ccy][data-cd="-1"]')); i++) await page.click('.cz-clc.act [data-ccy][data-cd="-1"]'); assert.equal((await plan()).y0, 0);
    await page.click('.cz-clc.act [data-ccy][data-cd="1"]'); assert.equal((await plan()).y0, 50); await page.click('[data-ccj="1"][data-cd="1"]'); assert.equal((await plan()).n, 3, 'al cambiar la cantidad vuelve a su sitio'); assert.ok((await plan()).top <= 900);
    assert.deepEqual(errores, []); await ctx.close();
  });
});
