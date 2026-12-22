/* Paso Frente: dibujo de la pared elegida y sus secciones. */
import { estado } from './estado.js';
import { ALTOS, BLQ, MUESTRAS, TIPOS, ZONAS, esc, fmt, muestra } from './datos.js';
import { clamp, libresEn, paredes, zonasDe } from './geometria.js';
import { ui } from './base.js';
import { TITULO, clavesFrente, tarjetas } from './tarjetas.js';
import { panelBloque } from './planta.js';
import { svgChoques } from './choques.js';
import { errHtml, svgDistancias } from './distancias.js';
import { panelSueltos, svgSueltos } from './sueltos.js';
import { color2Esp, colorEsp, maderaPat, selColor2 } from './colores.js';
import { panelCocina, svgCocina } from './cocina.js';
import { panelTV, svgTV } from './tv.js';
import { panelCloset, svgCloset } from './closet.js';

export function vFrente(e) {
  const P = paredes(e);
  if (!P.length) return '<div class="empty">Primero dibuja las paredes en la planta.</div>';
  let pid = ui.pared[e.id];
  if (!P.some(p => p.s.id === pid)) pid = P[0].s.id;
  ui.pared[e.id] = pid;
  const p = P.find(x => x.s.id === pid),
    z = zonasDe(e, p.s);
  const sel = ui.sel && ui.sel.k === 'blq' ? e.bloques.find(b => b.id === ui.sel.id && b.p === pid) : null;
  return (
    `<div class="cz-barra"><div class="cz-chips">` +
    P.map(
      x =>
        `<button type="button" class="chip ${x.s.id === pid ? 'on' : ''}" data-pared="${esc(x.s.id)}">` +
        `P${x.n} · ${x.s.ok ? fmt(x.s.l) : '¿?'}</button>`,
    ).join('') +
    `</div>${verOpc(e, z)}</div> <div class="cz-dib"><div class="cz-lienzo ${ui.cotas ? 'cotas' : ''}">` +
    `${svgFrente(e, p, z)}</div></div> <div class="cz-panel">${errHtml(e, p, z)}` +
    (sel ? panelBloque(sel, p, true) : tarjetas(e, seccionesFrente(e, p, z))) +
    `</div>`
  );
}
/* interruptores de lo que se ve en el dibujo */
function verOpc(e, z) {
  const at = z.closet ? 'data-clp' : e.tipo === 'cocina' ? 'data-kp' : e.tipo === 'tv' ? 'data-tvp' : '';
  const walk = z.closet && (z.cl || {}).tipoP === 'walkin';
  return (
    `<div class="cz-opc">` +
    (at
      ? `<label class="cz-sw"><input type="checkbox" ${at} ${e.cerrado ? 'checked' : ''}><span>` +
        `${walk ? 'Color de la madera' : 'Puertas'}</span></label>`
      : '') +
    `<label class="cz-sw"><input type="checkbox" data-cotas ${ui.cotas ? 'checked' : ''}><span>Medidas</span></label>` +
    `</div>`
  );
}
function seccionesFrente(e, p, z) {
  const M = z.closet
    ? panelCloset(e, p, z)
    : e.tipo === 'cocina' && (z.bajos || z.altos)
      ? panelCocina(e, p, z)
      : e.tipo === 'tv' && z.mueble
        ? panelTV(e, p, z)
        : {};
  M.pared =
    `<div class="cz-grid2"> <label>Largo de esta pared<span class="cz-numl"><input class="cz-num" id="qf-l"` +
    ` inputmode="decimal" value="${p.s.ok ? p.s.l : ''}" placeholder="${p.s.l}"><span>mm</span></span>` +
    `</label> <label>Alto del techo<span class="cz-numl"><input class="cz-num" id="qf-techo" inputmode="decimal"` +
    ` value="${e.techo || ALTOS.techo}"><span>mm</span></span></label> </div> <div class="cz-zonas">` +
    TIPOS[e.tipo].zonas
      .map(
        k =>
          `<label class="cz-sw"><input type="checkbox" data-zona="${k}" ${z[k] ? 'checked' : ''}><span>` +
          `${ZONAS[k]} en esta pared</span></label>`,
      )
      .join('') +
    `</div> <p class="cz-hint">Toca un elemento del dibujo (ventana, puerta…) para moverlo o cambiar su altura.</p>`;
  M.sueltos = `<p class="cz-hint">Opcional: muebles aparte que no van en la fila (una repisa, un maletero…).</p>${panelSueltos(e, p, z)}`;
  if (M.colores !== undefined)
    M.colores =
      `<div class="cz-cl" data-v="colores"><label class="cz-clr"><span>Color principal ${muestra(colorEsp(e))}</span>` +
      `<select data-color1 aria-label="Color principal"><option value="">Igual a la cotización</option>` +
      estado.ctx
        .colores()
        .map(x => `<option ${x.nombre === e.color ? 'selected' : ''}>${esc(x.nombre)}</option>`)
        .join('') +
      `</select></label>${selColor2(e)}${M.colores}</div>`;
  const vacio = '<p class="cz-hint">No queda espacio para módulos en esta pared.</p>';
  return clavesFrente(e, p, z).map(k => ({
    k,
    t: TITULO[k],
    h: M[k] || (k === 'resumen' ? '<p class="cz-hint">En esta pared no van muebles.</p>' : vacio),
  }));
}
export function svgFrente(e, p, z) {
  const L = p.s.l,
    H = e.techo || ALTOS.techo,
    pad = Math.max(L, H) * 0.12,
    u = Math.max(L + 2 * pad, H + 2 * pad) / 100;
  const ct = ui.cotas ? CHCotas.de(CHPropuestas.escena(e).marcos[p.n - 1], H, { cerrado: e.cerrado }) : null,
    mg = ct ? CHCotas.margen(u) : { izq: pad, der: pad, arriba: pad, abajo: pad };
  const VW = L + mg.izq + mg.der,
    VH = H + mg.arriba + mg.abajo;
  const Y = h => H - h; // y del dibujo desde la altura sobre el piso
  const p1 = maderaPat(colorEsp(e), 'cz-madera'),
    p2 = maderaPat(color2Esp(e), 'cz-madera2');
  const otros = [
    ...new Set(
      Object.values((z.mod || {}).col || {})
        .concat(
          Object.values((z.cl || {}).col || {}),
          Object.values((z.tv || {}).col || {}),
          (z.sueltos || []).map(m => m.color),
        )
        .filter(c => MUESTRAS.includes(c)),
    ),
  ]; // módulos con color propio
  const px = otros.map(c => maderaPat(c, 'cz-mc-' + MUESTRAS.indexOf(c))).join(''),
    st = otros.length
      ? `<style>` +
        otros.map(c => `.cz-svg .mc${MUESTRAS.indexOf(c)}{fill:url(#cz-mc-${MUESTRAS.indexOf(c)}) !important}`).join('') +
        `</style>`
      : '';
  const defs = p1 || p2 || px ? `<defs>${p1}${p2}${px}${st}</defs>` : '';
  estado.MAD = estado.MADB = p1 ? ' mad' : '';
  estado.MAD2 = p2 ? ' mad2' : estado.MAD;
  estado.CER = !!e.cerrado || (!ui.cotas && ui.card[e.id + ':frente'] === 'colores'); // en la tarjeta Colores se ven pintados
  let s =
    `<svg id="cz-svgf" class="cz-svg cz-fr" viewBox="${-mg.izq} ${-mg.arriba} ${VW} ${VH}"` +
    ` style="aspect-ratio:${Math.round(VW)} / ${Math.round(VH)}" role="img"` +
    ` aria-label="Frente de la pared${ct ? ' con medidas' : ''}">${defs} <rect class="cz-muro" x="0" y="0"` +
    ` width="${L}" height="${H}"/>`;
  const blqs = e.bloques
    .filter(b => b.p === p.s.id)
    .sort((a, b) => (/^(estufa|lavaplatos|horno)$/.test(a.t) ? 1 : 0) - (/^(estufa|lavaplatos|horno)$/.test(b.t) ? 1 : 0)); // la línea del mesón va encima
  const zona = (y0, y1, cls, txt, bloquea) => {
    const libres = libresEn(e, p.s, bloquea);
    for (const [a, b] of libres) {
      s += `<rect class="cz-zona ${cls}" x="${a}" y="${Y(y1)}" width="${b - a}" height="${y1 - y0}"/>`;
      if (b - a >= 250) s += `<text class="cz-libt" x="${(a + b) / 2}" y="${Y((y0 + y1) / 2)}" font-size="${u * 2}">${fmt(b - a)}</text>`;
    }
    tits += `<text class="cz-ztit" x="${u}" y="${Y(y1) + u * 2.6}" font-size="${u * 1.8}">${txt}</text>`;
  };
  let tits = '';
  const A = ALTOS,
    alto0 = A.zocalo + A.bajo + A.meson,
    alac0 = alto0 + A.sep,
    alac1 = H; // alacenas hasta el techo (48)
  const solapa = (b, y0, y1) => {
    const B = BLQ[b.t];
    if (B.punto) return false;
    if (B.ocupa && !B.hueco) return true;
    const a = b.piso,
      top = b.alto ? b.piso + b.alto : H;
    return a < y1 && top > y0;
  };
  const cocina = e.tipo === 'cocina';
  if (cocina && (z.bajos || z.altos)) s += svgCocina(e, p, z, Y, u, H);
  else {
    if (z.bajos) zona(0, alto0, 'bajo', 'Bajos', b => b.t !== 'ventana' && solapa(b, 0, alto0));
    if (z.altos && alac1 > alac0)
      zona(alac0, alac1, 'alto', 'Alacenas', b => BLQ[b.t].campana || b.t === 'nevera' || solapa(b, alac0, alac1));
  }
  if (z.closet) s += svgCloset(e, p, z, Y, u);
  if (z.mueble && e.tipo === 'tv') s += svgTV(e, p, z, Y, u, H);
  else if (z.mueble) zona(0, A.mueble, 'bajo', 'Mueble', b => solapa(b, 0, A.mueble));
  for (const b of blqs) {
    const B = BLQ[b.t],
      top = B.punto ? b.piso + b.alto : b.alto ? b.piso + b.alto : H,
      x0 = clamp(b.d, 0, L),
      x1 = clamp(b.d + b.w, 0, L);
    const on = ui.sel && ui.sel.k === 'blq' && ui.sel.id === b.id;
    if (b.t === 'estufa' || b.t === 'lavaplatos' || b.t === 'horno') {
      // de frente solo se ve una línea sobre el mesón (debajo van los módulos)
      if (b.t === 'horno' && cocina && z.bajos) continue;
      s +=
        `<g class="cz-bl linea ${b.t} ${on ? 'sel' : ''}" data-blq="${esc(b.id)}"><rect x="${x0}" y="${Y(alto0 + 30)}"` +
        ` width="${Math.max(x1 - x0, 1)}" height="30"/> <text x="${(x0 + x1) / 2}" y="${Y(alto0 + 30) - u * 1.6}"` +
        ` font-size="${u * 1.8}">${esc(B.n)}</text></g>`;
      continue;
    }
    s +=
      `<g class="cz-bl ${b.t} ${on ? 'sel' : ''}" data-blq="${esc(b.id)}"><rect x="${x0}" y="${Y(Math.min(top, H))}"` +
      ` width="${Math.max(x1 - x0, 1)}" height="${Math.min(top, H) - b.piso}"/> <text x="${(x0 + x1) / 2}"` +
      ` y="${Y((b.piso + Math.min(top, H)) / 2)}" font-size="${u * 1.9}">${esc(B.n)}</text></g>`;
  }
  s += svgSueltos(e, p, z, Y, u);
  if (!ct) s += svgDistancias(e, p, Y, u, alto0);
  s += svgChoques(e, p, z, Y, u);
  s += tits + `<line class="cz-piso" x1="${-pad * 0.6}" y1="${H}" x2="${L + pad * 0.6}" y2="${H}" stroke-width="${u * 0.8}"/>`;
  if (ct) return s + CHCotas.svg(ct, { Y, u, H }) + '</svg>';
  s +=
    `<text class="cz-med" x="${L / 2}" y="${H + pad * 0.62}" font-size="${u * 2.6}">` +
    `${p.s.ok ? fmt(L) : '¿' + fmt(L) + '?'} mm</text> <text class="cz-med" x="${-pad * 0.55}" y="${H / 2}"` +
    ` font-size="${u * 2.4}" transform="rotate(-90 ${-pad * 0.55} ${H / 2})">techo ${fmt(H)}</text></svg>`;
  return s;
}
