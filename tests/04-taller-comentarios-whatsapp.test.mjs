/* Comentarios, avisos al equipo y mensajes de WhatsApp (al jefe, al grupo y al cliente por cambio de etapa). */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { entorno, abrir, entrar, texto, espera, db, dbPush } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });
const wa = href => { const u = new URL(href); return { tel: u.pathname.replace('/', ''), txt: u.searchParams.get('text') }; };

describe('Taller · comentarios y avisos', () => {
  it('un comentario de otra persona marca contador y aviso; al abrir el proyecto se limpia', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    assert.ok(await page.isHidden('.tab-badge'), 'sin comentarios nuevos al entrar');
    await dbPush(page, 'taller/comentarios/KTR-482', { text: 'Falta la manija', authorUid: 'u-tom', authorName: 'Tomás Sánchez', createdAt: Date.now() + 1000 });
    await espera(page, 400);
    assert.equal(await texto(page, '.tab-badge'), '1');
    assert.match(await texto(page, '#toast'), /Tomás · Cocina Serena del Mar: Falta la manija/);
    assert.match(await texto(page, '[data-code="KTR-482"] .pcard-note'), /^1 nuevo Tomás: Falta la manija/);
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.click('#p-back'); await espera(page);
    assert.ok(await page.isHidden('.tab-badge'));
    assert.doesNotMatch(await texto(page, '[data-code="KTR-482"] .pcard-note'), /nuevo/);
    await ctx.close();
  });

  it('mis propios comentarios no me generan aviso', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.fill('#d-cmt-input', 'Mañana llega el herraje'); await page.click('#d-cmt-form button'); await espera(page, 300);
    await page.click('#p-back'); await espera(page);
    assert.ok(await page.isHidden('.tab-badge'));
    await ctx.close();
  });

  it('cuando el equipo comenta puede avisar al jefe y al grupo por WhatsApp', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'wilmer');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.fill('#d-cmt-input', 'Se dañó una puerta'); await page.click('#d-cmt-form button'); await espera(page, 300);
    const links = await page.$$eval('#d-cmt-wa a', a => a.map(x => ({ t: x.textContent.trim(), h: x.href })));
    assert.equal(links.length, 2);
    assert.equal(links[0].t, 'Avisar a Nicolás por WhatsApp');
    const jefe = wa(links[0].h);
    assert.equal(jefe.tel, '573001111111');
    assert.match(jefe.txt, /Nuevo comentario en \*Cocina Serena del Mar\*/);
    assert.match(jefe.txt, /De: Wilmer/);
    assert.match(jefe.txt, /Se dañó una puerta/);
    assert.match(jefe.txt, /\/taller\/#p-KTR-482/);
    const grupo = wa(links[1].h);
    assert.equal(grupo.tel, '', 'al grupo: WhatsApp pide elegir el chat');
    assert.match(grupo.txt, /Se dañó una puerta/);
    await ctx.close();
  });

  it('un jefe que comenta solo ve el botón del grupo', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.fill('#d-cmt-input', 'Ok, lo reviso'); await page.click('#d-cmt-form button'); await espera(page, 300);
    assert.deepEqual(await page.$$eval('#d-cmt-wa a', a => a.map(x => x.textContent.trim())), ['Avisar al grupo por WhatsApp']);
    await ctx.close();
  });
});

describe('Taller · comentarios solucionados (Ok) y campo compacto', () => {
  it('el campo de comentario es de una línea con el botón al lado y crece al escribir', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    const [t, b] = await Promise.all([page.locator('#d-cmt-input').boundingBox(), page.locator('#d-cmt-form button').boundingBox()]);
    assert.ok(t.height <= 50, 'alto de una línea: ' + t.height);
    assert.ok(Math.abs(t.y + t.height - (b.y + b.height)) < 2 && b.x > t.x + t.width - 2, 'el botón queda al lado');
    await page.fill('#d-cmt-input', 'línea 1\nlínea 2\nlínea 3\nlínea 4'); await page.dispatchEvent('#d-cmt-input', 'input'); await espera(page);
    const t2 = await page.locator('#d-cmt-input').boundingBox();
    assert.ok(t2.height > t.height && t2.height <= 133, 'crece hasta un máximo: ' + t2.height);
    await page.click('#d-cmt-form button'); await espera(page, 300);
    assert.ok((await page.locator('#d-cmt-input').boundingBox()).height <= 50, 'vuelve a una línea después de publicar');
    await ctx.close();
  });

  it('Ok marca el comentario como solucionado (quién y cuándo) y se puede volver a pendiente', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    assert.equal(await texto(page, '#d-cmt-count'), '1 comentario · 1 pendiente');
    await page.click('[data-ok=c1]'); await espera(page, 300);
    const r = await db(page, 'taller/modulos/ok_KTR-482/c1');   // nodo ya permitido por las reglas publicadas
    assert.deepEqual([r.name, r.done, r.updatedBy, r.updatedAt > 0], ['Nicolás Rincón', true, 'Nicolás Rincón', true]);
    assert.equal(await texto(page, '#d-cmt-count'), '1 comentario · todo ok');
    assert.ok(await page.$eval('.cmt', e => e.classList.contains('resuelto')));
    assert.match(await texto(page, '.cmt-res'), /^✓ Solucionado por Nicolás · /);
    assert.equal(await texto(page, '[data-ok=c1]'), '✓ Ok');
    assert.equal(await db(page, 'taller/comentarios/KTR-482/c1/text'), 'Llegaron las bisagras.', 'el comentario no cambia');
    await page.click('[data-ok=c1]'); await espera(page, 300);
    assert.equal(await db(page, 'taller/modulos/ok_KTR-482/c1'), null);
    assert.equal(await texto(page, '#d-cmt-count'), '1 comentario · 1 pendiente');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('un constructor también puede dar Ok', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'wilmer');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.click('[data-ok=c1]'); await espera(page, 300);
    assert.equal(await db(page, 'taller/modulos/ok_KTR-482/c1/updatedBy'), 'Wilmer');
    await ctx.close();
  });

  it('cualquiera del equipo puede dar Ok y lo ven todos en vivo', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.evaluate(() => window.__mockDB.set('taller/modulos/ok_KTR-482/c1', { name: 'Wilmer', done: true, updatedBy: 'Wilmer', updatedAt: Date.now() }));
    await espera(page, 300);
    assert.match(await texto(page, '.cmt-res'), /Solucionado por Wilmer/);
    await ctx.close();
  });
});

describe('Taller · aviso al cliente por cambio de etapa', () => {
  it('al cambiar la etapa ofrece avisar al cliente con el mensaje listo (solo si el jefe quiere)', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    assert.equal(await texto(page, '#d-aviso-cliente'), '', 'no aparece sin cambiar la etapa');
    await page.selectOption('#d-stage-sel', '3'); await espera(page, 300);
    assert.equal(await db(page, 'cachas-projects/KTR-482/status'), 3);
    assert.match(await texto(page, '#d-aviso-cliente'), /Etapa cambiada a Control de calidad/);
    const m = wa(await page.getAttribute('#aviso-si', 'href'));
    assert.equal(m.tel, '573102223333');
    assert.match(m.txt, /^Hola Carolina/);
    assert.match(m.txt, /\*Etapa actual:\* Control de calidad/);
    assert.match(m.txt, /seguimiento\.html\?code=KTR-482/);
    await page.click('#aviso-no'); await espera(page);
    assert.equal(await texto(page, '#d-aviso-cliente'), '', '"No avisar" la cierra');
    await ctx.close();
  });

  it('al marcar entregado el mensaje lo dice; sin WhatsApp pide agregarlo', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.click('#d-entregar'); await espera(page, 300);
    assert.match(wa(await page.getAttribute('#aviso-si', 'href')).txt, /está entregado/);
    await page.click('#p-back'); await espera(page);
    await page.click('[data-code="MNB-215"]'); await espera(page);
    await page.selectOption('#d-stage-sel', '4'); await espera(page, 300);
    assert.match(await texto(page, '#d-aviso-cliente'), /agrega su número en Editar proyecto/);
    await page.click('#aviso-editar'); await espera(page, 300);
    assert.ok(await page.isVisible('#np-phone'));
    await ctx.close();
  });

  it('un constructor no puede cambiar la etapa ni avisar al cliente', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    assert.ok(!(await page.isVisible('#d-stage-sel')));
    assert.equal(await texto(page, '#d-aviso-cliente'), '');
    await ctx.close();
  });
});
