/* CSV de un proyecto (solo jefes): se descarga con los datos y cuentas correctas, listo para Excel en español. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { entorno, abrir, entrar, espera, PC } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { leerXlsx } from './support/xlsx-leer.mjs';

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
    const tablas = despues('MATERIAL DEL INVENTARIO USADO', 2);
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

describe('Taller · descargar inventario en Excel (escoger qué)', () => {
  const conInv = () => {
    const s = datos();
    s.taller.inventario = {
      n1: { material: 'Melamina', marca: 'Pelikano', color: 'Nogal Europeo', tipo: 'rh', largo: 2440, ancho: 2150, grosor: 15, cantidad: 2 },
      n2: { material: 'Melamina', marca: 'Pelikano', color: 'Nogal Europeo', tipo: 'rh', largo: 2440, ancho: 1830, cantidad: 0 },
      b1: { material: 'Melamina|B-7', marca: 'Primadera', color: 'Blanco', tipo: 'rh', largo: 2440, ancho: 1830, grosor: 18.5, cantidad: 14 },
      h1: { material: 'Herrajes|pares', marca: 'Hettich', color: 'Bisagra cierre lento', tipo: 'estandar', largo: 1, ancho: 1, cantidad: 10 },
      h2: { material: 'Herrajes|unidades', marca: '', color: 'Brazo hidráulico', tipo: 'estandar', largo: 1, ancho: 1, cantidad: 2 },
      c1: { material: 'Cantos|metros', marca: '', color: 'Canto blanco 19 mm <22>', tipo: 'estandar', largo: 1, ancho: 1, cantidad: 0 },
    };
    s.taller.movimientos.m3 = { itemId: 'h1', tipo: 'salida', delta: -4, cantidad: 10, desc: 'Bisagra cierre lento · Hettich · Herrajes', nota: '', proyecto: 'KTR-482', authorName: 'Tomás', createdAt: Date.now() };
    return s;
  };
  async function abrirVentana(page, usuario = 'wilmer', desde = '#i-csv') {
    await entrar(page, usuario);
    await page.click('.tabbar [data-tab=inventario]'); await espera(page, 300);
    if (desde === '#o-csv') { await page.click('#i-view [data-v=otros]'); await espera(page, 250); }
    await page.click(desde); await espera(page, 300);
  }
  async function bajarExcel(page) {
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#ex-go')]);
    const { readFile } = await import('node:fs/promises');
    return { nombre: d.suggestedFilename(), x: leerXlsx(await readFile(await d.path())) };
  }
  const casilla = (page, sel) => page.$eval(sel, e => (e.indeterminate ? 'medio' : e.checked ? 'sí' : 'no'));

  it('por defecto todo marcado: una hoja por categoría + historial', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conInv(), viewport: PC });
    await abrirVentana(page);
    assert.ok(await page.isVisible('#s-export'));
    assert.deepEqual(await page.$$eval('#ex-tree .ex-cat-row b', e => e.map(x => x.textContent)), ['Madera', 'Herrajes', 'Cantos', 'Historial de entradas y salidas']);
    assert.equal(await casilla(page, '[data-todo]'), 'sí');
    const { nombre, x } = await bajarExcel(page);
    assert.match(nombre, /^cachas-taller_inventario_\d{4}-\d{2}-\d{2}\.xlsx$/);
    assert.deepEqual(x.hojas, ['Madera', 'Herrajes', 'Cantos', 'Historial']);
    assert.deepEqual(x.filas.Madera, [
      ['Color', 'Marca', 'ID', 'Alto (mm)', 'Ancho (mm)', 'Grosor (mm)', 'Cantidad', 'Estado'],
      ['Blanco', 'Primadera', 'B-7', 2440, 1830, 18.5, 14, 'Disponible'],
      ['Nogal Europeo', 'Pelikano', '', 2440, 2150, 15, 2, 'Pocas'],
      ['TOTAL', '', '', '', '', '', 16],
    ], 'con ID y sin las tablas en 0');
    assert.deepEqual(x.filas.Herrajes, [['Elemento', 'Marca', 'Cantidad', 'Unidad', 'Estado'], ['Bisagra cierre lento', 'Hettich', 10, 'pares', 'Disponible'], ['Brazo hidráulico', '', 2, 'unidades', 'Pocos']]);
    assert.deepEqual(x.filas.Cantos[1], ['Canto blanco 19 mm <22>', '', 0, 'metros', 'Agotado'], 'caracteres especiales bien escritos');
    assert.equal(x.filas.Historial.length, 4, 'encabezado + todos los movimientos');
    assert.deepEqual(x.filas.Historial[1].slice(2, 8), ['Salida', 'Bisagra cierre lento · Hettich · Herrajes', -4, 10, 'Cocina Serena del Mar', 'Tomás']);
    assert.match(x.archivos['xl/worksheets/sheet1.xml'], /state="frozen"/, 'encabezado fijo');
    assert.equal(await page.$eval('#s-export', e => e.classList.contains('open')), false, 'la ventana se cierra');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('se pueden escoger colores sueltos: la categoría queda a medias y solo baja lo marcado', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInv(), viewport: PC });
    await abrirVentana(page);
    await page.click('[data-todo]'); await espera(page);
    assert.equal(await casilla(page, '[data-todo]'), 'no');
    assert.ok(await page.isDisabled('#ex-go'), 'sin nada marcado no descarga');
    await page.click('[data-cat="hist"]'); await espera(page);
    assert.ok(await page.isDisabled('#ex-go'), 'solo historial no basta');
    await page.click('[data-tg="Madera"]'); await espera(page);
    assert.deepEqual(await page.$$eval('.ex-hijos .ex-row span', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim())), ['Blanco · Primadera 14 tablas', 'Nogal Europeo · Pelikano 2 tablas']);
    await page.click('.ex-hijos [data-k^="m:"] >> nth=0'); await espera(page);
    assert.equal(await casilla(page, '[data-cat="Madera"]'), 'medio');
    assert.equal(await casilla(page, '[data-todo]'), 'medio');
    assert.match(await page.textContent('[data-tg="Madera"]'), /1 de 2/);
    const { x } = await bajarExcel(page);
    assert.deepEqual(x.hojas, ['Madera', 'Historial']);
    assert.deepEqual(x.filas.Madera.map(f => f[0]), ['Color', 'Blanco', 'TOTAL']);
    assert.equal(x.filas.Madera[2][6], 14);
    assert.deepEqual(x.filas.Historial.slice(1).map(f => f[3]), ['Blanco RH · Primadera · 2440 × 1830 mm'], 'el historial solo trae lo marcado');
    assert.deepEqual(x.filas.Madera[1].slice(0, 3), ['Blanco', 'Primadera', 'B-7']);
    await ctx.close();
  });

  it('una categoría completa con su casilla, sin historial; también desde Otros', async () => {
    const { page, ctx } = await abrir(env, '/taller/', { seed: conInv(), viewport: PC });
    await abrirVentana(page, 'tomas', '#o-csv');
    await page.click('[data-todo]'); await page.click('[data-cat="c:Herrajes"]'); await espera(page);
    assert.equal(await casilla(page, '[data-cat="c:Herrajes"]'), 'sí');
    await page.click('[data-tg="c:Herrajes"]'); await espera(page);
    assert.equal(await page.$$eval('.ex-hijos [data-k]:checked', e => e.length), 2);
    await page.click('[data-k="o:h2"]'); await espera(page);
    const { x } = await bajarExcel(page);
    assert.deepEqual(x.hojas, ['Herrajes']);
    assert.deepEqual(x.filas.Herrajes.map(f => f[0]), ['Elemento', 'Bisagra cierre lento']);
    await ctx.close();
  });
});
