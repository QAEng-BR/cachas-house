/* Lista y hoja de cada módulo en la pantalla (SVG). */
import { estado } from './estado.js';
import { juntas, todas } from './datos.js';
import { cajonesDe, vArmado, vCajon } from './armado.js';
import { ubicable, vUbica } from './ubicacion.js';
import { filasGola, pasosGola, vFila, vRebaje } from './gola.js';
import { vFrente, vLado, vPared, vPuertas } from './dibujos.js';
import { corto, esc, fmt } from './base.js';

const VISTAS = [vArmado, vFrente, vPuertas, vLado];
export const codigos = m => (m.cs || [m.c]).join(' · ');
/* escala para que quepa en ancho × alto con la letra de ese tamaño (mismas unidades: px o mm de papel) */
export function encajar(fn, args, ancho, alto, letra) {
  const v0 = fn(...args, 1);
  if (!v0) return null;
  const k = Math.max(0.0001, Math.min((ancho - v0.ex * letra) / v0.mw, (alto - v0.ey * letra) / v0.mh));
  return { v: fn(...args, letra / k), k };
}
/* ─── SVG ─── */
function aSvg(q, clase = '') {
  const { v, k } = q,
    Y = y => -y,
    n = x => Math.round(x * 10) / 10,
    u = v.L.u;
  const g = v.L.P.map(p =>
    p[0] === 'p'
      ? `<polygon class="pl-${p[2]}" points="${p[1].map(q => n(q[0]) + ',' + n(Y(q[1]))).join(' ')}"/>`
      : p[0] === 'r'
        ? `<rect class="pl-${p[5]}" x="${n(p[1])}" y="${n(Y(p[2] + p[4]))}" width="${n(Math.max(0, p[3]))}"` +
          ` height="${n(Math.max(0, p[4]))}"/>`
        : p[0] === 'l'
          ? `<line class="pl-${p[5]}" x1="${n(p[1])}" y1="${n(Y(p[2]))}" x2="${n(p[3])}" y2="${n(Y(p[4]))}"/>`
          : `<text class="pl-t ${p[4].k || ''}" x="${n(p[1])}" y="${n(Y(p[2]))}" font-size="${n(u * (p[4].s || 1))}"` +
            (p[4].a ? ` style="text-anchor:${p[4].a === 'i' ? 'start' : 'end'}"` : '') +
            (p[4].giro ? ` transform="rotate(-90 ${n(p[1])} ${n(Y(p[2]))})"` : '') +
            `>${esc(p[3])}</text>`,
  ).join('');
  return (
    `<svg class="pl-svg ${clase}" viewBox="${n(v.x)} ${n(-(v.y + v.h))} ${n(v.w)} ${n(v.h)}"` +
    ` width="${Math.round(v.w * k)}" height="${Math.round(v.h * k)}" role="img" aria-label="${esc(v.t)}"><g` +
    ` stroke-width="${n(u * 0.08)}">${g}</g></svg>`
  );
}
/* ─── pantalla ─── */
const cantTxt = h =>
  h[2] === 'm' ? String(h[1]).replace('.', ',') + ' m' : h[1] + (h[2] === 'pares' ? (h[1] === 1 ? ' par' : ' pares') : '');
export const herr = h => cantTxt(h) + ' · ' + h[0].replace(/ \((par|m)\)$/, '');
const tabla = (pz, hj) =>
  `<div class="cz-desp"><table><thead><tr><th>Pieza</th><th>Cant.</th><th>Largo × ancho</th><th>Gr.</th><th>` +
  `Cantos</th></tr></thead><tbody>` +
  pz
    .map(
      p =>
        `<tr><td>${esc(p[0])}${p[6] ? `<small>${esc(corto(p[6]))}</small>` : ''}</td><td>${p[1]}</td><td>` +
        `${fmt(p[2])} × ${fmt(p[3])}</td><td>${p[4]}</td><td>${esc(p[5])}</td></tr>`,
    )
    .join('') +
  `</tbody></table></div>` +
  (hj.length ? `<p class="pl-hj"><b>Herrajes</b><br>${hj.map(h => esc(herr(h))).join('<br>')}</p>` : '');
export function lista(d) {
  let i = 0;
  estado.act = d;
  return d.espacios
    .map(
      e =>
        `<div class="pl-esp"><h3>${esc(e.n)}</h3><div class="pl-lista">` +
        juntas(e)
          .map(
            h =>
              `<button type="button" class="pl-it" data-plano="${i++}"><b>${esc(h.cs.join(' '))}</b><span>${esc(h.n)}<small>` +
              `${h.cs.length > 1 ? h.cs.length + ' iguales · ' : ''}${e.paredes.length > 1 ? 'P' + h.ps.join(' y ') + ' · ' : ''}${fmt(h.w)} × ${fmt(h.h)} × ${fmt(h.f)}</small></span></button>`,
          )
          .join('') +
        `</div> ` +
        e.paredes
          .map(
            p =>
              `<figure class="pl-pared">` +
              aSvg(encajar(vPared, [p, e.H], Math.max(640, p.l / 6), 460, 11)) +
              `<figcaption>Pared ${p.n} · ${fmt(p.l)} mm</figcaption></figure>` +
              filasGola(e, p)
                .map(
                  f =>
                    `<div class="pl-gola"><h4>Gola corrida · pared ${p.n}</h4><figure class="pl-pared">${aSvg(encajar(vFila, [f], 680, 380, 11))}` +
                    `</figure><figure class="pl-reb">${aSvg(encajar(vRebaje, [], 260, 230, 11))}<figcaption>Rebaje, visto de lado</figcaption>` +
                    `</figure><ul class="pl-notas">${pasosGola(f)
                      .map(t => `<li>${esc(t)}</li>`)
                      .join('')}</ul></div>`,
                )
                .join(''),
          )
          .join('') +
        `</div>`,
    )
    .join('');
}
export function hoja(d, i, ancho = 340) {
  const T = todas(d),
    m = T[i];
  if (!m) return '';
  return (
    `<div class="pl-h"><b class="pl-c">${esc(m.cs.join(' '))}</b><div><h2>${esc(m.n)}</h2><p>${esc(m.e)} · ` +
    `pared ${m.ps.join(' y ')} · ${esc(m.co || 'color por definir')}</p><p class="pl-med">` +
    `${fmt(m.w)} ancho × ${fmt(m.h)} alto × ${fmt(m.f)} fondo` +
    (m.cs.length > 1 ? ` · <b>son ${m.cs.length} módulos iguales</b>` : '') +
    `</p></div></div> <div class="pl-vistas">` +
    (ubicable(d, m)
      ? `<figure class="pl-donde"><figcaption>Dónde va</figcaption>` +
        aSvg(encajar(vUbica, [d.espacios[m.ei], new Set(m.cp)], Math.min(ancho, 340), 210, 8)) +
        `</figure>`
      : '') +
    VISTAS.map(f => encajar(f, [m], Math.min(ancho, 460), 420, 11.5))
      .concat(cajonesDe(m).map(c => encajar(vCajon, [c], Math.min(ancho, 460), 300, 11.5)))
      .filter(Boolean)
      .map(q => `<figure><figcaption>${esc(q.v.t)}</figcaption>${aSvg(q)}</figure>`)
      .join('') +
    `</div> <button type="button" class="btn btn-dark btn-sm" data-plano3d="${i}">Ver ${esc(m.c)} en 3D</button> <h3` +
    ` class="pl-tt">Piezas</h3>${tabla(m.pz, m.hj)}<ul class="pl-notas">` +
    `${m.no.map(n => `<li>${esc(n)}</li>`).join('')}</ul> <div class="pl-nav"><button type="button"` +
    ` class="btn btn-ghost btn-sm" data-plano="${i - 1}" ${i ? '' : 'disabled'}>← ${i ? esc(T[i - 1].c) : 'Anterior'}` +
    `</button><span>${i + 1} de ${T.length}</span><button type="button" class="btn btn-ghost btn-sm"` +
    ` data-plano="${i + 1}" ${T[i + 1] ? '' : 'disabled'}>${T[i + 1] ? esc(T[i + 1].c) : 'Siguiente'} →</button>` +
    `</div>`
  );
}
/* el espacio completo, armado y cerrado: la primera lámina */
export const escenaEspacio = e => ({
  techo: e.H,
  marcos: e.paredes.map(p => ({
    ax: p.g[0],
    ay: p.g[1],
    dx: p.g[2],
    dy: p.g[3],
    nx: p.g[4],
    ny: p.g[5],
    l: p.l,
    isla: !!p.is,
    mods: p.mods.map(m => ({ x: m.x, w: m.w, y: m.y, h: m.h, f: m.f, color: m.co, zoc: !!m.zo, solido: !!m.s, it: m.it })),
    extras: p.meson
      .map(x => ({ ...x, d: 610 }))
      .concat(p.tv.map((x, i) => ({ ...x, z: x.k === 'tv' ? 24 : i, d: x.k === 'tv' ? 40 : 18, mat: x.k === 'tv' ? 'negro' : undefined }))),
    correderas: null,
    bloques: p.bl,
  })),
});
export const escena = (m, sinPuertas) => ({
  techo: m.y + m.h,
  marcos: [
    {
      ax: 0,
      ay: 0,
      dx: 1,
      dy: 0,
      nx: 0,
      ny: 1,
      l: m.w,
      isla: true,
      mods: [
        {
          x: 0,
          w: m.w,
          y: m.zo ? m.y : 0,
          h: m.h,
          f: m.f,
          color: m.co,
          zoc: !!m.zo,
          piso: !m.sp,
          techo: !m.am,
          it: sinPuertas ? m.it.filter(i => !/^(puerta|vidrio)$/.test(i.k)) : m.it,
        },
      ],
      extras: [],
      correderas: null,
      bloques: [],
    },
  ],
});
