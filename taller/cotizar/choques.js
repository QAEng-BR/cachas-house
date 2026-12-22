/* Muebles y bloques que se cruzan en una pared (en rojo, y no dejan seguir). */
import { ALTOS, BLQ, NO_ESQ, RB, SUELO } from './datos.js';
import { paredes, zonasDe, zonasEsq } from './geometria.js';
import { cocinaDe } from './cocina.js';
import { tvDe } from './tv.js';
import { closetDe } from './closet.js';

/* ─── choques: un mueble que se puede mover no puede quedar encima de otro, de una puerta, ventana o columna, ni fuera de la pared ─── */
function piezasFrente(e, p, z) {
  const H = e.techo || ALTOS.techo,
    Z = RB.bajo.zocalo,
    out = [];
  const add = (id, nombre, x0, x1, y0, y1, movil) => out.push({ id, nombre, x0, x1, y0, y1, movil });
  for (const b of e.bloques.filter(x => x.p === p.s.id)) {
    const B = BLQ[b.t];
    if (!B || B.punto) continue;
    if (b.t === 'horno') {
      add('b:' + b.id, 'el horno', b.d, b.d + b.w, 0, RB.bajo.zocalo + RB.bajo.alto, false);
      Object.assign(out[out.length - 1], { soloEsq: true, bid: b.id, t: b.t });
      continue;
    } // el horno puede ir debajo de la estufa o en una torre: solo cuenta la esquina
    const linea = /^(estufa|lavaplatos)$/.test(b.t); // van dentro de los módulos: solo chocan con otros elementos fijos
    add(
      'b:' + b.id,
      (b.t === 'lavaplatos' ? 'el ' : 'la ') + B.n.toLowerCase(),
      b.d,
      b.d + b.w,
      linea ? 0 : b.piso || 0,
      linea ? RB.bajo.zocalo + RB.bajo.alto + RB.bajo.meson : b.alto ? (b.piso || 0) + b.alto : H,
      false,
    );
    Object.assign(out[out.length - 1], { blq: SUELO.test(b.t), linea, bid: b.id, t: b.t });
  }
  zonasEsq(e, p).forEach(([a, c], i) => {
    add('q:' + i, 'la esquina (ahí solo va el esquinero mágico)', a, c, 0, RB.bajo.zocalo + RB.bajo.alto, false);
    out[out.length - 1].esq = true;
  }); // en las esquinas solo va el esquinero mágico
  if (e.tipo === 'cocina' && (z.bajos || z.altos)) {
    const lay = cocinaDe(e, p, z);
    let bi = 0,
      ai = 0;
    lay.bajos.forEach(m => {
      if (m.tipo === '_nevera') return;
      bi++;
      add(
        'k:' + m.key,
        (/^torre/.test(m.tipo) ? 'la torre B' : 'B') +
          bi +
          ({ lavaplatos: ' (lavaplatos)', estufa: ' (estufa)', horno: ' (horno)' }[m.fijo] || ''),
        m.x,
        m.x + m.w,
        0,
        lay.Z + (/^torre/.test(m.tipo) ? H - lay.Z : RB.bajo.alto),
        false,
      );
      out[out.length - 1].kb = true;
      if (/^torre/.test(m.tipo)) out[out.length - 1].torre = true;
    });
    lay.altos.forEach(m => {
      ai++;
      const y0 = m.y0 || lay.alac0;
      add('k:' + m.key, 'A' + ai, m.x, m.x + m.w, y0, y0 + (m.h || lay.alac1 - lay.alac0), false);
    });
  }
  if (z.closet) {
    const lay = closetDe(e, p, z);
    lay.cuerpos.forEach(c => add('c:' + c.i, 'C' + (c.i + 1), c.x, c.x + c.w, 0, lay.top + lay.maletero, false));
  }
  if (e.tipo === 'tv' && z.mueble) {
    const lay = tvDe(e, p, z);
    add('tvm', 'el mueble de TV', lay.x, lay.x + lay.ancho, lay.flotante ? lay.piso : 0, (lay.flotante ? lay.piso : Z) + lay.alto, true);
    lay.verts.forEach(v =>
      add(
        'v:' + v.lado,
        'el vertical ' + (v.lado === 'izq' ? 'izquierdo' : 'derecho'),
        v.x,
        v.x + v.w,
        v.flotante ? v.piso : 0,
        v.piso + v.h,
        true,
      ),
    );
    add('tv', 'el TV', lay.tv.x, lay.tv.x + lay.tv.w, lay.tv.y, lay.tv.y + lay.tv.h, true);
  }
  (z.sueltos || []).forEach((m, i) => add('s:' + m.id, 'S' + (i + 1), m.x, m.x + m.w, m.piso === Z ? 0 : m.piso, m.piso + m.h, true));
  return out;
}
export function choquesDe(e, p, z) {
  const ps = piezasFrente(e, p, z),
    L = p.s.l,
    H = e.techo || ALTOS.techo,
    out = [];
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    if (a.movil && (a.x0 < -1 || a.x1 > L + 1 || a.y0 < -1 || a.y1 > H + 1)) out.push({ a, b: null });
    for (let j = i + 1; j < ps.length; j++) {
      const b = ps[j];
      if (a.esq || b.esq) {
        const q = a.esq ? a : b,
          o = a.esq ? b : a;
        if (o.bid && NO_ESQ.test(o.t) && Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1) out.push({ a: o, b: q });
        continue;
      }
      if (a.soloEsq || b.soloEsq) continue;
      if (a.kb && b.kb) {
        if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 3) out.push({ a, b });
        continue;
      } // dos muebles bajos que no caben uno al lado del otro (p. ej. fregadero de 800 y estufa muy pegados)
      if ((a.torre && b.t === 'ventana') || (b.torre && a.t === 'ventana')) {
        if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1) out.push(a.torre ? { a, b } : { a: b, b: a });
        continue;
      } // una torre no puede tapar la ventana
      if (!a.movil && !b.movil && !(a.blq && b.blq)) continue; // dos elementos fijos solo chocan si los dos van en el piso (nevera, lavaplatos…)
      if ((a.linea && !b.blq) || (b.linea && !a.blq)) continue;
      if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1)
        out.push(a.movil ? { a, b } : { a: b, b: a });
    }
  }
  return out;
}
export const blqCruzados = e =>
  new Set(
    choquesEsp(e)
      .flatMap(({ a, b }) => [a, b])
      .filter(x => x && x.bid)
      .map(x => x.bid),
  );
export const choquesEsp = e => paredes(e).flatMap(p => choquesDe(e, p, zonasDe(e, p.s)).map(c => ({ ...c, p })));
export function svgChoques(e, p, z, Y, u) {
  let s = '';
  for (const { a, b } of choquesDe(e, p, z)) {
    for (const r of [a, b])
      if (r) s += `<rect class="cz-choque" x="${r.x0}" y="${Y(r.y1)}" width="${r.x1 - r.x0}" height="${r.y1 - r.y0}"/>`;
    s += `<text class="cz-choqt" x="${(a.x0 + a.x1) / 2}" y="${Y((a.y0 + a.y1) / 2)}" font-size="${u * 2}">⚠ se cruza</text>`;
  }
  return s;
}
