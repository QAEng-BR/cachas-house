/* Cotización → Proyecto: al finalizar queda en Proyectos como «cotización creada» con costos, despiece y planos (solo jefes);
   cuando el cliente acepta pasa a «proyecto en progreso» con módulos, materiales, valor y WhatsApp. En la pantalla del cliente nunca hay valores. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { entorno, abrir, entrar, texto, espera, db } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { conCotizacion, cotLista, PRECIOS } from './support/cotizacion.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

async function listo({ hash = 'q-cotprueba/propuestas', cot = cotLista(), precios = PRECIOS, usuario = 'nicolas' } = {}) {
  const r = await abrir(env, '/taller/', { seed: conProyectos() });
  await conCotizacion(r.ctx, { cot, precios }); await r.page.reload(); await entrar(r.page, usuario);
  await r.page.evaluate(h => { location.hash = h; }, hash); await espera(r.page, 400);
  return r;
}
const soloTV = () => { const c = cotLista(); c.espacios = [c.espacios[2]]; return c; };
const PLATA = /\$\s?\d|precio|costo|ganancia|imprevisto|l[aá]mina|despiece/i;

describe('Cotización y Proyectos', () => {
  it('lo que ve el cliente no tiene valores, costos ni despiece, en ninguna pantalla de Cotizar', async () => {
    const { page, ctx, errores } = await listo({ hash: 'cotizar' });
    const ver = async (h, paso) => { await page.evaluate(x => { location.hash = x; }, h); await espera(page, 150); if (paso) { await page.click('[data-paso=frente]'); if (await page.$('.cz-tar:not(.todo) [data-todo]')) await page.click('[data-todo]'); await espera(page, 80); } const t = await page.evaluate(() => { const d = document.querySelector('#t-cotizar').cloneNode(true); d.querySelectorAll('style').forEach(x => x.remove()); return d.textContent; }); assert.doesNotMatch(t, PLATA, h); };
    await ver('cotizar'); await ver('q-cotprueba'); for (const e of ['eco', 'ecl', 'etv']) await ver('q-cotprueba/' + e, true); await ver('q-cotprueba/propuestas');
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('«Cotización finalizada» baja el PDF, da las gracias sin valores y aparece en Proyectos; el constructor no la ve y no sale en el seguimiento público', async () => {
    const { page, ctx, errores } = await listo({ cot: soloTV() });
    const antes = Object.keys(await db(page, 'cachas-projects')).length;
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#pz-fin')]); assert.match(dl.suggestedFilename(), /^Cotizacion Carolina Perez\.pdf$/);
    assert.match(await texto(page, '.pz-fin'), /¡Listo, Carolina!.*Más tarde te enviamos el presupuesto/); assert.doesNotMatch(await texto(page, '.pz'), /\$\s?\d/);
    await espera(page, 800); assert.equal((await db(page, 'taller-cotizaciones')).cotprueba.estado, 'pendiente');
    assert.equal(Object.keys(await db(page, 'cachas-projects')).length, antes, 'cachas-projects se lee con el código: la cotización no va allá');
    await page.click('.tabbar [data-tab=proyectos]'); await espera(page);
    assert.match(await texto(page, '.op-card'), /Carolina Pérez.*Cotización creada/);
    await page.fill('#p-search', 'zzz'); await espera(page, 80); assert.equal(await page.$('.op-card'), null); await page.fill('#p-search', ''); await espera(page, 80);
    await page.click('.op-card'); await espera(page); assert.match(await texto(page, '.op .stage-now'), /Cotización creada/);
    assert.equal(await page.$eval('.tabbar .on', b => b.dataset.tab), 'proyectos');
    await page.click('[data-opver=planos]'); assert.ok(await page.$$eval('.pl-pared .pl-t.cota', l => l.length > 8), 'planos con medidas');
    await page.click('[data-opver=despiece]'); assert.match(await texto(page, '.op-esp'), /Herrajes:/); await page.click('[data-opver=costos]'); assert.match(await texto(page, '.pz-total'), /\$/);
    assert.deepEqual(errores, []); await ctx.close();
    const t = await listo({ cot: { ...soloTV(), estado: 'pendiente' }, usuario: 'tomas', hash: 'c-cotprueba' });
    assert.equal(await t.page.isVisible('#t-cotizar'), false); await t.page.evaluate(() => { location.hash = 'proyectos'; }); await espera(t.page); assert.equal(await t.page.$('.op-card'), null);
    assert.deepEqual(t.errores, []); await t.ctx.close();
  });
  it('el cliente acepta: se crea el proyecto con módulos, materiales, valor y teléfono, y la cotización queda enlazada', async () => {
    const { page, ctx, errores } = await listo({ cot: { ...cotLista(), estado: 'pendiente', finalizada: 5 }, hash: 'c-cotprueba' });
    const esp = await page.evaluate(() => { const c = CHCotizar.int.cotAbierta(); return { v: CHPropuestas.calcular(c).final, m: CHOperacion.modulosDe(c).reduce((a, x) => a + x.n, 0), mat: CHOperacion.materiales(c).length }; });
    await page.click('[data-opasar]'); await page.click('[data-opno]'); await page.click('[data-opasar]'); await page.click('[data-opsi]'); await espera(page, 900);
    const code = await page.evaluate(() => location.hash.slice(3)); assert.match(code, /^[A-Z]{3}-[A-Z2-9]{5}$/);
    const p = await db(page, 'cachas-projects/' + code); assert.deepEqual(Object.keys(p).sort(), ['client', 'deliveryDate', 'delayReason', 'project', 'status', 'updatedAt'].sort(), 'lo público no lleva valor ni teléfono'); assert.equal(p.status, 0);
    assert.equal((await db(page, 'taller-costos/' + code)).valor, esp.v); assert.equal((await db(page, 'taller/avance/' + code)).total, esp.m); assert.equal((await db(page, 'cachas-private/' + code)).phone, '300 123 4567');
    const mat = await db(page, 'taller/materiales/' + code); assert.equal(Object.keys(mat.items).length, esp.mat); assert.ok(mat.info.piezas > 20);
    assert.ok(Object.values(mat.items).every(x => !('precio' in x)), 'los materiales los ve el equipo: sin precios');
    const c = JSON.parse((await db(page, 'taller-cotizaciones')).cotprueba.datos); assert.deepEqual([c.estado, c.codigo], ['aceptada', code]);
    assert.match(await texto(page, '#d-mat'), /por revisar/); await page.click('#d-coti'); await espera(page); assert.match(await texto(page, '.op .stage-now'), /Proyecto en progreso/); assert.equal(await page.$('[data-opasar]'), null);
    await page.click('.tabbar [data-tab=proyectos]'); await espera(page); assert.equal(await page.$('.op-card'), null, 'ya no es una cotización en espera'); assert.ok(await page.$(`[data-code="${code}"]`));
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('sin lista de precios igual se finaliza, sin mostrar nada raro al cliente', async () => {
    const { page, ctx, errores } = await listo({ cot: soloTV(), precios: null });
    await page.click('#pz-fin'); await espera(page, 700); assert.match(await texto(page, '#pz-est'), /Quedó en Proyectos/);
    await page.evaluate(() => { location.hash = 'c-cotprueba'; }); await espera(page); assert.ok(await page.isDisabled('#pz-pdf')); assert.match(await texto(page, '.op-nums'), /—/);
    assert.deepEqual(errores, []); await ctx.close();
  });
});

describe('Recordatorios de cotizaciones quietas', () => {
  const D = 864e5;
  it('avisa a los 5, 10, 15, 30 y 60 días (y cada 30 después), una vez por plazo, y un cambio reinicia la cuenta', async () => {
    const { page, ctx, errores } = await listo({ hash: 'proyectos' });
    const r = await page.evaluate(D => {
      const c = { id: 'x', estado: 'pendiente', movido: 1000 }, sale = []; for (let d = 0; d <= 125; d++) { const q = CHRecordatorios.para(c, 1000 + d * D + 5); if (q) { sale.push(d); c.rec = { base: 1000, n: q.n }; } }
      const tarde = CHRecordatorios.para({ ...c, rec: null }, 1000 + 17 * D).n, otra = CHRecordatorios.para({ ...c, movido: 1000 + 100 * D }, 1000 + 105 * D).n, prog = CHRecordatorios.para({ ...c, rec: null, estado: 'aceptada' }, 1000 + 90 * D);
      return { sale, tarde, otra, prog }; }, D);
    assert.deepEqual(r, { sale: [5, 10, 15, 30, 60, 90, 120], tarde: 15, otra: 5, prog: null }); assert.deepEqual(errores, []); await ctx.close();
  });
  it('en Proyectos: seguir esperando, escribirle o borrar; el aviso se guarda para todos los equipos', async () => {
    const vieja = { ...cotLista(), estado: 'pendiente', movido: Date.now() - 11 * D, actualizado: Date.now() - 11 * D };
    const { page, ctx, errores } = await listo({ cot: vieja, hash: 'proyectos' });
    assert.match(await texto(page, '.recs'), /Una cotización sin cambios.*Carolina Pérez.*11 días sin cambios · cotización creada/); assert.equal(await texto(page, '[data-tab=proyectos] .tab-badge'), '1');
    assert.match(decodeURIComponent(await page.getAttribute('[data-rwa]', 'href')), /wa\.me\/573001234567\?text=Hola Carolina.*¿Pudiste revisar tu diseño/);
    await page.click('[data-resperar]'); await espera(page, 800); assert.equal(await page.$('.recs'), null);
    const c = JSON.parse((await db(page, 'taller-cotizaciones')).cotprueba.datos); assert.equal(c.rec.n, 10); assert.equal(c.movido, vieja.movido, 'esperar no es un cambio');
    assert.deepEqual(await page.evaluate(([c, D]) => [CHRecordatorios.para(c, c.movido + 14 * D), CHRecordatorios.para(c, c.movido + 15 * D).n], [c, D]), [null, 15]);
    assert.deepEqual(errores, []); await ctx.close();
    const b = await listo({ cot: vieja, hash: 'proyectos' }); await b.page.click('[data-rborrar]'); await b.page.click('[data-rno]'); await b.page.click('[data-rborrar]'); await b.page.click('[data-rsi]'); await espera(b.page, 800);
    assert.equal(await b.page.evaluate(() => location.hash), '#proyectos'); assert.equal(await b.page.$('.recs, .op-card'), null); assert.equal(await db(b.page, 'taller-cotizaciones/cotprueba'), null);
    assert.deepEqual(b.errores, []); await b.ctx.close();
  });
});
