/* El despiece de la app contra módulos que el taller ya cortó y armó (Excel de corte y láminas de armado de 2026).
   Cada caso: el módulo como lo hace la app y sus piezas: nombre → [cantidad, largo, ancho]. Iguales a las reales, salvo donde el taller varía de un
   proyecto a otro: entrepaños de las torres (a veces 8 mm más hondos o uno más), frente de cajón de closet (200 en vez de 197) y 2 mm en algún fondo. */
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
  ['torre iluminada de 400', B => B.moduloVertical('abierto', 400, 1715, 300, 'mueble'), { Lateral: [4, 1685, 300], Piso: [1, 400, 300], Techo: [1, 400, 300], 'Fondo de 15 mm': [1, 1685, 340], 'Entrepaño (RG)': [8, 340, 260] }],
  ['torre iluminada de 380', B => B.moduloVertical('abierto', 380, 1400, 250, 'mueble'), { Lateral: [4, 1370, 250], 'Fondo de 15 mm': [1, 1370, 320], 'Entrepaño (RG)': [6, 320, 210] }],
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
});
