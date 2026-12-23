/* Vista de armado: el módulo por fuera y por dentro, sin puertas, con el nombre de cada pieza y sus medidas (como las láminas que se hacían en LayOut).
   Cada pieza es una caja { n, x, y, z, w, h, d } en milímetros: x a la derecha, y hacia arriba, z hacia el frente. */
import { BORDE, FONDO, G, REB, fmt } from './base.js';
import { lienzo } from './dibujos.js';

const KX = 0.42, // cuánto se corre lo de atrás a la derecha y hacia arriba
  KY = 0.27;

/* ─── piezas de un módulo ─── */
export function piezasDe(m) {
  const P = [],
    W = m.w,
    H = m.h,
    F = m.f,
    t = m.dl ? 2 * G : G,
    ai = W - 2 * t,
    b0 = m.pl || 0,
    yl = b0 + (m.sp ? 0 : G),
    techo = m.am === 1 ? H : H - G,
    zf = m.sf ? 0 : BORDE + FONDO,
    hay = n => m.pz.some(p => p[0] === n),
    pon = (n, x, y, z, w, h, d) => P.push({ n, x, y, z, w, h, d });
  /* con rebaje en L arriba adelante: dos cajas que se dibujan como una sola pieza */
  const lateral = (x, reb) => {
    pon('Lateral', x, yl, 0, G, techo - yl - (reb ? REB[1] : 0), F);
    if (!reb) return;
    pon('Lateral', x, techo - REB[1], 0, G, REB[1], F - REB[0]);
    P[P.length - 1].sobre = true;
  };
  for (let i = 0; i < (m.dl ? 2 : 1); i++) {
    lateral(i * G, m.ri);
    lateral(W - (i + 1) * G, m.rd);
  }
  if (!m.sp) pon('Piso', 0, b0, 0, W, G, F);
  if (!m.am) pon('Techo', 0, H - G, 0, W, G, F);
  const base = m.sp ? Math.max(0, ...m.it.filter(i => i.k === 'entfijo').map(i => i.y + 2 * G)) : yl;
  if (!m.sf) pon('Fondo', t, base, BORDE, ai, techo - base - (m.am === 2 ? G : 0), FONDO);
  if (m.f15) pon('Fondo de 15 mm', t, yl, m.am ? 0 : BORDE, ai, techo - yl, G); // con amarre arriba: planos guardados antes
  const tr = m.pz.find(p => p[0] === 'Amarre trasero');
  if (tr) for (const k of tr[1] === 3 ? [0, 0.5, 1] : [0, 1]) pon('Amarre trasero', t, base + (techo - base - 100) * k, zf, ai, 100, G);
  if (hay('Amarre superior'))
    for (const z of m.am === 1 ? [0] : [0, F - 100]) pon('Amarre superior', t, techo - G, z + (z ? 0 : G), ai, G, 100);
  if (hay('Amarre delantero')) pon('Amarre delantero', t, techo - G, F - 100, ai, G, 100);
  const golas = hay('Gola') ? m.it.filter(i => i.k === 'gola' && !((m.gc || hay('Amarre delantero')) && i.y + i.h > H - 5)) : [];
  golas.forEach(i => {
    const y = i.y + i.h - 70;
    pon('Gola', t, y, F - 70, ai, 70, G);
    pon('Gola', t, y - G, F - 70, ai, G, 70);
  });
  const ent = m.pz.find(p => /^Entrepaño( \(RG\))?$/.test(p[0])),
    sop = m.pz.find(p => /^Entrepaño soporte/.test(p[0]));
  m.it.forEach(i => {
    const q = i.k === 'entfijo' ? sop : /^(ent|entrepano)$/.test(i.k) ? ent : null;
    if (!q) return;
    const rg = /\(RG\)/.test(q[0]) ? 2 : 1;
    pon(q[0], t, i.y, i.k === 'entfijo' ? 0 : m.f15 && !m.am ? BORDE + G : zf, ai, G * rg, q[3]);
  });
  const li = m.pz.find(p => p[0] === 'Lateral interno de cajonera');
  if (li) for (const x of [t, W - t - G]) pon(li[0], x, yl, zf, G, li[2], li[3]);
  return P;
}
/* ─── una caja de cajón: medidas de sus piezas ─── */
export function cajonesDe(m) {
  const C = [];
  for (const l of m.pz.filter(p => /^Lateral de c/.test(p[0]))) {
    const cual = l[0].slice(11),
      fr = m.pz.filter(p => p[0] === 'Frente y trasera interna de ' + cual),
      f = fr.find(p => Math.abs(p[3] + 25 - l[3]) < 2) || fr[0],
      c = { cual, n: l[1] / 2, prof: l[2], alto: l[3], ancho: f[2], frente: f[3] },
      ya = C.find(q => ['cual', 'prof', 'alto', 'ancho', 'frente'].every(k => q[k] === c[k]));
    if (ya) ya.n += c.n;
    else C.push(c);
  }
  return C;
}
function piezasCajon(c) {
  const { ancho: a, prof: p, alto: h, frente: f } = c,
    y = h - f;
  return [
    { n: 'Lateral', x: 0, y: 0, z: 0, w: G, h, d: p },
    { n: 'Lateral', x: G + a, y: 0, z: 0, w: G, h, d: p },
    { n: 'Piso', x: G, y: y - G, z: 0, w: a, h: G, d: p },
    { n: 'Frente y trasera', x: G, y, z: 0, w: a, h: f, d: G },
    { n: 'Frente y trasera', x: G, y, z: p - G, w: a, h: f, d: G },
  ];
}
/* ─── dibujo ─── de atrás hacia adelante, de izquierda a derecha y de abajo hacia arriba */
const detras = (a, b) => a.z + a.d <= b.z + 0.01 || a.x + a.w <= b.x + 0.01 || a.y + a.h <= b.y + 0.01;
function ordenar(P) {
  const faltan = [...P],
    out = [];
  while (faltan.length) {
    let i = faltan.findIndex(a => faltan.every(b => b === a || detras(a, b) || !detras(b, a)));
    if (i < 0) i = 0;
    out.push(faltan.splice(i, 1)[0]);
  }
  return out;
}
const dentro = (pt, pol) => {
  let s = 0;
  for (let i = 0; i < pol.length; i++) {
    const [x1, y1] = pol[i],
      [x2, y2] = pol[(i + 1) % pol.length],
      c = (x2 - x1) * (pt[1] - y1) - (y2 - y1) * (pt[0] - x1);
    if (Math.abs(c) < 1e-6) continue;
    if (s && Math.sign(c) !== s) return false;
    s = Math.sign(c);
  }
  return true;
};
/* marcas = puntos señalados a mano; solo = qué piezas llevan nombre (todas si no se dice) */
export function pintarCajas(L, P, F, u, marcas = [], solo = null) {
  const pr = (x, y, z) => [x + (F - z) * KX, y + (F - z) * KY],
    caras = [];
  ordenar(P).forEach(b => {
    const { x, y, z, w, h, d } = b,
      f = [
        ['top', [pr(x, y + h, z), pr(x + w, y + h, z), pr(x + w, y + h, z + d), pr(x, y + h, z + d)]],
        ['der', [pr(x + w, y, z + d), pr(x + w, y, z), pr(x + w, y + h, z), pr(x + w, y + h, z + d)]],
        ['fre', [pr(x, y, z + d), pr(x + w, y, z + d), pr(x + w, y + h, z + d), pr(x, y + h, z + d)]],
      ];
    f.forEach(([k, pol]) => {
      L.P.push(['p', pol, k]);
      caras.push({ n: b.n, pol });
    });
    if (b.sobre) {
      const [c, e] = [pr(x + w, y, z + d), pr(x + w, y, z)];
      L.l(c[0], c[1], e[0], e[1], 'costura'); // es la misma tabla: tapa la raya de la unión
    }
  });
  /* un punto a la vista de cada pieza, para señalarla */
  const pts = {};
  caras.forEach((c, i) => {
    if (solo && !solo.test(c.n)) return;
    const [a, b, , d] = c.pol,
      area = Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]));
    for (const s of [0.72, 0.5, 0.88, 0.28, 0.12])
      for (const v of [0.5, 0.78, 0.22]) {
        const pt = [a[0] + (b[0] - a[0]) * s + (d[0] - a[0]) * v, a[1] + (b[1] - a[1]) * s + (d[1] - a[1]) * v];
        if (caras.slice(i + 1).some(o => dentro(pt, o.pol))) continue;
        if (!pts[c.n] || area > pts[c.n].area * 1.6) pts[c.n] = { pt, area };
        return;
      }
  });
  marcas.forEach(m => (pts[m.n] = { pt: pr(...m.en), area: 0 }));
  const xs = P.map(b => b.x + b.w),
    der = Math.max(...xs) + F * KX + u * 2.2,
    lista = Object.entries(pts).sort((a, b) => b[1].pt[1] - a[1].pt[1]),
    alto = Math.max(...P.map(b => b.y + b.h)) + F * KY,
    paso = u * 1.75;
  let y = Math.min(alto + u * 0.6, lista.length ? lista[0][1].pt[1] + u * 1.2 : 0);
  y = Math.max(y, paso * (lista.length - 1));
  lista.forEach(([n, { pt }]) => {
    const yy = Math.min(y, Math.max(pt[1] + u * 0.8, 0));
    y = Math.min(y, yy);
    L.l(pt[0], pt[1], der - u * 0.4, y, 'guia');
    L.P.push(['r', pt[0] - u * 0.13, pt[1] - u * 0.13, u * 0.26, u * 0.26, 'negro']);
    L.t(der, y, n, { a: 'i', k: 'pieza', s: 0.92 });
    y -= paso;
  });
  return Math.max(...lista.map(([n]) => n.length)) * u * 0.56 + u * 2.4;
}
/* cota en diagonal del fondo, por la esquina de abajo a la derecha */
function cotaFondo(L, W, F, u, texto) {
  const s = u * 1.3,
    a = [W + s * 0.6, -s],
    b = [W + F * KX + s * 0.6, F * KY - s];
  L.l(a[0], a[1], b[0], b[1], 'cota');
  L.l(W, 0, a[0], a[1], 'guia');
  L.l(W + F * KX, F * KY, b[0], b[1], 'guia');
  L.t((a[0] + b[0]) / 2 + u * 0.5, (a[1] + b[1]) / 2 - u * 0.9, texto, { k: 'cota', a: 'i' });
}
export function vArmado(m, u) {
  const L = lienzo(u),
    W = m.w,
    H = m.h,
    F = m.f,
    et = pintarCajas(
      L,
      piezasDe(m),
      F,
      u,
      m.ri || m.rd ? [{ n: `Rebaje ${REB[0]} × ${REB[1]}`, en: [m.rd ? W : G, H - REB[1] / 2, F - REB[0]] }] : [],
    );
  L.cotaX([0, W], -u * 1.8, 0);
  L.cotaY([m.pl || 0, m.am === 2 ? H - G : H], -u * 1.8, 0);
  cotaFondo(L, W, F, u, fmt(F));
  return marco('Armado (sin puertas)', L, W, H, F, u, et);
}
export function vCajon(c, u) {
  const L = lienzo(u),
    W = c.ancho + 2 * G,
    et = pintarCajas(L, piezasCajon(c), c.prof, u);
  L.cotaX([0, G, W - G, W], -u * 1.8, 0);
  L.cotaY([0, c.alto - c.frente, c.alto], -u * 1.8, 0);
  cotaFondo(L, W, c.prof, u, fmt(c.prof));
  const nom = c.cual === 'cajón' ? (c.n === 1 ? 'Cajón' : `Son ${c.n} cajones iguales`) : 'Cubiertero (cajón interno)';
  return marco(nom, L, W, c.alto, c.prof, u, et);
}
/* recuadro: lo que crece con la letra (ex, ey) y lo que crece con el mueble (mw, mh) */
export function marco(t, L, W, H, F, u, et) {
  const mw = W + F * KX,
    mh = H + F * KY,
    ex = 3.4 + et / u + 0.6,
    ey = 5.2;
  return { t, L, x: -u * 3.2, y: -u * 3.4, w: mw + ex * u, h: mh + ey * u, mw, mh, ex, ey };
}
