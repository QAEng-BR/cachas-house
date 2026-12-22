/* Cada persona solo descarga lo de su taller. Nicolás, Ale, Brahian y el equipo actual son del mismo taller (Cachas House, los nodos de siempre);
   un taller nuevo vive en talleres/{id} y ninguno puede leer ni escribir lo del otro. También: de cada proyecto solo se baja lo que se usa. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { entorno, abrir, entrar, texto, espera, db } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { conCotizacion, cotLista } from './support/cotizacion.mjs';
import { generar } from '../firebase/talleres.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

const dos = () => {
  const s = conProyectos();
  s.users['u-lia'] = { username: 'lia', name: 'Lía Norte', role: 'supervisor', active: true, taller: 'maderas-del-norte' }; s.__auth.lia = { uid: 'u-lia', pin: '123456' };
  s.users['u-ivo'] = { username: 'ivo', name: 'Ivo Norte', role: 'constructor', active: true, taller: 'maderas-del-norte' }; s.__auth.ivo = { uid: 'u-ivo', pin: '123456' };
  s.talleres = { 'maderas-del-norte': { info: { nombre: 'Maderas del Norte', creado: 1 }, 'cachas-projects': { 'NOR-AAAAA': { project: 'Biblioteca Norte', client: 'Cliente Norte', status: 0, updatedAt: new Date().toISOString() } }, taller: { avance: { 'NOR-AAAAA': { total: 3, hechos: 0 } } }, 'taller-costos': { 'NOR-AAAAA': { valor: 900000 } } } };
  return s;
};
const op = (page, que, ruta, valor) => page.evaluate(async ([q, r, v]) => { try { const x = firebase.app('taller').database().ref(r); await (q === 'lee' ? x.get() : x.set(v)); return 'ok'; } catch (e) { return e.code; } }, [que, ruta, valor]);
const perdonar = page => page.evaluate(() => { window.__mockDB_rechazos.length = 0; });

describe('Talleres separados', () => {
  it('las reglas de los talleres son copia exacta de las de la raíz (node firebase/talleres.mjs)', async () => {
    const r = JSON.parse(await readFile(new URL('../firebase/database.rules.json', import.meta.url), 'utf8')); assert.deepEqual(r, generar(r));
    const t = JSON.stringify(r.rules.talleres); assert.equal((t.match(/cachashouse@gmail\.com/g) || []).length, 2, 'el admin solo ve y pone el nombre del taller');
  });
  it('Nicolás, Ale y Brahian ven lo mismo; el jefe de otro taller solo ve lo suyo, con su nombre', async () => {
    const vistos = [];
    for (const u of ['nicolas', 'ale', 'brahian']) { const { page, ctx, errores } = await abrir(env, '/taller/', { seed: dos() }); await entrar(page, u); vistos.push(await page.$$eval('#p-list [data-code]', l => l.map(b => b.dataset.code).sort().join())); assert.doesNotMatch(await page.evaluate(() => document.body.innerHTML), /Norte/); assert.deepEqual(errores, []); await ctx.close(); }
    assert.ok(vistos[0].includes('KTR-482')); assert.equal(new Set(vistos).size, 1, 'el mismo taller');
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: dos() }); await entrar(page, 'lia');
    assert.deepEqual(await page.$$eval('#p-list [data-code]', l => l.map(b => b.dataset.code)), ['NOR-AAAAA']); assert.equal(await page.evaluate(() => CH.MARCA.nombre), 'Maderas del Norte'); assert.equal(await page.isVisible('header [data-logo], #v-app [data-logo]'), false, 'sin el logo de Cachas House');
    /* crea un proyecto: queda en su taller y no en la raíz */
    const antes = Object.keys(await db(page, 'cachas-projects')).length; await page.click('#p-add'); await page.fill('#np-name', 'Mesa del norte'); await page.fill('#np-client', 'Zoe'); await page.click('#np-save'); await espera(page, 500);
    assert.equal(Object.keys(await db(page, 'cachas-projects')).length, antes); assert.ok(Object.values(await db(page, 'talleres/maderas-del-norte/cachas-projects')).some(p => p.project === 'Mesa del norte'));
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('las reglas no dejan leer ni escribir en el taller de otro, ni cambiarse de taller', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: dos() }); const T = 'talleres/maderas-del-norte/';
    assert.equal(await op(page, 'lee', T + 'cachas-projects/NOR-AAAAA'), 'PERMISSION_DENIED', 'sin entrar');
    await entrar(page, 'nicolas'); for (const n of ['cachas-projects', 'taller', 'taller-costos', 'taller-cotizaciones', 'taller-precios', 'cachas-private', 'config', 'info']) assert.equal(await op(page, 'lee', T + n), 'PERMISSION_DENIED', 'Nicolás ' + n);
    assert.equal(await op(page, 'pone', T + 'taller-costos/NOR-AAAAA/valor', 1), 'PERMISSION_DENIED'); await perdonar(page); await ctx.close();
    const b = await abrir(env, '/taller/', { seed: dos() }); await entrar(b.page, 'lia');
    for (const n of ['cachas-projects', 'taller', 'taller-costos', 'taller-cotizaciones', 'taller-precios', 'cachas-private', 'config', 'updates', 'users', 'talleres', 'talleres/otro-taller/taller']) assert.equal(await op(b.page, 'lee', n), 'PERMISSION_DENIED', 'Lía ' + n);
    assert.equal(await op(b.page, 'pone', 'users/u-lia/taller', 'otro-taller'), 'PERMISSION_DENIED'); assert.equal(await op(b.page, 'pone', 'taller/avance/KTR-482/diasEquipo', 9), 'PERMISSION_DENIED'); assert.equal(await op(b.page, 'pone', T + 'info/nombre', 'Otro'), 'PERMISSION_DENIED');
    assert.equal(await op(b.page, 'pone', T + 'config/reviewerName', 'Lía'), 'ok'); await perdonar(b.page); await b.ctx.close();
    const c = await abrir(env, '/taller/', { seed: dos() }); await entrar(c.page, 'ivo'); assert.equal(await op(c.page, 'lee', T + 'taller-costos'), 'PERMISSION_DENIED', 'constructor del otro taller'); assert.equal(await op(c.page, 'lee', T + 'taller'), 'ok'); await perdonar(c.page); await c.ctx.close();
  });
  it('dos talleres en el mismo equipo no mezclan cotizaciones, y su link del 3D lleva el taller', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: dos() }); await conCotizacion(ctx, { cot: { ...cotLista(), estado: 'pendiente' } }); await page.reload();
    await entrar(page, 'lia'); await page.evaluate(() => { location.hash = 'cotizar'; }); await espera(page, 700); assert.doesNotMatch(await texto(page, '#t-cotizar'), /Carolina/, 'esa es de Cachas House'); assert.equal(await db(page, 'talleres/maderas-del-norte/taller-cotizaciones'), null);
    await page.evaluate(c => { c.id = 'cotnorte'; c.cliente = 'Zoe Norte'; CHCotizar.int.guardar(c); location.hash = 'c-cotnorte'; }, { ...cotLista(), estado: 'pendiente' }); await espera(page, 800); await page.click('[data-opver3d]'); await espera(page, 400);
    assert.ok(await db(page, 'talleres/maderas-del-norte/taller-cotizaciones/cotnorte')); assert.match(decodeURIComponent(await page.getAttribute('.op-link .btn-wa', 'href')), /Maderas del Norte.*\/ver\/#maderas-del-norte~[A-Za-z0-9]{22}/); assert.equal(await db(page, 'taller-ver'), null);
    await page.click('#btn-logout'); await espera(page, 200); await entrar(page, 'nicolas'); await page.evaluate(() => { location.hash = 'cotizar'; }); await espera(page, 700);
    assert.match(await texto(page, '#t-cotizar'), /Carolina/); assert.doesNotMatch(await texto(page, '#t-cotizar'), /Zoe/); assert.equal(await page.evaluate(() => CH.MARCA.nombre), 'Cachas House'); assert.deepEqual(errores, []); await ctx.close();
  });
  it('admin.html: crea un taller nuevo con su primer jefe', async () => {
    const { page, ctx, errores } = await abrir(env, '/admin.html', { seed: dos(), google: { uid: 'g1', email: 'cachashouse@gmail.com', emailVerified: true, displayName: 'Admin' }, viewport: { width: 1280, height: 900 } });
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /google/i.test(x.textContent)); b.click(); }); await espera(page, 500);
    assert.match(await texto(page, 'body'), /Lía Norte\s*Maderas del Norte/); await page.click('#adm-add-user'); assert.deepEqual(await page.$$eval('#user-taller option', l => l.map(o => o.textContent)), ['Cachas House', 'Maderas del Norte', '+ Taller nuevo…']);
    await page.fill('#user-name', 'Rosa Sur'); await page.fill('#user-username', 'rosa'); await page.selectOption('#user-taller', '+'); await page.click('#user-confirm'); assert.match(await texto(page, '#user-err'), /nombre del taller/); await page.fill('#user-taller-nombre', 'Muebles del Súr'); await page.click('#user-confirm'); await espera(page, 600);
    const u = Object.values(await db(page, 'users')).find(x => x.username === 'rosa'); assert.deepEqual([u.taller, u.role], ['muebles-del-sur', 'supervisor']); assert.equal((await db(page, 'talleres/muebles-del-sur/info')).nombre, 'Muebles del Súr'); assert.deepEqual(errores, []); await ctx.close();
  });
});

describe('Descargar solo lo que se usa', () => {
  it('los materiales y planos se piden al abrir el proyecto; de los entregados hace tiempo no se baja nada más que la lista', async () => {
    const s = conProyectos(), viejo = new Date(Date.now() - 200 * 864e5).toISOString(); s['cachas-projects']['OLD-111'] = { project: 'Closet de hace tiempo', client: 'X', status: 6, updatedAt: viejo }; s.taller.avance['OLD-111'] = { total: 2, hechos: 2 }; (s.taller.comentarios = s.taller.comentarios || {})['OLD-111'] = { a: { text: 'viejísimo', authorUid: 'u-tom', authorName: 'Tomás', createdAt: 5 } };
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: s });
    await ctx.addInitScript(() => { window.__leidas = []; let ch; Object.defineProperty(window, 'CH', { get: () => ch, set: v => { ch = v; const f = ch.baseDe; ch.baseDe = db => { const b = f(db); return { ref: r => { const x = b.ref(r), on = x.on; x.on = (...a) => { window.__leidas.push(r); return on.apply(x, a); }; return x; } }; }; } }); });
    await page.reload(); await entrar(page, 'nicolas'); const L = () => page.evaluate(() => window.__leidas);
    const l = await L(); assert.ok(l.length > 6, 'se está mirando qué se pide'); assert.ok(!l.some(r => /^taller\/(materiales|planos|comentarios|modulos)$/.test(r)), 'nada completo'); assert.ok(l.includes('taller/comentarios/KTR-482')); assert.ok(!l.some(r => /OLD-111/.test(r))); assert.ok(!l.some(r => /materiales/.test(r)));
    await page.evaluate(() => { location.hash = 'p-OLD-111'; }); await espera(page, 200); assert.match(await texto(page, '#d-cmts'), /viejísimo/, 'al abrirlo sí se baja');
    await page.click('#p-back'); await espera(page, 100); assert.deepEqual(errores, []); await ctx.close();
  });
});
