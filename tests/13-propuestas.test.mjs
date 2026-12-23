/* Diseños listos, propuestas (3 variantes), 3D, presupuesto, lista de precios y PDF de una cotización. Todos los precios son inventados. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { entorno, abrir, entrar, texto, espera, db, pesos } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { conCotizacion, cotLista, PRECIOS } from './support/cotizacion.mjs';
import { codigo as codigoCostos, leer as leerCostos } from './herramientas/costos.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

async function listo({ hash = 'q-cotprueba/propuestas', precios, cot, usuario = 'nicolas', viewport } = {}) {
  const r = await abrir(env, '/taller/', { seed: conProyectos(), ...(viewport ? { viewport } : {}) });
  await conCotizacion(r.ctx, { ...(precios !== undefined ? { precios } : {}), ...(cot ? { cot } : {}) });
  await r.page.reload(); await entrar(r.page, usuario);
  await r.page.evaluate(h => { location.hash = h; }, hash); await espera(r.page, 400);
  return r;
}
const guardada = async page => JSON.parse((await db(page, 'taller-cotizaciones')).cotprueba.datos);
/* cajas en el mundo real (mm) de todos los módulos del 3D: ninguna se puede meter en otra */
const CRUCES = `(esc => { const cs = []; esc.marcos.forEach((p, i) => p.mods.forEach((m, j) => { const f = (s, n) => [p.ax + p.dx * s + p.nx * n, p.ay + p.dy * s + p.ny * n], a = f(m.x, 0), b = f(m.x + m.w, m.f);
  cs.push({ n: 'P' + (i + 1) + '#' + j, x: [Math.min(a[0], b[0]), Math.max(a[0], b[0])], z: [Math.min(a[1], b[1]), Math.max(a[1], b[1])], y: [m.y, m.y + m.h] }); }));
  const out = []; for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) if (['x', 'y', 'z'].every(k => Math.min(cs[i][k][1], cs[j][k][1]) - Math.max(cs[i][k][0], cs[j][k][0]) > 3)) out.push(cs[i].n + ' × ' + cs[j].n); return out; })`;

describe('Diseños listos', () => {
  it('todos se acomodan a cualquier medida sin choques, sin nada en las esquinas y sin módulos cruzados en 3D', async () => {
    const { page, ctx, errores } = await listo({ hash: 'q-cotprueba' });
    const r = await page.evaluate(cruces => {
      const Q = CHCotizar.int, X = eval(cruces), mal = []; let n = 0;
      for (const P of CHPresets.LISTA) for (const L of [1500, 1900, 2350, 2700, 3130, 3600, 4275, 5200]) for (const k of [1, 0.8]) for (const techo of [2300, 2400, 2800]) {
        const e = { id: 'x', nombre: 'x', tipo: P.tipo, techo, tramos: [], bloques: [], paredes: {} };
        CHPresets.aplicar(e, P.id, Q.plantilla);
        const antes = e.huella; Q.paredes(e).forEach((p, i) => { p.s.l = Math.max(1500, Math.round(L * (i ? k : 1))); }); CHPresets.reacomodar(e, antes);
        const ch = Q.choquesEsp(e), cr = X(CHPropuestas.escena(e)); n++;
        if (ch.length || cr.length) mal.push(`${P.id} ${L}×${k} techo ${techo}: ${ch.map(c => c.a.nombre + '/' + (c.b ? c.b.nombre : 'pared')).concat(cr).join(', ')}`);
        for (const v of CHPropuestas.variantes(e)) { const c2 = X(CHPropuestas.escena(v.e)); if (c2.length || Q.choquesEsp(v.e).length) mal.push(`${P.id} ${L} variante ${v.k}: ${c2}`); }
      }
      return { n, mal };
    }, CRUCES);
    assert.ok(r.n > 700); assert.deepEqual(r.mal.slice(0, 12), [], r.mal.length + ' casos con error');
    assert.deepEqual(errores, []); await ctx.close();
  });
});

describe('Diseño listo en la pantalla', () => {
  it('escoger un diseño arma el espacio, al escribir las medidas se acomoda solo y se ve igual en 3D', async () => {
    const c = cotLista(); c.espacios = [{ id: 'eco', nombre: 'Cocina', tipo: 'cocina', color: '', color2: 'Nogal Europeo', tramos: [], bloques: [], paredes: {}, notas: '' }];
    const { page, ctx, errores } = await listo({ hash: 'q-cotprueba/eco', cot: c });
    assert.equal(await page.$$eval('#cz-pre option', e => e.length), 7, 'seis diseños de cocina en la lista');
    assert.deepEqual(await page.evaluate(() => { const e = { tipo: 'cocina', techo: 2400, tramos: [], bloques: [], paredes: {} }; CHPresets.aplicar(e, 'c-isla', CHCotizar.int.plantilla); const Q = CHCotizar.int; return Q.paredes(e).map(p => Q.cocinaDe(e, p, Q.zonasDe(e, p.s)).bajos.some(m => m.tipo === 'torre')); }), [true, false], 'la isla no lleva torre');
    assert.deepEqual(await page.evaluate(async () => (await Promise.all(CHPresets.LISTA.map(p => { const i = new Image(); i.src = `img/presets/${p.id}.jpg`; return i.decode().then(() => null, () => p.id); }))).filter(Boolean)), [], 'todos tienen foto');
    await page.selectOption('#cz-pre', 'c-l'); assert.ok(await page.isVisible('.cz-pres img'), 'se ve la foto antes de usarlo');
    await page.click('[data-preset=c-l]'); await espera(page, 150);
    assert.match(await texto(page, '.cz-ptit'), /Pared 1/);
    await page.fill('#cz-l', '4000'); await page.press('#cz-l', 'Enter'); await page.fill('#cz-l', '3000'); await page.press('#cz-l', 'Enter'); await espera(page, 150);
    assert.deepEqual(await page.$$eval('#cz-svg .cz-bl text', e => e.map(x => x.textContent)), ['Nevera', 'Lavaplatos', 'Ventana', 'Estufa']);
    assert.equal(await page.$$eval('.cz-error', e => e.length), 0);
    await espera(page, 800); const e = (await guardada(page)).espacios[0];
    assert.equal(e.preset, 'c-l'); assert.deepEqual(e.tramos[0].segs.map(s => s.l), [4000, 3000]);
    /* el 3D sale del mismo plano 2D: mismos módulos, en el mismo sitio, con los mismos colores */
    const r = await page.evaluate(() => {
      const Q = CHCotizar.int, e = Q.cotAbierta().espacios[0], esc = CHPropuestas.escena(e);
      return Q.paredes(e).map((p, i) => { const z = Q.zonasDe(e, p.s), l = Q.cocinaDe(e, p, z); return {
        plano: l.bajos.filter(m => m.tipo !== '_nevera').map(m => ['Taupe', m.x, m.w]).concat(l.altos.filter(m => m.fijo !== 'nevera').map(m => ['Nogal Europeo', m.x, m.w])),
        tres: esc.marcos[i].mods.filter(m => !m.solido && (m.y < 500 || m.f < 600)).map(m => [m.color, m.x, m.w]) }; });
    });
    for (const p of r) { assert.ok(p.plano.length > 2); assert.deepEqual(p.tres, p.plano); }
    /* si el jefe mueve algo a mano, otra medida ya no reacomoda el diseño */
    await page.click('#cz-svg .cz-bl.estufa'); await espera(page, 100); await page.fill('#cz-blf [data-k=d]', '1000'); await page.click('#cz-blf [type=submit]'); await espera(page, 100);
    const d = await page.evaluate(() => { const Q = CHCotizar.int, e = Q.cotAbierta().espacios[0]; return [CHPresets.huella(e) === e.huella, e.bloques.find(b => b.t === 'estufa').d]; });
    assert.deepEqual(d, [false, 1000]);
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('muebles al otro lado y la cocina paralela se ven en el frente igual que parado delante de la pared', async () => {
    const { page, ctx, errores } = await listo({ hash: 'q-cotprueba' });
    const r = await page.evaluate(() => { const Q = CHCotizar.int, e = { id: 'x', tipo: 'cocina', tramos: Q.plantilla('cocina', 'paralela'), bloques: [], paredes: {} }; return Q.paredes(e).map(p => [p.dx, p.nx + 0, p.ny, p.a.x]); });
    assert.deepEqual(r, [[1, 0, 1, 0], [-1, 0, -1, 3000]], 'las dos paredes miran al centro y van de izquierda a derecha');
    assert.deepEqual(errores, []); await ctx.close();
  });
});

describe('Propuestas, 3D y PDF', () => {
  it('3 variantes por espacio sin ningún valor a la vista; elegir otra cambia el presupuesto (en Proyectos) y queda guardada', async () => {
    const { page, ctx, errores } = await listo();
    assert.deepEqual(await page.$$eval('.pz-esp', l => l.map(s => s.querySelectorAll('.pz-var').length)), [3, 3, 3]);
    const total = () => page.evaluate(() => CHPropuestas.calcular(CHCotizar.int.cotAbierta()).final), t0 = await total();
    const alt = await page.evaluate(() => { const c = CHCotizar.int.cotAbierta(), e = c.espacios[0], v = CHPropuestas.variantes(e)[1]; return CHPropuestas.calcular(c, { id: e.id, e: v.e }).final; }); assert.notEqual(alt, t0);
    await page.click('[data-pvar=B][data-pe=eco]'); await espera(page, 700);
    assert.equal(await total(), alt); assert.equal((await guardada(page)).espacios[0].var, 'B');
    assert.ok(await page.$$eval('.pz-mini pattern', l => new Set(l.map(p => p.id)).size === l.length), 'cada dibujo tiene sus propios colores');
    await page.click('[data-pusar=eco]'); await espera(page, 700);
    const e = (await guardada(page)).espacios[0]; assert.equal(e.var, 'A'); assert.ok(Object.values(Object.values(e.paredes)[0].mod.b).includes('cajones3'), 'la B queda como diseño para editar');
    assert.ok(await page.isVisible('#cz-svgf')); assert.deepEqual(errores, []); await ctx.close();
  });
  it('3D: se abren y cierran las puertas (todas o tocando una), y las luces y la noche se prenden y apagan', async () => {
    const { page, ctx, errores } = await listo();
    await page.click('[data-p3d=etv]'); await page.waitForFunction(() => CHPropuestas.visor(), null, { timeout: 20000 }); await espera(page, 600);
    const est = () => page.evaluate(() => CHPropuestas.visor().estado()); const e0 = await est();
    assert.deepEqual([e0.abiertos, e0.luces, e0.noche], [0, true, false]); assert.ok(e0.puntos > 0, 'el nicho alumbra');
    await page.click('[data-c3=abrir]'); assert.equal((await est()).abiertos, 4); assert.match(await texto(page, '[data-c3=abrir]'), /Cerrar/);
    await page.click('[data-c3=abrir]'); await page.click('[data-c3=luces]'); await page.click('[data-c3=noche]'); const e1 = await est(); assert.deepEqual([e1.abiertos, e1.luces, e1.noche], [0, false, true]);
    await page.click('[data-c3f="0"]'); await espera(page, 1500);
    const b = await page.locator('.c3-cv').boundingBox(); let abrio = 0;
    for (const x of [0.2, 0.27, 0.34, 0.7, 0.77]) for (const y of [0.55, 0.58, 0.61]) if (!abrio) { await page.mouse.click(b.x + b.width * x, b.y + b.height * y); await espera(page, 60); abrio = (await est()).abiertos; }
    assert.equal(abrio, 1, 'tocar una puerta la abre');
    await page.keyboard.press('Escape'); assert.equal(await page.$('.c3'), null); assert.deepEqual(errores, []); await ctx.close();
  });
  it('PDF: se descarga, no lleva costos ni ganancia y queda «cotización creada»', async () => {
    const c = cotLista(); c.espacios = [c.espacios[2]];
    const { page, ctx, errores } = await listo({ cot: c });
    await page.evaluate(() => { const g = CHPdf.generar; CHPdf.generar = d => { window.__pdf = d; return g(d); }; });
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#pz-fin')]);
    assert.equal(dl.suggestedFilename(), 'Cotizacion Carolina Perez.pdf');
    const f = await readFile(await dl.path()); assert.equal(f.subarray(0, 5).toString(), '%PDF-'); assert.ok(f.length > 40000 && f.length < 3e6, 'con renders y liviano: ' + f.length);
    const d = await page.evaluate(() => ({ claves: Object.keys(window.__pdf.items[0]).sort(), imgs: window.__pdf.items[0].imgs.map(i => [i.pie, i.data.length > 10000]), total: window.__pdf.total }));
    assert.deepEqual(d.claves, ['colores', 'desc', 'final', 'imgs', 'nombre', 'nota', 'planos', 'precio', 'vinetas']); assert.deepEqual(d.imgs, [['Vista general', true], ['Por dentro, con las luces encendidas', true]]);
    assert.equal(d.total, await page.evaluate(() => CHPropuestas.calcular(CHCotizar.int.cotAbierta()).final)); await espera(page, 800);
    assert.equal((await db(page, 'taller-cotizaciones')).cotprueba.estado, 'pendiente'); assert.deepEqual(errores, []); await ctx.close();
  });
  it('PDF: imágenes sin fondo y recortadas, cada espacio completo en una hoja, hojas llenas y nada fuera de los bordes', async () => {
    const { page, ctx, errores } = await listo();
    const r = await page.evaluate(async () => { const c = CHCotizar.int.cotAbierta(), sc = CHPropuestas.escena(c.espacios[0]), im = await CHTres.foto(sc, { w: 900, h: 500, papel: [246, 241, 234], espera: 30 });
      const i = new Image(); i.src = im.data; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const q = k.getContext('2d'); q.drawImage(i, 0, 0); const esq = [...q.getImageData(i.width - 3, 2, 1, 1).data].slice(0, 3);
      const caso = async n => { const items = Array.from({ length: n }, (_, j) => { const e = c.espacios[j % 3]; return { nombre: 'Espacio ' + (j + 1), desc: 'Fabricación e instalación de mueble a la medida en melamina RH.', vinetas: Array.from({ length: 5 + (j % 3) }, (_, v) => 'Detalle número ' + (v + 1) + ' de lo que lleva').join('\n'), nota: j % 2 ? '' : 'No incluye electrodomésticos.', precio: 1e7, final: 1e7, imgs: [{ ...im, pie: 'Vista general' }, { ...im, pie: 'Por dentro' }], planos: CHPdf.planos(CHPropuestas.escena(e)), colores: ['Taupe', 'Rovere'].slice(0, 1 + (j % 2)) }; });
        const hacer = CHPdf.documento, H = [], mal = [], fondo = []; CHPdf.documento = async o => { const d = await hacer(o), t = d.text.bind(d); d.text = (x, a, b, op) => { const p = d.getCurrentPageInfo().pageNumber; [].concat(x).forEach(l => (H[p] ||= []).push(l)); if (b < 8 || b > 291 || a < 8 || a > 202) mal.push(p + ': ' + x); if (b < 283) fondo[p] = Math.max(fondo[p] || 0, b); return t(x, a, b, op); }; return d; };
        await CHPdf.generar({ cliente: 'Cliente', ubicacion: 'Lugar', telefono: '', items, precio: 1e7 * n, total: 1e7 * n, anticipo: 6e6 * n, mesones: [], cfg: { ...CHPresu.CFG }, empresa: CHPropuestas.empresa(), ver: '' }); CHPdf.documento = hacer;
        items.forEach(it => { const p = H.findIndex(h => h && h.includes(it.nombre)); if (H[p].filter(x => /^Detalle/.test(x)).length < 5 || !H[p].includes('Medidas (mm)')) mal.push(it.nombre + ' partido'); }); return { mal, hojas: H.length - 1, fondo: fondo.slice(1).map(Math.round) }; };
      return { esq, rec: [im.w, im.h], casos: [await caso(1), await caso(2), await caso(3), await caso(6)] }; });
    r.esq.forEach((v, i) => assert.ok(Math.abs(v - [246, 241, 234][i]) <= 2, 'la esquina es del color de la hoja: ' + r.esq)); assert.ok(r.rec[0] < 900 || r.rec[1] < 500, 'recortada a lo que se ve');
    r.casos.forEach(x => { assert.deepEqual(x.mal, []); x.fondo.slice(0, -1).forEach(f => assert.ok(f > 245, 'hoja llena: ' + x.fondo)); }); assert.deepEqual(r.casos.map(x => x.hojas).slice(0, 3), [2, 3, 3]); assert.deepEqual(errores, []); await ctx.close();
  });
});

describe('Presupuesto y lista de precios', () => {
  it('días sugeridos como en las cotizaciones hechas a mano, bisagras inox a elección y mesón en piedra como opción aparte del total', async () => {
    const { page, ctx, errores } = await listo({ hash: 'c-cotprueba', cot: { ...cotLista(), estado: 'pendiente' } }).catch(() => ({}));
    assert.deepEqual(await page.evaluate(() => [1, 4, 7].map(CHPresu.diasSugeridos)), [1.5, 6, 10.5]);
    await page.click('[data-opver=costos]'); const tot = () => texto(page, '.pz-total b'), antes = await tot(); assert.match(await texto(page, '.pz-meson'), /Mesón en granito.*Mesón en quartzone/s); assert.equal(await page.inputValue('[data-pmeson]'), '5');
    await page.fill('[data-pmeson]', '4'); await page.press('[data-pmeson]', 'Tab'); await espera(page, 100); assert.match(await texto(page, '.pz-meson'), /\$400\.000.*\$800\.000/s); assert.equal(await tot(), antes, 'el mesón no suma al total');
    await page.check('[data-pinox]'); await espera(page, 100); assert.notEqual(await tot(), antes, 'inox cambia el precio'); assert.deepEqual(errores, []); await ctx.close();
  });
  it('cuentas a mano: láminas a media lámina, cantos por metro, herrajes, días y ganancia sobre el precio', async () => {
    const { page, ctx, errores } = await listo({ hash: 'q-cotprueba' });
    const r = await page.evaluate(P => {
      const d = { piezas: [{ nombre: 'Lateral', cant: 2, largo: 2000, ancho: 600, grosor: 15, cantos: '1·0·0·0' }, { nombre: 'Puerta', cant: 1, largo: 1000, ancho: 500, grosor: 15, cantos: '2·2·2·2' }, { nombre: 'Fondo', cant: 1, largo: 2000, ancho: 900, grosor: 6, cantos: '0·0·0·0' }],
        herrajes: [{ nombre: 'Bisagra cazoleta 35 mm cierre lento', cant: 3 }, { nombre: 'Riel oculto 450 mm (par)', cant: 2 }, { nombre: 'Cinta LED en los 2 laterales (m)', cant: 1.5 }, { nombre: 'Campana empotrada 60 × 10 cm (la compra el cliente)', cant: 1 }] };
      return { a: CHPresu.espacio([{ color: 'Taupe', d }], P, {}, { dias: { carpintero: 2, ayudante: 1 }, proyecto: true }), b: CHPresu.cantidades([{ color: 'Blanco', d }], CHPresu.CFG).q,
        c: CHPresu.cantidades([{ color: 'Taupe', d: { piezas: [['ranura fondo 6 mm a 15 mm', 2], ['maní chaflán en un lado largo', 1], ['reengruese: 2 piezas pegadas', 8], ['reengruese: 2 piezas pegadas', 2]].map(([detalle, cant]) => ({ nombre: 'x', cant, largo: 300, ancho: 300, grosor: 15, cantos: '0·0·0·0', detalle })), herrajes: [{ nombre: 'Soporte de tubo', cant: 2 }] } }], CHPresu.CFG).q };
    }, PRECIOS);
    const q = Object.fromEntries(r.a.lineas.map(l => [l.k, l.cant]));
    /* 2,9 m² / (5,246 × 0,85) = 0,65 → 1 lámina; fondo 1,8 m² → 0,5; canto flexible 2 × 2 m; rígido 2 × (1 + 0,5) m */
    assert.deepEqual([q['mel-color'], q.fondo6, q['cflex-color'], q['crig-color'], q['pegado-flex'], q['pegado-rig'], q.corte], [1, 0.5, 4.36, 3.27, 4, 3, 1], 'se compra 9 % más canto del que se pega; el corte va por lámina');
    assert.deepEqual([q.bisagra, q['riel-45'], q.led, q['led-perfil'], q.carpintero, q.ayudante, q.fijos, q.pegante, q.acarreo], [3, 2, 1.5, 1.5, 2, 1, 1.5, 1, 1.2]);   // costos fijos: 70 % de los días; acarreo: 1,2 viajes
    assert.equal(r.b['mel-blanca'], 1); assert.equal(r.b['mel-color'], undefined); assert.equal(r.b['cflex-blanco'], 4.36); assert.deepEqual([r.c.ranura, r.c.chaflan, r.c.sanduche, r.c['tubo-sop']], [2, 1, 2, 2], 'servicios como los cobra Madecentro: ranura y chaflán por pieza, reengruese por tablero');
    const sub = r.a.lineas.reduce((a, l) => a + l.sub, 0); assert.equal(Math.round(r.a.sub), Math.round(sub));
    assert.equal(Math.round(r.a.total), Math.round(sub * 1.07 / 0.8), '5 % imprevistos + 2 % herramientas, ganancia 20 % del precio'); assert.equal(r.a.final, Math.round(sub * 1.07 / 0.8 / 10000) * 10000);
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('los precios de proveedor ya vienen en la app; solo falta la mano de obra, que se escribe una vez y no está en el código', async () => {
    const { page, ctx, errores } = await listo({ precios: null, hash: 'c-cotprueba' }); await page.click('[data-opver=costos]');
    assert.match(await texto(page, '.pz-aviso'), /Faltan precios para cotizar: Carpintero, Ayudante, costo fijos.*costos administrativos/); assert.ok(await page.isDisabled('#pz-pdf')); await page.click('.pz-aviso [data-ir=cotizar-precios]'); await espera(page, 200);
    assert.match(await texto(page, '#pz-lista'), /48 de 56 con precio · precios de costos\.md del \d\d\/\d\d\/\d{4}/); assert.match(await texto(page, '#pz-fprecios h3'), /Trabajadores/, 'lo que falta va de primero'); assert.match(await texto(page, '#pz-fprecios'), /Esquinero magic corner por und · por confirmar \(Madecentro/); assert.equal(await page.$('input[type=file]#pz-xlsx'), null, 'ya no se sube ningún archivo');
    for (const k of ['carpintero', 'ayudante', 'fijos', 'admin', 'vid-mo']) assert.equal(await page.inputValue(`[data-pprecio=${k}]`), '', k + ' no va en el código');
    for (const k of ['carpintero', 'ayudante', 'fijos', 'admin']) await page.fill(`[data-pprecio=${k}]`, '10.000'); await page.fill('[data-pprecio=patas]', '3.000'); await page.fill('[data-pprecio=platera]', ''); await page.fill('[data-pemp=direccion]', 'Calle de prueba 1');
    await page.click('#pz-fprecios [type=submit]'); await espera(page, 400);
    const d = JSON.parse((await db(page, 'taller-precios')).datos); assert.deepEqual(d.precios, { carpintero: 10000, ayudante: 10000, fijos: 10000, admin: 10000, patas: 3000, platera: null }, 'solo se guarda lo que se cambió'); assert.equal(d.empresa.direccion, 'Calle de prueba 1'); assert.ok(d.base);
    assert.match(await texto(page, '#pz-lista'), /51 de 56.*último cambio .* por /); assert.equal(await page.inputValue('[data-pprecio=platera]'), '', 'sin precio a propósito: no vuelve el de fábrica');
    await page.fill('[data-pprecio=patas]', 'x'); await page.click('#pz-fprecios [type=submit]'); await espera(page, 200); assert.match(await texto(page, '#toast'), /solo números/); await page.evaluate(() => { location.hash = 'c-cotprueba'; }); await espera(page, 300);
    const t0 = pesos(await texto(page, '.pz-total b')); assert.ok(t0 > 100000); assert.equal(await page.inputValue('[data-pcfg=util]'), '20', 'sale en 20 % y se puede cambiar'); await page.fill('[data-pcfg=util]', '30'); await page.press('[data-pcfg=util]', 'Tab'); await espera(page, 200); assert.ok(pesos(await texto(page, '.pz-total b')) > t0, 'más ganancia, más precio');
    assert.match(await texto(page, '.pz'), /Por confirmar con el proveedor:.*magic corner/); assert.ok(!(await page.isDisabled('#pz-pdf'))); await page.click('[data-tab=costos]'); await espera(page, 200); assert.match(await texto(page, '#c-lista'), /51 de 56 con precio/); assert.deepEqual(errores, []); await ctx.close();
  });
  it('costos.md: se descarga con todo lo que se está usando y con él se vuelven a escribir los precios de fábrica, sin la mano de obra', async () => {
    const { page, ctx, errores } = await listo({ precios: { carpintero: 1000, ayudante: 1000, fijos: 1000, admin: 1000, platera: 91000 }, hash: 'cotizar-precios' });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#pz-bajar')]); assert.equal(dl.suggestedFilename(), 'costos.md'); const md = await readFile(await dl.path(), 'utf8'), { filas, fecha } = leerCostos(md), f = k => filas.find(x => x.clave === k);
    assert.equal(filas.length, 56); assert.match(fecha, /^\d{4}-\d\d-\d\d$/); assert.deepEqual([f('platera').precio, f('platera').origen], [91000, 'Cambiado en la app']); assert.deepEqual([f('carpintero').precio, f('carpintero').origen], [1000, 'Privado']);
    const cod = codigoCostos({ filas, fecha }), base = await import('../taller/propuestas/precios-base.js'), nuevo = await import('data:text/javascript,' + encodeURIComponent(cod));
    assert.deepEqual({ ...nuevo.BASE, platera: 0 }, { ...base.BASE, platera: 0 }, 'ida y vuelta: queda igual'); assert.equal(nuevo.BASE.platera, 91000); assert.deepEqual(nuevo.REF, base.REF); assert.deepEqual([...nuevo.FACTURA].sort(), [...base.FACTURA].sort()); for (const k of base.PRIVADAS) assert.ok(!(k in nuevo.BASE) && !(k in base.BASE), k + ' es privado');
    assert.throws(() => leerCostos(md.replace('| 91.000 |', '| noventa |')), /no se entiende/); assert.throws(() => leerCostos(md + '\n| platera | Platera | 5 | und | x |'), /clave repetida platera/); assert.deepEqual(errores, []); await ctx.close();
  });
  it('la lista que se había subido con el Excel viejo no pisa los precios de costos.md; la mano de obra de ahí sí se conserva', async () => {
    const seed = conProyectos(); seed['taller-precios'] = { datos: JSON.stringify({ precios: { 'mel-color': 580000, carpintero: 1000, ayudante: 1000, fijos: 1000, admin: 1000 }, empresa: { direccion: 'Calle 1' } }), actualizado: 5, por: 'Nicolás' };
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed }); await entrar(page, 'nicolas'); await page.evaluate(() => { location.hash = 'cotizar-precios'; }); await espera(page, 400);
    assert.notEqual(await page.inputValue('[data-pprecio=mel-color]'), '580.000'); assert.equal(await page.inputValue('[data-pprecio=carpintero]'), '1.000'); assert.equal(await page.inputValue('[data-pemp=direccion]'), 'Calle 1'); assert.equal(await page.$('#pz-fact'), null); assert.deepEqual(errores, []); await ctx.close();
  });
  it('si se cambia a mano un precio que tiene factura lo dice y se devuelve con un toque, sin tocar la mano de obra', async () => {
    const { page, ctx, errores } = await listo({ precios: { 'mel-color': 580000, 'crig-color': 5200, carpintero: 1000, ayudante: 1000, fijos: 1000, admin: 1000, platera: 80000 }, hash: 'cotizar-precios' });
    assert.match(await texto(page, '#pz-fprecios'), /Melamina de color por lámina · en la última factura: \$\d/); await page.click('#pz-fact'); await espera(page, 400);
    assert.match(await texto(page, '#pz-carga'), /ya se cotiza con los precios de las facturas/); assert.equal(await page.$('#pz-fact'), null); assert.notEqual(await page.inputValue('[data-pprecio=mel-color]'), '580.000'); assert.equal(await page.inputValue('[data-pprecio=carpintero]'), '1.000');
    const d = JSON.parse((await db(page, 'taller-precios')).datos).precios; assert.ok(!('mel-color' in d) && d.carpintero === 1000); assert.deepEqual(errores, []); await ctx.close();
  });
  it('dos jefes: lo que cambia uno sin señal se junta con lo que cambió el otro', async () => {
    const { page, ctx, errores } = await listo({ hash: 'cotizar-precios' }); await espera(page, 600); await page.evaluate(() => { const f = document.querySelector('[data-pprecio=riel-45]'); f.focus(); f.value = '51.000'; });
    await page.evaluate(() => { const v = window.__mockDB.get('taller-precios'), d = JSON.parse(v.datos); d.precios.tubo = 777; window.__mockDB.set('taller-precios', { ...v, datos: JSON.stringify(d), actualizado: Date.now() + 5, por: 'Ale' }); }); await espera(page, 200);
    await page.click('#pz-fprecios [type=submit]'); await espera(page, 400); const d = JSON.parse((await db(page, 'taller-precios')).datos).precios; assert.equal(d['riel-45'], 51000); assert.equal(d.tubo, 777, 'el precio de Ale sigue'); assert.equal(await page.inputValue('[data-pprecio=tubo]'), '777'); assert.deepEqual(errores, []); await ctx.close();
  });
  it('la lista y costos.md piden usuario y PIN de jefe: sin entrar no se ven y el constructor tampoco', async () => {
    const r = await abrir(env, '/taller/#cotizar-precios', { seed: conProyectos() }); assert.ok(await r.page.isVisible('#v-login')); assert.equal(await r.page.$('#pz-bajar'), null);
    await entrar(r.page, 'nicolas'); await espera(r.page, 400); assert.ok(await r.page.isVisible('#pz-bajar'), 'el link directo abre la lista después de entrar'); await r.ctx.close();
    const t = await listo({ usuario: 'tomas', hash: 'cotizar-precios' }); assert.equal(await t.page.$('#pz-bajar'), null); await t.ctx.close();
  });
});
