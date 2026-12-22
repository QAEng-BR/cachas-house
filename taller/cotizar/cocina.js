/* Cocina: módulos de cada pared, su dibujo y su panel. */
import { estado } from './estado.js';
import { ALTOS, MUESTRAS, RB, fmt, muestra } from './datos.js';
import { zonasDe } from './geometria.js';
import { ui } from './base.js';
import { color2Esp, colorEsp } from './colores.js';
import { barraColor, casilla, listaColores } from './despiece.js';

/* despiece separado por color cuando arriba va de otro color */

/* cocina: módulos de la biblioteca (bajos, alacenas, torres) por pared */
export function esquinasDe(e, p) {
  for (const t of e.tramos) {
    const i = t.segs.findIndex(s => s.id === p.s.id);
    if (i < 0) continue;
    if (t.isla) return {};
    const conBajos = s => s && zonasDe(e, s).bajos !== false;
    return { ini: i > 0 && conBajos(t.segs[i - 1]), fin: i < t.segs.length - 1 && conBajos(t.segs[i + 1]) };
  }
  return {};
}
export function cocinaDe(e, p, z) {
  const H = e.techo || ALTOS.techo,
    mod = z.mod || {};
  const lay = CHBiblio.distribuirCocina(
    p.s.l,
    H,
    e.bloques.filter(b => b.p === p.s.id),
    mod,
    esquinasDe(e, p),
  );
  if (!z.altos) lay.altos = [];
  if (!z.bajos) lay.bajos = [];
  return lay;
}
const NOMBRE_FIJO = {
  lavaplatos: 'lavaplatos',
  estufa: 'estufa',
  horno: 'horno',
  nevera: 'nevera',
  esquina: 'esquina',
  ventana: 'sobre la ventana',
};
const arribaDe = (zona, m) => zona === 'alto' || zona === 'arriba' || (zona === 'suelto' && /^(alto|maletero)$/.test(m.cat));
export const ledSvg = (xi, wi, yTop, h, u) =>
  `<g class="cz-led"><rect x="${xi + 4}" y="${yTop + 20}" width="${u * 0.45}" height="${Math.max(0, h - 40)}"/>` +
  `<rect x="${xi + wi - 4 - u * 0.45}" y="${yTop + 20}" width="${u * 0.45}" height="${Math.max(0, h - 40)}"/></g>`;
export function grupoMod(m, zona, y0, h, mod, Y, u, conPuertas, num, attr = 'mod') {
  const Gr = RB.grosor,
    x0 = m.x,
    xi = x0 + Gr,
    wi = m.w - 2 * Gr,
    on = attr === 'mod' ? ui.mod === m.key || ui.marc.s.has(m.key) : attr === 'vert' ? ui.marc.s.has('v' + m.key) : ui.suelto === m.key;
  const kz = zona === 'alto' ? 'ka' : zona === 'suelto' ? 'ks' : 'kb';
  // color propio del módulo, o el de abajo / arriba
  const MAD = m.color && MUESTRAS.includes(m.color) ? ' mc' + MUESTRAS.indexOf(m.color) : arribaDe(zona, m) ? estado.MAD2 : estado.MADB;
  let s = `<g class="cz-modg ${kz} ${on ? 'sel' : ''}" data-${attr}="${m.key}">`;
  const cajaY0 = y0,
    cajaH = h;
  if (m.tipo !== 'ninguna')
    s += `<rect class="cz-mod${conPuertas ? MAD : ''}" x="${x0}" y="${Y(cajaY0 + cajaH)}" width="${m.w}" height="${cajaH}"/>`;
  if (conPuertas && m.tipo !== 'ninguna')
    s += `<rect class="cz-hueco" x="${xi}" y="${Y(cajaY0 + cajaH - Gr)}" width="${wi}" height="${Math.max(0, cajaH - 2 * Gr)}"/>`; // abierto o con vidrio: se ve el hueco
  const tapado = d => mod.it.some(x => x.k === 'puerta' && d.y >= x.y - 1 && d.y <= x.y + x.h + 1); // detrás de una puerta de madera
  for (const it of mod.it) {
    const yb = y0 + it.y;
    if (
      conPuertas &&
      tapado(it) &&
      /^(ent|cubiertero|escurridor|canasta|basura|magic|tubo|zapato|pantalon|cajon|led)$/.test(it.k) &&
      !(it.k === 'cajon' && !m.cat)
    )
      continue; // cerrado: no se ve el interior
    if (it.k === 'led') s += ledSvg(xi, wi, Y(yb + it.h), it.h, u);
    if (conPuertas && it.k === 'cubiertero') continue;
    if (it.k === 'ent')
      s += `<rect class="cz-ent ${wi > RB.reengrueseDesde ? 'rg' : ''}" x="${xi}" y="${Y(yb + Gr)}" width="${wi}" height="${Gr}"/>`;
    if (it.k === 'cajon') {
      s +=
        `<rect class="cz-caj${estado.CER ? MAD : ''}" x="${x0 + 1.5}" y="${Y(yb + it.h - 1.5)}" width="${m.w - 3}"` +
        ` height="${it.h - 3}"/>`;
      if (!mod.it.some(x => x.k === 'gola'))
        s +=
          `<line class="cz-gola" x1="${x0 + 20}" y1="${Y(yb + it.h - 22)}"` +
          ` x2="${x0 + m.w - 20}" y2="${Y(yb + it.h - 22)}" stroke-width="${u * 0.3}"/>`;
    }
    if (it.k === 'cubiertero') s += `<rect class="cz-cub" x="${xi + 20}" y="${Y(yb + it.h)}" width="${wi - 40}" height="${it.h}"/>`;
    if (it.k === 'puerta' || it.k === 'vidrio') {
      const px = x0 + (it.x || 0),
        pw = it.w || m.w;
      s +=
        `<rect class="` +
        (it.k === 'vidrio' ? 'cz-vid' : conPuertas ? 'cz-pta' + MAD : 'cz-ptal') +
        `" x="${px + RB.luz / 2}" y="${Y(yb + it.h - RB.luz / 2)}" width="${pw - RB.luz}" height="${it.h - RB.luz}"/>`;
    }
    if (it.k === 'horno' || it.k === 'micro')
      s +=
        `<rect class="cz-horno" x="${xi + 10}" y="${Y(yb + it.h)}" width="${wi - 20}" height="${it.h}"/><rect` +
        ` class="cz-hvid" x="${xi + wi * 0.18}" y="${Y(yb + it.h * 0.78)}" width="${wi * 0.64}" height="${it.h * 0.5}"/>`;
    if (it.k === 'canasta')
      for (let k = 1; k <= 3; k++)
        s += `<rect class="cz-rej" x="${xi + 25}" y="${Y(yb + (it.h * k) / 3.4 + 60)}" width="${wi - 50}" height="${it.h / 6}"/>`;
    if (it.k === 'basura')
      s +=
        `<rect class="cz-rej" x="${xi + 20}" y="${Y(yb + it.h * 0.75)}" width="${wi / 2 - 30}" height="${it.h * 0.6}"/>` +
        `<rect class="cz-rej" x="${xi + wi / 2 + 10}" y="${Y(yb + it.h * 0.75)}" width="${wi / 2 - 30}"` +
        ` height="${it.h * 0.6}"/>`;
    if (it.k === 'magic')
      s +=
        `<path` +
        ` class="cz-rej" d="M${x0 + it.x + 30},${Y(yb + it.h * 0.3)} q${(it.w - 60) / 2},${-it.h * 0.25} ${it.w - 60},0` +
        ` M${x0 + it.x + 30},${Y(yb + it.h * 0.7)} q${(it.w - 60) / 2},${-it.h * 0.25} ${it.w - 60},0"/>`;
    if (it.k === 'escurridor') {
      s += `<line class="cz-esc" x1="${xi + 20}" y1="${Y(yb)}" x2="${xi + wi - 20}" y2="${Y(yb)}" stroke-width="${u * 0.35}"/>`;
      for (let x = xi + 50; x < xi + wi - 30; x += 45)
        s += `<line class="cz-esc" x1="${x}" y1="${Y(yb)}" x2="${x}" y2="${Y(yb + 170)}" stroke-width="${u * 0.2}"/>`;
    }
    if (it.k === 'tubo')
      s += `<line class="cz-tubo" x1="${xi + 30}" y1="${Y(yb)}" x2="${xi + wi - 30}" y2="${Y(yb)}" stroke-width="${u * 0.6}"/>`;
    if (it.k === 'zapato') s += `<line class="cz-zap" x1="${xi}" y1="${Y(yb)}" x2="${xi + wi}" y2="${Y(yb + 70)}" stroke-width="${Gr}"/>`;
    if (it.k === 'pantalon')
      for (let x = xi + 40; x < xi + wi - 30; x += 60)
        s += `<line class="cz-tubo" x1="${x}" y1="${Y(yb + it.h - 40)}" x2="${x}" y2="${Y(yb + 100)}" stroke-width="${u * 0.3}"/>`;
    if (it.k === 'pasacables') s += `<circle class="cz-pas" cx="${x0 + m.w / 2}" cy="${Y(y0 + h - 60)}" r="30"/>`;
    if (it.k === 'oculto')
      s +=
        `<rect class="cz-ocul" x="${x0 + it.x}" y="${Y(yb + it.h)}" width="${it.w}" height="${it.h}"/><text` +
        ` class="cz-ztit" x="${x0 + it.x + it.w / 2}" y="${Y(yb + it.h / 2)}" font-size="${u * 1.5}"` +
        ` style="text-anchor:middle">${it.txt}</text>`;
    if (it.k === 'entfijo') s += `<rect class="cz-ent" x="${xi}" y="${Y(yb + Gr)}" width="${wi}" height="${Gr}"/>`;
    if (it.k === 'campanaEmp')
      s +=
        `<rect class="cz-campe" x="${x0 + (m.w - it.w) / 2}" y="${Y(yb + it.h)}" width="${it.w}" height="${it.h}"/><text` +
        ` class="cz-campt" x="${x0 + m.w / 2}" y="${Y(yb) + u * 2.2}" font-size="${u * 1.5}">` +
        `campana ${(it.nom || it.w) / 10} cm</text>`;
    if (it.k === 'campana')
      s +=
        `<path` +
        ` class="cz-camp" d="M${x0 + m.w * 0.1},${Y(yb + it.h * 0.05)} L${x0 + m.w * 0.9},${Y(yb + it.h * 0.05)} L${x0 + m.w * 0.62},${Y(yb + it.h * 0.45)}` +
        ` L${x0 + m.w * 0.62},${Y(yb + it.h)} L${x0 + m.w * 0.38},${Y(yb + it.h)} L${x0 + m.w * 0.38},${Y(yb + it.h * 0.45)} Z"/>`;
  }
  s += `<text class="cz-cnum ${kz}" x="${x0 + m.w / 2}" y="${Y(y0 + h) + u * 1.8}" font-size="${u * 1.6}">${num}</text></g>`;
  return s;
}
export function svgCocina(e, p, z, Y, u, H) {
  const lay = cocinaDe(e, p, z),
    cfg = z.mod || {},
    esq = esquinasDe(e, p);
  let s = '',
    bi = 0,
    ai = 0;
  if (esq.ini) {
    // los muebles de la otra pared, vistos de lado
    if (z.bajos)
      s +=
        `<rect class="cz-zoc" x="0" y="${Y(lay.Z)}" width="${RB.bajo.fondo}" height="${lay.Z}"/><rect` +
        ` class="cz-lado${estado.CER ? estado.MAD : ''}" x="0" y="${Y(lay.top0)}" width="${RB.bajo.fondo}"` +
        ` height="${RB.bajo.alto}"/><rect class="cz-meson" x="0" y="${Y(lay.meson)}" width="${RB.bajo.fondo + 20}"` +
        ` height="${lay.meson - lay.top0}"/><text class="cz-ztit" x="${RB.bajo.fondo / 2}"` +
        ` y="${Y(lay.Z + RB.bajo.alto / 2)}" font-size="${u * 1.5}" style="text-anchor:middle">esquinero</text>`;
    if (z.altos && lay.alac1 > lay.alac0)
      s +=
        `<rect class="cz-lado${estado.CER ? estado.MAD : ''}" x="0" y="${Y(lay.alac1)}" width="${RB.alacena.fondo}"` +
        ` height="${lay.alac1 - lay.alac0}"/><text class="cz-ztit" x="${RB.alacena.fondo / 2}"` +
        ` y="${Y((lay.alac0 + lay.alac1) / 2)}" font-size="${u * 1.4}" style="text-anchor:middle">esquinera</text>`;
  }
  for (const m of lay.bajos) {
    if (m.tipo === '_nevera') {
      s +=
        `<rect class="cz-mod" x="${m.x}" y="${Y(H)}" width="${RB.grosor}" height="${H - lay.Z}"/><rect class="cz-mod"` +
        ` x="${m.x + m.w - RB.grosor}" y="${Y(H)}" width="${RB.grosor}" height="${H - lay.Z}"/>`;
      continue;
    }
    bi++;
    const torre = /^torre/.test(m.tipo),
      h = torre ? H - lay.Z : RB.bajo.alto;
    s += `<rect class="cz-zoc" x="${m.x}" y="${Y(lay.Z)}" width="${m.w}" height="${lay.Z}"/>`;
    s += grupoMod(
      { ...m, color: (cfg.col || {})[m.key] },
      'bajo',
      lay.Z,
      h,
      CHBiblio.moduloCocina(m.tipo, 'bajo', m.w, h),
      Y,
      u,
      estado.CER,
      'B' + bi,
    );
    if (!torre) s += `<rect class="cz-meson" x="${m.x}" y="${Y(lay.meson)}" width="${m.w}" height="${lay.meson - lay.top0}"/>`;
  }
  for (const m of lay.altos) {
    ai++;
    const y0 = m.y0 || lay.alac0,
      h = m.h || lay.alac1 - lay.alac0;
    s += grupoMod(
      { ...m, color: (cfg.col || {})[m.key] },
      'alto',
      y0,
      h,
      CHBiblio.moduloCocina(m.tipo, 'alto', m.w, h, { campana: lay.campana }),
      Y,
      u,
      estado.CER,
      'A' + ai,
    );
  }
  if (e.led !== false)
    for (const m of lay.altos)
      if (!/^(campana|sobre-nevera|ninguna)$/.test(m.tipo) && !m.y0)
        s += `<rect class="cz-ledb" x="${m.x}" y="${Y(lay.alac0)}" width="${m.w}" height="${u * 0.45}"/>`; // luz bajo las alacenas
  for (const r of lay.rellenos) {
    const y0 = r.zona === 'alto' ? lay.alac0 : lay.Z,
      h = r.zona === 'alto' ? lay.alac1 - lay.alac0 : RB.bajo.alto;
    if (r.zona === 'alto' && !z.altos) continue;
    s += `<rect class="cz-rell" x="${r.x}" y="${Y(y0 + h)}" width="${r.w}" height="${h}"/>`;
  }
  return s;
}
export function panelCocina(e, p, z) {
  const lay = cocinaDe(e, p, z),
    cfg = z.mod || {};
  const bajos = lay.bajos.filter(m => m.tipo !== '_nevera');
  if (!bajos.length && !lay.altos.length) return {};
  const opt = (dic, sel) =>
    Object.entries(dic)
      .map(([k, n]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${n}</option>`)
      .join('');
  const col = cfg.col || {},
    base = colorEsp(e),
    arriba = color2Esp(e) || base;
  const fila = (m, num, dic, attr) =>
    `<div class="cz-clr cz-fila ${attr} ${ui.mod === m.key ? 'on' : ''}">${casilla({ k: m.key, cod: num })}<span><i` +
    ` class="cz-tag">${num}` +
    `</i> ${fmt(m.w)} mm${m.fijo ? ' · ' + NOMBRE_FIJO[m.fijo] : ''}${col[m.key] ? ' ' + muestra(col[m.key]) : ''}` +
    `</span><select data-${attr}="${m.key}" aria-label="Módulo ${num}">${opt(dic, m.tipo)}</select></div>`;
  const cuenta = {};
  bajos.forEach(m => {
    if (m.tramo != null) cuenta[m.tramo] = (cuenta[m.tramo] || 0) + 1;
  });
  const mods = bajos
    .map(m => CHBiblio.moduloCocina(m.tipo, 'bajo', m.w, /^torre/.test(m.tipo) ? (e.techo || ALTOS.techo) - lay.Z : RB.bajo.alto))
    .concat(lay.altos.map(m => CHBiblio.moduloCocina(m.tipo, 'alto', m.w, m.h || lay.alac1 - lay.alac0, { campana: lay.campana })));
  const n = k => mods.reduce((a, m) => a + m.it.filter(x => x.k === k).length, 0);
  const M = { colores: listaColores(e, p) };
  if (bajos.length)
    M.bajos =
      `<div class="cz-cl" data-v="bajos"> ` +
      lay.libres
        .map(
          ([a, b], ti) =>
            `<div class="cz-clh cz-tramo"><span>Espacio libre ${ti + 1} · ${fmt(b - a)} mm</span><div class="wz-cnt"><button` +
            ` type="button" data-kn="${ti}" data-kd="-1" aria-label="Menos módulos">−</button><b>${cuenta[ti] || 0}</b>` +
            `<button type="button" data-kn="${ti}" data-kd="1" aria-label="Más módulos">+</button></div></div>`,
        )
        .join('') +
      ` ` +
      bajos.map((m, i) => fila(m, 'B' + (i + 1), CHBiblio.BAJOS, 'kb')).join('') +
      `${barraColor()}</div>`;
  let html = '';
  if (lay.altos.length) html += `${lay.altos.map((m, i) => fila(m, 'A' + (i + 1), CHBiblio.ALTAS, 'ka')).join('')}`;
  if (lay.altos.some(m => m.tipo === 'campana')) {
    const C = RB.campana,
      cp = lay.campana,
      o = (arr, v) => arr.map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${x / 10} cm</option>`).join('');
    html +=
      `<div class="cz-grid2 cz-campf"><label class="cz-clr ka"><span>Campana empotrada · ancho</span><select` +
      ` data-kcamp="w" aria-label="Ancho de la campana">${o(C.anchos, cp.w)}</select></label><label class="cz-clr ka">` +
      `<span>Alto de la campana</span><select data-kcamp="h" aria-label="Alto de la campana">${o(C.altos, cp.h)}` +
      `</select></label></div> <p class="cz-hint">El mueble de la campana no lleva piso: laterales, ` +
      `techo y un entrepaño que sostiene la campana.</p>`;
  }
  if (html) M.altos = `<div class="cz-cl" data-v="altos">${html}${barraColor()}</div>`;
  html =
    `<p class="cz-hint cz-clres">` +
    `${bajos.length} bajos · ${lay.altos.length} alacenas · ${n('cajon')} cajones · ${n('puerta') + n('vidrio')} puertas · ` +
    `${n('ent')} entrepaños${n('escurridor') ? ' · platero' : ''} · ` +
    `mesón a ${fmt(lay.meson)} mm</p>`;
  M.resumen = `<div class="cz-cl" data-v="resumen">${html}</div>`;
  return M;
}
