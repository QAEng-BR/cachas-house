/* Cuentas de la planta: puntos, paredes, esquinas, tramos libres y las formas de partida. */
import { BLQ, ESQ_ANCHO, NO_ESQ, RAD, RB, TIPOS } from './datos.js';
import { nid } from './base.js';
import { esquinasDe } from './cocina.js';

/* tramos de la pared que son esquina (cocina en L / U): al final de la pared que llega, el esquinero (1000); al inicio de la otra, su lado */
/** @param {Espacio} e @param {Pared} p @returns {number[][]} */
export function zonasEsq(e, p) {
  if (e.tipo !== 'cocina' || zonasDe(e, p.s).bajos === false) return [];
  const q = esquinasDe(e, p),
    L = p.s.l,
    out = [];
  if (q.ini) out.push([0, RB.bajo.fondo + 20]);
  if (q.fin) out.push([Math.max(0, L - ESQ_ANCHO), L]);
  return out;
}
/** @param {Espacio} e @param {Bloque} b */
export const enEsquina = (e, b) => {
  if (!NO_ESQ.test(b.t)) return false;
  const p = paredes(e).find(x => x.s.id === b.p);
  return !!p && zonasEsq(e, p).some(([a, c]) => Math.min(c, b.d + b.w) - Math.max(a, b.d) > 1);
};
/* ─── geometría ─── */
/** @param {Tramo} t */
export function puntos(t) {
  let x = t.x,
    y = t.y;
  const p = [{ x, y }];
  for (const s of t.segs) {
    x += Math.cos(s.a * RAD) * s.l;
    y += Math.sin(s.a * RAD) * s.l;
    x = Math.round(x);
    y = Math.round(y);
    p.push({ x, y });
  }
  return p;
}
/** Todas las paredes del espacio, numeradas en orden. @param {Espacio} e @returns {Pared[]} */
export function paredes(e) {
  const out = [];
  let n = 0;
  for (const t of e.tramos) {
    const p = puntos(t);
    t.segs.forEach((s, i) => {
      const dx = Math.round(Math.cos(s.a * RAD) * 1e6) / 1e6,
        dy = Math.round(Math.sin(s.a * RAD) * 1e6) / 1e6,
        lado = t.lado || 1;
      out.push({ n: ++n, t, s, a: p[i], b: p[i + 1], dx, dy, nx: -dy * lado, ny: dx * lado });
    });
  }
  return out;
}
export const fondoDe = (e, t) => (t && t.isla ? 900 : TIPOS[e.tipo].fondo);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* espacios libres en una pared (para módulos normales): longitud menos los bloques que ocupan */
/** @param {Espacio} e @param {Segmento} s @param {(b: Bloque) => boolean} [filtro] @returns {number[][]} */
export function libresEn(e, s, filtro = b => BLQ[b.t] && BLQ[b.t].ocupa) {
  const L = s.l;
  const occ = e.bloques
    .filter(b => b.p === s.id && filtro(b))
    .map(b => [clamp(b.d, 0, L), clamp(b.d + b.w, 0, L)])
    .sort((a, b) => a[0] - b[0]);
  const out = [];
  let x = 0;
  for (const [a, b] of occ) {
    if (a > x) out.push([x, a]);
    x = Math.max(x, b);
  }
  if (x < L) out.push([x, L]);
  return out.filter(([a, b]) => b - a >= 1);
}
/** «2,5» · «2.5 m» · «2500» → 2500 mm. NaN si no se entiende. */
export function num(v) {
  let s = String(v == null ? '' : v)
    .trim()
    .toLowerCase()
    .replace(/\s/g, '');
  if (!s) return NaN;
  const metros = /\dm$/.test(s);
  s = s.replace(/[^0-9.,]/g, '');
  if (!s) return NaN;
  const dec = parseFloat(s.replace(',', '.'));
  if (metros || (/[.,]\d{1,2}$/.test(s) && dec < 20)) return Math.round(dec * 1000);
  return parseInt(s.replace(/[.,]/g, ''), 10);
}
/* plantillas de forma (medidas de arranque, sin confirmar) */
/** @param {TipoEspacio} tipo @param {string} forma @returns {Tramo[]} */
export function plantilla(tipo, forma) {
  const seg = (a, l) => ({ id: nid('s'), a, l, ok: false });
  /** @returns {Tramo} */
  const tr = (x, y, segs, extra = {}) => ({ id: nid('t'), x, y, lado: 1, segs, ...extra });
  const largo = tipo === 'cocina' ? 3000 : tipo === 'closet' ? 2400 : 2000,
    lado2 = tipo === 'cocina' ? 2400 : 1800;
  switch (forma) {
    case 'l':
      return [tr(0, 0, [seg(0, largo), seg(90, lado2)])];
    case 'u':
      return [tr(0, lado2, [seg(270, lado2), seg(0, largo), seg(90, lado2)])];
    case 'paralela':
      return [tr(0, 0, [seg(0, largo)]), tr(largo, 2400, [seg(180, largo)])]; // las dos se miden parado de frente, de izquierda a derecha
    case 'isla':
      return [tr(0, 0, [seg(0, 3600)]), tr(900, 1800, [seg(0, 1800)], { isla: true })];
    case 'libre':
      return [];
    default:
      return [tr(0, 0, [seg(0, largo)])];
  }
}
/* frente (vista de cada pared) */
/** Lo que lleva una pared; si nadie la ha tocado, lo normal para su tipo. @param {Espacio} e @param {{ id: string }} s @returns {Zonas} */
export function zonasDe(e, s) {
  const z = e.paredes[s.id];
  if (z) return z;
  const isla = e.tramos.some(t => t.isla && t.segs.some(x => x.id === s.id)); // la isla no lleva alacenas
  const d = {};
  TIPOS[e.tipo].zonas.forEach(k => {
    d[k] = !(isla && k === 'altos');
  });
  return d;
}
