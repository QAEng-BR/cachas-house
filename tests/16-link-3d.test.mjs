/* Link del 3D para el cliente: se crea desde Proyectos (o al finalizar), se lee solo con la clave, no lleva precios ni datos personales, vence y se puede quitar. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { entorno, abrir, entrar, texto, espera, db, CEL } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { conCotizacion, cotLista } from './support/cotizacion.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

async function enProyectos() {
  const r = await abrir(env, '/taller/', { seed: conProyectos() });
  await conCotizacion(r.ctx, { cot: { ...cotLista(), estado: 'pendiente', finalizada: 5 } }); await r.page.reload(); await entrar(r.page, 'nicolas');
  await r.page.evaluate(() => { location.hash = 'c-cotprueba'; }); await espera(r.page, 300); return r;
}
/* abre /ver/ con lo que respondería Firebase */
async function cliente(resp, clave = 'a'.repeat(22)) {
  const ctx = await env.browser.newContext({ viewport: CEL }), page = await ctx.newPage(), errores = [], pedidos = [];
  page.on('pageerror', e => errores.push(e.message)); page.on('console', m => { if (/Content Security Policy/.test(m.text())) errores.push(m.text()); });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => { const u = r.request().url(); pedidos.push(u); return /taller-ver\//.test(u) ? r.fulfill(resp) : r.abort(); });
  await page.goto(env.srv.url + '/ver/#' + clave); return { ctx, page, errores, pedidos };
}

describe('Link del 3D para el cliente', () => {
  it('se crea, va por WhatsApp, no lleva precios ni datos personales, se actualiza con la misma clave y se puede quitar', async () => {
    const { page, ctx, errores } = await enProyectos();
    await page.click('[data-opver3d]'); await espera(page, 400);
    const [t, v] = Object.entries(await db(page, 'taller-ver'))[0]; assert.match(t, /^[A-Za-z0-9]{22}$/); assert.ok(v.vence > Date.now() + 80 * 864e5);
    const d = JSON.parse(v.datos); assert.equal(d.hola, 'Carolina'); assert.deepEqual(d.espacios.map(e => e.n), ['Cocina', 'Closet principal', 'Mueble de TV']);
    assert.doesNotMatch(v.datos, /Pérez|300 ?123|Serena|precio|valor|\$/); assert.ok(v.datos.length < 20000, 'pesa ' + v.datos.length);
    const wa = decodeURIComponent(await page.getAttribute('.op-link .btn-wa', 'href')); assert.match(wa, new RegExp('^https://wa.me/573001234567\\?text=Hola Carolina.*/ver/#' + t));
    await page.click('[data-opver3d]'); await espera(page, 400); assert.deepEqual(Object.keys(await db(page, 'taller-ver')), [t], 'el link que ya tiene el cliente sigue sirviendo');
    await page.click('[data-opquitar]'); await espera(page, 400); assert.equal(await db(page, 'taller-ver/' + t), null); assert.ok(await page.$('.op-link .btn-ghost[data-opver3d]'));
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('reglas: con la clave cualquiera lo ve; sin clave nadie lista; vencido no abre; un constructor no lo escribe', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: { ...conProyectos(), 'taller-ver': { [('v').repeat(22)]: { datos: '{}', creado: 1, vence: Date.now() + 1e6 }, [('x').repeat(22)]: { datos: '{}', creado: 1, vence: 5 } } } });
    const lee = r => page.evaluate(async x => { try { await firebase.app('taller').database().ref(x).get(); return 'ok'; } catch (e) { return e.code; } }, r);
    const pone = (r, v) => page.evaluate(async ([x, y]) => { try { await firebase.app('taller').database().ref(x).set(y); return 'ok'; } catch (e) { return e.code; } }, [r, v]);
    const bueno = { datos: '{}', creado: 1, vence: Date.now() + 1e6 }, k = 'taller-ver/' + 'n'.repeat(22);
    assert.deepEqual([await lee('taller-ver/' + 'v'.repeat(22)), await lee('taller-ver/' + 'x'.repeat(22)), await lee('taller-ver')], ['ok', 'PERMISSION_DENIED', 'PERMISSION_DENIED']);
    assert.equal(await pone(k, bueno), 'PERMISSION_DENIED', 'sin entrar'); await entrar(page, 'tomas'); assert.equal(await pone(k, bueno), 'PERMISSION_DENIED', 'constructor');
    await page.evaluate(() => { window.__mockDB_rechazos.length = 0; }); await ctx.close();
    const j = await enProyectos(); const pj = (r, v) => j.page.evaluate(async ([x, y]) => { try { await firebase.app('taller').database().ref(x).set(y); return 'ok'; } catch (e) { return e.code; } }, [r, v]);
    assert.equal(await pj('taller-ver/corta', bueno), 'PERMISSION_DENIED', 'clave adivinable'); assert.equal(await pj(k, { ...bueno, precio: 1 }), 'PERMISSION_DENIED', 'campos de más'); assert.equal(await pj(k, bueno), 'ok');
    await j.page.evaluate(() => { window.__mockDB_rechazos.length = 0; }); await j.ctx.close();
  });
  it('la página del cliente dibuja el 3D con sus controles; vencida o inventada lo dice bien', async () => {
    const o = await enProyectos(); await o.page.click('[data-opver3d]'); await espera(o.page, 400); const v = Object.values(await db(o.page, 'taller-ver'))[0]; await o.ctx.close();
    const mala = JSON.parse(v.datos); mala.espacios[1].n = '<img src=x onerror=alert(1)>';
    const { page, ctx, errores, pedidos } = await cliente({ json: { ...v, datos: JSON.stringify(mala) } });
    await page.waitForFunction(() => window.__ver, null, { timeout: 30000 }); assert.match(await texto(page, '#hola'), /^Carolina, así quedaría/);
    assert.equal(await page.$('#espacios img'), null, 'los nombres entran como texto'); assert.match(await page.getAttribute('#wa', 'href'), /^https:\/\/wa\.me\/57\d{10}/);
    await page.click('[data-v=abrir]'); assert.match(await texto(page, '[data-v=abrir]'), /Cerrar/); await page.click('[data-v=medidas]'); assert.equal(await page.evaluate(() => window.__ver.estado().medidas), true);
    await page.evaluate(() => { window.__ver = null; }); await page.click('#espacios button >> nth=2'); await page.waitForFunction(() => window.__ver, null, { timeout: 30000 });
    const caja = await page.$eval('#lienzo canvas', c => { const r = c.getBoundingClientRect(); return [r.width, r.height]; }); assert.ok(caja[0] === 390 && caja[1] > 300);
    assert.equal(pedidos.filter(u => /firebaseio/.test(u)).length, 1); assert.deepEqual(errores, []); await ctx.close();
    for (const [resp, clave] of [[{ status: 401, json: { error: 'Permission denied' } }, 'b'.repeat(22)], [{ json: null }, 'corta']]) { const x = await cliente(resp, clave); await espera(x.page, 300); assert.match(await texto(x.page, '#msg'), /ya no está disponible/); assert.deepEqual(x.errores, []); await x.ctx.close(); }
  });
  it('la página del cliente cabe en celulares, tabletas y computador, parada y acostada', async () => {
    const o = await enProyectos(); await o.page.click('[data-opver3d]'); await espera(o.page, 400); const v = Object.values(await db(o.page, 'taller-ver'))[0]; await o.ctx.close();
    const { page, ctx, errores } = await cliente({ json: v }); await page.waitForFunction(() => window.__ver, null, { timeout: 30000 }); const mal = [];
    for (const [width, height] of [[320, 568], [375, 667], [390, 844], [844, 390], [667, 375], [768, 1024], [1180, 820], [1440, 900]]) {
      await page.setViewportSize({ width, height }); await espera(page, 250);
      const r = await page.evaluate(() => { const c = document.querySelector('#lienzo canvas').getBoundingClientRect(), w = document.querySelector('#wa').getBoundingClientRect(); return { sobra: document.documentElement.scrollWidth - innerWidth, alto: c.height, wa: w.width > 100 && w.right <= innerWidth + 1, ancho: c.width === innerWidth }; });
      if (r.sobra > 0 || r.alto < 200 || !r.wa || !r.ancho) mal.push([width, height, r]);
    }
    assert.deepEqual(mal, []); assert.deepEqual(errores, []); await ctx.close();
  });
});
