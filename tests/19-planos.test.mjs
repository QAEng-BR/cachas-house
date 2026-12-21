/* Planos de taller: una hoja por módulo con medidas, piezas y herrajes. Salen de la cotización, los ve todo el equipo en el proyecto y no llevan precios. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { entorno, abrir, entrar, texto, espera, db } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { conCotizacion, cotLista } from './support/cotizacion.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });
async function oper() { const r = await abrir(env, '/taller/', { seed: conProyectos() }); await conCotizacion(r.ctx, { cot: { ...cotLista(), estado: 'pendiente', finalizada: 5 } }); await r.page.reload(); await entrar(r.page, 'nicolas'); await r.page.evaluate(() => { location.hash = 'c-cotprueba'; }); await espera(r.page, 300); return r; }

describe('Planos por módulo', () => {
  it('las hojas suman exactamente el despiece de la cotización y las cotas cuadran con cada módulo', async () => {
    const { page, ctx, errores } = await oper();
    const r = await page.evaluate(() => {
      const c = CHCotizar.int.cotAbierta(), d = CHPlanos.datos(c), T = CHPlanos.todas(d), suma = o => { const s = {}; o.forEach(([k, n]) => { s[k] = Math.round(((s[k] || 0) + n) * 100) / 100; }); return s; }, K = p => [p.nombre, p.largo, p.ancho, p.grosor, p.cantos].join('|');
      const hojas = d.espacios.map(e => suma([...e.hojas, ...e.otras].flatMap(h => h.pz.map(p => [[p[0], p[2], p[3], p[4], p[5]].join('|'), p[1]])))), cot = c.espacios.map(e => suma(CHPropuestas.partesDe(CHPropuestas.elegida(e).e).partes.flatMap(p => p.d.piezas.map(x => [K(x), x.cant]))));
      const V = CHPlanos._vistas, mal = []; T.forEach(m => [V.vFrente, V.vPuertas, V.vLado].forEach(f => { const q = V.encajar(f, [m], 340, 420, 11); if (!q) return; const nums = q.v.L.P.filter(p => p[0] === 't').map(p => p[3]); if (!nums.includes(Math.round(m.h).toLocaleString('es-CO')) && f !== V.vFrente) mal.push(m.c + ' sin alto en ' + q.v.t); if (q.v.w * q.k > 341 || q.v.h * q.k > 421) mal.push(m.c + ' no cabe'); }));
      return { hojas, cot, mal, n: T.length, cods: T.map(t => t.c).slice(0, 4), txt: JSON.stringify(d), puertas: T.find(t => t.c === 'C1').it.filter(i => i.k === 'puerta').length };
    });
    assert.deepEqual(r.hojas, r.cot, 'mismas piezas, ni una más ni una menos'); assert.deepEqual(r.mal, []); assert.equal(r.n, 25); assert.deepEqual(r.cods, ['B1', 'B2', 'B3', 'B4']); assert.equal(r.puertas, 2);
    assert.doesNotMatch(r.txt, /precio|valor|total|300 123/i); assert.ok(r.txt.length < 60000); assert.deepEqual(errores, []); await ctx.close();
  });
  it('se pasa de una hoja a otra, se ve en 3D y se descarga el PDF', async () => {
    const { page, ctx, errores } = await oper(); await page.click('[data-opver=planos]'); await page.click('[data-plano="1"]'); await espera(page, 350);
    assert.match(await texto(page, '#pl-cuerpo'), /B2.*Fregadero.*800 ancho × 800 alto × 580 fondo.*Frente por dentro.*Puertas y frentes.*Corte lateral.*Piezas.*Herrajes/); await page.click('.pl-nav [data-plano="0"]'); assert.match(await texto(page, '.pl-c'), /B1/); assert.ok(await page.isDisabled('.pl-nav [data-plano="-1"]'));
    await page.click('[data-plano3d]'); await page.waitForFunction(() => document.querySelector('.c3-cv'), null, { timeout: 20000 }); await page.click('[data-c3=x]'); await page.click('#s-plano [data-close]'); await espera(page, 350);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click('[data-planospdf]')]); assert.equal(dl.suggestedFilename(), 'Planos Carolina Perez.pdf');
    const f = await readFile(await dl.path()); assert.equal(f.subarray(0, 5).toString(), '%PDF-'); assert.ok((f.toString('latin1').match(/\/Type \/Page\b/g) || []).length >= 29); assert.deepEqual(errores, []); await ctx.close();
  });
  it('al empezar el proyecto los ve el constructor; solo un jefe los cambia', async () => {
    const { page, ctx, errores } = await oper(); await page.click('[data-opasar]'); await page.click('[data-opsi]'); await espera(page, 900); const code = await page.evaluate(() => location.hash.slice(3)); const v = await db(page, 'taller/planos/' + code); assert.ok(v.datos.length > 1000);
    assert.match(await texto(page, '#d-planos-hint'), /25 módulos/); await page.click('#d-coti'); await espera(page); await page.click('[data-opver=planos]'); await page.click('[data-opplanos]'); await espera(page, 400); assert.ok((await db(page, 'taller/planos/' + code)).at >= v.at); assert.deepEqual(errores, []); await ctx.close();
    const seed = conProyectos(); const malo = JSON.parse(v.datos); malo.espacios[0].hojas[0].n = malo.espacios[0].n = malo.espacios[0].hojas[0].pz[0][0] = '<b data-xss>x</b>'; seed.taller.planos = { 'KTR-482': { ...v, datos: JSON.stringify(malo) } };
    const t = await abrir(env, '/taller/', { seed }); await entrar(t.page, 'tomas'); await t.page.evaluate(() => { location.hash = 'p-KTR-482'; }); await espera(t.page, 300);
    await t.page.click('.pl-det summary'); await t.page.click('#d-planos [data-plano="0"]'); await espera(t.page, 350); assert.match(await texto(t.page, '.pl-c'), /B1/); assert.equal(await t.page.$('[data-xss]'), null, 'los textos no se vuelven HTML');
    const r = await t.page.evaluate(async () => { try { await firebase.app('taller').database().ref('taller/planos/KTR-482').set({ datos: '{}', at: 1, por: 'x' }); return 'ok'; } catch (e) { window.__mockDB_rechazos.length = 0; return e.code; } }); assert.equal(r, 'PERMISSION_DENIED'); assert.deepEqual(t.errores.filter(e => !/planos/.test(e)), []); await t.ctx.close();
  });
});
