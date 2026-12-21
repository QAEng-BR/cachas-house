/* Proyectos del taller: lista, crear y editar, módulos, entregar y tiempos (Nico vs equipo vs real). */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { entorno, abrir, entrar, texto, espera, db } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });
const nombres = page => page.$$eval('.pcard-name', e => e.map(x => x.textContent.trim()));

describe('Taller · proyectos', () => {
  it('solo muestra proyectos creados en el taller (no los viejos de seguimiento)', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    const lista = await nombres(page);
    assert.deepEqual(lista.sort(), ['Closets Crespo', 'Cocina Serena del Mar']);
    await page.click('#p-filter [data-f=entregados]'); await espera(page);
    assert.deepEqual(await nombres(page), ['Baño Bocagrande']);
    await ctx.close();
  });

  it('el jefe crea un proyecto con módulos, estimado, cliente y WhatsApp', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.click('#p-add'); await espera(page, 300);
    await page.fill('#np-name', 'Closet niños · Manga'); await page.fill('#np-mods', '5'); await page.fill('#np-dias', '4');
    await page.fill('#np-client', 'Laura Díaz'); await page.fill('#np-phone', '+57 315 444 5555');
    await page.click('#np-save'); await espera(page, 400);
    const code = (await page.evaluate(() => location.hash)).replace('#p-', '');
    assert.match(code, /^[A-Z]{3}-[A-Z2-9]{5}$/);
    assert.equal(await texto(page, '#d-name'), 'Closet niños · Manga');
    assert.match(await texto(page, '.av-top'), /0 de 5 hechos/);
    assert.deepEqual(await db(page, 'taller/avance/' + code + '/total'), 5);
    assert.equal(await db(page, 'taller/avance/' + code + '/diasNico'), 4);
    assert.equal(await db(page, 'cachas-projects/' + code + '/client'), 'Laura Díaz');
    assert.equal(await db(page, 'cachas-private/' + code + '/phone'), '+57 315 444 5555');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('no deja crear sin nombre ni con un WhatsApp incompleto', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.click('#p-add'); await espera(page, 300);
    await page.fill('#np-name', 'Prueba'); await page.fill('#np-phone', '123');
    await page.click('#np-save'); await espera(page);
    assert.match(await texto(page, '#np-err'), /Revisa el WhatsApp/);
    await ctx.close();
  });

  it('el equipo marca módulos hechos y al completar todos queda armado', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'wilmer');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    for (let i = 0; i < 3; i++) { await page.click('#av-plus'); await espera(page, 250); await page.click('#q-save'); await espera(page, 250); }
    assert.match(await texto(page, '.av-top'), /8 de 8 hechos/);
    assert.ok(await page.isDisabled('#av-plus'));
    assert.ok((await db(page, 'taller/avance/KTR-482/fin')) > 0, 'guarda la fecha de fin');
    assert.match(await texto(page, '#d-time'), /Armado en/);
    await page.click('#av-minus'); await espera(page, 200);
    assert.match(await texto(page, '.av-top'), /7 de 8 hechos/);
    assert.equal(await db(page, 'taller/avance/KTR-482/fin'), null, 'quitar uno reabre el armado');
    await ctx.close();
  });

  it('el jefe agrega módulos y edita el total (sin bajar de los ya hechos)', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'ale');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.click('#av-add'); await espera(page, 200);
    assert.match(await texto(page, '.av-top'), /5 de 9 hechos/);
    await page.click('#p-edit'); await espera(page, 300);
    await page.fill('#np-mods', '3'); await page.click('#np-save'); await espera(page);
    assert.match(await texto(page, '#np-err'), /no puede ser menor/);
    await page.fill('#np-mods', '10'); await page.click('#np-save'); await espera(page, 300);
    assert.match(await texto(page, '.av-top'), /5 de 10 hechos/);
    await ctx.close();
  });

  it('marcar entregado lo pasa a Entregados y se puede reabrir', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.click('[data-code="MNB-215"]'); await espera(page);
    await page.click('#d-entregar'); await espera(page, 300);
    assert.equal(await db(page, 'cachas-projects/MNB-215/status'), 6);
    assert.match(await texto(page, '#d-entregar'), /Entregado/);
    await page.click('#d-entregar'); await espera(page, 300);
    assert.equal(await db(page, 'cachas-projects/MNB-215/status'), 5);
    await ctx.close();
  });
});

/* quién terminó cada módulo se guarda en taller/modulos/term_{code} (nodo ya permitido por las reglas publicadas) */
const terminados = async (page, code) => Object.values((await db(page, 'taller/modulos/term_' + code)) || {}).map(t => ({ n: t.order, nombres: t.name, por: t.updatedBy, done: t.done }));

describe('Taller · quién terminó cada módulo', () => {
  const chips = page => page.$$eval('#q-list .q-chip', e => e.map(x => [x.textContent.replace('✓ ', '').trim(), x.classList.contains('on')]));

  it('pregunta quién lo terminó con opciones fijas (Tomás, Wilmer, Nicolás, Otro) y lo guarda', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'wilmer');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.click('#av-plus'); await espera(page, 300);
    assert.equal(await texto(page, '#q-title'), '¿Quién terminó el módulo 6 de 8?');
    assert.deepEqual(await chips(page), [['Tomás', false], ['Wilmer', true], ['Nicolás', false], ['Otro', false]], 'quien inició sesión ya viene marcado');
    assert.ok(await page.isHidden('#q-otro'));
    // cancelar no marca nada
    await page.click('#s-quien [data-close]'); await espera(page, 300);
    assert.equal(await db(page, 'taller/avance/KTR-482/hechos'), 5);
    // marcar también a Tomás y guardar
    await page.click('#av-plus'); await espera(page, 300);
    await page.click('#q-list [data-q="Tomás"]'); await espera(page);
    await page.click('#q-save'); await espera(page, 400);
    assert.equal(await db(page, 'taller/avance/KTR-482/hechos'), 6);
    const [t] = await terminados(page, 'KTR-482');
    assert.deepEqual([t.n, t.nombres, t.por, t.done], [6, 'Tomás y Wilmer', 'Wilmer', true]);
    assert.match(await texto(page, '.term'), /Quién terminó cada módulo\s*6 Tomás y Wilmer\s*\d+ de \w+ · [^·]+$/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('"Otro" pide el nombre; quien no está en la lista empieza sin nadie marcado y queda como quien registró', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'ale');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.click('#av-plus'); await espera(page, 300);
    assert.ok((await chips(page)).every(([, on]) => !on));
    assert.ok(await page.isDisabled('#q-save'), 'sin nadie marcado no se puede guardar');
    await page.click('#q-list [data-q="Otro"]'); await espera(page);
    assert.ok(await page.isVisible('#q-otro'));
    assert.ok(await page.isDisabled('#q-save'), 'Otro sin nombre no cuenta');
    await page.fill('#q-otro', '  Jhon   Pérez ');
    await page.click('#q-list [data-q="Nicolás"]');
    await page.click('#q-save'); await espera(page, 400);
    const [t] = await terminados(page, 'KTR-482');
    assert.deepEqual([t.nombres, t.por], ['Nicolás y Jhon Pérez', 'Ale']);
    assert.match(await texto(page, '.term-row'), /Nicolás y Jhon Pérez.* · registró Ale$/);
    await ctx.close();
  });

  it('quitar un módulo borra el registro de quién lo terminó', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    for (let i = 0; i < 2; i++) { await page.click('#av-plus'); await espera(page, 250); await page.click('#q-save'); await espera(page, 300); }
    assert.deepEqual((await terminados(page, 'KTR-482')).map(t => t.n).sort(), [6, 7]);
    assert.deepEqual(await page.$$eval('.term-n', e => e.map(x => x.textContent)), ['7', '6']);
    assert.doesNotMatch(await texto(page, '.term'), /registró/, 'Tomás se marcó a sí mismo');
    await page.click('#av-minus'); await espera(page, 400);
    assert.deepEqual((await terminados(page, 'KTR-482')).map(t => t.n), [6]);
    assert.deepEqual(await page.$$eval('.term-n', e => e.map(x => x.textContent)), ['6']);
    await ctx.close();
  });
});

describe('Taller · editar y eliminar proyectos', () => {
  it('el botón Editar está visible y centrado debajo del nombre (solo jefes)', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    assert.ok(await page.isVisible('#p-edit'));
    assert.equal(await texto(page, '#p-edit'), '✏️ Editar proyecto');
    const [b, h] = await Promise.all([page.locator('#p-edit').boundingBox(), page.locator('.phead').boundingBox()]);
    assert.ok(Math.abs((b.x + b.width / 2) - (h.x + h.width / 2)) < 3, 'centrado en la tarjeta del proyecto');
    assert.ok(b.height >= 44, 'fácil de tocar');
    await page.click('#p-edit'); await espera(page, 300);
    assert.equal(await page.inputValue('#np-name'), 'Cocina Serena del Mar');
    assert.ok(await page.isVisible('#np-del'), 'al editar sale Eliminar');
    await page.click('#s-proj [data-close]'); await espera(page, 300);
    await page.click('#p-back'); await page.click('#p-add'); await espera(page, 300);
    assert.ok(await page.isHidden('#np-del'), 'en un proyecto nuevo no sale Eliminar');
    await ctx.close();
    const c = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(c.page, 'wilmer');
    await c.page.click('[data-code="KTR-482"]'); await espera(c.page);
    assert.equal(await c.page.isVisible('#p-edit'), false, 'el equipo no lo ve');
    await c.ctx.close();
  });

  it('eliminar quita el proyecto del taller y borra avance, comentarios, costos, WhatsApp y marcas (el historial queda)', async () => {
    const s = conProyectos();
    s['taller-costos'] = { 'KTR-482': { valor: 5000000, abonos: { a1: { monto: 3000000, fecha: Date.now() } }, gastos: { g1: { monto: 1000000, cat: 'madera', fecha: Date.now() } } } };
    s.taller.movimientos = { m1: { itemId: 'x', tipo: 'salida', delta: -2, cantidad: 3, desc: 'Blanco RH', proyecto: 'KTR-482', authorName: 'Wilmer', createdAt: Date.now() } };
    s.taller.modulos = { 'term_KTR-482': { t1: { name: 'Wilmer', done: true, order: 5 } }, 'ok_KTR-482': { c1: { name: 'Ale', done: true } } };
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: s });
    const dialogos = [];
    page.removeAllListeners('dialog');
    page.on('dialog', d => { dialogos.push(d.message()); dialogos.length === 1 ? d.dismiss() : d.accept(); });
    await entrar(page, 'ale');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    await page.click('#p-edit'); await espera(page, 300);
    // 1º: cancelar no borra nada
    await page.click('#np-del'); await espera(page, 300);
    assert.match(dialogos[0], /Eliminar "Cocina Serena del Mar" \(KTR-482\)/);
    assert.match(dialogos[0], /1 abono y 1 gasto de Costos/);
    assert.ok(await db(page, 'cachas-projects/KTR-482'));
    // 2º: aceptar elimina todo
    await page.click('#np-del'); await espera(page, 400);
    for (const r of ['taller/avance/KTR-482', 'taller/comentarios/KTR-482', 'taller-costos/KTR-482', 'cachas-private/KTR-482', 'taller/modulos/term_KTR-482', 'taller/modulos/ok_KTR-482'])
      assert.equal(await db(page, r), null, r);
    assert.ok(await db(page, 'cachas-projects/KTR-482'), 'el seguimiento del cliente solo lo borra un admin (reglas publicadas)');
    assert.ok(await db(page, 'taller/movimientos/m1'), 'el historial del inventario se conserva');
    assert.equal(await page.evaluate(() => location.hash), '#proyectos');
    assert.match(await texto(page, '#toast'), /Proyecto eliminado/);
    assert.deepEqual(await nombres(page), ['Closets Crespo']);
    assert.ok(await db(page, 'cachas-projects/OLD-001'), 'los demás no se tocan');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('un admin con Google borra también el seguimiento del cliente', async () => {
    const google = { uid: 'g-admin', email: 'brahianrinconsanchez01@gmail.com', emailVerified: true, displayName: 'Brahian' };
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos(), google });
    await page.click('#login-google'); await espera(page, 500);
    await page.click('[data-code="MNB-215"]'); await espera(page);
    await page.click('#p-edit'); await espera(page, 300);
    await page.click('#np-del'); await espera(page, 400);
    assert.equal(await db(page, 'cachas-projects/MNB-215'), null);
    assert.equal(await db(page, 'taller/avance/MNB-215'), null);
    await ctx.close();
  });

  it('si otro jefe lo elimina mientras lo ves, avisa que ya no existe', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    await page.click('[data-code="MNB-215"]'); await espera(page);
    await page.evaluate(() => window.__mockDB.set('taller/avance/MNB-215', null));
    await espera(page, 300);
    assert.equal(await texto(page, '#d-name'), 'Este proyecto ya no existe');
    await ctx.close();
  });
});

describe('Taller · tiempos de armado', () => {
  it('el equipo pone su estimado al iniciar; el de Nico se le muestra después', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    await page.click('[data-code="MNB-215"]'); await espera(page);
    assert.doesNotMatch(await texto(page, '#d-time'), /Estimado de Nico/, 'no ve el de Nico antes');
    await page.fill('#t-eq', '6'); await page.click('#t-start'); await espera(page, 300);
    const t = await texto(page, '#d-time');
    assert.match(t, /Día 1 de armado/);
    assert.match(t, /Estimado de Nico\s*5 días\s*quedan 4/);
    assert.match(t, /Estimado del equipo[^\d]*6 días\s*quedan 5/);
    await ctx.close();
  });

  it('el estimado del equipo se puede editar después de puesto', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'wilmer');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    assert.match(await texto(page, '#d-time'), /Estimado del equipo ✏️ Editar\s*8 días/);
    await page.click('#t-eq-edit'); await espera(page);
    assert.equal(await page.inputValue('#t-eq2'), '8');
    await page.fill('#t-eq2', '0'); await page.click('#t-eq-save'); await espera(page);
    assert.match(await texto(page, '#toast'), /Escribe en cuántos días/);
    await page.fill('#t-eq2', '10'); await page.click('#t-eq-save'); await espera(page, 300);
    assert.equal(await db(page, 'taller/avance/KTR-482/diasEquipo'), 10);
    assert.ok(await page.isHidden('#t-eq2'));
    assert.match(await texto(page, '#d-time'), /Estimado del equipo ✏️ Editar\s*10 días/);
    assert.ok((await db(page, 'taller/avance/KTR-482/inicio')) > 0, 'no cambia el inicio');
    await ctx.close();
  });

  it('en un proyecto terminado solo un jefe puede corregir el estimado del equipo', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    await page.click('#p-filter [data-f=entregados]'); await espera(page);
    await page.click('[data-code="HGT-104"]'); await espera(page);
    assert.equal(await page.locator('#t-eq-edit').count(), 0);
    await ctx.close();
    const j = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(j.page, 'nicolas');
    await j.page.click('#p-filter [data-f=entregados]'); await espera(j.page);
    await j.page.click('[data-code="HGT-104"]'); await espera(j.page);
    assert.equal(await j.page.locator('#t-eq-edit').count(), 1);
    await j.ctx.close();
  });

  it('cuenta días hábiles de lunes a sábado y compara con los estimados', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.click('#p-filter [data-f=entregados]'); await espera(page);
    await page.click('[data-code="HGT-104"]'); await espera(page);
    const t = await texto(page, '#d-time');
    assert.match(t, /Armado en 6 días hábiles/);
    assert.match(t, /Estimado de Nico\s*5 días\s*\+1 día/);
    assert.match(t, /Estimado del equipo[^\d]*7 días\s*1 día antes/);
    await ctx.close();
  });

  it('las métricas comparan Nico, equipo y real en los proyectos terminados', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    const m = await texto(page, '.metrics');
    assert.match(m, /1 proyecto terminado/);
    assert.match(m, /Nico estimó\s*5\s*días promedio/);
    assert.match(m, /Equipo estimó\s*7\s*días promedio/);
    assert.match(m, /Real\s*6\s*días promedio/);
    await ctx.close();
  });
});
