/* Vistas de un módulo como trazos en milímetros: frente, puertas, lado y pared. */
import { BORDE, FONDO, G, NOM_IT, fmt } from './base.js';

/* ─── trazos ─── x a la derecha, y hacia arriba, en mm; u = alto de la letra en mm del dibujo */
function lienzo(u) {
  const P = [];
  const o = {
    P,
    u,
    r: (x, y, w, h, c = 'caja') => P.push(['r', x, y, w, h, c]),
    l: (a, b, d, e, c = 'fino') => P.push(['l', a, b, d, e, c]),
    t: (x, y, t, k = {}) => P.push(['t', x, y, String(t), k]),
  };
  const barra = (x, y) => o.l(x - u * 0.35, y - u * 0.35, x + u * 0.35, y + u * 0.35, 'cota');
  /* cadenas de cotas: ps = puntos, a = a qué altura (o a qué lado) va la línea */
  o.cotaX = (ps, y, desde, sup) => {
    let alt = 0;
    o.l(ps[0], y, ps[ps.length - 1], y, 'cota');
    ps.forEach(x => {
      barra(x, y);
      o.l(x, desde, x, y + (sup ? 1 : -1) * u * 0.4, 'guia');
    });
    for (let i = 1; i < ps.length; i++) {
      const w = ps[i] - ps[i - 1],
        t = fmt(w),
        est = w < u * (t.length * 0.62 + 0.4);
      alt = est ? 1 - alt : 0;
      o.t((ps[i] + ps[i - 1]) / 2, y + (alt ? -u * 0.85 : u * 0.7), t, { s: est ? 0.78 : 1, k: 'cota' });
    }
  };
  o.cotaY = (ps, x, desde, der) => {
    let alt = 0;
    o.l(x, ps[0], x, ps[ps.length - 1], 'cota');
    ps.forEach(y => {
      barra(x, y);
      o.l(desde, y, x + (der ? 1 : -1) * u * 0.4, y, 'guia');
    });
    for (let i = 1; i < ps.length; i++) {
      const h = ps[i] - ps[i - 1],
        t = fmt(h),
        est = h < u * (t.length * 0.62 + 0.4);
      alt = est ? 1 - alt : 0;
      o.t(x + (alt ? u * 0.85 : -u * 0.7), (ps[i] + ps[i - 1]) / 2, t, { s: est ? 0.78 : 1, k: 'cota', giro: 1 });
    }
  };
  return o;
}
const cerca = (l, tol = 3) => {
  const s = [...l].sort((a, b) => a - b),
    o = [];
  s.forEach(v => {
    if (!o.length || v - o[o.length - 1] > tol) o.push(v);
  });
  return o;
};
/* frente por dentro, sin puertas */
export function vFrente(m, u) {
  const L = lienzo(u),
    W = m.w,
    H = m.h,
    wi = W - 2 * G,
    y0 = m.sp ? 0 : G;
  L.r(0, m.sp ? 0 : G, G, H - G - (m.sp ? 0 : G) + (m.am ? G : 0), 'tabla');
  L.r(W - G, m.sp ? 0 : G, G, H - G - (m.sp ? 0 : G) + (m.am ? G : 0), 'tabla');
  if (!m.sp) L.r(0, 0, W, G, 'tabla');
  if (m.am) L.r(G, H - G, wi, G, 'tabla');
  else L.r(0, H - G, W, G, 'tabla');
  const cortes = [y0, H - G],
    etiq = [];
  for (const i of m.it) {
    if (/^(ent|entrepano|entfijo)$/.test(i.k)) {
      L.r(G, i.y, wi, G, 'tabla');
      cortes.push(i.y, i.y + G);
      etiq.push(i.y);
    } else if (i.k === 'cajon') {
      L.r(i.dentro ? G + 2 : 2, i.y + 1.5, (i.dentro ? wi : W) - 4, i.h - 3, 'frente');
      cortes.push(Math.max(y0, i.y), Math.min(H - G, i.y + i.h));
      L.t(W / 2, i.y + i.h / 2, 'cajón', { s: 0.85, k: 'gris' });
    } else if (i.k === 'tubo') {
      L.r(G + 12, i.y - 12, wi - 24, 24, 'metal');
      cortes.push(i.y);
    } else if (i.k === 'zapato') L.r(G, i.y, wi, G, 'tabla');
    else if (i.k === 'led') {
      L.r(G, i.y + 10, 8, i.h - 20, 'luz');
      L.r(W - G - 8, i.y + 10, 8, i.h - 20, 'luz');
    } else if (i.k === 'escurridor') {
      L.l(G, i.y, W - G, i.y, 'metal');
      cortes.push(i.y);
    } else if (i.k === 'pasacables') L.t(W / 2, i.y, 'pasacables', { s: 0.8, k: 'gris' });
    else if (NOM_IT[i.k] && i.h) {
      const x = /^(oculto|magic)$/.test(i.k) ? i.x : i.k === 'campanaEmp' ? (W - i.w) / 2 : G + 8,
        w = /^(oculto|magic)$/.test(i.k) ? Math.min(i.w, W - G - i.x) : i.k === 'campanaEmp' ? i.w : wi - 16;
      L.r(x, Math.max(y0, i.y) + 6, w, Math.min(i.h, H - G - Math.max(y0, i.y)) - 12, 'equipo');
      L.t(x + w / 2, i.y + i.h * (i.k === 'magic' ? 0.4 : 0.6), NOM_IT[i.k], { s: 0.85, k: 'gris' });
      if (/horno|micro/.test(i.k)) cortes.push(i.y, i.y + i.h);
    }
  }
  L.cotaX([0, G, W - G, W], -u * 1.6, 0);
  L.cotaX([0, W], -u * 3.8, -u * 1.6);
  L.cotaY([0, H], -u * 1.8, 0);
  L.cotaY(cerca([0, H, ...cortes]), W + u * 1.8, W, true);
  etiq.forEach(y => L.t(W * 0.5, y + G + u * 0.65, 'a ' + fmt(y), { s: 0.8, k: 'cota' })); // para marcar los laterales: del borde de abajo al entrepaño
  return { t: 'Frente por dentro', L, x: -u * 3, y: -u * 5, w: W + u * 6.2, h: H + u * 5.8, mw: W, mh: H, ex: 6.2, ey: 5.8 };
}
/* puertas y frentes de cajón, con su medida real */
export function vPuertas(m, u) {
  const fr = m.it.filter(i => /^(puerta|vidrio)$/.test(i.k) || (i.k === 'cajon' && !i.dentro));
  if (!fr.length) return null;
  const L = lienzo(u),
    W = m.w,
    H = m.h,
    n = m.it.filter(i => i.k === 'puerta' || i.k === 'vidrio').length;
  L.r(0, 0, W, H, 'fondo');
  for (const i of fr) {
    const x = (i.x || 0) + 1.5,
      w = (i.w || W) - 3,
      y = i.y + 1.5,
      h = i.h - 3;
    L.r(x, y, w, h, i.k === 'vidrio' ? 'vidrio' : 'frente');
    if (i.k !== 'cajon') {
      const izq = i.abatible ? null : n === 1 || x + w / 2 < W / 2;
      if (i.abatible) {
        L.l(x, y, x + w / 2, y + h, 'guion');
        L.l(x + w, y, x + w / 2, y + h, 'guion');
      } else {
        const bx = izq ? x : x + w,
          px = izq ? x + w : x;
        L.l(px, y + h, bx, y + h / 2, 'guion');
        L.l(px, y, bx, y + h / 2, 'guion');
      }
    }
    const t = `${fmt(w)} × ${fmt(h)}`,
      g = w < u * (t.length * 0.55) && h > w;
    L.t(x + w / 2, y + h / 2, t, { k: 'cota', giro: g ? 1 : 0, s: (g ? h : w) < u * t.length * 0.55 ? 0.72 : 0.95 });
  }
  L.cotaX([0, W], -u * 1.6, 0);
  L.cotaY([0, H], -u * 1.8, 0);
  return {
    t: 'Puertas y frentes (ancho × alto)',
    L,
    x: -u * 3,
    y: -u * 2.6,
    w: W + u * 3.6,
    h: H + u * 3.4,
    mw: W,
    mh: H,
    ex: 3.6,
    ey: 3.4,
  };
}
/* corte lateral: atrás a la izquierda, frente a la derecha */
export function vLado(m, u) {
  const L = lienzo(u),
    F = m.f,
    H = m.h,
    hay = m.it.some(i => /^(puerta|vidrio)$/.test(i.k)),
    xa = m.sf ? 0 : BORDE + FONDO,
    riel = [350, 400, 450].filter(l => l <= F - 30).pop() || 350;
  L.r(0, m.sp ? 0 : G, F, H - G - (m.sp ? 0 : G) + (m.am ? G : 0), 'fondo');
  if (!m.sp) L.r(0, 0, F, G, 'tabla');
  if (m.am) {
    L.r(xa, H - G, 100, G, 'tabla');
    L.r(F - 100, H - G, 100, G, 'tabla');
  } else L.r(0, H - G, F, G, 'tabla');
  if (!m.sf) L.r(BORDE, m.sp ? 100 : G - 8, FONDO, H - G - (m.sp ? 100 : G) + 16 - (m.am ? 8 : 0), 'fondo6');
  for (const i of m.it) {
    if (/^(ent|entrepano|entfijo)$/.test(i.k)) L.r(xa, i.y, F - xa - 10, G, 'tabla');
    else if (i.k === 'cajon') {
      const xf = i.dentro ? F - 28 : F;
      L.r(xf - riel, i.y + 20, riel, i.h - 40, 'equipo');
      L.r(xf, i.y + 1.5, G, i.h - 3, 'frente');
    } else if (i.k === 'tubo') L.r(F / 2 - 15, i.y - 12, 30, 24, 'metal');
    else if (/^(puerta|vidrio)$/.test(i.k)) L.r(F, i.y + 1.5, G, i.h - 3, i.k === 'vidrio' ? 'vidrio' : 'frente');
  }
  if (m.it.some(i => i.k === 'led')) L.r(F - 60, G + 10, 12, H - 2 * G - 20, 'luz');
  L.cotaX(m.sf ? [0, F] : [0, BORDE, xa, F], -u * 1.6, 0);
  if (!m.sf) L.cotaX([0, F], -u * 3.8, -u * 1.6);
  L.cotaY([0, H], F + (hay || m.it.some(i => i.k === 'cajon') ? G : 0) + u * 1.8, F, true);
  L.t(0, H + u * 0.9, 'atrás', { s: 0.8, k: 'gris', a: 'i' });
  L.t(F, H + u * 0.9, 'frente', { s: 0.8, k: 'gris', a: 'f' });
  return {
    t: 'Corte lateral',
    L,
    x: -u * 0.8,
    y: -u * (m.sf ? 2.6 : 5),
    w: F + G + u * 3.8,
    h: H + u * (m.sf ? 4.4 : 6.8),
    mw: F + G,
    mh: H,
    ex: 3.8,
    ey: m.sf ? 4.4 : 6.8,
  };
}
/* una pared completa con el código de cada módulo: dice dónde va cada hoja */
export function vPared(p, H, u) {
  const L = lienzo(u),
    c = window.CHCotas.de(
      { l: p.l, mods: p.mods.map(m => ({ ...m, solido: !!m.s, it: [] })), extras: p.meson.concat(p.tv), bloques: p.bl },
      H,
      { cerrado: true },
    );
  L.r(0, 0, p.l, H, 'fondo');
  p.bl
    .filter(b => /^(nevera|ventana|puerta|columna)$/.test(b.t))
    .forEach(b => {
      L.r(b.d, b.piso || 0, b.w, b.alto || H, 'vidrio');
      L.t(b.d + b.w / 2, (b.piso || 0) + (b.alto || H) / 2, b.t, { s: 0.85, k: 'gris' });
    });
  p.tv.forEach(x => L.r(x.x, x.y, x.w, x.h, x.k === 'tv' ? 'negro' : 'tabla'));
  p.meson.forEach(x => L.r(x.x, x.y, x.w, x.h, 'metal'));
  p.mods.forEach(m => {
    L.r(m.x, m.y, m.w, m.h, m.s ? 'tabla' : 'caja');
    m.it.forEach(i => L.r(m.x + (i.x || 0) + 2, m.y + i.y + 2, (i.w || m.w) - 4, i.h - 4, i.k === 'vidrio' ? 'vidrio' : 'frente'));
  });
  p.mods.forEach(m => {
    if (m.c) L.t(m.x + m.w / 2, m.y + m.h / 2, m.c, { s: 1.35, k: 'cod' });
  });
  for (const q of c.x) q.lado === 'abajo' ? L.cotaX(q.p, -u * (q.nivel * 2.2 - 0.6), 0) : L.cotaX(q.p, H + u * 1.4, H, true);
  for (const q of c.y) L.cotaY(q.p, -u * (q.nivel * 2.2 - 0.4), 0);
  return { t: `Pared ${p.n}`, L, x: -u * 5, y: -u * 5, w: p.l + u * 6, h: H + u * 8, mw: p.l, mh: H, ex: 6, ey: 8 };
}
