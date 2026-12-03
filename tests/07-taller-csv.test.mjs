/* CSV de un proyecto (solo jefes): se descarga con los datos y cuentas correctas, listo para Excel en español. */
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { entorno, abrir, entrar, espera, PC } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

const M = 1e6, DIA = 864e5;
const datos = () => {
  const s = conProyectos();
  const t = Date.now();
  s['taller-costos'] = { 'KTR-482': { valor: 10 * M,
    abonos: { a1: { monto: 6 * M, fecha: t - 5 * DIA, nota: 'Anticipo', autor: 'Nicolás Rincón' }, a2: { monto: 1.5 * M, fecha: t - DIA, nota: '', autor: 'Ale' } },
    gastos: { g1: { monto: 4.2 * M, cat: 'madera', fecha: t - 4 * DIA, nota: '12 láminas; Blanco "RH"', autor: 'Nicolás Rincón' },
              g2: { monto: 1.1 * M, cat: 'mano', fecha: t - 2 * DIA, nota: 'Armado', autor: 'Ale' } } } };
  s.taller.movimientos = {
    m1: { itemId: 'n1', tipo: 'salida', delta: -3, cantidad: 2, desc: 'Nogal Europeo RH · Pelikano · 2440 × 2150 mm', nota: '', proyecto: 'KTR-482', authorName: 'Wilmer', createdAt: t - 3 * DIA },
    m2: { itemId: 'b1', tipo: 'salida', delta: -1, cantidad: 9, desc: 'Blanco RH · Primadera · 2440 × 1830 mm', nota: '', proyecto: 'MNB-215', authorName: 'Tomás', createdAt: t - DIA },
  };
  s.taller.modulos = { 'term_KTR-482': { t1: { name: 'Wilmer y Tomás Sánchez', done: true, order: 5, updatedBy: 'Wilmer', updatedAt: t - DIA } },
    'ok_KTR-482': { c1: { name: 'Nicolás Rincón', done: true, updatedBy: 'Nicolás Rincón', updatedAt: t - 3600e3 } } };
  s.taller.comentarios['KTR-482'].c2 = { text: '=SUMA(A1)', authorUid: 'u-tom', authorName: 'Tomás Sánchez', createdAt: t - DIA };
  return s;
};
async function descargar(page, boton) {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(boton)]);
  return { nombre: d.suggestedFilename(), contenido: await readFile(await d.path(), 'utf8') };
}
const fila = (csv, primera) => csv.split('\r\n').find(l => l.split(';')[0] === primera);

describe('Taller · CSV del proyecto', () => {
  it('descarga el resumen con módulos, dinero, reparto, abonos, gastos, tablas y comentarios', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: datos(), viewport: PC });
    await entrar(page, 'nicolas');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    const { nombre, contenido: csv } = await descargar(page, '#d-csv');
    assert.match(nombre, /^cachas-taller_KTR-482_cocina-serena-del-mar_\d{4}-\d{2}-\d{2}\.csv$/);
    assert.equal(csv.charCodeAt(0), 0xFEFF, 'con BOM para que Excel lea las tildes');
    assert.ok(csv.includes('\r\n'));
    assert.equal(fila(csv, 'Proyecto'), 'Proyecto;Cocina Serena del Mar');
    assert.equal(fila(csv, 'Cliente'), 'Cliente;Carolina Pérez');
    assert.equal(fila(csv, 'Módulos hechos'), 'Módulos hechos;5');
    assert.equal(fila(csv, 'Módulos totales'), 'Módulos totales;8');
    assert.equal(fila(csv, 'Días estimados por Nico'), 'Días estimados por Nico;6');
    // dinero
    assert.equal(fila(csv, 'Valor del proyecto'), 'Valor del proyecto;10000000');
    assert.equal(fila(csv, 'Recaudado'), 'Recaudado;7500000');
    assert.equal(fila(csv, 'Pendiente por cobrar'), 'Pendiente por cobrar;2500000');
    assert.equal(fila(csv, 'Gastado total'), 'Gastado total;5300000');
    assert.equal(fila(csv, 'Gastado en materiales y gastos'), 'Gastado en materiales y gastos;4200000');
    assert.equal(fila(csv, 'Gastado en mano de obra'), 'Gastado en mano de obra;1100000');
    assert.equal(fila(csv, 'Ganancia real (valor − gastos)'), 'Ganancia real (valor − gastos);4700000');
    assert.equal(fila(csv, 'Caja (recaudado − gastado)'), 'Caja (recaudado − gastado);2200000');
    // reparto: 7,5 M cobrados → anticipo 6 M, mano de obra 1,5 M, ganancia 0
    assert.equal(fila(csv, 'Anticipo · materiales (60%)'), 'Anticipo · materiales (60%);6000000;6000000;4200000');
    assert.equal(fila(csv, 'Mano de obra (20%)'), 'Mano de obra (20%);2000000;1500000;1100000');
    assert.equal(fila(csv, 'Ganancia (20%)'), 'Ganancia (20%);2000000;0;');
    // listas
    const lineas = csv.split('\r\n');
    const despues = (titulo, n) => lineas.slice(lineas.indexOf(titulo) + 2, lineas.indexOf(titulo) + 2 + n);
    assert.deepEqual(despues('ABONOS DEL CLIENTE', 2).map(l => l.split(';').slice(1)), [['6000000', 'Anticipo', 'Nicolás Rincón'], ['1500000', '', 'Ale']]);
    assert.deepEqual(despues('GASTOS', 2).map(l => l.split(';')[1]), ['Madera', 'Mano de obra']);
    assert.ok(csv.includes(';"12 láminas; Blanco ""RH""";'), 'textos con ; y comillas quedan bien encerrados');
    assert.match(despues('MÓDULOS TERMINADOS', 1)[0], /^5;Wilmer y Tomás Sánchez;[\d/]+;Wilmer$/);
    const tablas = despues('TABLAS DEL INVENTARIO USADAS', 2);
    assert.match(tablas[0], /;Nogal Europeo RH · Pelikano · 2440 × 2150 mm;3;Wilmer;$/);
    assert.equal(tablas[1], '', 'solo las tablas de este proyecto');
    const cm = despues('COMENTARIOS', 3);
    assert.match(cm[0], /;Wilmer;Llegaron las bisagras\.;Solucionado por Nicolás Rincón el [\d/]+$/);
    assert.match(cm[1], /;Tomás Sánchez;'=SUMA\(A1\);Pendiente$/, 'una fórmula no se ejecuta al abrir en Excel');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('también se descarga desde la hoja de costos', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: datos(), viewport: PC });
    await entrar(page, 'ale');
    await page.click('.tabbar [data-tab=costos]'); await espera(page, 300);
    await page.click('#c-list [data-cost="KTR-482"]'); await espera(page, 300);
    const { contenido } = await descargar(page, '#co-csv');
    assert.equal(fila(contenido, 'Recaudado'), 'Recaudado;7500000');
    await ctx.close();
  });

  it('un constructor no ve el botón del CSV', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: datos() });
    await entrar(page, 'wilmer');
    await page.click('[data-code="KTR-482"]'); await espera(page);
    assert.equal(await page.isVisible('#d-csv'), false);
    await ctx.close();
  });
});
