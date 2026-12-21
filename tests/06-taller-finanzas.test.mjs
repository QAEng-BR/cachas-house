/* Finanzas (pestaña Costos, solo jefes): abonos del cliente con el reparto 60/20/20, gastos por tipo,
   presupuesto, ganancia, caja, totales y vista de gastos. Se revisa que los valores se muevan y se vean bien. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { entorno, abrir, entrar, texto, espera, db, pesos } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

const M = 1e6, DIA = 864e5;
const $$ = (n) => '$' + Math.round(n).toLocaleString('es-CO');   // mismo formato que la app: $10.000.000

/* ── ayudas ── */
async function aCostos(page, usuario = 'nicolas') {
  await entrar(page, usuario);
  await page.click('.tabbar [data-tab=costos]'); await espera(page, 300);
}
async function abrirCosto(page, code) { await page.click(`#c-list [data-cost="${code}"]`); await espera(page, 300); }
async function ponerValor(page, n) { await page.fill('#co-valor', String(n)); await page.click('#co-save'); await espera(page, 300); }
async function abonar(page, n, nota = '') {
  await page.fill('#co-monto', String(n)); if (nota) await page.fill('#co-nota', nota);
  await page.click('#co-add'); await espera(page, 300);
}
async function gastar(page, cat, n, nota = '') {
  await page.click('#co-gadd'); await espera(page, 250);
  await page.click(`#ga-cat [data-c=${cat}]`);
  await page.fill('#ga-monto', String(n)); if (nota) await page.fill('#ga-nota', nota);
  await page.click('#ga-save'); await espera(page, 350);
}
/* reparto de lo cobrado: [{label, cobrado, esperado, estado}] */
const cobros = page => page.$$eval('.cobros .cob-row', rows => rows.map(r => {
  const [a, b] = r.querySelector('.cob-top span').textContent.split(' de ');
  const n = s => parseInt(s.replace(/[^0-9]/g, ''), 10) || 0;
  return { label: r.querySelector('b').textContent, cobrado: n(a), esperado: n(b), estado: r.querySelector('small').textContent.trim() };
}));
/* presupuesto: barras de materiales, mano de obra y la línea de ganancia */
const presupuesto = page => page.$$eval('#co-reparto > .rep', rows => rows.map(r => {
  const [a, b] = r.querySelector('.rep-top span').textContent.split(' de ');
  const n = s => (s.trim().startsWith('−') ? -1 : 1) * (parseInt(s.replace(/[^0-9]/g, ''), 10) || 0);
  return { label: r.querySelector('b').textContent, valor: n(a), de: n(b), nota: r.querySelector('small').textContent.trim(), over: !!r.querySelector('.over') };
}));
/* cuadritos de abajo: Recaudado, Pendiente, Caja, Gastos registrados */
const calc = page => page.$$eval('#co-reparto .calc > div', ds => Object.fromEntries(ds.map(d => {
  const t = d.querySelector('b').textContent.trim();
  return [d.querySelector('span').textContent, (t.startsWith('−') ? -1 : 1) * (parseInt(t.replace(/[^0-9]/g, ''), 10) || 0)];
})));
const abonosDB = async (page, code) => Object.values((await db(page, `taller-costos/${code}/abonos`)) || {}).map(a => a.monto);

describe('Finanzas · abonos y reparto 60 / 20 / 20', () => {
  it('ejemplo de 10 M: el anticipo cubre materiales, lo extra va a mano de obra y luego a ganancia', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await aCostos(page);
    await abrirCosto(page, 'KTR-482');
    assert.match(await texto(page, '#co-max'), /Pon el valor del proyecto/);
    assert.ok(await page.isDisabled('#co-add'), 'sin valor no se puede abonar');

    await ponerValor(page, 10 * M);
    assert.equal(await db(page, 'taller-costos/KTR-482/valor'), 10 * M);
    assert.equal(await page.inputValue('#co-valor'), $$(10 * M), 'muestra el valor con puntos: $10.000.000');
    assert.match(await texto(page, '#co-max'), new RegExp('Máximo para este abono: \\' + $$(10 * M)));

    // 1) anticipo de 6 M → materiales completo, nada a mano de obra ni ganancia
    await abonar(page, 6 * M, 'Anticipo');
    let c = await cobros(page);
    assert.deepEqual(c.map(x => [x.cobrado, x.esperado]), [[6 * M, 6 * M], [0, 2 * M], [0, 2 * M]]);
    assert.deepEqual(c.map(x => x.estado), ['Completo ✓', 'Falta ' + $$(2 * M), 'Falta ' + $$(2 * M)]);
    let k = await calc(page);
    assert.equal(k['Recaudado'], 6 * M); assert.equal(k['Pendiente por cobrar'], 4 * M);
    assert.equal(await texto(page, '#co-atot'), $$(6 * M));
    assert.match(await texto(page, '#co-max'), new RegExp('\\' + $$(4 * M)));

    // 2) +1 M (7 M en total): el millón extra se abona a la mano de obra
    await abonar(page, 1 * M);
    c = await cobros(page);
    assert.deepEqual(c.map(x => [x.cobrado, x.esperado]), [[6 * M, 6 * M], [1 * M, 2 * M], [0, 2 * M]]);
    assert.match(c[1].estado, new RegExp('^Falta \\' + $$(1 * M) + ' · abonado con lo que pasó del anticipo$'));
    k = await calc(page);
    assert.equal(k['Recaudado'], 7 * M); assert.equal(k['Pendiente por cobrar'], 3 * M);

    // 3) +2,5 M (9,5 M): completa mano de obra (1 M) y 1,5 M van a ganancia
    await abonar(page, 2.5 * M);
    c = await cobros(page);
    assert.deepEqual(c.map(x => [x.cobrado, x.esperado]), [[6 * M, 6 * M], [2 * M, 2 * M], [1.5 * M, 2 * M]]);
    assert.deepEqual(c.map(x => x.estado.split(' · ')[0]), ['Completo ✓', 'Completo ✓', 'Falta ' + $$(0.5 * M)]);
    assert.equal((await calc(page))['Pendiente por cobrar'], 0.5 * M);

    // 4) un abono que pasa del total se rechaza y no se guarda
    await abonar(page, 0.6 * M);
    assert.match(await texto(page, '#co-max'), new RegExp('no puede pasar del total del proyecto. Solo falta por cobrar \\' + $$(0.5 * M)));
    assert.ok(await page.$eval('#co-max', e => e.classList.contains('err')));
    assert.deepEqual((await abonosDB(page, 'KTR-482')).sort((a, b) => a - b), [1 * M, 2.5 * M, 6 * M]);

    // 5) el último 0,5 M deja todo pagado y bloquea más abonos
    await abonar(page, 0.5 * M);
    c = await cobros(page);
    assert.deepEqual(c.map(x => x.cobrado), [6 * M, 2 * M, 2 * M]);
    assert.ok(c.every(x => x.estado.startsWith('Completo ✓')));
    assert.match(await texto(page, '#co-max'), /ya está pagado completo/);
    assert.ok(await page.isDisabled('#co-add'));
    k = await calc(page);
    assert.equal(k['Recaudado'], 10 * M); assert.equal(k['Pendiente por cobrar'], 0);
    assert.equal(await page.$$eval('#co-abonos .abono', e => e.length), 4);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('borrar un abono devuelve el reparto (primero sale de ganancia, después de mano de obra)', async () => {
    const s = conProyectos();
    s['taller-costos'] = { 'KTR-482': { valor: 10 * M, abonos: {
      a1: { monto: 6 * M, fecha: Date.now() - 3 * DIA, autor: 'Nicolás Rincón', nota: 'Anticipo' },
      a2: { monto: 1 * M, fecha: Date.now() - 2 * DIA, autor: 'Nicolás Rincón' },
      a3: { monto: 2.5 * M, fecha: Date.now() - DIA, autor: 'Ale' } } } };
    const { page, ctx } = await abrir(env, '/taller/', { seed: s });
    await aCostos(page);
    await abrirCosto(page, 'KTR-482');
    assert.deepEqual((await cobros(page)).map(x => x.cobrado), [6 * M, 2 * M, 1.5 * M]);
    // el más reciente aparece primero
    assert.deepEqual(await page.$$eval('#co-abonos .abono b', e => e.map(x => x.textContent)), [$$(2.5 * M), $$(1 * M), $$(6 * M)]);
    await page.click('#co-abonos [data-del-ab=a3]'); await espera(page, 300);
    assert.deepEqual((await cobros(page)).map(x => x.cobrado), [6 * M, 1 * M, 0]);
    assert.equal((await calc(page))['Pendiente por cobrar'], 3 * M);
    await page.click('#co-abonos [data-del-ab=a1]'); await espera(page, 300);
    assert.deepEqual((await cobros(page)).map(x => x.cobrado), [1 * M, 0, 0], 'con 1 M el anticipo apenas va en 1 M');
    assert.equal((await cobros(page))[0].estado, 'Falta ' + $$(5 * M));
    await ctx.close();
  });

  it('un solo pago completo cubre las tres partes; uno pequeño queda en el anticipo', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await aCostos(page);
    await abrirCosto(page, 'MNB-215');
    await ponerValor(page, 4.5 * M);
    await abonar(page, 4.5 * M, 'Pago total');
    assert.deepEqual((await cobros(page)).map(x => [x.cobrado, x.esperado]), [[2.7 * M, 2.7 * M], [0.9 * M, 0.9 * M], [0.9 * M, 0.9 * M]]);
    await page.click('#co-abonos [data-del-ab]'); await espera(page, 300);
    await abonar(page, 1.2 * M);
    assert.deepEqual((await cobros(page)).map(x => x.cobrado), [1.2 * M, 0, 0]);
    assert.equal((await cobros(page))[0].estado, 'Falta ' + $$(1.5 * M));
    await ctx.close();
  });

  it('valida montos: sin valor, monto vacío y valor menor a lo ya abonado', async () => {
    const s = conProyectos();
    s['taller-costos'] = { 'KTR-482': { valor: 10 * M, abonos: { a1: { monto: 7 * M, fecha: Date.now(), autor: 'Nicolás Rincón' } } } };
    const { page, ctx } = await abrir(env, '/taller/', { seed: s });
    await aCostos(page);
    await abrirCosto(page, 'KTR-482');
    await page.click('#co-add'); await espera(page);
    assert.match(await texto(page, '#co-max'), /Escribe el monto del abono/);
    await ponerValor(page, 6 * M);
    assert.match(await texto(page, '#toast'), new RegExp('no puede ser menor a lo que el cliente ya abonó \\(\\' + $$(7 * M) + '\\)'));
    assert.equal(await db(page, 'taller-costos/KTR-482/valor'), 10 * M, 'no se cambió');
    // subir el valor sí se puede y recalcula lo que falta
    await ponerValor(page, 12 * M);
    assert.equal(await db(page, 'taller-costos/KTR-482/valor'), 12 * M);
    assert.equal((await calc(page))['Pendiente por cobrar'], 5 * M);
    // 12 M → anticipo 7,2 M: los 7 M quedan todos en el anticipo
    assert.deepEqual((await cobros(page)).map(x => [x.cobrado, x.esperado]), [[7 * M, 7.2 * M], [0, 2.4 * M], [0, 2.4 * M]]);
    // texto con puntos o signos también se entiende
    await abonar(page, '$ 200.000');
    assert.deepEqual((await abonosDB(page, 'KTR-482')).sort((a, b) => a - b), [0.2 * M, 7 * M]);
    await ctx.close();
  });
});

describe('Finanzas · gastos, presupuesto, ganancia y caja', () => {
  it('"Quedan" = lo cobrado para esa parte − lo gastado: se mueve con cada abono y cada gasto', async () => {
    const s = conProyectos();
    s['taller-costos'] = { 'KTR-482': { valor: 10 * M, abonos: { a1: { monto: 6 * M, fecha: Date.now(), autor: 'Nicolás Rincón' } } } };
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: s });
    await aCostos(page);
    await abrirCosto(page, 'KTR-482');
    // con el anticipo de 6 M: materiales tiene 6 M cobrados; mano de obra todavía nada
    let p = await presupuesto(page);
    assert.deepEqual(p.map(x => [x.valor, x.de]), [[0, 6 * M], [0, 0], [10 * M, 2 * M]]);
    assert.equal(p[0].nota, 'Quedan ' + $$(6 * M));
    assert.equal(p[1].nota, 'Quedan $0 (falta cobrar ' + $$(2 * M) + ')');

    // gastos: materiales 5,5 M y mano de obra 1,2 M
    await gastar(page, 'madera', 4 * M, '12 láminas Blanco RH');
    assert.ok(await page.isVisible('#s-cost'), 'vuelve a la hoja de costos del proyecto');
    await gastar(page, 'materiales', 1.5 * M, 'Bisagras y correderas');
    await gastar(page, 'mano', 1.2 * M, 'Semana de armado');
    p = await presupuesto(page);
    assert.deepEqual([p[0].valor, p[0].de, p[0].over, p[0].nota], [5.5 * M, 6 * M, false, 'Quedan ' + $$(0.5 * M)]);
    assert.deepEqual([p[1].valor, p[1].de, p[1].over, p[1].nota], [1.2 * M, 0, true, 'Te pasaste ' + $$(1.2 * M) + ' (falta cobrar ' + $$(2 * M) + ')']);
    assert.equal(p[2].valor, 3.3 * M, 'ganancia real = 10 M − 6,7 M');
    assert.match(p[2].nota, /Ganancia real hoy: 33% \(valor − gastos\)\. Vas bien\./);
    let k = await calc(page);
    assert.equal(k['Caja (recaudado − gastado)'], -0.7 * M, 'gastó más de lo recaudado');
    assert.equal(k['Gastos registrados'], 3);
    assert.match(await page.$eval('#co-reparto .calc > div:nth-child(3) b', e => e.textContent), /^−\$700\.000$/);
    assert.equal(await texto(page, '#co-gtot'), $$(6.7 * M));

    // abono de 1 M → va a mano de obra: el "Te pasaste" baja a 200 mil
    await abonar(page, 1 * M);
    p = await presupuesto(page);
    assert.deepEqual([p[1].de, p[1].over, p[1].nota], [1 * M, true, 'Te pasaste ' + $$(0.2 * M) + ' (falta cobrar ' + $$(1 * M) + ')']);
    assert.equal(p[0].nota, 'Quedan ' + $$(0.5 * M), 'materiales no cambia: el anticipo ya estaba completo');
    assert.equal((await calc(page))['Caja (recaudado − gastado)'], 0.3 * M);

    // abono de 2 M → completa mano de obra (1 M) y 1 M a ganancia: ahora quedan 800 mil
    await abonar(page, 2 * M);
    p = await presupuesto(page);
    assert.deepEqual([p[1].de, p[1].over, p[1].nota], [2 * M, false, 'Quedan ' + $$(0.8 * M)]);
    assert.equal(p[2].valor, 3.3 * M, 'la ganancia real solo cambia con gastos');
    assert.equal((await calc(page))['Caja (recaudado − gastado)'], 2.3 * M);

    // transporte y otros cuentan como materiales y gastos → se pasa del anticipo cobrado y del 60 %
    await gastar(page, 'transporte', 0.3 * M, 'Flete');
    await gastar(page, 'otros', 0.4 * M);
    p = await presupuesto(page);
    assert.deepEqual([p[0].valor, p[0].over, p[0].nota], [6.2 * M, true, 'Te pasaste ' + $$(0.2 * M) + ' (pasó el presupuesto de ' + $$(6 * M) + ')']);
    assert.equal(p[2].valor, 2.6 * M);

    // más mano de obra: se pasa y la ganancia queda por debajo del 20 %
    await gastar(page, 'mano', 1.5 * M);
    p = await presupuesto(page);
    assert.deepEqual([p[1].valor, p[1].over, p[1].nota], [2.7 * M, true, 'Te pasaste ' + $$(0.7 * M) + ' (pasó el presupuesto de ' + $$(2 * M) + ')']);
    assert.equal(p[2].valor, 1.1 * M);
    assert.match(p[2].nota, new RegExp('Ganancia real hoy: 11% .*Faltan \\' + $$(0.9 * M) + ' para el 20%'));
    k = await calc(page);
    assert.equal(k['Caja (recaudado − gastado)'], 9 * M - 8.9 * M);
    assert.equal(k['Gastos registrados'], 6);

    // en la base quedan con su tipo, fecha de hoy y autor
    const gs = Object.values(await db(page, 'taller-costos/KTR-482/gastos'));
    assert.deepEqual(gs.map(g => g.cat).sort(), ['madera', 'mano', 'mano', 'materiales', 'otros', 'transporte']);
    assert.ok(gs.every(g => g.autor === 'Nicolás Rincón' && new Date(g.fecha).toDateString() === new Date().toDateString()));

    // borrar el gasto de mano de obra de 1,5 M lo devuelve
    const idMano = Object.entries(await db(page, 'taller-costos/KTR-482/gastos')).find(([, g]) => g.cat === 'mano' && g.monto === 1.5 * M)[0];
    await page.click(`#co-gastos [data-del-g="KTR-482|${idMano}"]`); await espera(page, 300);
    p = await presupuesto(page);
    assert.deepEqual([p[1].valor, p[1].over, p[1].nota], [1.2 * M, false, 'Quedan ' + $$(0.8 * M)]);
    assert.equal(p[2].valor, 2.6 * M);
    // y borrar un abono vuelve a dejar la mano de obra en rojo
    const idAb = Object.entries(await db(page, 'taller-costos/KTR-482/abonos')).find(([, a]) => a.monto === 2 * M)[0];
    await page.click(`#co-abonos [data-del-ab="${idAb}"]`); await espera(page, 300);
    p = await presupuesto(page);
    assert.deepEqual([p[1].de, p[1].nota], [1 * M, 'Te pasaste ' + $$(0.2 * M) + ' (falta cobrar ' + $$(1 * M) + ')']);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('el formulario de gasto pide proyecto y valor; se puede elegir otra fecha', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos() });
    await aCostos(page);
    await page.click('#g-add'); await espera(page, 300);
    await page.fill('#ga-monto', '100000'); await page.click('#ga-save'); await espera(page);
    assert.equal(await page.$eval('#ga-proj', e => e.validity.valid), false, 'sin proyecto no se guarda');
    await page.selectOption('#ga-proj', 'MNB-215'); await page.fill('#ga-monto', ''); await page.click('#ga-save'); await espera(page);
    assert.equal(await page.$eval('#ga-monto', e => e.validity.valid), false, 'sin valor no se guarda');
    assert.equal(await db(page, 'taller-costos/MNB-215'), null, 'no se guardó nada');
    const ayer = new Date(Date.now() - DIA).toISOString().slice(0, 10);
    await page.fill('#ga-monto', '250.000'); await page.fill('#ga-fecha', ayer); await page.click('#ga-cat [data-c=transporte]');
    await page.click('#ga-save'); await espera(page, 300);
    const [g] = Object.values(await db(page, 'taller-costos/MNB-215/gastos'));
    assert.equal(g.monto, 250000); assert.equal(g.cat, 'transporte');
    assert.equal(new Date(g.fecha).toISOString().slice(0, 10), ayer);
    await ctx.close();
  });
});

describe('Finanzas · resumen de proyectos y vista de gastos', () => {
  const tres = () => {
    const s = conProyectos();
    const hoy = Date.now();
    s['taller-costos'] = {
      'KTR-482': { valor: 10 * M,
        abonos: { a1: { monto: 7 * M, fecha: hoy - 5 * DIA, autor: 'Nicolás Rincón' } },
        gastos: { g1: { monto: 4 * M, cat: 'madera', fecha: hoy - 4 * DIA, nota: 'Láminas', autor: 'Nicolás Rincón' },
                  g2: { monto: 1 * M, cat: 'mano', fecha: hoy - DIA, nota: 'Armado', autor: 'Ale' } } },
      'MNB-215': { gastos: { g1: { monto: 0.8 * M, cat: 'materiales', fecha: hoy - 2 * DIA, nota: 'Rieles', autor: 'Ale' } } },
      'HGT-104': { valor: 3 * M,
        abonos: { a1: { monto: 3 * M, fecha: hoy - 30 * DIA, autor: 'Nicolás Rincón' } },
        gastos: { g1: { monto: 1.6 * M, cat: 'madera', fecha: hoy - 29 * DIA, autor: 'Nicolás Rincón' },
                  g2: { monto: 0.6 * M, cat: 'mano', fecha: hoy - 28 * DIA, autor: 'Nicolás Rincón' } } },
      'OLD-001': { valor: 99 * M },   // proyecto viejo: no debe sumar
    };
    return s;
  };
  const money = page => page.$$eval('#c-sum .money', ds => Object.fromEntries(ds.map(d => [d.querySelector('span').textContent, parseInt(d.querySelector('b').textContent.replace(/[^0-9]/g, ''), 10) * (d.querySelector('b').textContent.trim().startsWith('−') ? -1 : 1)])));

  it('los totales suman solo los proyectos del filtro y cada fila muestra su estado', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: tres() });
    await aCostos(page);
    // En curso: KTR-482 (10 M) y MNB-215 (sin valor)
    assert.equal(pesos(await texto(page, '#c-sum .money-hero b')), 3 * M, 'pendiente por cobrar');
    assert.match(await texto(page, '#c-sum .money-hero small'), /Recaudado 70% de \$10\.000\.000 · 1 proyecto sin valor/);
    let m = await money(page);
    assert.deepEqual([m['Valor cobrado'], m['Recaudado'], m['Gastado'], m['Ganancia real']], [10 * M, 7 * M, 5.8 * M, 4.2 * M], 'ganancia real = valor cobrado − todo lo gastado (10 M − 5,8 M)');
    const fila = await texto(page, '#c-list [data-cost="KTR-482"]');
    assert.match(fila, /Cocina Serena del Mar\s*\$10\.000\.000/);
    assert.match(fila, /Gastado \$5\.000\.000 de \$8\.000\.000\s*ganancia 50%/);
    assert.match(fila, /Anticipo ✓ · mano de obra \$1\.000\.000 de \$2\.000\.000\s*debe \$3\.000\.000/);
    assert.match(await texto(page, '#c-list [data-cost="MNB-215"]'), /Closets Crespo\s*\+ poner valor\s*Gastado \$800\.000/);
    assert.equal(await page.$$eval('#c-list [data-cost]', e => e.length), 2, 'el proyecto viejo no aparece');

    await page.click('#c-filter [data-f=entregados]'); await espera(page);
    m = await money(page);
    assert.deepEqual([m['Valor cobrado'], m['Recaudado'], m['Gastado'], m['Ganancia real']], [3 * M, 3 * M, 2.2 * M, 0.8 * M]);
    assert.match(await texto(page, '#c-list [data-cost="HGT-104"]'), /pagado ✓/);
    assert.match(await texto(page, '#c-list [data-cost="HGT-104"] .ganchip'), /ganancia 27%/);

    await page.click('#c-filter [data-f=todos]'); await espera(page);
    m = await money(page);
    assert.deepEqual([m['Valor cobrado'], m['Recaudado'], m['Gastado']], [13 * M, 10 * M, 8 * M]);
    await ctx.close();
  });

  it('la vista de gastos totaliza por tipo, filtra y al borrar se actualiza todo', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: tres() });
    await aCostos(page);
    await page.click('#c-filter [data-f=todos]'); await espera(page);
    await page.click('#c-view [data-v=gastos]'); await espera(page);
    assert.equal(pesos(await texto(page, '#g-sum b')), 8 * M);
    assert.match(await texto(page, '#g-sum small'), /^5 gastos/);
    const chips = await page.$$eval('#g-cats .chip', e => e.map(x => x.textContent.trim()));
    assert.deepEqual(chips, ['Todos', 'Madera · $5.600.000', 'Materiales y herrajes · $800.000', 'Transporte · $0', 'Mano de obra · $1.600.000', 'Otros · $0']);
    assert.equal(await page.$$eval('#g-list .gasto', e => e.length), 5);
    // más reciente primero
    assert.match(await texto(page, '#g-list .gasto'), /^\$1\.000\.000\s*Cocina Serena del Mar · Armado/);
    await page.click('#g-cats [data-c=mano]'); await espera(page);
    assert.deepEqual(await page.$$eval('#g-list .gasto b', e => e.map(x => x.textContent)), ['$1.000.000', '$600.000']);
    // borrar desde la lista
    await page.click('#g-list [data-del-g="KTR-482|g2"]'); await espera(page, 300);
    assert.deepEqual(await page.$$eval('#g-list .gasto b', e => e.map(x => x.textContent)), ['$600.000']);
    assert.equal(pesos(await texto(page, '#g-sum b')), 7 * M);
    assert.match(await page.$eval('#g-cats [data-c=mano]', e => e.textContent), /\$600\.000/);
    // y el resumen por proyecto también cambió
    await page.click('#c-view [data-v=proyectos]'); await espera(page);
    assert.match(await texto(page, '#c-list [data-cost="KTR-482"]'), /Gastado \$4\.000\.000 de \$8\.000\.000\s*ganancia 60%/);
    await ctx.close();
  });

  it('los cambios de otro jefe se ven al instante en la hoja abierta', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: tres() });
    await aCostos(page, 'brahian');
    await abrirCosto(page, 'KTR-482');
    assert.equal((await calc(page))['Recaudado'], 7 * M);
    await page.evaluate(() => window.__mockDB.push('taller-costos/KTR-482/abonos', { monto: 2000000, fecha: Date.now(), autor: 'Ale' }));
    await espera(page, 300);
    assert.equal((await calc(page))['Recaudado'], 9 * M);
    assert.deepEqual((await cobros(page)).map(x => x.cobrado), [6 * M, 2 * M, 1 * M]);
    await ctx.close();
  });
});
