/* El despiece de la app contra módulos que el taller ya cortó y armó (Excel de corte y láminas de armado de 2026).
   Cada caso: el módulo como lo hace la app y sus piezas: nombre → [cantidad, largo, ancho]. Iguales a las reales, salvo donde el taller varía de un
   proyecto a otro: entrepaños de las torres (se cortaron de 260 a 268 en fondos de 300; la regla que dio Brahian es fondo − 30), frente de cajón de closet (200 en vez de 197) y 2 mm en algún fondo. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { entorno, abrir } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

const CASOS = [
  ['bajo de lavaplatos de 700', B => B.moduloCocina('fregadero', 'bajo', 700, 660, { f: 550 }), { Lateral: [2, 645, 550], Piso: [1, 700, 550], 'Amarre trasero': [2, 670, 100] }],
  ['puertas del bajo de 800 de alto', B => B.moduloCocina('fregadero', 'bajo', 800, 800, { f: 600 }), { Puerta: [2, 760, 397], Lateral: [2, 785, 600], Gola: [2, 770, 70] }],
  ['bajo de 2 cajones de 710', B => B.moduloCocina('cajones2', 'bajo', 710, 660, { f: 550 }), { 'Frente de cajón': [1, 707, 295], 'Lateral de cajón': [2, 440, 155], 'Frente y trasera interna de cajón': [2, 632, 130], 'Piso de cajón': [1, 632, 440], 'Lateral de cubiertero': [2, 440, 95], 'Frente y trasera interna de cubiertero': [2, 632, 70], 'Amarre trasero': [2, 680, 100], 'Amarre delantero': [1, 680, 100], Gola: [2, 680, 70] }],
  ['cajones de un bajo de 800 de alto', B => B.moduloCocina('cajones2', 'bajo', 820, 800, { f: 600 }), { 'Frente de cajón': [1, 817, 365], 'Lateral de cajón': [2, 440, 200], 'Frente y trasera interna de cajón': [2, 742, 175] }],
  ['alacena de 832', B => B.moduloCocina('puertas', 'alto', 832, 564, { f: 340 }), { Lateral: [2, 519, 340], Piso: [1, 832, 340], Techo: [1, 832, 340], 'Amarre trasero': [2, 802, 100], Fondo: [1, 533, 816], Puerta: [2, 561, 413] }],
  ['alacena de la campana', B => B.moduloCocina('campana', 'alto', 630, 980, { f: 330, campana: { w: 600, h: 80 } }), { Lateral: [2, 965, 330], Techo: [1, 630, 330], 'Entrepaño soporte de campana (RG)': [2, 600, 330], 'Amarre trasero': [2, 600, 100], Fondo: [1, 869, 614] }],
  ['cuerpo de closet de 480 × 1900', B => B.MODULOS.closet.despiece({ w: 480, h: 1900, f: 470, dist: 'largo', opt: { cajones: 0, entrepanos: 0 } }), { Lateral: [2, 1870, 470], Piso: [1, 480, 470], Techo: [1, 480, 470], 'Amarre trasero': [3, 450, 100], Fondo: [1, 1884, 464] }],
  ['cuerpo de closet con cajonera entre laterales propios', B => B.MODULOS.closet.despiece({ w: 525, h: 1830, f: 550, dist: 'cajonera' }), { 'Frente de cajón': [4, 459, 197], 'Lateral de cajón': [8, 390, 125], 'Frente y trasera interna de cajón': [8, 417, 100], 'Piso de cajón': [4, 417, 390] }],
  ['maletero de 1570', B => B.despieceMaletero({ w: 1570, h: 425, f: 600, puertas: false }), { Lateral: [2, 395, 600], Piso: [1, 1570, 600], Techo: [1, 1570, 600], 'Amarre trasero': [2, 1540, 100] }],
  ['módulo de TV de 790', B => B.moduloTV('abatible', 790, 365, 380), { Lateral: [2, 335, 380], Piso: [1, 790, 380], 'Amarre superior': [2, 760, 100], 'Amarre trasero': [2, 760, 100] }],
  ['torre iluminada de 400', B => B.moduloVertical('abierto', 400, 1715, 300, 'mueble'), { Lateral: [4, 1685, 300], Piso: [1, 400, 300], Techo: [1, 400, 300], 'Fondo de 15 mm': [1, 1685, 340], 'Entrepaño (RG)': [8, 340, 270] }],
  ['torre iluminada de 380', B => B.moduloVertical('abierto', 380, 1400, 250, 'mueble'), { Lateral: [4, 1370, 250], 'Fondo de 15 mm': [1, 1370, 320], 'Entrepaño (RG)': [6, 320, 220] }],
];

describe('Despiece como lo hace el taller', () => {
  it('las piezas de la app son las que ya se cortaron', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() }); await page.waitForFunction(() => window.CHBiblio);
    for (const [nombre, hacer, quiero] of CASOS) {
      const d = await page.evaluate(`(${hacer.toString()})(CHBiblio)`), sale = {};
      for (const k of Object.keys(quiero)) { const p = d.piezas.find(x => x.nombre === k); sale[k] = p ? [p.cant, p.largo, p.ancho] : null; }
      assert.deepEqual(sale, quiero, nombre);
    }
    assert.deepEqual(errores, []); await ctx.close();
  });
  it('fondos y entrepaños: 6 mm y sencillos en todo; 15 mm y dobles solo en torres iluminadas del TV, y dobles también en el soporte de la campana', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() }); await page.waitForFunction(() => window.CHBiblio);
    const r = await page.evaluate(() => { const B = CHBiblio, L = [];
      for (const t of Object.keys(B.BAJOS)) L.push(['bajo ' + t, B.moduloCocina(t, 'bajo', 950, /^torre/.test(t) ? 2200 : 800)]); for (const t of Object.keys(B.ALTAS)) L.push(['alto ' + t, B.moduloCocina(t, 'alto', 950, 800)]);
      for (const t of Object.keys(B.DIST)) L.push(['closet ' + t, B.MODULOS.closet.despiece({ w: 1000, h: 2000, dist: t })]); for (const t of Object.keys(B.TVTIPOS)) L.push(['tv ' + t, B.moduloTV(t, 1000, 400, 400)]);
      for (const t of Object.keys(B.VERTICAL)) L.push(['torre ' + t, B.moduloVertical(t, 400, 1600, 350, 'mueble')]);
      return L.map(([n, d]) => [n, d.piezas.some(p => /\(RG\)/.test(p.nombre)), d.piezas.some(p => p.nombre === 'Fondo de 15 mm'), (d.piezas.find(p => p.nombre === 'Entrepaño (RG)') || {}).ancho]); });
    assert.deepEqual(r.filter(x => x[1]).map(x => x[0]).sort(), ['alto campana', 'torre abierto', 'torre cajones', 'torre mixto', 'torre vitrina']); assert.deepEqual(r.filter(x => x[2]).map(x => x[0]).sort(), ['torre abierto', 'torre cajones', 'torre mixto', 'torre vitrina']);
    r.filter(x => x[2]).forEach(x => assert.equal(x[3], 320, 'entrepaño 3 cm menos profundo que la torre')); assert.deepEqual(errores, []); await ctx.close();
  });
  it('gola corrida: una sola pieza por fila, rebaje solo entre muebles, y las puntas completas (como la barra de 1600: gola de 1570)', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() }); await page.waitForFunction(() => window.CHBiblio);
    const r = await page.evaluate(() => { const B = CHBiblio, f = L => { let x = 0; const b = L.map(([tipo, w]) => { const m = { tipo, w, x }; x += w; return m; }), g = B.golasCorridas(b); return { g: g.map(q => q.piezas.map(p => [p.cant, p.largo, p.ancho])), m: b.map(m => (m.gola ? '' + m.gola.i + m.gola.d : '-')).join(' '), b }; };
      const a = f([['puertas', 800], ['cajones2', 800]]), lat = a.b.map(m => B.moduloCocina(m.tipo, 'bajo', m.w, 800, { gola: m.gola }).piezas.filter(p => /^(Lateral|Gola|Amarre (superior|delantero))$/.test(p.nombre)).map(p => [p.nombre, p.cant, /rebaje/.test(p.detalle)]));
      return { a: a.g, am: a.m, lat, tres: f([['puertas', 500], ['fregadero', 800], ['puertas', 500]]), corte: f([['puertas', 600], ['puertas', 600], ['_nevera', 800], ['puertas', 600], ['horno', 600], ['puertas', 600], ['cajones2', 700]]), larga: f([['puertas', 900], ['puertas', 900], ['puertas', 900], ['puertas', 900]]), solo: B.moduloCocina('puertas', 'bajo', 600, 800).piezas.filter(p => p.nombre === 'Gola').map(p => [p.cant, p.largo]) }; });
    assert.deepEqual([r.a, r.am], [[[[2, 1570, 70]]], '01 10']); assert.deepEqual(r.lat, [[['Lateral', 1, false], ['Lateral', 1, true]], [['Lateral', 1, false], ['Lateral', 1, true], ['Amarre superior', 1, false], ['Gola', 2, false]]]);
    assert.equal(r.tres.m, '01 11 10', 'el del medio lleva rebaje en los dos; las puntas solo por dentro'); assert.equal(r.corte.m, '01 10 - - - 01 10', 'nevera y horno cortan la gola'); assert.deepEqual(r.corte.g, [[[2, 1170, 70]], [[2, 1270, 70]]]);
    assert.deepEqual(r.larga.g, [[[2, 1785, 70], [2, 1785, 70]]], 'más larga que la lámina: empalme en la unión de dos muebles'); assert.deepEqual(r.solo, [[2, 570]], 'un mueble solo lleva su gola'); assert.deepEqual(errores, []); await ctx.close();
  });
  it('nevera: 2 cm de aire por lado y una tabla de piso a techo, del color de arriba, solo donde sigue la cocina; ahí arrancan los muebles', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() }); await page.waitForFunction(() => window.CHPropuestas);
    const r = await page.evaluate(() => { const B = CHBiblio, H = 2400, f = (L, d, mas = []) => { const l = B.distribuirCocina(L, H, [{ t: 'nevera', d, w: 700, piso: 0, alto: 1800 }, ...mas], {}, {}), n = l.bajos.find(m => m.nevera), s = l.altos.find(m => m.tipo === 'sobre-nevera'); return { t: n.tablas, s: [s.x, s.w], izq: l.bajos.filter(m => m.x < n.x).map(m => m.x + m.w).pop(), der: (l.bajos.find(m => m.x > n.x) || {}).x, rel: l.rellenos.filter(q => q.zona === 'bajo').length, pz: B.despieceCocina(l, H).piezas.filter(p => /nevera/.test(p.nombre)).map(p => [p.cant, p.largo, p.ancho]) }; };
      const Q = CHCotizar.int, e = { id: 'x', tipo: 'cocina', techo: H, color: 'Taupe', color2: 'Nogal Europeo', tramos: Q.plantilla('cocina', 'lineal'), bloques: [], paredes: {} }; e.bloques = [{ id: 'n', t: 'nevera', p: Q.paredes(e)[0].s.id, d: 20, w: 700, piso: 0, alto: 1800 }];
      const parte = Q.partesPared(e, Q.paredes(e)[0]).find(x => /nevera/.test(x.nombre) && !x.k), sol = CHPropuestas.escena(e).marcos[0].mods.filter(m => m.solido && m.w === 15);
      return { pared: f(3600, 20), medio: f(4000, 1500), fin: f(3600, 2880), puerta: f(3600, 20, [{ t: 'puerta', d: 760, w: 800, piso: 0, alto: 2000 }]), color: parte.color, sol: sol.map(m => [m.x, m.y, m.h, m.color]) }; });
    assert.deepEqual(r.pared, { t: [740], s: [0, 740], der: 755, rel: 0, pz: [[1, 2400, 600]], izq: undefined }); assert.deepEqual([r.medio.t, r.medio.s, r.medio.izq, r.medio.der, r.medio.pz], [[1465, 2220], [1480, 740], 1465, 2235, [[2, 2400, 600]]]);
    assert.deepEqual([r.fin.t, r.fin.s, r.fin.izq, r.fin.pz], [[2845], [2860, 740], 2845, [[1, 2400, 600]]]); assert.deepEqual(r.puerta.t, [], 'si al lado hay una puerta no hay cocina que separar'); assert.equal(r.color, 'Nogal Europeo'); assert.deepEqual(r.sol, [[740, 0, 2400, 'Nogal Europeo']]); assert.deepEqual(errores, []); await ctx.close();
  });
});
