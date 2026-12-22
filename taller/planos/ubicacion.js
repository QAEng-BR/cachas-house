/* «Dónde va»: el espacio completo en 3D, pequeño y sin color, con el mueble de la hoja en rojo.
   Se dibuja con líneas (no usa el 3D del equipo): cada mueble es una caja apoyada en su pared.
   Plano visto desde arriba: x a la derecha, y hacia abajo; g = [ax, ay, dx, dy, nx, ny] es dónde empieza la pared, su dirección y hacia dónde mira. */
import { lienzo } from './dibujos.js';

const ELEV = (27 * Math.PI) / 180, // desde qué tan arriba se mira
  SEN = Math.sin(ELEV),
  COS = Math.cos(ELEV);
const punto = (a, b) => a[0] * b[0] + a[1] * b[1];

/* cajas del espacio: { p, x, w, y, h, z0, z1, on, lineas } */
function cajas(e, marcados) {
  const B = [];
  e.paredes.forEach(p => {
    const [, , dx, dy, nx, ny] = p.g,
      pon = (x, w, y, h, z0, z1, mas = {}) => w > 1 && h > 1 && B.push({ g: p.g, d: [dx, dy], n: [nx, ny], x, w, y, h, z0, z1, ...mas });
    p.mods.forEach(m =>
      pon(m.x, m.w, m.zo ? 0 : m.y, m.h + (m.zo ? m.y : 0), 0, m.f, {
        on: !!m.c && marcados.has(`P${p.n}-${m.c}`),
        it: m.it,
        base: m.zo ? m.y : 0,
      }),
    );
    p.meson.forEach(m => pon(m.x, m.w, m.y, m.h, 0, 610));
    p.tv.forEach((t, i) => pon(t.x, t.w, t.y, t.h, i ? 20 : 0, i ? 50 : 20, { tv: t.k === 'tv' }));
    p.bl.filter(b => b.t === 'nevera').forEach(b => pon(b.d, b.w, b.piso || 0, b.alto || 1800, 20, 680));
  });
  return B;
}
/* desde dónde se mira: hacia el centro del espacio, pero siempre viendo de frente el mueble marcado */
function camara(e, B) {
  const on = B.find(b => b.on) || B[0],
    s = [on.n[0] * 0.9, on.n[1] * 0.9],
    total = e.paredes.reduce((a, p) => a + p.l, 0);
  e.paredes.forEach(p => {
    s[0] += (p.g[4] * p.l) / total;
    s[1] += (p.g[5] * p.l) / total;
  });
  const q = Math.hypot(s[0], s[1]) || 1;
  let c = [s[0] / q, s[1] / q];
  if (punto(c, on.n) > 0.95) {
    const a = 0.5; // una sola pared: un poco de lado, para que se vea el fondo
    c = [on.n[0] * Math.cos(a) - on.n[1] * Math.sin(a), on.n[0] * Math.sin(a) + on.n[1] * Math.cos(a)];
  }
  return c;
}
const enPlano = (b, x, z) => [b.g[0] + b.d[0] * x + b.n[0] * z, b.g[1] + b.d[1] * x + b.n[1] * z];
/* a va antes que b si b está del lado de quien mira en alguna separación entre los dos, y a no lo está en ninguna */
function antes(a, b, c) {
  let aDelante = a.y >= b.y + b.h - 1,
    bDelante = b.y >= a.y + a.h - 1;
  for (const eje of [a.d, a.n, b.d, b.n]) {
    const v = punto(eje, c);
    if (Math.abs(v) < 0.01) continue;
    const A = a.pl.map(q => punto(q, eje)),
      Z = b.pl.map(q => punto(q, eje)),
      aMenor = Math.max(...A) <= Math.min(...Z) + 1,
      bMenor = Math.max(...Z) <= Math.min(...A) + 1;
    if (v > 0 ? aMenor : bMenor) bDelante = true;
    if (v > 0 ? bMenor : aMenor) aDelante = true;
  }
  return bDelante && !aDelante;
}
function ordenar(B, c) {
  const faltan = [...B],
    out = [];
  while (faltan.length) {
    const i = faltan.findIndex(a => faltan.every(b => b === a || !antes(b, a, c)));
    out.push(faltan.splice(Math.max(0, i), 1)[0]);
  }
  return out;
}
/** @param {any} e espacio @param {Set<string>} marcados «P1-B3»: pared y código @param {number} u */
export function vUbica(e, marcados, u) {
  const L = lienzo(u),
    B = cajas(e, marcados),
    c = camara(e, B),
    r = [c[1], -c[0]],
    pr = (q, h) => [punto(q, r), h * COS - punto(q, c) * SEN],
    pol = (ps, clase) => L.P.push(['p', ps, clase]);
  B.forEach(b => {
    b.pl = [enPlano(b, b.x, b.z0), enPlano(b, b.x + b.w, b.z0), enPlano(b, b.x + b.w, b.z1), enPlano(b, b.x, b.z1)];
  });
  e.paredes.forEach(p => {
    if (p.is || punto([p.g[4], p.g[5]], c) < 0.05) return; // de espaldas o isla: no se dibuja la pared
    const a = [p.g[0], p.g[1]],
      z = [p.g[0] + p.g[2] * p.l, p.g[1] + p.g[3] * p.l];
    pol([pr(a, 0), pr(z, 0), pr(z, e.H), pr(a, e.H)], 'u-pared');
  });
  const caja = b => {
    const cl = b.on ? 'u-on' : b.tv ? 'u-tv' : 'u-mod',
      cara = (i, j) => pol([pr(b.pl[i], b.y), pr(b.pl[j], b.y), pr(b.pl[j], b.y + b.h), pr(b.pl[i], b.y + b.h)], cl);
    pol(
      b.pl.map(q => pr(q, b.y + b.h)),
      cl,
    );
    if (punto(b.d, c) > 0.01) cara(1, 2);
    if (punto(b.d, c) < -0.01) cara(3, 0);
    if (punto(b.n, c) < -0.01) cara(0, 1);
    if (punto(b.n, c) <= 0.01) return;
    cara(2, 3);
    (b.it || []).forEach(i => {
      // puertas y cajones, para reconocerlo
      const x = b.x + (i.x || 0),
        y = b.y + b.base + i.y,
        a = enPlano(b, x, b.z1),
        z = enPlano(b, x + (i.w || b.w), b.z1);
      pol([pr(a, y), pr(z, y), pr(z, y + i.h), pr(a, y + i.h)], cl);
    });
  };
  const orden = ordenar(B, c);
  orden.forEach(caja);
  orden.filter(b => b.on).forEach(caja); // el marcado, encima de todo: siempre se ve
  const pts = L.P.flatMap(p => p[1]),
    xs = pts.map(q => q[0]),
    ys = pts.map(q => q[1]),
    x0 = Math.min(...xs),
    y0 = Math.min(...ys),
    mw = Math.max(...xs) - x0,
    mh = Math.max(...ys) - y0;
  return { t: 'Dónde va', L, x: x0 - u * 0.3, y: y0 - u * 0.3, w: mw + u * 0.6, h: mh + u * 0.6, mw, mh, ex: 0.6, ey: 0.6 };
}
/* solo si el plano trae dónde está cada pared (los guardados antes no lo traen) */
export const ubicable = (d, m) => {
  const e = d.espacios[m.ei];
  return !!(e && e.paredes.length && e.paredes.every(p => p.g));
};
