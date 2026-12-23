/* Inventario de melamina RH (agrupado por color) e historial de movimientos. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { entorno, abrir, entrar, texto, espera, db, CEL } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

const DIA = 864e5;
const conInventario = () => {
  const s = conProyectos();
  s.taller.inventario = {
    n1: { material: 'Melamina', marca: 'Pelikano', color: 'Nogal Europeo', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 3 },
    n2: { material: 'Melamina', marca: 'Pelikano', color: 'Nogal Europeo', tipo: 'rh', largo: 2440, ancho: 1830, cantidad: 2 },
    b1: { material: 'Melamina', marca: 'Primadera', color: 'Blanco', tipo: 'rh', largo: 2440, ancho: 1830, cantidad: 14 },
    a1: { material: 'Melamina', marca: 'Pelikano', color: 'Ámbar', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 0 },
  };
  s.taller.movimientos = {
    m1: { itemId: 'b1', tipo: 'entrada', delta: 6, cantidad: 14, desc: 'Blanco RH · Primadera · 2440 × 1830 mm', nota: 'Compra', proyecto: '', authorUid: 'u-nico', authorName: 'Nicolás Rincón', createdAt: Date.now() - DIA },
  };
  return s;
};
async function alInventario(page, usuario = 'wilmer') {
  await entrar(page, usuario);
  await page.click('.tabbar [data-tab=inventario]'); await espera(page, 300);
}
const grupo = color => `.cg-head:has-text("${color}")`;
const medidas = page => page.$$eval('.cgroup.open .item.sub', e => e.map(x => x.querySelector('.item-name').textContent.trim() + ' = ' + x.querySelector('.qty').textContent.trim()));
const movsDe = async (page, itemId) => Object.values((await db(page, 'taller/movimientos')) || {}).filter(m => m.itemId === itemId);

describe('Taller · inventario', () => {
  it('muestra totales y agrupa por color; al tocar un color salen todas sus tablas', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    assert.equal(await texto(page, '#i-total'), '19');
    assert.equal(await texto(page, '#i-refs'), '3');
    assert.equal(await texto(page, '#i-low'), '1', 'Nogal 1830 (2); Ámbar en 0 ya no cuenta');
    assert.deepEqual(await page.$$eval('.cg-head .item-name', e => e.map(x => x.textContent)), ['Ámbar', 'Blanco', 'Nogal Europeo']);
    assert.equal(await page.$$eval('.cgroup.open', e => e.length), 0, 'cerrados al entrar');
    await page.click(grupo('Nogal Europeo')); await espera(page);
    assert.deepEqual(await medidas(page), ['2440 × 2150 mm = 3', '2440 × 1830 mm = 2']);
    assert.match(await texto(page, '.cgroup.open .cg-tot'), /^5/);
    await page.click(grupo('Nogal Europeo')); await espera(page);
    assert.equal(await page.$$eval('.cgroup.open', e => e.length), 0, 'se vuelve a cerrar');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('la búsqueda filtra y si queda un solo color lo abre', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.fill('#i-search', 'nogal'); await espera(page);
    assert.equal(await page.$$eval('.cgroup', e => e.length), 1);
    assert.equal((await medidas(page)).length, 2);
    await page.fill('#i-search', 'xyz'); await espera(page);
    assert.match(await texto(page, '#i-list'), /Ningún color coincide/);
    await ctx.close();
  });

  it('sacar tablas para un proyecto descuenta y queda en el historial', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click(grupo('Nogal Europeo')); await espera(page);
    await page.click('[data-q=out][data-id=n1]'); await espera(page, 300);
    assert.match(await texto(page, '#m-sub'), /hay 3 tablas/);
    await page.click('#m-plus'); await page.selectOption('#m-proj', 'KTR-482'); await page.fill('#m-note', 'Torre de horno');
    await page.click('#m-save'); await espera(page, 300);
    assert.equal(await db(page, 'taller/inventario/n1/cantidad'), 1);
    assert.equal(await texto(page, '#i-total'), '17');
    const [m] = await movsDe(page, 'n1');
    assert.deepEqual([m.tipo, m.delta, m.cantidad, m.proyecto, m.nota, m.authorName], ['salida', -2, 1, 'KTR-482', 'Torre de horno', 'Wilmer']);
    await page.click('#i-view [data-v=historial]'); await espera(page);
    const primero = await texto(page, '#h-list .mv');
    assert.match(primero, /^−2 👤 Wilmer sacó 2 tablas para Cocina Serena del Mar Nogal Europeo RH · Pelikano · 2440 × 2150 mm Salida · /);
    assert.match(primero, / · quedan 1 Torre de horno$/);
    await ctx.close();
  });

  it('no deja sacar más tablas de las que hay', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click(grupo('Nogal Europeo')); await espera(page);
    await page.click('[data-q=out][data-id=n2]'); await espera(page, 300);
    await page.fill('#m-qty', '5'); await page.click('#m-save'); await espera(page, 300);
    assert.match(await texto(page, '#toast'), /Solo hay 2 tablas/);
    assert.equal(await db(page, 'taller/inventario/n2/cantidad'), 2);
    assert.equal((await movsDe(page, 'n2')).length, 0);
    await ctx.close();
  });

  it('entrar tablas suma (modo + Entrar)', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page, 'tomas');
    await page.click(grupo('Nogal Europeo')); await espera(page);
    await page.click('[data-q=in][data-id=n2]'); await espera(page, 300);
    assert.ok(await page.isHidden('#m-proj-f'), 'al entrar no se pide proyecto');
    await page.fill('#m-qty', '4'); await page.click('#m-save'); await espera(page, 300);
    assert.equal(await db(page, 'taller/inventario/n2/cantidad'), 6);
    assert.equal(await texto(page, '#i-low'), '0');
    await ctx.close();
  });

  it('una tabla nueva igual a otra existente se suma; una medida distinta se crea aparte', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click('#i-add'); await espera(page, 300);
    await page.selectOption('#it-color', 'Primadera|Blanco');
    assert.equal(await page.inputValue('#it-tid'), '01BL', 'el ID siguiente ya viene puesto');
    await page.fill('#it-tid', '');   // sin ID: es la misma tabla que la que ya hay sin ID
    await page.fill('#it-alto', '2440'); await page.fill('#it-ancho', '1830'); await page.fill('#it-qty', '4');
    await page.click('#it-save'); await espera(page, 300);
    assert.match(await texto(page, '#toast'), /Ya existía: se sumaron 4 a Blanco/);
    assert.equal(await db(page, 'taller/inventario/b1/cantidad'), 18);
    assert.equal(Object.keys(await db(page, 'taller/inventario')).length, 4);
    // otra medida desde el mismo color
    await page.click(grupo('Nogal Europeo')); await espera(page);
    await page.click('.cgroup.open [data-addcolor]'); await espera(page, 300);
    assert.equal(await page.inputValue('#it-color'), 'Pelikano|Nogal Europeo', 'viene con el color puesto');
    await page.fill('#it-alto', '2800'); await page.fill('#it-ancho', '2070'); await page.fill('#it-qty', '1');
    await page.click('#it-save'); await espera(page, 300);
    assert.deepEqual(await medidas(page), ['01NE 2800 × 2070 mm = 1', '2440 × 2150 mm = 3', '2440 × 1830 mm = 2'], 'la nueva lleva su ID y va primero');
    assert.equal(await texto(page, '#i-total'), '24');
    await ctx.close();
  });

  it('valida el formulario y permite un color fuera del catálogo', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click('#i-add'); await espera(page, 300);
    await page.click('#it-save'); await espera(page);
    assert.equal(await page.$eval('#it-alto', e => e.validity.valid), false, 'alto vacío no pasa');
    await page.fill('#it-alto', '2440'); await page.fill('#it-ancho', '1830');
    await page.click('#it-save'); await espera(page);
    assert.equal(await texto(page, '#it-err'), 'Elige el color.');
    await page.selectOption('#it-color', 'otro'); await page.click('#it-save'); await espera(page);
    assert.equal(await texto(page, '#it-err'), 'Escribe el color.');
    await page.fill('#it-color-other', 'Gris Grafito'); await page.fill('#it-ancho', '0'); await page.click('#it-save'); await espera(page);
    assert.equal(await page.$eval('#it-ancho', e => e.validity.valid), false, 'ancho 0 no pasa');
    await page.fill('#it-ancho', '1830'); await page.fill('#it-qty', '0'); await page.click('#it-save'); await espera(page);
    assert.equal(await page.$eval('#it-qty', e => e.validity.valid), false, 'cantidad 0 no pasa en tabla nueva');
    assert.equal(Object.keys(await db(page, 'taller/inventario')).length, 4, 'no se guardó nada');
    await page.fill('#it-qty', '2'); await page.click('#it-save'); await espera(page, 300);
    assert.equal(await texto(page, '#i-refs'), '4');
    await ctx.close();
  });

  it('corregir la cantidad deja un ajuste en el historial; eliminar la tabla también', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click(grupo('Blanco')); await espera(page);
    await page.click('[data-open=b1]'); await espera(page, 300);
    await page.click('#m-edit'); await espera(page, 300);
    assert.equal(await page.inputValue('#it-qty'), '14');
    await page.fill('#it-qty', '10'); await page.fill('#it-note', 'Conteo físico');
    await page.click('#it-save'); await espera(page, 300);
    assert.equal(await db(page, 'taller/inventario/b1/cantidad'), 10);
    const aj = (await movsDe(page, 'b1')).find(m => m.tipo === 'ajuste');
    assert.deepEqual([aj.delta, aj.cantidad, aj.nota], [-4, 10, 'Conteo físico']);
    // eliminar
    await page.click('[data-open=b1]'); await espera(page, 300);
    await page.click('#m-edit'); await espera(page, 300);
    await page.click('#it-del'); await espera(page, 300);
    assert.equal(await db(page, 'taller/inventario/b1'), null);
    assert.ok((await movsDe(page, 'b1')).some(m => m.tipo === 'borrado' && m.delta === -10));
    assert.equal(await texto(page, '#i-refs'), '2');
    await ctx.close();
  });
});

describe('Taller · tablas en 0 salen del inventario', () => {
  it('al sacar todas las de una medida, esa tabla se borra (el color sigue con sus otras medidas)', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click(grupo('Nogal Europeo')); await espera(page);
    await page.click('[data-q=out][data-id=n2]'); await espera(page, 300);
    await page.fill('#m-qty', '2'); await page.selectOption('#m-proj', 'KTR-482'); await page.click('#m-save'); await espera(page, 400);
    assert.equal(await db(page, 'taller/inventario/n2'), null, 'se borró de la base');
    assert.deepEqual(await medidas(page), ['2440 × 2150 mm = 3'], 'ya no aparece');
    const [m] = await movsDe(page, 'n2');
    assert.deepEqual([m.tipo, m.delta, m.cantidad, m.proyecto], ['salida', -2, 0, 'KTR-482']);
    assert.match(m.nota, /Se acabó: salió del inventario/);
    assert.match(m.desc, /^Nogal Europeo RH · Pelikano · 2440 × 1830 mm/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('si era la última tabla del color, el color se queda como "agotado" sin mostrar la tabla en 0', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click(grupo('Blanco')); await espera(page);
    await page.click('[data-q=out][data-id=b1]'); await espera(page, 300);
    await page.fill('#m-qty', '14'); await page.click('#m-save'); await espera(page, 400);
    assert.equal(await db(page, 'taller/inventario/b1/cantidad'), 0, 'queda guardada en 0 para que el color siga');
    assert.match(await texto(page, '.cg-head:has-text("Blanco")'), /Primadera · agotado\s*0\s*tablas/);
    await page.click(grupo('Blanco')); await espera(page);
    assert.deepEqual(await medidas(page), [], 'la tabla en 0 no se ve');
    // se vuelve a llenar desde "+ Otra medida": la misma medida se suma a la guardada
    await page.click('.cgroup.open [data-addcolor]'); await espera(page, 300);
    await page.fill('#it-alto', '2440'); await page.fill('#it-ancho', '1830'); await page.fill('#it-qty', '5'); await page.fill('#it-tid', '');
    await page.click('#it-save'); await espera(page, 400);
    assert.equal(await db(page, 'taller/inventario/b1/cantidad'), 5);
    await ctx.close();
  });

  it('corregir la cantidad a 0 también la saca; las de 0 no cuentan ni salen en el Excel', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click(grupo('Nogal Europeo')); await espera(page);
    await page.click('[data-open=n1]'); await espera(page, 300);
    await page.click('#m-edit'); await espera(page, 300);
    await page.fill('#it-qty', '0'); await page.click('#it-save'); await espera(page, 400);
    assert.equal(await db(page, 'taller/inventario/n1'), null);
    assert.equal(await texto(page, '#i-total'), '16');
    assert.equal(await texto(page, '.cg-head:has-text("Ámbar") .cg-tot'), '0tablas', 'Ámbar sigue, agotado');
    await ctx.close();
  });
});

describe('Taller · ID de cada tabla (número + 2 letras del color)', () => {
  const nueva = async (page, { q, alto = '2440', ancho = '2150', tid, qty = '1' }) => {
    await page.click('#i-add'); await espera(page, 300);
    await page.fill('#it-color-q', q); await page.fill('#it-alto', alto); await page.fill('#it-ancho', ancho);
    if (tid !== undefined) await page.fill('#it-tid', tid);
    await page.fill('#it-qty', qty); await espera(page, 100);
  };
  const conTaupe = () => { const s = conInventario(); s.taller.inventario.t1 = { material: 'Melamina|01TA', marca: 'Pelikano', color: 'Taupe', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 4 }; return s; };

  it('"02TAUPE" queda 02TA y "2" se completa a 02TA; se ve en el recuadro verde', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conTaupe() });
    await alInventario(page);
    await nueva(page, { q: 'taupe', alto: '2440', ancho: '1830', tid: '02taupe', qty: '2' });
    assert.equal(await texto(page, '#it-tid-hint'), 'Quedará: 02TA');
    await page.click('#it-save'); await espera(page, 400);
    let [id, it] = Object.entries(await db(page, 'taller/inventario')).find(([, x]) => x.material === 'Melamina|02TA');
    assert.ok(id, 'guardado como 02TA');
    assert.equal(await page.locator(`[data-open="${id}"] .tid`).textContent(), '02TA');
    assert.equal(await page.locator(`[data-open="${id}"] .tid`).evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(227, 243, 232)', 'recuadro verde');
    await nueva(page, { q: 'taupe', alto: '2800', ancho: '2070', tid: '3' });
    assert.equal(await texto(page, '#it-tid-hint'), 'Quedará: 03TA');
    await page.click('#it-save'); await espera(page, 400);
    assert.ok(Object.values(await db(page, 'taller/inventario')).some(x => x.material === 'Melamina|03TA' && x.largo === 2800));
    assert.match((await movsDe(page, id))[0].desc, /· ID 02TA$/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('las letras salen del color: Fresno Europeo → FE, Blanco → BL; sugiere el siguiente libre', async () => {
    const s = conTaupe();
    s.taller.inventario.f1 = { material: 'Melamina|01FE', marca: 'Pelikano', color: 'Fresno Europeo', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 4 };
    s.taller.inventario.f2 = { material: 'Melamina|02FE', marca: 'Pelikano', color: 'Fresno Europeo', tipo: 'rh', largo: 2440, ancho: 1830, cantidad: 2 };
    const { page, ctx } = await abrir(env, '/taller/', { seed: s });
    await alInventario(page);
    await page.click('#i-add'); await espera(page, 300);
    assert.match(await texto(page, '#it-tid-hint'), /Elige el color primero/);
    await page.fill('#it-color-q', 'fresno'); await espera(page);
    assert.equal(await page.getAttribute('#it-tid', 'placeholder'), 'Ej. 03FE', 'ya existen 01FE y 02FE');
    assert.equal(await page.inputValue('#it-tid'), '03FE', 'ya queda puesto');
    assert.equal(await texto(page, '#it-tid-hint'), 'Siguiente libre: 03FE (puedes cambiarlo o borrarlo)');
    await page.fill('#it-color-q', 'blanco'); await page.selectOption('#it-color', 'Primadera|Blanco'); await espera(page);
    assert.equal(await page.getAttribute('#it-tid', 'placeholder'), 'Ej. 01BL');
    await page.fill('#it-color-q', 'nogal'); await espera(page);
    await page.click('#it-tid'); await page.locator('#it-tid').pressSequentially('07 ne'); await espera(page);   // al tocarlo se selecciona el ID automático
    assert.equal(await page.inputValue('#it-tid'), '07NE', 'en mayúsculas y sin espacios');
    assert.equal(await texto(page, '#it-tid-hint'), 'Quedará: 07NE');
    await ctx.close();
  });

  it('cada color tiene sus propias letras: Capri CA, Cartagena CTG, Cannolo CN (ningún color repite)', async () => {
    const s = conInventario();
    s.taller.inventario.c1 = { material: 'Melamina|01CA', marca: 'Pelikano', color: 'Capri', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 2 };
    s.taller.inventario.p1 = { material: 'Melamina', marca: '', color: 'Caoba', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 1 };
    const { page, ctx } = await abrir(env, '/taller/', { seed: s });
    await alInventario(page);
    await page.click('#i-add'); await espera(page, 300);
    const codigo = async q => { await page.fill('#it-color-q', q); await espera(page, 80); return (await page.getAttribute('#it-tid', 'placeholder')).replace('Ej. ', ''); };
    assert.equal(await codigo('capri'), '02CA', 'Capri ya tiene 01CA');
    assert.equal(await codigo('cartagena'), '01CTG', 'Cartagena va con 3 letras');
    assert.equal(await codigo('cannolo'), '01CN');
    assert.equal(await codigo('galapagos'), '01GL');
    assert.equal(await codigo('mamba'), '01MB');
    assert.equal(await codigo('nautico'), '01NU');
    // todos los colores del catálogo: letras distintas
    const todos = await page.$$eval('#it-color option', o => o.filter(x => x.value.includes('|')).map(x => x.value));
    const codigos = [];
    for (const v of todos) { await page.selectOption('#it-color', v); await espera(page, 20); codigos.push((await page.getAttribute('#it-tid', 'placeholder')).replace(/^Ej\. \d+/, '')); }
    assert.equal(new Set(codigos).size, todos.length, 'ningún color comparte letras: ' + codigos.join(' '));
    // un color escrito a mano tampoco usa letras de otro color
    await page.selectOption('#it-color', 'otro'); await page.fill('#it-color-other', 'Caoba'); await espera(page, 80);
    const propio = (await page.getAttribute('#it-tid', 'placeholder')).replace(/^Ej\. \d+/, '');
    assert.ok(!codigos.includes(propio), 'Caoba → ' + propio + ' no choca con el catálogo');
    // y no deja usar 01CA en Cartagena: queda 01CTG
    await page.fill('#it-color-q', 'cartagena'); await page.fill('#it-alto', '2440'); await page.fill('#it-ancho', '2150'); await page.fill('#it-tid', '01ca');
    assert.equal(await texto(page, '#it-tid-hint'), 'Quedará: 01CTG');
    await page.click('#it-save'); await espera(page, 400);
    assert.ok(Object.values(await db(page, 'taller/inventario')).some(x => x.color === 'Cartagena' && x.material === 'Melamina|01CTG'));
    await ctx.close();
  });

  it('no deja IDs repetidos ni IDs sin número', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conTaupe() });
    await alInventario(page);
    await nueva(page, { q: 'taupe', ancho: '1830', tid: '01' });
    await page.click('#it-save'); await espera(page, 300);
    assert.match(await texto(page, '#it-err'), /El ID 01TA ya lo tiene otra tabla: Taupe · 2440 × 2150 mm\. Usa otro número \(ej\. 02TA\)/);
    await page.fill('#it-tid', 'TAUPE'); await page.click('#it-save'); await espera(page, 300);
    assert.match(await texto(page, '#it-err'), /El ID lleva el número de la tabla/);
    await page.fill('#it-tid', ''); await page.click('#it-save'); await espera(page, 300);
    assert.ok(Object.values(await db(page, 'taller/inventario')).some(x => x.color === 'Taupe' && x.ancho === 1830 && x.material === 'Melamina'), 'sin ID sí se puede (es opcional)');
    // editar: tampoco deja ponerle el ID de otra
    const id = Object.entries(await db(page, 'taller/inventario')).find(([, x]) => x.color === 'Taupe' && x.ancho === 1830)[0];
    await page.click(`[data-open="${id}"]`); await espera(page, 300); await page.click('#m-edit'); await espera(page, 300);
    await page.fill('#it-tid', '1'); await page.click('#it-save'); await espera(page, 300);
    assert.match(await texto(page, '#it-err'), /El ID 01TA ya lo tiene otra tabla/);
    await page.fill('#it-tid', '2'); await page.click('#it-save'); await espera(page, 300);
    assert.equal(await db(page, `taller/inventario/${id}/material`), 'Melamina|02TA');
    await ctx.close();
  });

  it('misma medida y mismo ID se suma; se puede buscar por ID', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conTaupe() });
    await alInventario(page);
    await nueva(page, { q: 'taupe', tid: '01', qty: '3' });
    await page.click('#it-save'); await espera(page, 400);
    assert.equal(await db(page, 'taller/inventario/t1/cantidad'), 7);
    await page.fill('#i-search', '01ta'); await espera(page);
    assert.deepEqual(await page.$$eval('.cg-head .item-name', e => e.map(x => x.textContent)), ['Taupe']);
    await ctx.close();
  });

  it('al abrir un jefe, los IDs viejos con otro formato o repetidos se corrigen y queda en el historial', async () => {
    const s = conInventario();
    Object.assign(s.taller.inventario, {
      t1: { material: 'Melamina|02TAUPE', marca: 'Pelikano', color: 'Taupe', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 4 },
      t2: { material: 'Melamina|T-7', marca: 'Pelikano', color: 'Taupe', tipo: 'rh', largo: 2440, ancho: 1830, cantidad: 1 },
      t3: { material: 'Melamina|TA', marca: 'Pelikano', color: 'Taupe', tipo: 'rh', largo: 2800, ancho: 2070, cantidad: 1 },
      f1: { material: 'Melamina|01FE', marca: 'Pelikano', color: 'Fresno Europeo', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 2 },
      f2: { material: 'Melamina|01FE', marca: 'Pelikano', color: 'Fresno Europeo', tipo: 'rh', largo: 2440, ancho: 1830, cantidad: 2 },
      x1: { material: 'Melamina|01FE', marca: 'Primadera', color: 'Blanco', tipo: 'rh', largo: 2440, ancho: 1830, cantidad: 3 },
      ok: { material: 'Melamina|05NE', marca: 'Pelikano', color: 'Nogal Europeo', tipo: 'rh', largo: 600, ancho: 400, cantidad: 1 },
      ca: { material: 'Melamina|03CA', marca: 'Pelikano', color: 'Cartagena', tipo: 'rh', largo: 600, ancho: 400, cantidad: 1 },
    });
    // un constructor no las toca
    const c = await abrir(env, '/taller/', { seed: s });
    await entrar(c.page, 'wilmer'); await espera(c.page, 600);
    assert.equal(await db(c.page, 'taller/inventario/t1/material'), 'Melamina|02TAUPE');
    await c.ctx.close();
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: s });
    await entrar(page, 'nicolas'); await espera(page, 800);
    const mat = async k => (await db(page, `taller/inventario/${k}/material`)).split('|')[1];
    assert.equal(await mat('t1'), '02TA', '02TAUPE → 02TA');
    assert.equal(await mat('t2'), '07TA', 'T-7 → 07TA');
    assert.equal(await mat('t3'), '01TA', 'TA sin número → el primero libre');
    assert.equal(await mat('f1'), '01FE', 'el primero se queda');
    assert.equal(await mat('f2'), '02FE', 'repetido → siguiente libre');
    assert.equal(await mat('x1'), '01BL', '01FE en un Blanco → letras de su color');
    assert.equal(await mat('ok'), '05NE', 'los que ya están bien no cambian');
    assert.equal(await mat('ca'), '03CTG', 'Cartagena con letras de Capri → CTG');
    const notas = Object.values(await db(page, 'taller/movimientos')).filter(m => /ID corregido/.test(m.nota || '')).map(m => m.nota).sort();
    assert.deepEqual(notas, ['ID corregido: 01FE → 01BL', 'ID corregido: 01FE → 02FE', 'ID corregido: 02TAUPE → 02TA', 'ID corregido: 03CA → 03CTG', 'ID corregido: T-7 → 07TA', 'ID corregido: TA → 01TA']);
    assert.match(await texto(page, '#toast'), /6 IDs corregidos al formato 02TA/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });
});

describe('Taller · formulario de tabla: buscar color, medidas vacías y grosor', () => {
  it('alto, ancho y grosor aparecen vacíos', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click('#i-add'); await espera(page, 300);
    assert.deepEqual(await Promise.all(['#it-alto', '#it-ancho', '#it-grosor', '#it-color-q'].map(x => page.inputValue(x))), ['', '', '', '']);
    await ctx.close();
  });

  it('el color se puede buscar escribiendo y elige la primera coincidencia', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click('#i-add'); await espera(page, 300);
    await page.fill('#it-color-q', 'nogal'); await espera(page);
    assert.equal(await page.inputValue('#it-color'), 'Pelikano|Nogal Europeo');
    const opciones = await page.$$eval('#it-color option', e => e.map(x => x.textContent));
    assert.ok(opciones.every(o => /nogal/i.test(o) || o === 'Otro color…'), 'el desplegable queda filtrado');
    await page.fill('#it-color-q', 'blanco'); await espera(page);
    assert.ok((await page.$$eval('#it-color option', e => e.length)) >= 2, 'varios blancos para elegir en el desplegable');
    await page.selectOption('#it-color', 'Primadera|Blanco');
    await page.fill('#it-color-q', 'gris grafito'); await espera(page);
    assert.equal(await page.inputValue('#it-color'), 'otro', 'si no está en el catálogo pasa a "Otro color"');
    assert.equal(await page.inputValue('#it-color-other'), 'gris grafito');
    assert.ok(await page.isVisible('#it-color-other'));
    await page.fill('#it-color-q', ''); await espera(page);
    assert.equal(await page.inputValue('#it-color'), '');
    await ctx.close();
  });

  it('el grosor es opcional, se guarda, se muestra y separa tablas iguales de distinto grosor', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    const nueva = async (q, alto, ancho, grosor, qty) => {
      await page.click('#i-add'); await espera(page, 300);
      await page.fill('#it-color-q', q); await page.fill('#it-alto', alto); await page.fill('#it-ancho', ancho);
      await page.fill('#it-grosor', grosor); await page.fill('#it-qty', qty); await page.fill('#it-tid', '');
      await page.click('#it-save'); await espera(page, 350);
    };
    await nueva('nogal', '2440', '2150', '15', '4');
    const inv = Object.values(await db(page, 'taller/inventario'));
    assert.equal(inv.length, 5, 'con grosor es otra tabla distinta a la de 2440 × 2150 sin grosor');
    assert.equal(inv.find(x => x.grosor === 15).cantidad, 4);
    await nueva('nogal', '2440', '2150', '15', '1');
    assert.equal(Object.values(await db(page, 'taller/inventario')).find(x => x.grosor === 15).cantidad, 5, 'misma medida y grosor: se suma');
    await nueva('nogal', '2440', '2150', '18,5', '1');
    assert.ok(Object.values(await db(page, 'taller/inventario')).some(x => x.grosor === 18.5), 'acepta decimales con coma');
    assert.ok((await medidas(page)).includes('2440 × 2150 mm · 15 mm de grosor = 5'));
    // grosor inválido
    await page.click('#i-add'); await espera(page, 300);
    await page.fill('#it-color-q', 'nogal'); await page.fill('#it-alto', '2440'); await page.fill('#it-ancho', '2150'); await page.fill('#it-grosor', '0');
    await page.click('#it-save'); await espera(page);
    assert.match(await texto(page, '#it-err'), /Revisa el grosor/);
    await page.click('#s-item [data-close]'); await espera(page, 300);
    // editar conserva el grosor
    const id = Object.entries(await db(page, 'taller/inventario')).find(([, x]) => x.grosor === 15)[0];
    await page.click(`[data-open="${id}"]`); await espera(page, 300); await page.click('#m-edit'); await espera(page, 300);
    assert.equal(await page.inputValue('#it-grosor'), '15');
    await page.fill('#it-qty', '3'); await page.click('#it-save'); await espera(page, 300);
    assert.deepEqual([await db(page, `taller/inventario/${id}/grosor`), await db(page, `taller/inventario/${id}/cantidad`)], [15, 3]);
    await ctx.close();
  });
});

describe('Taller · otros elementos del inventario (herrajes, cantos…)', () => {
  const alOtros = async (page, usuario = 'wilmer') => { await alInventario(page, usuario); await page.click('#i-view [data-v=otros]'); await espera(page, 250); };
  const nuevoOtro = async (page, { cat = 'Herrajes', nombre, marca = '', unidad = 'unidades', qty = '1' }) => {
    await page.click('#o-add'); await espera(page, 300);
    await page.click(`#ot-cat [data-c="${cat}"]`);
    await page.fill('#ot-name', nombre); await page.fill('#ot-marca', marca);
    await page.selectOption('#ot-unidad', unidad); await page.fill('#ot-qty', qty);
    await page.click('#ot-save'); await espera(page, 350);
  };
  const filas = page => page.$$eval('#o-list .item', e => e.map(x => x.querySelector('.item-name').textContent + ' | ' + x.querySelector('.item-dim').textContent + ' = ' + x.querySelector('.qty').textContent));

  it('se agregan elementos con categoría, marca y unidad; no se mezclan con las tablas', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conInventario() });
    await alOtros(page);
    assert.equal(await page.evaluate(() => location.hash), '#otros');
    assert.match(await texto(page, '#o-list'), /Toca \+ Nuevo elemento/);
    await nuevoOtro(page, { nombre: 'Bisagra cierre lento 35 mm', marca: 'Hettich', unidad: 'pares', qty: '20' });
    await nuevoOtro(page, { cat: 'Cantos', nombre: 'Canto Nogal 22 mm', unidad: 'metros', qty: '50' });
    await nuevoOtro(page, { cat: 'Tornillería', nombre: 'Tornillo 6x1', unidad: 'cajas', qty: '2' });
    assert.deepEqual(await filas(page), ['Bisagra cierre lento 35 mm | Hettich · pares = 20', 'Canto Nogal 22 mm | metros = 50', 'Tornillo 6x1 | cajas = 2']);
    assert.deepEqual(await page.$$eval('#o-list .group-h span:first-child', e => e.map(x => x.textContent)), ['Herrajes', 'Cantos', 'Tornillería']);
    assert.deepEqual(await Promise.all(['#o-total', '#o-cats', '#o-low'].map(x => texto(page, x))), ['3', '3', '1']);
    // así se guarda (dentro de lo que permiten las reglas publicadas)
    const b = Object.values(await db(page, 'taller/inventario')).find(x => x.color === 'Bisagra cierre lento 35 mm');
    assert.deepEqual([b.material, b.marca, b.tipo, b.cantidad], ['Herrajes|pares', 'Hettich', 'estandar', 20]);
    // las tablas siguen igual
    await page.click('#i-view [data-v=inventario]'); await espera(page);
    assert.equal(await texto(page, '#i-total'), '19');
    assert.deepEqual(await page.$$eval('.cg-head .item-name', e => e.map(x => x.textContent)), ['Ámbar', 'Blanco', 'Nogal Europeo']);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('gramos, milímetros y pulgadas: se agregan, se sacan, el historial lo dice en singular o plural y al editar conservan su unidad', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conInventario(), viewport: CEL }); await alOtros(page);
    await nuevoOtro(page, { cat: 'Pegantes', nombre: 'Colbón en polvo', unidad: 'gramos', qty: '2500' });
    await nuevoOtro(page, { nombre: 'Perfil aluminio', marca: 'Hettich', unidad: 'milímetros', qty: '25400' });
    await nuevoOtro(page, { cat: 'Otros', nombre: 'Manguera', unidad: 'pulgadas', qty: '12' });
    assert.deepEqual(await filas(page), ['Perfil aluminio | Hettich · milímetros = 25400', 'Colbón en polvo | gramos = 2500', 'Manguera | pulgadas = 12']);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'cabe en el celular');
    const inv = Object.entries(await db(page, 'taller/inventario')), id = c => inv.find(([, x]) => x.color === c)[0]; assert.equal(inv.find(([, x]) => x.color === 'Perfil aluminio')[1].material, 'Herrajes|milímetros');
    for (const [c, n, dice] of [['Colbón en polvo', '500', /Salieron 500 gramos/], ['Perfil aluminio', '1200', /Salieron 1200 milímetros/], ['Manguera', '1', /1 pulgada\b/]]) {
      await page.click(`[data-q=out][data-id="${id(c)}"]`); await espera(page, 300); await page.fill('#m-qty', n); await page.click('#m-save'); await espera(page, 350); assert.match(await texto(page, '#toast'), dice);
    }
    await page.click(`.item-main[data-open="${id('Perfil aluminio')}"]`); await espera(page, 300); await page.click('#m-edit'); await espera(page, 350); assert.equal(await page.inputValue('#ot-unidad'), 'milímetros'); assert.equal(await page.inputValue('#ot-qty'), '24200');
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('sacar para un proyecto, no dejar sacar de más, y queda en el historial con su unidad', async () => {
    const s = conInventario();
    s.taller.inventario.h1 = { material: 'Herrajes|pares', marca: 'Hettich', color: 'Bisagra cierre lento', tipo: 'estandar', largo: 1, ancho: 1, cantidad: 10 };
    const { page, ctx } = await abrir(env, '/taller/', { seed: s });
    await alOtros(page);
    await page.click('[data-q=out][data-id=h1]'); await espera(page, 300);
    assert.equal(await texto(page, '#m-title'), 'Bisagra cierre lento');
    assert.equal(await texto(page, '#m-sub'), 'Herrajes · Hettich · hay 10 pares');
    await page.fill('#m-qty', '12'); await page.click('#m-save'); await espera(page, 300);
    assert.match(await texto(page, '#toast'), /Solo hay 10 pares/);
    await page.fill('#m-qty', '4'); await page.selectOption('#m-proj', 'KTR-482'); await page.click('#m-save'); await espera(page, 300);
    assert.match(await texto(page, '#toast'), /Salieron 4 pares/);
    assert.equal(await db(page, 'taller/inventario/h1/cantidad'), 6);
    const [m] = (await movsDe(page, 'h1'));
    assert.deepEqual([m.tipo, m.delta, m.cantidad, m.proyecto, m.desc], ['salida', -4, 6, 'KTR-482', 'Bisagra cierre lento · Hettich · Herrajes']);
    await page.click('[data-q=in][data-id=h1]'); await espera(page, 300);
    await page.click('#m-save'); await espera(page, 300);
    assert.match(await texto(page, '#toast'), /Entraron 1 par$/);
    await page.click('#i-view [data-v=historial]'); await espera(page);
    assert.match(await texto(page, '#h-list .mv'), /^\+1 👤 Wilmer entró 1 par Bisagra cierre lento · Hettich · Herrajes Entrada · /);
    await ctx.close();
  });

  it('un elemento igual se suma; se puede editar, corregir la cantidad y eliminar', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alOtros(page);
    await nuevoOtro(page, { nombre: 'Manija barra 160', marca: 'Tecnoarte', qty: '5' });
    await nuevoOtro(page, { nombre: '  manija   BARRA 160 ', marca: 'tecnoarte', qty: '3' });
    assert.match(await texto(page, '#toast'), /Ya existía: se sumaron 3 unidades a Manija barra 160/);
    assert.deepEqual(await filas(page), ['Manija barra 160 | Tecnoarte · unidades = 8']);
    // validación
    await page.click('#o-add'); await espera(page, 300);
    await page.fill('#ot-name', '   '); await page.click('#ot-save'); await espera(page);
    assert.equal(await texto(page, '#ot-err'), 'Escribe el nombre del elemento.');
    await page.click('#s-otro [data-close]'); await espera(page, 300);
    // editar desde "sacar": corregir cantidad y categoría
    const id = Object.keys(await db(page, 'taller/inventario')).find(k => !['n1', 'n2', 'b1', 'a1'].includes(k));
    await page.click(`#o-list [data-open="${id}"]`); await espera(page, 300);
    await page.click('#m-edit'); await espera(page, 300);
    assert.equal(await texto(page, '#ot-title'), 'Editar elemento');
    assert.equal(await page.inputValue('#ot-name'), 'Manija barra 160');
    assert.ok(await page.$eval('#ot-cat [data-c=Herrajes]', e => e.classList.contains('on')));
    await page.fill('#ot-qty', '6'); await page.fill('#ot-note', 'Conteo'); await page.click('#ot-cat [data-c=Otros]');
    await page.click('#ot-save'); await espera(page, 300);
    assert.deepEqual([await db(page, `taller/inventario/${id}/cantidad`), await db(page, `taller/inventario/${id}/material`)], [6, 'Otros|unidades']);
    assert.ok((await movsDe(page, id)).some(m => m.tipo === 'ajuste' && m.delta === -2 && m.nota === 'Conteo'));
    // eliminar
    await page.click(`#o-list [data-open="${id}"]`); await espera(page, 300);
    await page.click('#m-edit'); await espera(page, 300);
    await page.click('#ot-del'); await espera(page, 300);
    assert.equal(await db(page, `taller/inventario/${id}`), null);
    assert.ok((await movsDe(page, id)).some(m => m.tipo === 'borrado'));
    await ctx.close();
  });

  it('la búsqueda filtra por nombre, marca o categoría', async () => {
    const s = conInventario();
    s.taller.inventario.h1 = { material: 'Herrajes|pares', marca: 'Hettich', color: 'Bisagra cierre lento', tipo: 'estandar', largo: 1, ancho: 1, cantidad: 10 };
    s.taller.inventario.c1 = { material: 'Cantos|metros', marca: 'Rehau', color: 'Canto blanco 19 mm', tipo: 'estandar', largo: 1, ancho: 1, cantidad: 0 };
    const { page, ctx } = await abrir(env, '/taller/', { seed: s });
    await alOtros(page);
    await page.fill('#o-search', 'rehau'); await espera(page);
    assert.deepEqual(await filas(page), ['Canto blanco 19 mm | Rehau · metros = 0']);
    await page.fill('#o-search', 'herraj'); await espera(page);
    assert.deepEqual((await filas(page)).length, 1);
    await page.fill('#o-search', 'xyz'); await espera(page);
    assert.match(await texto(page, '#o-list'), /Ningún elemento coincide/);
    await ctx.close();
  });
});

describe('Taller · ID puesto de una vez, orden por ID y varias tablas', () => {
  const conFresno = () => { const s = conInventario();
    s.taller.inventario.f2 = { material: 'Melamina|02FE', marca: 'Pelikano', color: 'Fresno Europeo', tipo: 'rh', largo: 2440, ancho: 1830, cantidad: 1 };
    s.taller.inventario.f1 = { material: 'Melamina|01FE', marca: 'Pelikano', color: 'Fresno Europeo', tipo: 'rh', largo: 600, ancho: 400, cantidad: 1 };
    s.taller.inventario.f0 = { material: 'Melamina', marca: 'Pelikano', color: 'Fresno Europeo', tipo: 'rh', largo: 2800, ancho: 2070, cantidad: 2 };
    s.taller.inventario.f10 = { material: 'Melamina|10FE', marca: 'Pelikano', color: 'Fresno Europeo', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 1 };
    return s; };

  it('dentro de cada color las tablas van en orden de ID (01, 02, 10…) y las sin ID al final', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conFresno() });
    await alInventario(page);
    await page.click(grupo('Fresno Europeo')); await espera(page);
    assert.deepEqual(await medidas(page), ['01FE 600 × 400 mm = 1', '02FE 2440 × 1830 mm = 1', '10FE 2440 × 2150 mm = 1', '2800 × 2070 mm = 2']);
    await ctx.close();
  });

  it('el ID siguiente queda puesto; se puede cambiar o borrar (es opcional)', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conFresno() });
    await alInventario(page);
    await page.click('#i-add'); await espera(page, 300);
    assert.equal(await page.inputValue('#it-tid'), '', 'sin color todavía no hay ID');
    await page.fill('#it-color-q', 'fresno'); await espera(page);
    assert.equal(await page.inputValue('#it-tid'), '03FE', 'el siguiente libre (01, 02 y 10 ya están)');
    await page.fill('#it-color-q', 'taupe'); await espera(page);
    assert.equal(await page.inputValue('#it-tid'), '01TA', 'cambia con el color mientras no lo toques');
    await page.fill('#it-tid', '7'); await page.fill('#it-color-q', 'fresno'); await espera(page);
    assert.equal(await page.inputValue('#it-tid'), '7', 'si lo escribiste tú, se respeta');
    assert.equal(await texto(page, '#it-tid-hint'), 'Quedará: 07FE');
    await page.fill('#it-alto', '2440'); await page.fill('#it-ancho', '2150'); await page.click('#it-save'); await espera(page, 400);
    assert.ok(Object.values(await db(page, 'taller/inventario')).some(x => x.material === 'Melamina|07FE'));
    // borrado = sin ID
    await page.click('#i-add'); await espera(page, 300); await page.fill('#it-color-q', 'fresno'); await espera(page);
    await page.fill('#it-tid', ''); await page.fill('#it-alto', '1000'); await page.fill('#it-ancho', '500');
    assert.match(await texto(page, '#it-tid-hint'), /^Sin ID/);
    await page.click('#it-save'); await espera(page, 400);
    assert.ok(Object.values(await db(page, 'taller/inventario')).some(x => x.largo === 1000 && x.material === 'Melamina'));
    // al editar no se le pone ID a una que no tenía (el color quedó abierto al guardar)
    await page.click('[data-open=f0]'); await espera(page, 300); await page.click('#m-edit'); await espera(page, 300);
    assert.equal(await page.inputValue('#it-tid'), '');
    assert.ok(await page.isHidden('#it-multi-f'), 'varias tablas solo al crear');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('varias tablas del mismo color en una pantalla, con IDs consecutivos', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conFresno() });
    await alInventario(page);
    await page.click('#i-add'); await espera(page, 300);
    await page.fill('#it-color-q', 'fresno'); await page.fill('#it-alto', '2440'); await page.fill('#it-ancho', '2150');
    await page.check('#it-multi'); await espera(page);
    assert.ok(await page.isHidden('#it-alto') && await page.isHidden('#it-tid'), 'los campos de una sola tabla se esconden');
    const ids = () => page.$$eval('#it-filas .f-tid', e => e.map(x => x.value));
    assert.deepEqual(await ids(), ['03FE', '04FE'], 'dos filas para empezar, IDs seguidos');
    assert.deepEqual(await page.$$eval('#it-filas [data-k=alto]', e => e.map(x => x.value)), ['2440', '2440'], 'la medida se copia');
    await page.click('#it-fila-add'); await espera(page);
    assert.deepEqual(await ids(), ['03FE', '04FE', '05FE']);
    assert.equal(await texto(page, '#it-save'), 'Agregar 3 tablas');
    // la segunda con otra medida y la tercera con su cantidad
    await page.fill('[data-i="1"] [data-k=alto]', '1830'); await page.fill('[data-i="1"] [data-k=ancho]', '600');
    await page.fill('[data-i="2"] [data-k=qty]', '2');
    await page.fill('#it-grosor', '15');
    await page.click('#it-save'); await espera(page, 600);
    const nuevas = Object.values(await db(page, 'taller/inventario')).filter(x => /0[345]FE/.test(x.material)).map(x => [x.material.split('|')[1], x.largo, x.ancho, x.cantidad, x.grosor]).sort();
    assert.deepEqual(nuevas, [['03FE', 2440, 2150, 1, 15], ['04FE', 1830, 600, 1, 15], ['05FE', 2440, 2150, 2, 15]]);
    assert.match(await texto(page, '#toast'), /3 tablas agregadas · Fresno Europeo/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('varias: quitar filas, filas vacías se ignoran, IDs repetidos o medidas malas avisan qué tabla', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conFresno() });
    await alInventario(page);
    await page.click('#i-add'); await espera(page, 300);
    await page.fill('#it-color-q', 'fresno');
    await page.check('#it-multi'); await espera(page);
    await page.click('#it-fila-add'); await page.click('#it-fila-add'); await espera(page);
    assert.equal(await page.$$eval('#it-filas .fila', e => e.length), 4);
    await page.click('[data-x="3"]'); await espera(page);
    assert.equal(await page.$$eval('#it-filas .fila', e => e.length), 3);
    await page.click('#it-save'); await espera(page, 300);
    assert.equal(await texto(page, '#it-err'), 'Escribe el alto y el ancho de al menos una tabla.');
    await page.fill('[data-i="0"] [data-k=alto]', '2440'); await page.fill('[data-i="0"] [data-k=ancho]', '2150');
    await page.fill('[data-i="1"] [data-k=alto]', '2440');
    await page.click('#it-save'); await espera(page, 300);
    assert.equal(await texto(page, '#it-err'), 'Tabla 2: revisa el ancho (en milímetros).');
    await page.fill('[data-i="1"] [data-k=ancho]', '1830');
    await page.fill('[data-i="1"] [data-k=tid]', '3'); await page.locator('[data-i="1"] [data-k=tid]').blur(); await espera(page);
    assert.equal(await page.inputValue('[data-i="0"] [data-k=tid]'), '04FE', 'la automática se corre para no chocar con la escrita a mano (01, 02 y 10 ya existen)');
    await page.fill('[data-i="0"] [data-k=tid]', '5'); await page.fill('[data-i="1"] [data-k=tid]', '05');
    await page.click('#it-save'); await espera(page, 300);
    assert.equal(await texto(page, '#it-err'), 'Tabla 2: el ID 05FE ya está en la tabla 1 de esta lista.');
    await page.fill('[data-i="1"] [data-k=tid]', '1');
    await page.click('#it-save'); await espera(page, 300);
    assert.match(await texto(page, '#it-err'), /^Tabla 2: el ID 01FE ya lo tiene otra tabla: Fresno Europeo · 600 × 400 mm/);
    await page.fill('[data-i="1"] [data-k=tid]', '20');
    await page.click('#it-save'); await espera(page, 500);
    const ids = Object.values(await db(page, 'taller/inventario')).map(x => String(x.material).split('|')[1]).filter(Boolean).sort();
    assert.deepEqual(ids, ['01FE', '02FE', '05FE', '10FE', '20FE'], 'la tercera fila vacía no se guardó');
    await ctx.close();
  });
});

describe('Taller · buscar por medida', () => {
  const conPedazos = () => {
    const s = conInventario();
    s.taller.inventario.s1 = { material: 'Melamina', marca: 'Primadera', color: 'Blanco', tipo: 'rh', largo: 600, ancho: 400, cantidad: 1 };
    s.taller.inventario.s2 = { material: 'Melamina|05NE', marca: 'Pelikano', color: 'Nogal Europeo', tipo: 'rh', largo: 2300, ancho: 400, cantidad: 1 };
    return s;
  };
  const cercanas = page => page.$$eval('#i-list .item.cerca', e => e.map(x => x.querySelector('.item-name').textContent.replace(/\s+/g, ' ').trim() + ' | ' + x.querySelector('.item-dim').textContent.replace(/\s+/g, ' ').trim()));

  it('2222x345 muestra todas las tablas de la más cercana a la más lejana y si alcanza', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conPedazos() });
    await alInventario(page);
    await page.fill('#i-search', '2222x345'); await espera(page);
    assert.match(await texto(page, '#i-list .group-h'), /Más cercanas a 2222 × 345 mm\s*5 tablas/);
    assert.deepEqual(await cercanas(page), [
      '05NE Nogal Europeo · 2300 × 400 mm | ✓ Alcanza · sobra 78 × 55 mm · Pelikano',
      'Blanco · 2440 × 1830 mm | ✓ Alcanza · sobra 218 × 1485 mm · Primadera',
      'Nogal Europeo · 2440 × 1830 mm | ✓ Alcanza · sobra 218 × 1485 mm · Pelikano',
      'Blanco · 600 × 400 mm | ✕ No alcanza · Primadera',
      'Nogal Europeo · 2440 × 2150 mm | ✓ Alcanza · sobra 218 × 1805 mm · Pelikano',
    ], 'la de Ámbar en 0 no sale');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('acepta 2222 × 345, cuenta la tabla girada, filtra por color y un solo número', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conPedazos() });
    await alInventario(page);
    await page.fill('#i-search', 'nogal 345 × 2222'); await espera(page);
    const n = await cercanas(page);
    assert.equal(n.length, 3, 'solo Nogal');
    assert.match(n[0], /^05NE Nogal Europeo · 2300 × 400 mm \| ✓ Alcanza · sobra 55 × 78 mm/, 'girada también alcanza');
    await page.fill('#i-search', '2440'); await espera(page);
    assert.deepEqual((await cercanas(page)).map(x => x.split(' | ')[0]), [
      'Blanco · 2440 × 1830 mm', 'Nogal Europeo · 2440 × 2150 mm', 'Nogal Europeo · 2440 × 1830 mm', '05NE Nogal Europeo · 2300 × 400 mm', 'Blanco · 600 × 400 mm']);
    await page.fill('#i-search', 'rojo 2222x345'); await espera(page);
    assert.match(await texto(page, '#i-list'), /No hay tablas de ese color/);
    await page.fill('#i-search', 'nogal'); await espera(page);
    assert.equal(await page.$$eval('#i-list .item.cerca', e => e.length), 0, 'sin medida vuelve a la lista por color');
    await ctx.close();
  });

  it('modo "Por medida": alto y ancho en sus casillas y un color para ver solo las de ese color', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conPedazos() });
    await alInventario(page);
    assert.ok(await page.isVisible('#i-search') && await page.isHidden('#i-bmed'), 'empieza en "Por color"');
    await page.click('#i-modo [data-m=medida]'); await espera(page);
    assert.ok(await page.isHidden('#i-search') && await page.isVisible('#i-alto'));
    assert.match(await texto(page, '#i-list'), /Escribe el alto y el ancho que necesitas/);
    await page.fill('#i-alto', '2222'); await page.fill('#i-ancho', '345'); await espera(page);
    assert.equal((await cercanas(page)).length, 5, 'todas las tablas, de la más cercana a la más lejana');
    assert.match((await cercanas(page))[0], /^05NE Nogal Europeo · 2300 × 400 mm/);
    const opciones = await page.$$eval('#i-mcolor option', o => o.map(x => x.textContent));
    assert.deepEqual(opciones, ['Todos los colores', 'Blanco · Primadera', 'Nogal Europeo · Pelikano'], 'solo colores con tablas');
    await page.selectOption('#i-mcolor', { label: 'Blanco · Primadera' }); await espera(page);
    assert.deepEqual((await cercanas(page)).map(x => x.split(' | ')[0]), ['Blanco · 2440 × 1830 mm', 'Blanco · 600 × 400 mm'], 'solo Blanco, en orden de cercanía');
    await page.fill('#i-ancho', ''); await espera(page);
    assert.match(await texto(page, '#i-list .group-h'), /Más cercanas a 2222 mm/, 'solo el alto también sirve');
    await page.fill('#i-alto', ''); await espera(page);
    assert.deepEqual(await page.$$eval('.cg-head .item-name', e => e.map(x => x.textContent)), ['Blanco'], 'sin medida: el color escogido');
    await page.click('#i-modo [data-m=color]'); await espera(page);
    assert.equal(await page.$$eval('.cg-head', e => e.length), 3, 'de vuelta a "Por color" se ven todos');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('desde los resultados se puede sacar la tabla', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conPedazos() });
    await alInventario(page);
    await page.fill('#i-search', '2222*345'); await espera(page);
    await page.click('#i-list .item.cerca [data-q=out][data-id=b1]'); await espera(page, 300);
    await page.click('#m-save'); await espera(page, 400);
    assert.equal(await db(page, 'taller/inventario/b1/cantidad'), 13);
    assert.match((await cercanas(page))[1], /^Blanco · 2440 × 1830 mm/, 'el buscador sigue mostrando los resultados');
    await ctx.close();
  });
});

describe('Taller · historial', () => {
  it('el historial está dentro de Inventario (Tablas | Historial) y #historial abre ahí', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    assert.equal(await page.locator('.tabbar [data-tab=historial]').count(), 0, 'ya no es una pestaña aparte');
    assert.ok(await page.isVisible('#i-list')); assert.ok(await page.isHidden('#h-list'));
    await page.click('#i-view [data-v=historial]'); await espera(page);
    assert.equal(await page.evaluate(() => location.hash), '#historial');
    assert.ok(await page.isVisible('#h-list')); assert.ok(await page.isHidden('#i-list')); assert.ok(await page.isHidden('#i-add'));
    assert.match(await texto(page, '.tabbar .on'), /Inventario/);
    assert.equal(await texto(page, '#top-title'), 'Inventario');
    await page.goBack(); await espera(page);
    assert.ok(await page.isVisible('#i-list'), 'el botón atrás vuelve a las tablas');
    await page.goto(env.srv.url + '/taller/#historial'); await espera(page, 600);
    assert.ok(await page.isVisible('#h-list'), 'un enlace viejo a #historial sigue funcionando');
    await ctx.close();
  });

  it('filtra entradas y salidas', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInventario() });
    await alInventario(page);
    await page.click(grupo('Nogal Europeo')); await espera(page);
    await page.click('[data-q=out][data-id=n1]'); await espera(page, 300);
    await page.click('#m-save'); await espera(page, 300);
    await page.click('#i-view [data-v=historial]'); await espera(page);
    const n = () => page.$$eval('#h-list .mv-n', e => e.map(x => x.textContent));
    assert.deepEqual(await n(), ['−1', '+6']);
    assert.match(await texto(page, '#h-list .day'), /^Hoy$/);
    await page.click('#h-filter [data-f=in]'); await espera(page);
    assert.deepEqual(await n(), ['+6']);
    await page.click('#h-filter [data-f=out]'); await espera(page);
    assert.deepEqual(await n(), ['−1']);
    await ctx.close();
  });
});
