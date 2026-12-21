/* Materiales del proyecto: subir el Excel de cortes, recepción (llegaron N de M, agrupado), faltantes que se cubren
   con sobrantes, inventario del proyecto y pasar madera a sobrantes (con historial de dónde a dónde y quién). */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { entorno, abrir, entrar, texto, espera, db } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

const EXCEL = fileURLToPath(new URL('./fixtures/cortes-prueba.xlsx', import.meta.url));   // formato real, datos inventados
let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

/* lista ya guardada (como si un jefe hubiera subido el Excel) */
const conLista = (extra = {}) => {
  const s = conProyectos();
  s.taller.materiales = { 'KTR-482': { info: { archivo: 'cortes-prueba.xlsx', por: 'Nicolás Rincón', at: Date.now() },
    items: {
      m0000: { tipo: 'pieza', nombre: 'Taupe 15 mm', color: 'Taupe', marca: 'Pelikano', grosor: 15, largo: 600, ancho: 400, cantidad: 6, unidad: 'piezas', detalle: 'entrepaños · pisos', cantos: '1·1·0·0', orden: 0 },
      m0001: { tipo: 'pieza', nombre: 'Taupe 15 mm', color: 'Taupe', marca: 'Pelikano', grosor: 15, largo: 800, ancho: 450, cantidad: 1, unidad: 'piezas', detalle: 'PUERTA', orden: 1 },
      m0002: { tipo: 'herraje', nombre: 'Bisagras cierre lento', cantidad: 10, unidad: 'unidades', orden: 2 },
      m0003: { tipo: 'herraje', nombre: 'Canto taupe de 19', cantidad: 10, unidad: 'metros', orden: 3 },
    } } };
  Object.assign(s.taller, extra);
  return s;
};
async function alProyecto(page, usuario, code = 'KTR-482') {
  await entrar(page, usuario);
  await page.click(`[data-code="${code}"]`); await espera(page, 300);
}
const items = async (page, code = 'KTR-482') => (await db(page, `taller/materiales/${code}/items`)) || {};
const fila = id => `#d-mat [data-mid="${id}"]`;

describe('Materiales · subir el Excel de cortes (jefes)', () => {
  it('lee el Excel, agrupa piezas iguales, entiende grosor, marca, fondos y herrajes, y lo guarda', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await alProyecto(page, 'nicolas', 'MNB-215');
    assert.ok(await page.isVisible('#d-mat [data-msubir]'));
    await page.setInputFiles('#d-mat-file', EXCEL); await espera(page, 800);
    assert.ok(await page.$eval('#s-matprev', e => e.classList.contains('open')), 'vista previa');
    assert.equal(await texto(page, '#mp-sub'), '15 piezas de madera en 6 líneas (iguales agrupadas) y 4 herrajes y materiales.');
    assert.match(await texto(page, '#mp-body'), /sin cantidad; se contó 1/);
    await page.click('#mp-save'); await espera(page, 500);
    const it = Object.values(await items(page, 'MNB-215'));
    const linea = (n, l, a) => it.find(x => x.nombre === n && x.largo === l && x.ancho === a);
    assert.deepEqual([linea('Taupe 15 mm', 600, 400).cantidad, linea('Taupe 15 mm', 600, 400).detalle], [6, 'entrepaños · pisos'], '4 + 2 iguales en una línea');
    assert.equal(linea('Taupe 15 mm', 2000, 500).servicio, 'RANURADO DE 6MM A 15MM DEL BORDE');
    assert.deepEqual([linea('Capri', 700, 100).marca, linea('Capri', 700, 100).cantidad], ['Pelikano', 3]);
    assert.deepEqual([linea('Fresno Europeo 36 mm', 2200, 700).cantidad, linea('Fresno Europeo 36 mm', 2200, 700).sinCantidad], [1, true]);
    assert.equal(linea('Fondo Taupe 6 mm', 1200, 600).tipo, 'fondo');
    const h = it.filter(x => x.tipo === 'herraje').map(x => [x.nombre, x.medida || '', x.cantidad, x.unidad]);
    assert.deepEqual(h, [['Rieles cierre lento montaje bajo', '45cm', 4, 'unidades'], ['Bisagras cierre lento', '', 12, 'unidades'], ['canto taupe de 19', '', 10, 'metros'], ['tapa tornillos taupe', '', 1, 'unidades']]);
    assert.equal((await db(page, 'taller/materiales/MNB-215/info')).archivo, 'cortes-prueba.xlsx');
    assert.match(await texto(page, '#d-mat'), /0 de 10 completos/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('el equipo no ve el botón de subir; si no hay lista no ve la sección', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await alProyecto(page, 'wilmer', 'MNB-215');
    assert.ok(await page.isHidden('#d-mat-h'));
    assert.equal(await page.locator('#d-mat [data-msubir]').count(), 0);
    // y las reglas no lo dejarían subir una lista
    const r = await page.evaluate(async () => { try { await firebase.app('taller').database().ref('taller/materiales/MNB-215/items/x').set({ tipo: 'pieza', nombre: 'x', cantidad: 1 }); return 'ok'; } catch (e) { return e.code; } });
    assert.equal(r, 'PERMISSION_DENIED');
    await page.evaluate(() => { window.__mockDB_rechazos.length = 0; });
    await ctx.close();
  });

  it('subir otro Excel reemplaza la lista y conserva lo ya marcado de las líneas iguales', async () => {
    const s = conLista();
    s.taller.materiales['KTR-482'].items.m0000 = { ...s.taller.materiales['KTR-482'].items.m0000, recibido: 5, revisado: true, nota: 'una rota', por: 'Wilmer', at: Date.now() };
    const { page, ctx } = await abrir(env, '/taller/', { seed: s });
    await alProyecto(page, 'ale');
    await page.click('#d-mat [data-msubir]');
    await page.setInputFiles('#d-mat-file', EXCEL); await espera(page, 800);
    assert.match(await texto(page, '#mp-sub'), /lo ya marcado se conserva/);
    await page.click('#mp-save'); await espera(page, 500);
    const x = Object.values(await items(page)).find(i => i.nombre === 'Taupe 15 mm' && i.largo === 600);
    assert.deepEqual([x.recibido, x.revisado, x.nota], [5, true, 'una rota']);
    await ctx.close();
  });
});

describe('Materiales · recepción', () => {
  it('✓ marca que llegaron todas; ✕ pide cuántas llegaron (6 de 8) y un comentario opcional; se puede cambiar después', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conLista() });
    await alProyecto(page, 'wilmer');
    assert.match(await texto(page, `${fila('m0000')} .mat-info`), /^Taupe 15 mm\s*600 × 400 mm\s*entrepaños · pisos · cantos 1·1·0·0$/, 'agrupado: una línea con sus descripciones');
    assert.equal(await texto(page, `${fila('m0000')} [data-mok]`), '✓ Llegaron 6');
    await page.click(`${fila('m0001')} [data-mok]`); await espera(page, 300);
    let x = (await items(page)).m0001;
    assert.deepEqual([x.recibido, x.revisado, x.por], [1, true, 'Wilmer']);
    assert.match(await texto(page, fila('m0001')), /1\/1\s*llegaron\s*✓ Completo · Wilmer/);
    // faltan: 4 de 6 con comentario
    await page.click(`${fila('m0000')} [data-mfalta]`); await espera(page);
    for (let i = 0; i < 4; i++) await page.click('[data-mn="1"]');
    await page.click('[data-mn="-1"]'); await page.click('[data-mn="1"]');
    assert.equal(await texto(page, '#mat-n'), '4');
    await page.fill('#mat-nota', 'Faltan 2, llegan el lunes');
    await page.click('[data-mguardar]'); await espera(page, 300);
    x = (await items(page)).m0000;
    assert.deepEqual([x.recibido, x.revisado, x.nota], [4, true, 'Faltan 2, llegan el lunes']);
    assert.match(await texto(page, fila('m0000')), /4\/6\s*faltan 2\s*✕ Faltan 2 · Wilmer/);
    assert.match(await texto(page, `${fila('m0000')} .mat-nota`), /Faltan 2, llegan el lunes/);
    assert.match(await texto(page, '#d-mat .mat-res'), /^1 de 4 completos\s*✕ 1 faltante/);
    // segunda revisión: sí llegaron
    await page.click(`${fila('m0000')} [data-mcambiar]`); await espera(page);
    assert.equal(await texto(page, '#mat-n'), '4');
    await page.click('[data-mn="1"]'); await page.click('[data-mn="1"]'); await page.click('[data-mn="1"]');
    assert.equal(await texto(page, '#mat-n'), '6', 'no pasa de la cantidad pedida');
    await page.fill('#mat-nota', ''); await page.click('[data-mguardar]'); await espera(page, 300);
    assert.equal((await items(page)).m0000.recibido, 6);
    // herrajes: pestaña aparte, "llegaron 8 de 10"
    await page.click('#mat-tabs [data-mt=herraje]'); await espera(page);
    assert.match(await texto(page, fila('m0003')), /Canto taupe de 19\s*metros\s*10\s*metros/);
    await page.click(`${fila('m0002')} [data-mfalta]`);
    for (let i = 0; i < 8; i++) await page.click('[data-mn="1"]');
    await page.click('[data-mguardar]'); await espera(page, 300);
    assert.match(await texto(page, fila('m0002')), /8\/10\s*faltan 2/);
    // y todo queda en el registro de la lista
    const log = Object.values(await db(page, 'taller/materiales/KTR-482/log')).map(l => l.texto);
    assert.ok(log.some(t => /^Wilmer marcó Taupe 15 mm 600 × 400: llegaron 4 de 6 · Faltan 2, llegan el lunes$/.test(t)));
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('filtros (por revisar / faltan / llegaron) y marcar todo lo pendiente de una vez', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conLista() });
    await alProyecto(page, 'tomas');
    await page.click('#mat-filtro [data-mf=ok]'); await espera(page);
    assert.match(await texto(page, '#d-mat'), /Nada en este filtro/);
    await page.click('#mat-filtro [data-mf=pend]'); await espera(page);
    await page.click('[data-mtodo]'); await espera(page, 400);
    const it = await items(page);
    assert.deepEqual([it.m0000.recibido, it.m0001.recibido, it.m0002.revisado || false], [6, 1, false], 'solo la madera (la pestaña activa)');
    await page.click('#mat-filtro [data-mf=ok]'); await espera(page);
    assert.equal(await page.$$eval('#d-mat .mat.ok', e => e.length), 2);
    await ctx.close();
  });

  it('antes de "Material en el taller" se ve la lista pero no se marca', async () => {
    const s = conLista(); s['cachas-projects']['KTR-482'].status = 0;
    const { page, ctx } = await abrir(env, '/taller/', { seed: s });
    await alProyecto(page, 'wilmer');
    assert.match(await texto(page, '#d-mat .mat-note'), /se marca cuando el proyecto esté en "Material en el taller"/);
    assert.equal(await page.locator('#d-mat [data-mok]').count(), 0);
    await ctx.close();
  });
});

describe('Materiales · faltantes que se cubren con sobrantes', () => {
  const conSobrante = () => {
    const s = conLista({ inventario: {
      t1: { material: 'Melamina|02TA', marca: 'Pelikano', color: 'Taupe', tipo: 'rh', largo: 2440, ancho: 1830, grosor: 15, cantidad: 1 },
      t2: { material: 'Melamina|05TA', marca: 'Pelikano', color: 'Taupe', tipo: 'rh', largo: 500, ancho: 300, cantidad: 3 },     // no alcanza
      b1: { material: 'Melamina', marca: 'Primadera', color: 'Blanco', tipo: 'rh', largo: 2440, ancho: 1830, cantidad: 4 },     // otro color
    } });
    s.taller.materiales['KTR-482'].items.m0000 = { ...s.taller.materiales['KTR-482'].items.m0000, recibido: 4, revisado: true, nota: '', por: 'Wilmer', at: Date.now() };
    return s;
  };

  it('avisa en el proyecto qué tabla de sobrantes alcanza, con WhatsApp al jefe, y "Usar esta tabla" la saca para el proyecto', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conSobrante() });
    await alProyecto(page, 'wilmer');
    assert.match(await texto(page, '#d-mat .mat-alerta'), /1 faltante se puede cubrir con sobrantes del taller/);
    const sug = await texto(page, `${fila('m0000')} .mat-sug`);
    assert.match(sug, /En sobrantes: 02TA Taupe 2440 × 1830 mm · 15 mm de grosor alcanza \(sobra 1840 × 1430 mm\)/);
    const wa = new URL(await page.getAttribute(`${fila('m0000')} .mat-sug a`, 'href'));
    assert.equal(wa.pathname, '/573001111111');
    assert.match(wa.searchParams.get('text'), /Falta material en \*Cocina Serena del Mar\*\n2 piezas Taupe 15 mm · 600 × 400 mm\n\n✅ En sobrantes hay Taupe 02TA de 2440 × 1830 mm/);
    await page.click(`${fila('m0000')} [data-musar]`); await espera(page, 500);
    assert.equal(await db(page, 'taller/inventario/t1'), null, 'salió de sobrantes (llegó a 0 y hay otra Taupe: se borra)');
    const m = Object.values(await db(page, 'taller/movimientos')).find(v => v.itemId === 't1');
    assert.deepEqual([m.tipo, m.delta, m.proyecto], ['salida', -1, 'KTR-482']);
    assert.match(m.nota, /Para faltante: Taupe 15 mm 600 × 400/);
    const x = (await items(page)).m0000;
    assert.deepEqual([x.deSobrantes, x.usoSobrante], [2, '02TA']);
    assert.match(await texto(page, fila('m0000')), /6\/6\s*llegaron\s*✓ Completo · Wilmer · .* · 2 cubiertas con sobrantes \(02TA\)/);
    assert.equal(await page.locator('#d-mat .mat-alerta').count(), 0);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('sin una tabla del mismo color que alcance, no sugiere nada', async () => {
    const s = conSobrante(); delete s.taller.inventario.t1;
    const { page, ctx } = await abrir(env, '/taller/', { seed: s });
    await alProyecto(page, 'wilmer');
    assert.equal(await page.locator('#d-mat .mat-sug').count(), 0);
    await ctx.close();
  });
});

describe('Materiales · inventario del proyecto y pasar a sobrantes', () => {
  const conRecibido = () => {
    const s = conLista({ inventario: { o1: { material: 'Melamina|01TA', marca: 'Pelikano', color: 'Taupe', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 1 } } });
    const it = s.taller.materiales['KTR-482'].items;
    it.m0000 = { ...it.m0000, recibido: 6, revisado: true, por: 'Wilmer', at: Date.now() };
    it.m0002 = { ...it.m0002, recibido: 10, revisado: true, por: 'Wilmer', at: Date.now() };
    return s;
  };

  it('lo recibido es el inventario del proyecto (aparte del de sobrantes), con buscador por color o medida', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conRecibido() });
    await alProyecto(page, 'wilmer');
    await page.click('#mat-vista [data-mv=inventario]'); await espera(page);
    const filas = () => page.$$eval('#d-mat .pinv .item-name', e => e.map(x => x.textContent.trim()));
    assert.deepEqual(await filas(), ['Taupe 15 mm · 600 × 400 mm', 'Bisagras cierre lento'], 'solo lo que llegó');
    await page.fill('#mat-busca', '590x390'); await espera(page);
    assert.deepEqual(await filas(), ['Taupe 15 mm · 600 × 400 mm']);
    await page.fill('#mat-busca', 'bisagra'); await espera(page);
    assert.deepEqual(await filas(), ['Bisagras cierre lento']);
    // no se mezcla con el inventario de sobrantes
    await page.click('.tabbar [data-tab=inventario]'); await espera(page);
    assert.equal(await texto(page, '#i-total'), '1');
    await ctx.close();
  });

  it('"→ Sobrantes" pasa madera con IDs consecutivos y queda en el historial de dónde a dónde y quién', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conRecibido() });
    await alProyecto(page, 'tomas');
    await page.click('#mat-vista [data-mv=inventario]'); await espera(page);
    assert.equal(await page.locator('#d-mat .pinv [data-masob]').count(), 1, 'solo la madera se pasa a sobrantes');
    await page.click('#d-mat [data-masob="m0000"]'); await espera(page, 300);
    assert.match(await texto(page, '#as-sub'), /Taupe 15 mm · 600 × 400 mm · hay 6 en el proyecto/);
    assert.equal(await page.inputValue('#as-tid'), '02TA', 'siguiente ID libre del color');
    await page.click('#as-plus'); await espera(page);
    assert.match(await texto(page, '#as-tid-hint'), /Cada tabla con su ID: 02TA y las siguientes libres/);
    await page.fill('#as-nota', 'sobraron');
    await page.click('#as-save'); await espera(page, 600);
    const nuevas = Object.values(await db(page, 'taller/inventario')).filter(v => v.largo === 600).map(v => [v.material, v.cantidad, v.grosor]).sort();
    assert.deepEqual(nuevas, [['Melamina|02TA', 1, 15], ['Melamina|03TA', 1, 15]]);
    assert.equal((await items(page)).m0000.aSobrantes, 2);
    const tras = Object.values(await db(page, 'taller/movimientos')).filter(v => v.tipo === 'traslado');
    assert.equal(tras.length, 2);
    assert.deepEqual([tras[0].origen, tras[0].destino, tras[0].authorName, tras[0].nota], ['Proyecto Cocina Serena del Mar', 'Sobrantes del taller', 'Tomás Sánchez', 'sobraron']);
    assert.match(await texto(page, '#d-mat .pinv .item-dim'), /^4 piezas en el proyecto · 2 pasadas a sobrantes/);
    await page.click('.tabbar [data-tab=inventario]'); await page.click('#i-view [data-v=historial]'); await espera(page);
    assert.match(await texto(page, '#h-list .mv'), /👤 Tomás Sánchez pasó 1 tabla de Proyecto Cocina Serena del Mar → Sobrantes del taller Taupe RH · Pelikano · 600 × 400 mm · 15 mm de grosor · ID 0[23]TA Traslado/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('sin ID pasan juntas; no deja pasar más de las que hay', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conRecibido() });
    await alProyecto(page, 'wilmer');
    await page.click('#mat-vista [data-mv=inventario]'); await espera(page);
    await page.click('#d-mat [data-masob="m0000"]'); await espera(page, 300);
    await page.fill('#as-qty', '9'); await page.click('#as-save'); await espera(page, 300);
    assert.equal(await texto(page, '#as-err'), 'La cantidad va de 1 a 6.');
    await page.fill('#as-qty', '3'); await page.fill('#as-tid', ''); await page.click('#as-save'); await espera(page, 500);
    assert.ok(Object.values(await db(page, 'taller/inventario')).some(v => v.largo === 600 && v.material === 'Melamina' && v.cantidad === 3));
    await ctx.close();
  });
});
