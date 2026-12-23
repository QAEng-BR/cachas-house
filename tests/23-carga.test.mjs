/* Varias personas a la vez sobre la misma base (support/compartida.mjs), con las reglas reales, y la app con muchos datos.
   CARGA=25 npx playwright test 23 --project=chrome   → prueba fuerte (por defecto 8 personas). */
import { describe, it, before, after } from './support/prueba.mjs';
import { test } from '@playwright/test';
import assert from 'node:assert/strict';
import { entorno, abrir, entrar, texto, espera } from './support/helpers.mjs';
import { compartida, igualA } from './support/compartida.mjs';
import { conProyectos } from './support/seed.mjs';
import { conCotizacion, cotLista, PRECIOS } from './support/cotizacion.mjs';

const N = +process.env.CARGA || 8, JEFES = Math.max(3, Math.round(N / 4)), COL = 'Nogal Europeo';
let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });
/* n personas: las primeras son jefes */
function gente(n) {
  const s = conProyectos(), L = [];
  for (let i = 0; i < n; i++) { const jefe = i < JEFES, u = (jefe ? 'jefe' : 'op') + i; L.push({ u, jefe, i }); s.users['u-' + u] = { username: u, name: 'Persona ' + i, role: jefe ? 'supervisor' : 'constructor', active: true }; s.__auth[u] = { uid: 'u-' + u, pin: '123456' }; }
  s.taller.avance['KTR-482'] = { total: 200, hechos: 0, diasNico: 6, diasEquipo: 8, inicio: Date.now() - 864e5 };
  s.taller.inventario = { n1: { material: 'Melamina', marca: 'Pelikano', color: COL, tipo: 'rh', largo: 2440, ancho: 2150, grosor: 15, cantidad: 200, updatedAt: 1, updatedBy: 'x' } };
  return { s, L };
}
const conErr = (L, X) => X.flatMap((x, i) => x.errores.map(e => L[i].u + ': ' + e));

describe('Varias personas a la vez', () => {
  it(`${N} personas entran y trabajan juntas: módulos, tablas y comentarios no se pierden ni se pisan, y todos quedan viendo lo mismo`, async () => {
    test.setTimeout(420000); const { s, L } = gente(N), B = compartida(s), X = [];
    for (let i = 0; i < N; i += 5) X.push(...await Promise.all(L.slice(i, i + 5).map(() => B.entra(env)))); X.forEach(x => x.page.setDefaultTimeout(60000));
    const t0 = Date.now(); await Promise.all(X.map((x, i) => entrar(x.page, L[i].u))); const tEntrar = Date.now() - t0;
    /* cada quien: 2 módulos hechos, 1 comentario y 2 veces saca una tabla de la misma pila */
    const pasos = async (p, k) => {
      await p.click('[data-code="KTR-482"]'); await p.waitForSelector('#av-plus');
      for (let v = 0; v < 2; v++) { await p.click('#av-plus'); await espera(p, 300); await p.click('#q-list [data-q="Tomás"]'); await p.click('#q-save'); await espera(p, 400); await p.waitForFunction(() => !document.querySelector('#q-save').disabled); }
      await p.fill('#d-cmt-input', 'Comentario de ' + k.u); await p.click('#d-cmt-form button'); await espera(p, 200);
      await p.click('.tabbar [data-tab=inventario]'); await p.click(`.cg-head:has-text("${COL}")`); await espera(p, 200);
      for (let v = 0; v < 2; v++) { await p.click('[data-q=out][data-id=n1]'); await espera(p, 300); await p.click('#m-save'); await espera(p, 400); await p.waitForFunction(() => !document.querySelector('#m-save').disabled); }
    };
    const t1 = Date.now(); await Promise.all(X.map((x, i) => pasos(x.page, L[i]))); await B.quieta(); const tTrabajo = Date.now() - t1;
    const d = B.todo(), mov = Object.values(d.taller.movimientos || {}).filter(m => m.itemId === 'n1');
    assert.equal(d.taller.avance['KTR-482'].hechos, 2 * N, 'cada módulo marcado cuenta'); assert.equal(Object.keys(d.taller.modulos['term_KTR-482']).length, 2 * N, 'y queda quién lo terminó');
    assert.equal(d.taller.inventario.n1.cantidad, 200 - 2 * N, 'cada tabla que sale se descuenta una vez'); assert.equal(mov.length, 2 * N); assert.equal(new Set(mov.map(m => m.cantidad)).size, 2 * N, 'el historial no repite saldos');
    const com = Object.values(d.taller.comentarios['KTR-482']).map(c => c.text); for (const k of L) assert.ok(com.includes('Comentario de ' + k.u), 'falta el comentario de ' + k.u);
    const fin = igualA(d.taller); for (const [i, x] of X.entries()) assert.equal(igualA(await x.page.evaluate(() => window.__mockDB.get('taller'))), fin, L[i].u + ' ve otra cosa');
    assert.deepEqual(conErr(L, X), []); assert.deepEqual(B.cuenta.rechazos, []);
    const ts = B.cuenta.tiempos.sort((a, b) => a - b); console.log(`[carga] ${N} personas · entrar ${tEntrar} ms · trabajo ${tTrabajo} ms · ${B.cuenta.escrituras} escrituras · ${B.cuenta.reintentos} choques resueltos · escritura p95 ${ts[Math.floor(ts.length * 0.95)]} ms`);
    await Promise.all(X.map(x => x.sale()));
  });
  it('varios jefes a la vez: proyectos con código propio, cotizaciones que no se pierden y precios distintos que quedan los dos', async () => {
    test.setTimeout(300000); const n = Math.min(6, JEFES), { s, L } = gente(n), B = compartida(s), X = [];
    for (const k of L) { const x = await B.entra(env); await conCotizacion(x.ctx, { precios: null, cot: { ...cotLista(), id: 'cot' + k.i, cliente: 'Cliente ' + k.i } }); await x.page.reload(); X.push(x); }
    await Promise.all(X.map((x, i) => entrar(x.page, L[i].u))); await espera(X[0].page, 1500); await B.quieta();
    await Promise.all(X.map(async ({ page: p }, i) => { await p.click('#p-add'); await espera(p, 300); await p.fill('#np-name', 'Proyecto ' + i); await p.fill('#np-mods', '5'); await p.click('#np-save'); await espera(p, 500); })); await B.quieta();
    let d = B.todo(); const nuevos = Object.entries(d['cachas-projects']).filter(([, q]) => /^Proyecto \d$/.test(q.project)); assert.equal(nuevos.length, n); assert.equal(new Set(nuevos.map(([k]) => k)).size, n);
    assert.equal(Object.keys(d['taller-cotizaciones']).length, n, 'todas las cotizaciones subieron'); for (const x of X) assert.equal(await x.page.evaluate(() => Object.keys(CHCotizar.int.todas()).length), n, 'y todos los jefes las ven');
    /* todos abren la lista de precios y cada uno cambia uno distinto casi al tiempo */
    const claves = ['carpintero', 'ayudante', 'fijos', 'admin', 'platera', 'acarreo'].slice(0, n); await Promise.all(X.map(x => x.page.evaluate(() => { location.hash = 'cotizar-precios'; }))); await espera(X[0].page, 400);
    await Promise.all(X.map(async ({ page: p }, i) => { await p.fill(`[data-pprecio=${claves[i]}]`, String(1000 * (i + 1))); await p.click('#pz-fprecios [type=submit]'); await espera(p, 800); })); await B.quieta();
    d = JSON.parse(B.ver('taller-precios').datos).precios; claves.forEach((k, i) => assert.equal(d[k], 1000 * (i + 1), 'se perdió el precio de ' + k));
    assert.deepEqual(conErr(L, X), []); assert.deepEqual(B.cuenta.rechazos, []); await Promise.all(X.map(x => x.sale()));
  });
});

describe('Muchos datos', () => {
  it('300 proyectos, 1.000 tablas y 200 cotizaciones: abre, busca y cambia de pestaña sin trabarse', async () => {
    test.setTimeout(180000); const s = conProyectos(), P = {}, A = {}, I = {}, C = {}, M = {}, t = Date.now();
    for (let i = 0; i < 300; i++) { const k = 'PRO-' + String(i).padStart(5, '0'); P[k] = { project: 'Cocina ' + i, client: 'Cliente ' + i, status: i % 7, deliveryDate: '', delayReason: '', updatedAt: new Date(t - i * 36e5).toISOString() }; A[k] = { total: 12, hechos: i % 12, diasNico: 6, inicio: t - i * 36e5 }; }
    for (let i = 0; i < 1000; i++) I['i' + i] = { material: 'Melamina', marca: 'Pelikano', color: ['Taupe', 'Capri', COL, 'Rovere', 'Blanco'][i % 5], tipo: 'rh', largo: 600 + i, ancho: 400 + (i % 300), grosor: 15, cantidad: 1 + (i % 4), updatedAt: t, updatedBy: 'x' };
    for (let i = 0; i < 600; i++) M['m' + i] = { itemId: 'i' + i, tipo: 'salida', delta: -1, cantidad: 1, desc: 'Tabla', nota: '', proyecto: '', authorUid: 'u-tom', authorName: 'Tomás', createdAt: t - i * 1e5 };
    for (let i = 0; i < 200; i++) { const c = { ...cotLista(), id: 'c' + i, cliente: 'Cliente ' + i, estado: 'pendiente', actualizado: t - i * 1e6 }; delete c.pend; C[c.id] = { datos: JSON.stringify(c), cliente: c.cliente, ubicacion: '', estado: 'pendiente', actualizado: c.actualizado, por: 'x' }; }
    Object.assign(s['cachas-projects'], P); Object.assign(s.taller.avance, A); s.taller.inventario = I; s.taller.movimientos = M; s['taller-cotizaciones'] = C; s['taller-precios'] = { datos: JSON.stringify({ precios: PRECIOS, empresa: {}, base: 'x' }), actualizado: 5, por: 'x' };
    const kb = o => Math.round(JSON.stringify(o).length / 1024), baja = { constructor: kb([s['cachas-projects'], s.taller.avance, I, Object.fromEntries(Object.entries(M).slice(0, 300))]) }; baja.jefe = baja.constructor + kb([C, s['taller-precios'], s['cachas-private']]);
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: s }), T = {}, mide = async (k, f) => { const a = Date.now(); await f(); T[k] = Date.now() - a; };
    await mide('entrar', async () => { await entrar(page, 'nicolas'); await page.waitForSelector('[data-code="PRO-00001"]'); });
    await mide('buscar', async () => { await page.fill('#p-search', 'cocina 287'); await page.waitForFunction(() => document.querySelectorAll('.pcard:not(.op-card)').length <= 2); });
    await mide('inventario', async () => { await page.click('.tabbar [data-tab=inventario]'); await page.waitForSelector('.cgroup'); });
    await mide('cotizar', async () => { await page.click('.tabbar [data-tab=cotizar]'); await page.waitForFunction(() => /Cliente 1/.test(document.querySelector('#t-cotizar').textContent)); });
    await mide('costos', async () => { await page.evaluate(() => { location.hash = 'c-c10'; }); await page.waitForSelector('[data-opver=costos]'); await page.click('[data-opver=costos]'); await page.waitForSelector('.pz-total'); });
    console.log('[datos] ms', JSON.stringify(T), '· baja al entrar (KB)', JSON.stringify(baja)); for (const [k, v] of Object.entries(T)) assert.ok(v < 6000, `${k} tardó ${v} ms`);
    assert.deepEqual(errores, []); await ctx.close();
  });
});
