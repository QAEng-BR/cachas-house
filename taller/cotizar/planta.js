/* Paso Planta: dibujo desde arriba y panel de medidas y bloques. */
import { estado } from './estado.js';
import { BLQ, BLQ_DE, PASO, RAD, esc, fmt } from './datos.js';
import { clamp, fondoDe, libresEn, paredes, puntos, zonasEsq } from './geometria.js';
import { ui } from './base.js';
import { TAR_PLANTA, cardDe, tarjetas } from './tarjetas.js';
import { blqCruzados, choquesEsp } from './choques.js';
import { delPiso, ladosDe } from './distancias.js';
import { actual } from './edicion.js';

/* planta (vista desde arriba) */
export function vPlanta(e) {
  const pal = BLQ_DE[e.tipo]
    .map(t => `<button type="button" class="cz-blq ${ui.colocar === t ? 'on' : ''}" data-add="${t}">${BLQ[t].n}</button>`)
    .join('');
  const P = paredes(e),
    act = cardDe(e, TAR_PLANTA),
    ver = k => estado.verTodo || !P.length || act === k;
  const cuerpo = panelPlanta(e, P);
  return (
    (ver('medidas')
      ? `<div class="cz-tools"> <div class="seg cz-modo"><button type="button" class="${ui.modo === 'tocar' ? 'on' : ''}"` +
        ` data-modo="tocar">Tocar</button><button type="button" class="${ui.modo === 'dibujar' ? 'on' : ''}"` +
        ` data-modo="dibujar">✏️ Dibujar</button></div> </div>`
      : '') +
    ` ` +
    (ver('elementos') ? `<div class="cz-pal" aria-label="Elementos fijos">${pal}</div>` : '') +
    ` <div class="cz-dib"><div class="cz-lienzo ${ui.modo === 'dibujar' ? 'dibujar' : ''}">${svgPlanta(e)}</div>` +
    `</div> <div class="cz-panel" id="cz-panel">` +
    (P.length && !(ui.sel && ui.sel.k === 'blq')
      ? tarjetas(
          e,
          TAR_PLANTA.map(s => ({ ...s, h: s.k === act ? cuerpo : '' })),
        )
      : cuerpo) +
    `</div> ` +
    (P.length
      ? `<div class="cz-libres">${errPlanta(e)}<details ${estado.verTodo || ui.libres ? 'open' : ''} data-libres>` +
        `<summary>Espacio libre para módulos</summary>` +
        P.map(
          p =>
            `<div class="cz-lib"><b>P${p.n}` +
            `</b> ${fmt(p.s.l)} mm${p.s.ok ? '' : ' <span class="cz-chip warn">sin medir</span>'} · libre: ` +
            (libresEn(e, p.s)
              .map(([a, b]) => fmt(b - a))
              .join(' + ') || '0') +
            ` mm</div>`,
        ).join('') +
        `</details></div>`
      : '')
  );
}
function errPlanta(e) {
  const cs = choquesEsp(e).filter(c => c.a.bid && c.b && (c.b.bid || c.b.esq));
  if (!cs.length) return '';
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  return (
    `<p class="cz-error" role="alert">⚠ ` +
    cs
      .map(({ a, b, p }) =>
        b.esq
          ? `${cap(a.nombre)} no puede ir en la esquina de P${p.n}: ahí solo va el esquinero mágico`
          : `${cap(a.nombre)} se cruza con ${b.nombre} (P${p.n})`,
      )
      .join(' · ') +
    `. Muévelos con las flechas.</p>`
  );
}
function vb(e, P) {
  if (!P.length) return { x: -500, y: -500, w: 4000, h: 3000 };
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  const add = (x, y) => {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  };
  for (const p of P) {
    const f = fondoDe(e, p.t);
    add(p.a.x, p.a.y);
    add(p.b.x, p.b.y);
    add(p.a.x + p.nx * f, p.a.y + p.ny * f);
    add(p.b.x + p.nx * f, p.b.y + p.ny * f);
  }
  const pad = Math.max(700, (x1 - x0 + y1 - y0) * 0.12);
  let w = x1 - x0 + 2 * pad,
    h = y1 - y0 + 2 * pad;
  if (P.some(p => Math.abs(p.dx) < 0.5)) w += (Math.max(w, h) / 100) * 22; // espacio para las medidas al lado de paredes verticales
  w = Math.max(w, 2500);
  h = Math.max(h, 1800);
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h };
}
export function svgPlanta(e) {
  const P = paredes(e),
    V = vb(e, P),
    u = Math.max(V.w, V.h) / 100;
  const sel = ui.sel || {},
    cruz = blqCruzados(e);
  let s =
    `<svg id="cz-svg" class="cz-svg" viewBox="${V.x} ${V.y} ${V.w} ${V.h}"` +
    ` style="aspect-ratio:${Math.round(V.w)} / ${Math.round(V.h)}" data-u="${u}" role="img"` +
    ` aria-label="Planta del espacio"> <defs><pattern id="cz-grid" width="250" height="250" x="-125"` +
    ` y="-125" patternUnits="userSpaceOnUse"><circle cx="125" cy="125" r="${u * 0.32}" class="cz-dot"/></pattern>` +
    `</defs> <rect x="${V.x}" y="${V.y}" width="${V.w}" height="${V.h}" fill="url(#cz-grid)"/>`;
  for (const p of P) {
    // franja de muebles
    const f = fondoDe(e, p.t);
    s +=
      `<polygon` +
      ` class="cz-band" points="${p.a.x},${p.a.y} ${p.b.x},${p.b.y} ${p.b.x + p.nx * f},${p.b.y + p.ny * f} ${p.a.x + p.nx * f},${p.a.y + p.ny * f}"/>`;
    if (p.s.ok)
      for (const [a, b] of libresEn(e, p.s)) {
        const m = (a + b) / 2,
          corto = b - a < 250,
          x = p.a.x + p.dx * m + p.nx * (corto ? f + u * 2.4 : f / 2),
          y = p.a.y + p.dy * m + p.ny * (corto ? f + u * 2.4 : f / 2);
        s += `<text class="cz-libt ${corto ? 'corto' : ''}" x="${x}" y="${y}" font-size="${u * (corto ? 1.6 : 1.9)}">${fmt(b - a)}</text>`;
      }
  }
  for (const p of P)
    for (const [a, c] of zonasEsq(e, p)) {
      // esquina: solo esquinero mágico
      const f = fondoDe(e, p.t),
        A = { x: p.a.x + p.dx * a, y: p.a.y + p.dy * a },
        Z = { x: p.a.x + p.dx * c, y: p.a.y + p.dy * c };
      s +=
        `<polygon` +
        ` class="cz-esqz" points="${A.x},${A.y} ${Z.x},${Z.y} ${Z.x + p.nx * f},${Z.y + p.ny * f} ${A.x + p.nx * f},${A.y + p.ny * f}"/>`;
    }
  for (const b of e.bloques) {
    // elementos fijos
    const p = P.find(x => x.s.id === b.p);
    if (!p) continue;
    const B = BLQ[b.t] || {},
      f = B.f || 300,
      d0 = clamp(b.d, 0, p.s.l),
      d1 = clamp(b.d + b.w, 0, p.s.l);
    const A = { x: p.a.x + p.dx * d0, y: p.a.y + p.dy * d0 },
      Z = { x: p.a.x + p.dx * d1, y: p.a.y + p.dy * d1 };
    const cls = 'cz-bl ' + b.t + (sel.k === 'blq' && sel.id === b.id ? ' sel' : '') + (cruz.has(b.id) ? ' cruce' : '');
    s +=
      `<g class="${cls}" data-blq="${esc(b.id)}">` +
      `<polygon points="${A.x},${A.y} ${Z.x},${Z.y} ${Z.x + p.nx * f},${Z.y + p.ny * f} ${A.x + p.nx * f},${A.y + p.ny * f}"/> <text` +
      ` x="${(A.x + Z.x) / 2 + p.nx * (f / 2 + (B.hueco ? u * 2.4 : 0))}"` +
      ` y="${(A.y + Z.y) / 2 + p.ny * (f / 2 + (B.hueco ? u * 2.4 : 0))}" font-size="${u * 2}">${esc(B.n || b.t)}` +
      `</text></g>`;
  }
  if (sel.k === 'blq') {
    // espacio a cada lado del elemento que se está moviendo
    const b = e.bloques.find(x => x.id === sel.id),
      p = b && P.find(x => x.s.id === b.p);
    if (p && !BLQ[b.t].punto) {
      const f = fondoDe(e, p.t) + u * 4,
        at = d => ({ x: p.a.x + p.dx * d + p.nx * f, y: p.a.y + p.dy * d + p.ny * f });
      for (const v of ladosDe(e, p, b)) {
        const A = at(v.x0),
          Z = at(v.x1),
          M = at((v.x0 + v.x1) / 2),
          t = u * 1.1;
        s +=
          `<g class="cz-dist on"><line x1="${A.x}" y1="${A.y}" x2="${Z.x}" y2="${Z.y}" stroke-width="${u * 0.35}"/><line` +
          ` x1="${A.x - p.nx * t}" y1="${A.y - p.ny * t}" x2="${A.x + p.nx * t}" y2="${A.y + p.ny * t}"` +
          ` stroke-width="${u * 0.35}"/><line x1="${Z.x - p.nx * t}" y1="${Z.y - p.ny * t}"` +
          ` x2="${Z.x + p.nx * t}" y2="${Z.y + p.ny * t}" stroke-width="${u * 0.35}"/> <text x="${M.x + p.nx * u * 2.6}"` +
          ` y="${M.y + p.ny * u * 2.6}" font-size="${u * 2.3}" dominant-baseline="middle">${fmt(v.g)}</text></g>`;
      }
    }
  }
  for (const p of P) {
    // paredes y medidas
    const on = sel.k === 'seg' && sel.id === p.s.id;
    s +=
      `<line class="cz-wall ${p.s.ok ? '' : 'sin'} ${on ? 'sel' : ''}" x1="${p.a.x}" y1="${p.a.y}"` +
      ` x2="${p.b.x}" y2="${p.b.y}" stroke-width="${u * 1.1}"/>`;
    const vert = Math.abs(p.dx) < 0.5,
      anc = !vert ? 'middle' : -p.nx > 0 ? 'start' : 'end'; // en paredes verticales el texto va al lado
    const off = vert ? u * 2.2 : u * 3.4,
      mx = (p.a.x + p.b.x) / 2 - p.nx * off,
      my = (p.a.y + p.b.y) / 2 - p.ny * off;
    s +=
      `<text class="cz-med ${p.s.ok ? '' : 'sin'}" x="${mx}" y="${my}" style="text-anchor:${anc}"` +
      ` font-size="${u * 2.7}">P${p.n} · ${p.s.ok ? fmt(p.s.l) : '¿' + fmt(p.s.l) + '?'}</text>`;
    if (on)
      s +=
        `<circle class="cz-ini" cx="${p.a.x}" cy="${p.a.y}" r="${u * 1.3}"/><text class="cz-init"` +
        ` x="${p.a.x - p.dx * u * 2.2 - p.nx * u * 2.2}" y="${p.a.y - p.dy * u * 2.2 - p.ny * u * 2.2}"` +
        ` style="text-anchor:${vert ? anc : p.dx > 0 ? 'end' : 'start'}" font-size="${u * 1.9}">inicio</text>`;
    s += `<line class="cz-hit" data-seg="${esc(p.s.id)}" x1="${p.a.x}" y1="${p.a.y}" x2="${p.b.x}" y2="${p.b.y}" stroke-width="${u * 6}"/>`;
  }
  for (const t of e.tramos) {
    // flechas para seguir la pared
    if (!t.segs.length || t.isla) continue;
    const p = puntos(t),
      end = p[p.length - 1],
      last = t.segs[t.segs.length - 1].a;
    for (const a of [0, 90, 180, 270]) {
      if ((a - last + 360) % 360 === 180) continue;
      const r = u * 2.3,
        cx = end.x + Math.cos(a * RAD) * u * 6.5,
        cy = end.y + Math.sin(a * RAD) * u * 6.5;
      s +=
        `<g class="cz-arrow" data-arrow="${esc(t.id)}:${a}"><circle cx="${cx}" cy="${cy}" r="${r}"/>` +
        `<path d="M${cx - r * 0.45},${cy}L${cx + r * 0.45},${cy}` +
        `M${cx + r * 0.05},${cy - r * 0.4}L${cx + r * 0.45},${cy}L${cx + r * 0.05},${cy + r * 0.4}" transform="rotate(${a} ${cx} ${cy})"` +
        ` stroke-width="${u * 0.45}"/></g>`;
    }
  }
  if (!P.length)
    s +=
      `<text class="cz-vacio" x="${V.x + V.w / 2}" y="${V.y + V.h / 2}" font-size="${u * 3.2}">` +
      `Toca ✏️ Dibujar y traza las paredes</text>`;
  s +=
    `<line id="cz-prev" class="cz-prev" x1="0" y1="0" x2="0" y2="0" stroke-width="${u * 0.9}" visibility="hidden"/>` +
    `<text id="cz-prevt" class="cz-med" font-size="${u * 2.7}" visibility="hidden"></text></svg>`;
  return s;
}
function panelPlanta(e, P) {
  const sel = ui.sel;
  if (ui.colocar)
    return (
      `<p class="cz-hint">Toca la pared donde va <b>${BLQ[ui.colocar].n.toLowerCase()}</b>. <button class="cz-link"` +
      ` type="button" data-cancelar>Cancelar</button></p>`
    );
  if (sel && sel.k === 'seg') {
    const p = P.find(x => x.s.id === sel.id);
    if (p) {
      const dir = { 0: 'hacia la derecha', 90: 'hacia abajo', 180: 'hacia la izquierda', 270: 'hacia arriba' }[p.s.a] || '';
      return (
        `<form class="cz-med-f" id="cz-med-f"><span class="cz-ptit">Pared ${p.n} <small>${dir}</small></span> <label` +
        ` class="cz-numl"><input class="cz-num" id="cz-l" inputmode="decimal" autocomplete="off"` +
        ` value="${p.s.ok ? p.s.l : ''}" placeholder="${p.s.l}" enterkeyhint="next"` +
        ` aria-label="Medida de la pared ${p.n} en milímetros"><span>mm</span></label> <button class="btn btn-sm"` +
        ` type="submit">✓</button></form> <div class="cz-acc"><button type="button" class="cz-link" data-acc="lado">` +
        `⇄ Muebles al otro lado</button><button type="button" class="cz-link" data-acc="frente">Ver frente</button>` +
        `<button type="button" class="cz-link warn" data-acc="borrar">Borrar pared</button></div>`
      );
    }
  }
  if (sel && sel.k === 'blq') {
    const b = e.bloques.find(x => x.id === sel.id),
      p = b && P.find(x => x.s.id === b.p);
    if (b && p) return panelBloque(b, p, false);
  }
  if (!P.length)
    return '<p class="cz-hint">Elige una forma en el paso 1, o dibuja: toca ✏️ Dibujar y arrastra el dedo o el lápiz de un punto a otro.</p>';
  const sin = P.filter(p => !p.s.ok).length;
  if (!estado.verTodo && cardDe(e, TAR_PLANTA) === 'elementos')
    return (
      `<p class="cz-hint">` +
      (e.tipo === 'cocina' ? 'Nevera, estufa, lavaplatos, ventanas y puertas' : 'Ventanas, puertas y columnas') +
      `: toca el elemento arriba y luego la pared donde va. Si no hay nada fijo, sigue.</p>`
    );
  return (
    `<p class="cz-hint">` +
    (sin
      ? `Faltan <b>${sin}</b> ${sin > 1 ? 'medidas' : 'medida'}: toca una pared para escribir su largo.`
      : 'Todas las paredes tienen medida ✓.') +
    ` Las flechas al final de la pared agregan otra.</p> ` +
    (sin ? '<button class="btn btn-sm" type="button" data-siguiente>Medir la siguiente pared</button>' : '')
  );
}
export function dpad(p, enFrente, attr = 'mv') {
  const V = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
  const ok = d => enFrente || Math.abs(V[d][0] * p.dx + V[d][1] * p.dy) >= 0.5;
  const bt = (d, t, l) =>
    `<button type="button" class="cz-mv-${d}" data-${attr}="${d}" aria-label="${l}" ${ok(d) ? '' : 'disabled'}>${t}</button>`;
  return (
    `<div class="cz-dpad" title="Mover ${PASO} mm por toque (mantén para seguir)">` +
    `${bt('up', '▲', enFrente ? 'Subir' : 'Mover arriba')}${bt('left', '◀', 'Mover a la izquierda')}<span>${PASO}` +
    `</span>${bt('right', '▶', 'Mover a la derecha')}${bt('down', '▼', enFrente ? 'Bajar' : 'Mover abajo')}</div>`
  );
}
export function distBloque(b, p) {
  const r = actual();
  if (!r || BLQ[b.t].punto) return '<p class="cz-hint cz-bdist"></p>';
  const otros = delPiso(r.e, p).filter(x => x.id !== b.id);
  const izq = otros.filter(x => x.d + x.w <= b.d + 1).sort((x, y) => y.d + y.w - (x.d + x.w))[0],
    der = otros.filter(x => x.d >= b.d + b.w - 1).sort((x, y) => x.d - y.d)[0];
  const t = [
    izq ? `◀ <b>${fmt(b.d - izq.d - izq.w)} mm</b> hasta ${BLQ[izq.t].n.toLowerCase()}` : `◀ <b>${fmt(b.d)} mm</b> hasta el inicio`,
    der
      ? `<b>${fmt(der.d - b.d - b.w)} mm</b> hasta ${BLQ[der.t].n.toLowerCase()} ▶`
      : `<b>${fmt(p.s.l - b.d - b.w)} mm</b> hasta el final ▶`,
  ];
  return `<p class="cz-hint cz-bdist">${t.join(' · ')}</p>`;
}
export function panelBloque(b, p, enFrente) {
  const B = BLQ[b.t];
  return (
    `<form class="cz-blf" id="cz-blf" data-b="${esc(b.id)}"><div class="cz-blh"><span class="cz-ptit">` +
    `${esc(B.n)} <small>en pared ${p.n}</small></span>${dpad(p, enFrente)}</div> <div class="cz-grid2"> <label>` +
    `Ancho<span class="cz-numl"><input class="cz-num" data-k="w" inputmode="decimal" value="${b.w}"><span>mm</span>` +
    `</span></label> <label>Desde el inicio<span class="cz-numl"><input class="cz-num" data-k="d" inputmode="decimal"` +
    ` value="${b.d}"><span>mm</span></span></label> ` +
    (B.hueco || B.punto
      ? `<label>Altura desde el piso<span class="cz-numl"><input class="cz-num" data-k="piso" inputmode="decimal"` +
        ` value="${b.piso}"><span>mm</span></span></label> <label>Alto<span class="cz-numl"><input class="cz-num"` +
        ` data-k="alto" inputmode="decimal" value="${b.alto}"><span>mm</span></span></label>`
      : '') +
    ` </div> ${distBloque(b, p)} <div class="cz-acc"><button class="btn btn-sm" type="submit">✓ Listo</button><button` +
    ` type="button" class="cz-link warn" data-borrarb>Quitar</button></div></form>`
  );
}
