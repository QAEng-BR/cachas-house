/* Las 3 variantes de un espacio y las partes de la elegida. */
import * as Cotizar from '../cotizar/publico.js';
import { B, copia } from './base.js';

/* ─── variantes: A es la que armó el jefe; B y C cambian los módulos, nunca las medidas ni lo que está fijo ─── */
function conPared(e, fn) {
  const c = copia(e);
  Cotizar.paredes(c).forEach(p => {
    const z = copia(Cotizar.zonasDe(c, p.s));
    fn(z, p, c);
    c.paredes[p.s.id] = z;
  });
  return c;
}
export function variantes(e) {
  const v = [{ k: 'A', n: 'La que armaste', e }],
    add = (n, c) => {
      if (!Cotizar.choquesEsp(c).length && JSON.stringify(c.paredes) !== JSON.stringify(conPared(e, () => {}).paredes))
        v.push({ k: 'ABC'[v.length], n, e: c });
    };
  if (e.tipo === 'cocina') {
    add(
      'Más cajones',
      conPared(e, (z, p, c) => CHPresets.reglasCocina(c, p, z, ['cajones'])),
    );
    add(
      'Vitrinas con luz',
      conPared(e, (z, p, c) => CHPresets.reglasCocina(c, p, z, ['vitrinas'])),
    );
  } else if (e.tipo === 'closet') {
    add(
      'Más cajones y entrepaños',
      conPared(e, (z, p, c) => {
        z.cl = {
          ...(z.cl || {}),
          dist: Cotizar.closetDe(c, p, z).cuerpos.map((q, i) => (i % 2 ? q.dist : 'cajonera-ent')),
          cj: null,
          en: null,
        };
      }),
    );
    const t =
      Cotizar.paredes(e)
        .map(p => (Cotizar.zonasDe(e, p.s).cl || {}).tipoP)
        .find(Boolean) || 'batientes';
    add(
      t === 'corredizas' ? 'Walking closet (sin puertas)' : 'Puertas corredizas',
      conPared(e, z => {
        z.cl = { ...(z.cl || {}), tipoP: t === 'corredizas' ? 'walkin' : 'corredizas' };
      }),
    );
  } else if (e.tipo === 'tv') {
    const n0 = v.length;
    for (const lado of ['ambos', 'der', 'izq'])
      if (v.length === n0)
        add(
          lado === 'ambos' ? 'Con dos torres de vitrina' : 'Con torre de vitrina',
          conPared(e, z => {
            z.tv = { ...(z.tv || {}), vLado: lado, vTipo: 'vitrina', vX: null, vP: null, vPiso: null };
          }),
        );
    const tiene = Cotizar.paredes(e).some(p => (Cotizar.zonasDe(e, p.s).tv || {}).rec);
    add(
      tiene ? 'Sin listones' : 'Con listones en la pared',
      conPared(e, z => {
        z.tv = { ...(z.tv || {}), rec: !tiene };
      }),
    );
  }
  return v;
}
export const elegida = e => {
  const v = variantes(e);
  return v.find(x => x.k === e.var) || v[0];
};
/* luz de ambiente: Nicolás la incluye siempre (68); bajo las alacenas en cocina y arriba dentro de cada cuerpo en closet. Se quita con espacio.led = false */
export function ledDe(e, p, z) {
  if (e.led === false) return [];
  if (e.tipo === 'cocina' && z.altos) {
    const lay = Cotizar.cocinaDe(e, p, z);
    return lay.altos
      .filter(m => !/^(campana|sobre-nevera|ninguna)$/.test(m.tipo) && !m.y0)
      .map(m => ({ x: m.x, w: m.w, h: 6, y: lay.alac0 - 7, z: Math.round(B().R.alacena.fondo / 2) - 6, m: m.w }));
  }
  if (e.tipo === 'closet' && z.closet) {
    const lay = Cotizar.closetDe(e, p, z),
      G = B().R.grosor;
    return lay.cuerpos.flatMap(c =>
      [c.x + G, c.x + c.w - G - 6].map((x, i) => ({
        x,
        w: 6,
        y: lay.Z + G + 20,
        h: lay.alto - 2 * G - 40,
        z: lay.fondo - 60,
        m: lay.alto - 2 * G,
        luz: i ? 0 : c.w / 2 - G,
      })),
    );
  } // en los dos laterales, de arriba a abajo
  if (e.tipo === 'tv' && z.mueble) {
    // detrás del panel del TV o del recubrimiento: una cinta por cada lado (102)
    const lay = Cotizar.tvDe(e, p, z),
      q = lay.tabla || lay.rec;
    if (!q) return [];
    return [q.x - 8, q.x + q.w + 2].map((x, i) => ({ x, w: 6, y: q.y + 20, h: q.h - 40, z: 4, lz: 170, m: q.h, luz: i ? 60 : -60 }));
  }
  return [];
}
/* ─── despiece de todo el espacio, junto por color ─── */
export function partesDe(e) {
  const Q = Cotizar,
    por = new Map();
  let nMod = 0;
  const H = e.techo || Q.ALTOS.techo,
    base = Q.colorEsp(e),
    arriba = Q.color2Esp(e) || base;
  const add = (color, d) => {
    if (!por.has(color)) por.set(color, []);
    por.get(color).push(d);
  };
  const cu = {
    bajos: 0,
    altos: 0,
    torres: 0,
    cuerpos: 0,
    maleteros: 0,
    tv: 0,
    verts: 0,
    sueltos: 0,
    tipoP: '',
    islas: 0,
    colores: new Set(),
    rec: false,
    tabla: false,
    flotante: false,
  };
  for (const p of Q.paredes(e)) {
    const z = Q.zonasDe(e, p.s);
    for (const x of Q.partesPared(e, p)) {
      add(x.color, x.d);
      nMod += x.n;
      if (x.color) cu.colores.add(x.color);
    }
    if (e.tipo === 'cocina' && (z.bajos || z.altos)) {
      const lay = Q.cocinaDe(e, p, z),
        b = lay.bajos.filter(m => m.tipo !== '_nevera'),
        t = b.filter(m => /^torre/.test(m.tipo)).length;
      cu.torres += t;
      cu.bajos += b.length - t;
      cu.altos += lay.altos.filter(m => m.tipo !== 'ninguna').length;
    }
    if (z.closet) {
      const lay = Q.closetDe(e, p, z);
      cu.cuerpos += lay.cuerpos.length;
      if (lay.maletero) cu.maleteros += lay.cuerpos.length;
      cu.tipoP = (z.cl || {}).tipoP || cu.tipoP;
    }
    if (e.tipo === 'tv' && z.mueble) {
      const lay = Q.tvDe(e, p, z);
      cu.tv += lay.mods.length;
      cu.verts += lay.verts.length;
      cu.rec = cu.rec || !!lay.rec;
      cu.tabla = cu.tabla || !!lay.tabla;
      cu.flotante = cu.flotante || lay.flotante;
    }
    cu.sueltos += (z.sueltos || []).length;
    const ml = ledDe(e, p, z).reduce((a, l) => a + l.m, 0) / 1000;
    if (ml)
      add(base, {
        piezas: [],
        herrajes: [
          {
            nombre:
              e.tipo === 'cocina'
                ? 'Cinta LED bajo las alacenas (m)'
                : e.tipo === 'tv'
                  ? 'Cinta LED detrás del panel del TV (m)'
                  : 'Cinta LED en los laterales del closet (m)',
            cant: Math.round(ml * 100) / 100,
            unidad: 'm',
          },
        ],
      });
  }
  return { partes: [...por].map(([color, ds]) => ({ color, d: B().juntar(ds) })), nMod, cu };
}
