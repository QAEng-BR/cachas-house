/* Seguridad: textos maliciosos en cualquier dato no se vuelven HTML, al salir no quedan datos en el equipo, códigos difíciles de adivinar y política de contenido. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { entorno, abrir, entrar, texto, espera, db } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { conCotizacion, cotLista, PRECIOS } from './support/cotizacion.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

const MALO = `"'><b data-xss>x</b><img src=x onerror="window.__xss=1">`;
const TOCAR = /^(project|client|text|authorName|desc|nota|notas|name|color|marca|phone|delayReason|projectName|autor|detalle|nombre|archivo|por|medida|cantos|servicio|updatedBy|proyecto|reviewerName|ubicacion|telefono|cliente|origen|destino|usoSobrante|unidad)$/;
const envenenar = o => { if (!o || typeof o !== 'object') return o; if (Array.isArray(o)) return o.map(envenenar); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' && TOCAR.test(k) ? v + MALO : envenenar(v)])); };

describe('Seguridad', () => {
  it('un texto con HTML en cualquier dato se ve como texto en toda la app (jefe)', async () => {
    const seed = conProyectos(), users = seed.users; const s = envenenar(seed); s.users = users;
    s['taller'].materiales = { 'KTR-482': { info: { archivo: MALO, por: MALO, at: 1, piezas: 1, herrajes: 1 }, items: { m1: { tipo: 'pieza', nombre: MALO, color: MALO, cantidad: 2, largo: 10, ancho: 10, grosor: 15, detalle: MALO, cantos: MALO, nota: MALO, recibido: 1, revisado: true, por: MALO, at: 1 }, m2: { tipo: 'herraje', nombre: MALO, medida: MALO, cantidad: 1, unidad: MALO } }, log: { a: { texto: MALO, por: MALO, at: 1 } } } };
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: s, todo: true });
    const cot = envenenar({ ...cotLista(), estado: 'pendiente', movido: 5, actualizado: 5 }); cot.espacios.forEach(e => { e.nombre = MALO; e.color2 = MALO; e.preset = MALO; e.bloques.forEach((b, i) => { b.id = 'b' + i + MALO; }); });
    await conCotizacion(ctx, { cot, precios: PRECIOS }); await page.reload(); await entrar(page, 'nicolas');
    const mal = []; const ver = async (h, f) => { await page.evaluate(x => { location.hash = x; }, h); await espera(page, 150); if (f) { await f(); await espera(page, 100); } if (await page.evaluate(() => !!document.querySelector('[data-xss], img[src="x"]') || !!window.__xss)) mal.push(h + (f ? ' +' : '')); };
    for (const h of ['proyectos', 'inventario', 'otros', 'historial', 'costos', 'cotizar', 'cotizar-precios', 'q-cotprueba', 'q-cotprueba/propuestas', 'c-cotprueba', 'p-KTR-482']) await ver(h);
    for (const k of ['costos', 'despiece', 'planos']) await ver('c-cotprueba', () => page.click(`[data-opver=${k}]`));
    for (const e of ['eco', 'ecl', 'etv']) for (const p of ['forma', 'planta', 'frente']) await ver('q-cotprueba/' + e, () => page.click(`[data-paso=${p}]`));
    await ver('p-KTR-482', () => page.click('#p-edit')); await ver('costos', () => page.click('#c-list [data-cost]')); await ver('costos', () => page.$eval('#c-view [data-v=gastos]', b => b.click()));
    assert.deepEqual(mal, [], 'se coló HTML en estas pantallas'); assert.deepEqual(errores, []); await ctx.close();
  });
  it('al salir se borran del equipo clientes, teléfonos y precios; lo que falta por subir se conserva', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await conCotizacion(ctx); await page.reload(); await entrar(page, 'nicolas'); await espera(page, 900);
    assert.match(await page.evaluate(() => JSON.stringify(localStorage)), /Carolina/);
    await page.evaluate(() => { location.hash = 'cotizar'; }); await espera(page); await page.click('#btn-logout'); await espera(page, 300);
    const l = await page.evaluate(() => JSON.stringify(localStorage)); assert.doesNotMatch(l, /Carolina|300 123|mel-color|ch-perfil/);
    assert.doesNotMatch(await page.evaluate(() => document.body.innerHTML), /Carolina/, 'tampoco queda en la página');
    await page.evaluate(() => { localStorage.setItem('ch-cotizaciones-v1', JSON.stringify({ a: { id: 'a', cliente: 'Pendiente', pend: true }, b: { id: 'b', cliente: 'Subida' } })); }); await page.reload(); await page.waitForSelector('#login-user'); await espera(page, 300);
    assert.deepEqual(Object.keys(JSON.parse(await page.evaluate(() => localStorage.getItem('ch-cotizaciones-v1')))), ['a']);
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('los códigos nuevos no se pueden adivinar y los tres sitios que los crean usan el mismo', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    const r = await page.evaluate(() => Array.from({ length: 300 }, () => CH.codigoNuevo({}))); assert.ok(r.every(c => /^[A-Z]{3}-[A-Z2-9]{5}$/.test(c))); assert.equal(new Set(r).size, 300); await ctx.close();
    for (const f of ['admin.html', 'constructores.html', 'taller/app/proyecto-editar.js']) { const t = await readFile(new URL('../' + f, import.meta.url), 'utf8'); assert.match(t, /CH\.codigoNuevo\((estado\.)?projects\)/, f); assert.doesNotMatch(t, /Math\.random\(\) \* (L|D)\./, f); }
  });
  it('la app solo deja correr scripts propios y del SDK', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    const corrio = await page.evaluate(async () => { const s = document.createElement('script'); s.textContent = 'window.__inline = 1'; document.head.appendChild(s); const o = document.createElement('div'); o.innerHTML = '<img src="data:x" onerror="window.__attr=1">'; document.body.appendChild(o); await new Promise(k => setTimeout(k, 200)); return [window.__inline, window.__attr]; });
    assert.deepEqual(corrio.map(x => x || 0), [0, 0]); await ctx.close();
  });
});
