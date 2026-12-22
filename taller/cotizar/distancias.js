/* Distancias de lo elegido a sus vecinos, dibujadas sobre el frente. */
import { BLQ, fmt } from './datos.js';
import { ui } from './base.js';
import { choquesDe } from './choques.js';

/* distancia entre elementos fijos vecinos (nevera, estufa, lavaplatos…) cuando quedan cerca */
export const delPiso = (e, p) => e.bloques.filter(b => b.p === p.s.id && BLQ[b.t] && !BLQ[b.t].punto && b.t !== 'ventana');
function vecinos(e, p) {
  const bs = delPiso(e, p).sort((a, b) => a.d - b.d),
    out = [];
  for (let i = 1; i < bs.length; i++) {
    const a = bs[i - 1],
      b = bs[i],
      g = b.d - (a.d + a.w);
    if (g > 0) out.push({ a, b, x0: a.d + a.w, x1: b.d, g });
  }
  return out;
}
/* espacio a cada lado de un elemento: hasta el vecino o hasta la punta de la pared */
export function ladosDe(e, p, b) {
  const otros = delPiso(e, p).filter(x => x.id !== b.id);
  const izq = otros.filter(x => x.d + x.w <= b.d + 1).sort((x, y) => y.d + y.w - (x.d + x.w))[0],
    der = otros.filter(x => x.d >= b.d + b.w - 1).sort((x, y) => x.d - y.d)[0];
  return [
    { x0: izq ? izq.d + izq.w : 0, x1: b.d, con: izq },
    { x0: b.d + b.w, x1: der ? der.d : p.s.l, con: der },
  ]
    .map(v => ({ ...v, g: v.x1 - v.x0 }))
    .filter(v => v.g > 0);
}
export function svgDistancias(e, p, Y, u, alto0) {
  let s = '';
  const sel = ui.sel && ui.sel.k === 'blq' ? e.bloques.find(b => b.id === ui.sel.id && b.p === p.s.id) : null;
  /** @type {any[]} */
  const lista = sel
    ? ladosDe(e, p, sel)
        .map(v => /** @type {any} */ ({ ...v, on: true }))
        .concat(vecinos(e, p).filter(v => v.a.id !== sel.id && v.b.id !== sel.id))
    : vecinos(e, p);
  for (const v of lista) {
    const y = Y(alto0 + 180),
      m = (v.x0 + v.x1) / 2;
    s +=
      `<g class="cz-dist ${v.on ? 'on' : ''}"><line x1="${v.x0}" y1="${y}" x2="${v.x1}" y2="${y}"` +
      ` stroke-width="${u * 0.3}"/><line x1="${v.x0}" y1="${y - u}" x2="${v.x0}" y2="${y + u}"` +
      ` stroke-width="${u * 0.3}"/><line x1="${v.x1}" y1="${y - u}" x2="${v.x1}" y2="${y + u}"` +
      ` stroke-width="${u * 0.3}"/> <text x="${m}" y="${y - u * 1.2}" font-size="${u * (v.on ? 2.3 : 1.8)}">${fmt(v.g)}` +
      `</text></g>`;
  }
  return s;
}
export function errHtml(e, p, z) {
  const cs = choquesDe(e, p, z);
  if (!cs.length) return '<div class="cz-errs"></div>';
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  return (
    `<div class="cz-errs"><p class="cz-error" role="alert">⚠ ` +
    cs
      .map(({ a, b }) =>
        !b
          ? `${cap(a.nombre)} se sale de la pared`
          : b.esq
            ? `${cap(a.nombre)} no puede ir en la esquina: ahí solo va el esquinero mágico`
            : `${cap(a.nombre)} se cruza con ${b.nombre}`,
      )
      .join(' · ') +
    `. Muévelo con las flechas: no se puede seguir así.</p></div>`
  );
}
