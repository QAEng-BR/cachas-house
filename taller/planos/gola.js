/* Hoja de la gola corrida: cómo queda la fila de bajos, qué laterales llevan rebaje y el detalle del corte.
   En el taller esto se decía de boca; aquí queda dibujado (foto de Brahian, 2026-12-23). */
import { G, REB, fmt } from './base.js';
import { lienzo } from './dibujos.js';
import { marco, piezasDe, pintarCajas } from './armado.js';

const COD = 'Gola superior corrida';
/* filas de bajos con la misma gola en una pared: [{ mods: [{x, w, c, hoja}], tiras: [[cantidad, largo, ancho]], x, w }] */
export function filasGola(e, p) {
  const filas = [];
  p.mods
    .map(m => ({ x: m.x, w: m.w, c: m.c, hoja: e.hojas.find(h => h.p === p.n && h.c === m.c && h.gc) }))
    .filter(m => m.c && m.hoja)
    .sort((a, b) => a.x - b.x)
    .forEach(m => (m.hoja.ri ? filas[filas.length - 1].mods.push(m) : filas.push({ mods: [m] })));
  const tiras = e.otras.filter(o => o.p === p.n && o.n === COD).map(o => o.pz.map(q => [q[1], q[2], q[3]]));
  return filas.map((f, i) => {
    const a = f.mods[0],
      z = f.mods[f.mods.length - 1];
    return { ...f, tiras: tiras[i] || [], x: a.x, w: z.x + z.w - a.x };
  });
}
/* la fila sin puertas ni cajones, con la gola levantada para que se vean los rebajes */
export function vFila(f, u) {
  const L = lienzo(u),
    H = Math.max(...f.mods.map(m => m.hoja.h)),
    F = Math.max(...f.mods.map(m => m.hoja.f)),
    sube = 260,
    P = f.mods.flatMap(m => piezasDe(m.hoja).map(b => ({ ...b, x: b.x + m.x - f.x })));
  const g = { n: 'Gola corrida', x: G, w: f.w - 2 * G };
  P.push(
    { ...g, y: H - REB[1] + sube, z: F - REB[0], h: G, d: REB[0] },
    { ...g, y: H - REB[1] + G + sube, z: F - REB[0], h: REB[1] - G, d: G },
  );
  const con = f.mods.find(m => m.hoja.rd),
    et = pintarCajas(
      L,
      P,
      F,
      u,
      [{ n: `Rebaje ${REB[0]} × ${REB[1]}`, en: [con.x - f.x + con.w, H - REB[1] / 2, F - REB[0]] }],
      /^Gola corrida$/,
    );
  L.cotaX([...f.mods.map(m => m.x - f.x), f.w], -u * 1.8, 0);
  f.mods.forEach(m => L.t(m.x - f.x + m.w / 2, H * 0.3, m.c, { s: 1.3, k: 'cod' }));
  return marco('Cómo queda la fila (sin puertas ni cajones; la gola va encima de los rebajes)', L, f.w, H + sube, F, u, et);
}
/* de frente: laterales completos en las puntas y cortados en el medio */
export function vFrenteGola(f, u) {
  const L = lienzo(u),
    H = Math.max(...f.mods.map(m => m.hoja.h));
  f.mods.forEach(m => {
    const x = m.x - f.x;
    L.r(x, 0, m.w, H, 'fondo');
    L.r(x, 0, m.w, G, 'tabla');
    L.r(x, G, G, H - G - (m.hoja.ri ? REB[1] : 0), 'tabla');
    L.r(x + m.w - G, G, G, H - G - (m.hoja.rd ? REB[1] : 0), 'tabla');
  });
  L.r(G, H - REB[1], f.w - 2 * G, REB[1], 'on');
  f.mods.forEach(m => L.t(m.x - f.x + m.w / 2, H * 0.45, m.c, { s: 1.3, k: 'cod' }));
  L.cotaX([0, G, f.w - G, f.w], H + u * 1.6, H, true);
  L.cotaX([...f.mods.map(m => m.x - f.x), f.w], -u * 1.8, 0);
  L.cotaY([0, H - REB[1], H], -u * 1.8, 0);
  return { t: 'De frente: la gola en rojo', L, x: -u * 3.2, y: -u * 3, w: f.w + u * 4, h: H + u * 6.2, mw: f.w, mh: H, ex: 4, ey: 6.2 };
}
/* el corte del lateral, de cerca */
export function vRebaje(u) {
  const L = lienzo(u),
    [a, b] = REB,
    A = 260,
    B = 240;
  L.P.push([
    'p',
    [
      [0, 0],
      [A, 0],
      [A, B - b],
      [A - a, B - b],
      [A - a, B],
      [0, B],
    ],
    'der',
  ]);
  L.l(A - a, B, A, B, 'guion');
  L.l(A, B - b, A, B, 'guion');
  L.cotaX([A - a, A], B + u * 1.5, B, true);
  L.cotaY([B - b, B], A + u * 1.8, A, true);
  L.t(A / 2 - a / 2, B * 0.42, 'lateral', { k: 'pieza' });
  L.t(0, B + u * 0.9, 'atrás', { s: 0.8, k: 'gris', a: 'i' });
  L.t(A, -u * 1.1, 'frente', { s: 0.8, k: 'gris', a: 'f' });
  return {
    t: 'Detalle del rebaje (lateral visto de lado)',
    L,
    x: -u * 0.6,
    y: -u * 1.8,
    w: A + u * 4,
    h: B + u * 4.8,
    mw: A,
    mh: B,
    ex: 4,
    ey: 4.8,
  };
}
/* los pasos, como se le explican al que arma */
export function pasosGola(f) {
  const con = f.mods.map(m => `${m.c} ${m.hoja.ri && m.hoja.rd ? 'los dos' : m.hoja.ri ? 'el izquierdo' : 'el derecho'}`).join(', '),
    n = f.tiras.length;
  return [
    `Haz el rebaje en el taller, ya con los cantos puestos: ${REB[0]} mm hacia adentro y ${REB[1]} mm hacia abajo, arriba y adelante.`,
    `Laterales que lo llevan: ${con}. Los de las dos puntas van completos y tapan la gola.`,
    'El corte queda sin canto: lo cubre la gola.',
    'Une y nivela primero todos los muebles de la fila; la gola se pone al final, de punta a punta.',
    (n > 1 ? `Va en ${n} tramos, con el empalme en la unión de dos muebles: ` : 'Es una sola pieza: ') +
      f.tiras.map(t => `${t[0]} tiras de ${fmt(t[1])} × ${t[2]}`).join(' + ') +
      ' mm, pegadas en L.',
  ];
}
