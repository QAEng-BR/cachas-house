/* Mueble de TV: reparto, dibujo, panel y movimientos. */
import { estado } from './estado.js';
import { ALTOS, PASO, RB, fmt } from './datos.js';
import { paredes, zonasDe } from './geometria.js';
import { root, ui } from './base.js';
import { redibujar } from './pantalla.js';
import { dpad } from './planta.js';
import { grupoMod, ledSvg } from './cocina.js';
import { claseDe, colorDe, listaColores } from './despiece.js';
import { actual, cambiar } from './edicion.js';

/* mueble de TV: módulos (dos con puertas y uno vacío), altura en la pared, TV y recubrimiento con listones */
export const tvDe = (e, p, z) => CHBiblio.distribuirTV(p.s.l, e.techo || ALTOS.techo, z.tv || {});
export function svgTV(e, p, z, Y, u, H) {
  const lay = tvDe(e, p, z),
    cfg = z.tv || {},
    Gr = RB.grosor;
  let s = '';
  if (lay.rec) {
    const r = lay.rec;
    s += '<g class="cz-tvsel" data-tvfoco="rec">';
    if (r.fondo) s += `<rect class="cz-recf" x="${r.x}" y="${Y(r.y + r.h)}" width="${r.w}" height="${r.h}"/>`;
    for (let k = 0; k < r.n; k++)
      s +=
        `<rect class="cz-lis${claseDe(e, p, 'rec', estado.MAD2)}" x="${r.x0 + k * (r.la + r.sep)}" y="${Y(r.y + r.h)}"` +
        ` width="${r.la}" height="${r.h}"/>`;
    s += '</g>';
  }
  const luzQ = e.led !== false && (lay.tabla || lay.rec);
  if (luzQ)
    s +=
      `<g class="cz-led"><rect x="${luzQ.x - u * 0.7}" y="${Y(luzQ.y + luzQ.h)}" width="${u * 0.6}"` +
      ` height="${luzQ.h}"/><rect x="${luzQ.x + luzQ.w + u * 0.1}" y="${Y(luzQ.y + luzQ.h)}" width="${u * 0.6}"` +
      ` height="${luzQ.h}"/></g>`; // luz detrás del panel
  if (lay.tabla)
    s +=
      `<g class="cz-tvsel" data-tvfoco="tabla"><rect class="cz-tabla${claseDe(e, p, 'tabla', estado.MAD2)}"` +
      ` x="${lay.tabla.x}" y="${Y(lay.tabla.y + lay.tabla.h)}" width="${lay.tabla.w}" height="${lay.tabla.h}"/></g>`;
  s +=
    `<g class="cz-tvsel" data-tvfoco="tv"><rect class="cz-tvp" x="${lay.tv.x}" y="${Y(lay.tv.y + lay.tv.h)}"` +
    ` width="${lay.tv.w}" height="${lay.tv.h}" rx="12"/><text class="cz-tvt" x="${lay.tv.x + lay.tv.w / 2}"` +
    ` y="${Y(lay.tv.y + lay.tv.h / 2)}" font-size="${u * 2.2}">TV ` +
    (cfg.tvW ? fmt(lay.tv.w) + ' × ' + fmt(lay.tv.h) : (cfg.pulg || 55) + '"') +
    `</text></g>`;
  if (!lay.flotante) s += `<rect class="cz-zoc" x="${lay.x}" y="${Y(RB.bajo.zocalo)}" width="${lay.ancho}" height="${RB.bajo.zocalo}"/>`;
  const y0 = lay.flotante ? lay.piso : RB.bajo.zocalo;
  for (const m of lay.mods) {
    const mod = CHBiblio.moduloTV(m.tipo, m.w, lay.alto, lay.fondo),
      on = ui.cuerpo === m.i || ui.marc.s.has('m' + m.i),
      MT = claseDe(e, p, 'm' + m.i, estado.MAD),
      xi = m.x + Gr,
      wi = m.w - 2 * Gr;
    s +=
      `<g class="cz-modg kb ${on ? 'sel' : ''}" data-tvm="${m.i}"><rect class="cz-mod${estado.CER ? MT : ''}"` +
      ` x="${m.x}" y="${Y(y0 + lay.alto)}" width="${m.w}" height="${lay.alto}"/>`;
    if (estado.CER) s += `<rect class="cz-hueco" x="${xi}" y="${Y(y0 + lay.alto - Gr)}" width="${wi}" height="${lay.alto - 2 * Gr}"/>`;
    for (const it of mod.it) {
      const yb = y0 + it.y;
      if (estado.CER && it.k === 'ent' && mod.it.some(x => x.k === 'puerta')) continue;
      if (it.k === 'led') s += ledSvg(xi, wi, Y(yb + it.h), it.h, u);
      if (it.k === 'ent') s += `<rect class="cz-ent" x="${xi}" y="${Y(yb + Gr)}" width="${wi}" height="${Gr}"/>`;
      if (it.k === 'cajon')
        s +=
          `<rect class="cz-caj${estado.CER ? MT : ''}" x="${m.x + 1.5}" y="${Y(yb + it.h - 1.5)}" width="${m.w - 3}"` +
          ` height="${it.h - 3}"/><line class="cz-gola" x1="${m.x + 20}" y1="${Y(yb + it.h - 22)}"` +
          ` x2="${m.x + m.w - 20}" y2="${Y(yb + it.h - 22)}" stroke-width="${u * 0.3}"/>`;
      if (it.k === 'puerta')
        s +=
          `<rect class="${estado.CER ? 'cz-pta' + MT : 'cz-ptal'}" x="${m.x + (it.x || 0) + RB.luz / 2}"` +
          ` y="${Y(yb + it.h - RB.luz / 2)}" width="${(it.w || m.w) - RB.luz}" height="${it.h - RB.luz}"/>`;
      if (it.k === 'pasacables') s += `<circle class="cz-pas" cx="${m.x + m.w / 2}" cy="${Y(y0 + lay.alto - 60)}" r="30"/>`;
    }
    s += `<text class="cz-cnum kb" x="${m.x + m.w / 2}" y="${Y(y0) + u * 2}" font-size="${u * 1.6}">M${m.i + 1}</text></g>`;
  }
  lay.verts.forEach((v, i) => {
    if (v.apoyo === 'piso') s += `<rect class="cz-zoc" x="${v.x}" y="${Y(RB.bajo.zocalo)}" width="${v.w}" height="${RB.bajo.zocalo}"/>`;
    s += grupoMod(
      { x: v.x, w: v.w, tipo: v.tipo, key: v.lado, color: colorDe(e, p, 'v' + v.lado, '') },
      'arriba',
      v.piso,
      v.h,
      CHBiblio.moduloVertical(v.tipo, v.w, v.h, v.f, v.apoyo),
      Y,
      u,
      estado.CER,
      'V' + (i + 1),
      'vert',
    );
  });
  if (lay.flotante)
    s +=
      `<line class="cz-cota" x1="${lay.x - u * 2}" y1="${Y(0)}" x2="${lay.x - u * 2}" y2="${Y(lay.piso)}"` +
      ` stroke-width="${u * 0.25}"/><text class="cz-ztit" x="${lay.x - u * 2.6}" y="${Y(lay.piso / 2)}"` +
      ` font-size="${u * 1.6}" style="text-anchor:end">${fmt(lay.piso)}</text>`;
  return s;
}
export function panelTV(e, p, z) {
  const lay = tvDe(e, p, z),
    cfg = z.tv || {};
  const campo = (k, t, v, unidad = 'mm') =>
    `<label>${t}<span class="cz-numl"><input class="cz-num" data-tvk="${k}" inputmode="numeric" value="${v}"><span>` +
    `${unidad}</span></span></label>`;
  const opts = sel =>
    Object.entries(CHBiblio.TVTIPOS)
      .map(([k, n]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${n}</option>`)
      .join('');
  const mod = lay.mods.map(m => CHBiblio.moduloTV(m.tipo, m.w, lay.alto, lay.fondo));
  const n = k => mod.reduce((a, m) => a + m.it.filter(x => x.k === k).length, 0);
  return {
    colores: listaColores(e, p),
    mueble:
      `<div class="cz-tv"><div class="cz-tvb" data-foco="mueble"><div class="cz-blh"><span class="cz-ptit">` +
      `Mueble de TV <small>${lay.flotante ? 'flotante' : 'sobre zócalo'}</small></span>${dpad(p, true, 'mt')}` +
      `</div> <div class="cz-grid2">` +
      campo('ancho', 'Ancho del mueble', lay.ancho) +
      campo('piso', 'Desde el piso (0 = zócalo)', lay.piso) +
      campo('x', 'Desde la izquierda', Math.round(lay.x)) +
      campo('alto', 'Alto', lay.alto) +
      campo('fondo', 'Fondo', lay.fondo) +
      `</div></div></div>`,
    mods:
      `<div class="cz-cl" data-v="mods"><div class="cz-clh"><b class="cz-zt kb">Módulos del mueble</b><div` +
      ` class="wz-cnt"><button type="button" data-tvn="-1" aria-label="Menos módulos">−</button><b>${lay.mods.length}` +
      `</b><button type="button" data-tvn="1" aria-label="Más módulos">+</button></div></div> ` +
      lay.mods
        .map(
          m =>
            `<label class="cz-clr kb ${ui.cuerpo === m.i ? 'on' : ''}"><span><i class="cz-tag">M${m.i + 1}` +
            `</i> ${fmt(m.w)} mm</span><select data-tvdist="${m.i}" aria-label="Módulo ${m.i + 1}">${opts(m.tipo)}</select>` +
            `</label>`,
        )
        .join('') +
      `</div>`,
    tv:
      `<div class="cz-tv"><div class="cz-tvb" data-foco="tv"><div class="cz-blh"><span class="cz-ptit">TV <small>` +
      `muévelo con las flechas</small></span>${dpad(p, true, 'mp')}</div> <div class="cz-grid2">` +
      campo('pulg', 'Tamaño del TV', cfg.pulg || 55, 'pulgadas') +
      campo('tvW', 'Ancho del TV', lay.tv.w) +
      campo('tvH', 'Alto del TV', lay.tv.h) +
      `</div> <label class="cz-sw"><input type="checkbox" data-tvtabla ${lay.tabla ? 'checked' : ''}><span>` +
      `Tabla detrás del TV (${RB.tv.tablaExtra / 10} cm más por cada lado)` +
      (lay.tabla ? ` · ${fmt(lay.tabla.w)} × ${fmt(lay.tabla.h)} mm` : '') +
      `</span></label></div></div>`,
    vert:
      `<div class="cz-tv"><label class="cz-clr"><span>Mueble vertical</span><select data-tvsel="vLado"` +
      ` aria-label="Mueble vertical"><option value="">No lleva</option>` +
      [
        ['izq', 'A la izquierda'],
        ['der', 'A la derecha'],
        ['ambos', 'A los dos lados'],
      ]
        .map(([k, n]) => `<option value="${k}" ${cfg.vLado === k ? 'selected' : ''}>${n}</option>`)
        .join('') +
      `</select></label> ` +
      (cfg.vLado
        ? lay.verts
            .map(
              v =>
                `<div class="cz-tvb" data-foco="v:${v.lado}"><div class="cz-blh"><span class="cz-ptit">` +
                `Vertical ${v.lado === 'izq' ? 'izquierdo' : 'derecho'} <small data-vpos="${v.lado}">${posVert(v, lay)}</small>` +
                `</span>${dpad(p, true, v.lado === 'izq' ? 'mvi' : 'mvd')}</div></div>`,
            )
            .join('')
        : '') +
      ` ` +
      (cfg.vLado
        ? `<label class="cz-clr"><span>Tipo de vertical</span><select data-tvsel="vTipo">` +
          Object.entries(CHBiblio.VERTICAL)
            .map(([k, n]) => `<option value="${k}" ${(cfg.vTipo || 'mixto') === k ? 'selected' : ''}>${n}</option>`)
            .join('') +
          `</select></label> <div class="cz-grid2">` +
          `${campo('vAncho', 'Ancho del vertical', lay.verts[0].w)}${campo('vAlto', 'Alto del vertical', lay.verts[0].h)}` +
          campo(
            'vPiso',
            `Desde el piso (${fmt((lay.flotante ? lay.piso : RB.bajo.zocalo) + lay.alto)} = sobre el mueble)`,
            lay.verts[0].piso,
          ) +
          `${campo('vFondo', 'Fondo del vertical', lay.verts[0].f)}</div>`
        : '') +
      `</div>`,
    rec:
      `<div class="cz-tv"><label class="cz-sw"><input type="checkbox" data-tvrec ${cfg.rec ? 'checked' : ''}><span>` +
      `Recubrimiento de pared con listones</span></label> ` +
      (cfg.rec
        ? `<div class="cz-tvb" data-foco="rec"><div class="cz-blh"><span class="cz-ptit">Recubrimiento <small>` +
          `muévelo con las flechas</small></span>${dpad(p, true, 'mr')}</div> <div class="cz-grid2">` +
          campo('recAncho', 'Ancho a cubrir', lay.rec.w) +
          campo('recAlto', 'Alto a cubrir', lay.rec.h) +
          campo('recX', 'Desde la izquierda', Math.round(lay.rec.x)) +
          campo('recDesde', 'Desde el piso', lay.rec.y) +
          campo('lisAncho', 'Ancho del listón', lay.rec.la) +
          campo('lisSep', 'Separación entre listones', lay.rec.sep) +
          `</div> <label class="cz-sw"><input type="checkbox" data-tvfondo ${lay.rec.fondo ? 'checked' : ''}><span>` +
          `Con tablero de fondo detrás de los listones</span></label></div>`
        : '') +
      `</div>`,
    resumen:
      `<div class="cz-cl" data-v="resumen"><p class="cz-hint cz-clres">` +
      `${lay.mods.length} módulos de ${fmt(lay.alto)} × ${fmt(lay.fondo)} · ${n('puerta')} puertas · ${n('cajon')} cajones · ` +
      `TV de ${fmt(lay.tv.w)} × ${fmt(lay.tv.h)} mm` +
      (lay.rec ? ` · ${lay.rec.n} listones de ${lay.rec.la} mm cada ${lay.rec.sep} mm` : '') +
      `</p></div>`,
  };
}
const posVert = (v, lay) => `${fmt(v.x)} desde la izquierda · ${v.apoyo === 'mueble' ? 'sobre el mueble' : fmt(v.piso) + ' del piso'}`;
export function cambiarTV(fn) {
  const r = actual();
  if (!r) return;
  const pid = ui.pared[r.e.id],
    p = paredes(r.e).find(x => x.s.id === pid);
  if (!p) return;
  const lay0 = tvDe(r.e, p, zonasDe(r.e, p.s));
  cambiar(e => {
    const zz = { ...zonasDe(e, p.s) },
      tv = { ...(zz.tv || {}) };
    fn(tv, lay0, p);
    zz.tv = tv;
    e.paredes[pid] = zz;
  });
}
export function moverPantalla(dir) {
  cambiarTV((tv, lay) => {
    if (dir === 'up' || dir === 'down') tv.tvY = Math.max(0, lay.tv.y + (dir === 'up' ? PASO : -PASO));
    else tv.tvX = Math.max(0, lay.tv.x + (dir === 'right' ? PASO : -PASO));
  });
  redibujar();
}
export function moverVertical(lado, dir) {
  cambiarTV((tv, lay) => {
    const v = lay.verts.find(x => x.lado === lado);
    if (!v) return;
    if (dir === 'up' || dir === 'down') tv.vP = { ...(tv.vP || {}), [lado]: Math.max(0, v.piso + (dir === 'up' ? PASO : -PASO)) };
    else tv.vX = { ...(tv.vX || {}), [lado]: Math.max(0, v.x + (dir === 'right' ? PASO : -PASO)) };
  });
  const r = actual(),
    p = paredes(r.e).find(x => x.s.id === ui.pared[r.e.id]),
    v = tvDe(r.e, p, zonasDe(r.e, p.s)).verts.find(x => x.lado === lado);
  const t = root().querySelector(`[data-vpos="${lado}"]`);
  if (t && v) t.textContent = posVert(v);
  redibujar();
}
export function moverRec(dir) {
  cambiarTV((tv, lay) => {
    if (!lay.rec) return;
    if (dir === 'up' || dir === 'down') tv.recDesde = Math.max(0, lay.rec.y + (dir === 'up' ? PASO : -PASO));
    else tv.recX = Math.max(0, lay.rec.x + (dir === 'right' ? PASO : -PASO));
  });
  const r = actual(),
    p = paredes(r.e).find(x => x.s.id === ui.pared[r.e.id]),
    lay = tvDe(r.e, p, zonasDe(r.e, p.s));
  if (lay.rec) {
    root()
      .querySelectorAll('[data-tvk="recX"]')
      .forEach(i => {
        i.value = Math.round(lay.rec.x);
      });
    root()
      .querySelectorAll('[data-tvk="recDesde"]')
      .forEach(i => {
        i.value = lay.rec.y;
      });
  }
  redibujar();
}
export function moverTV(dir) {
  cambiarTV((tv, lay) => {
    if (dir === 'up' || dir === 'down') tv.piso = Math.max(0, lay.piso + (dir === 'up' ? PASO : -PASO));
    else tv.x = Math.max(0, lay.x + (dir === 'right' ? PASO : -PASO));
  });
  const r = actual(),
    p = paredes(r.e).find(x => x.s.id === ui.pared[r.e.id]),
    lay = tvDe(r.e, p, zonasDe(r.e, p.s));
  root()
    .querySelectorAll('[data-tvk="piso"]')
    .forEach(i => {
      i.value = lay.piso;
    });
  root()
    .querySelectorAll('[data-tvk="x"]')
    .forEach(i => {
      i.value = Math.round(lay.x);
    });
  redibujar();
}
