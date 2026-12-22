/* Módulos sueltos que se agregan a mano en una pared. */
import { estado } from './estado.js';
import { ALTOS, PASO, RB, esc, fmt, muestra } from './datos.js';
import { clamp, paredes, zonasDe } from './geometria.js';
import { root, ui } from './base.js';
import { redibujar } from './pantalla.js';
import { dpad } from './planta.js';
import { color2Esp, colorEsp } from './colores.js';
import { grupoMod } from './cocina.js';
import { actual, cambiar } from './edicion.js';

/* módulos sueltos de la pared: cualquier módulo de la biblioteca donde se necesite */
export const SU = () => CHBiblio.SUELTOS;
export function svgSueltos(e, p, z, Y, u) {
  let s = '';
  (z.sueltos || []).forEach((m, i) => {
    if (m.piso === RB.bajo.zocalo && /^(bajo|torre|closet|vertical)$/.test(m.cat))
      s += `<rect class="cz-zoc" x="${m.x}" y="${Y(RB.bajo.zocalo)}" width="${m.w}" height="${RB.bajo.zocalo}"/>`;
    s += grupoMod({ ...m, key: m.id }, 'suelto', m.piso, m.h, CHBiblio.moduloSuelto(m), Y, u, estado.CER, 'S' + (i + 1), 'suelto');
  });
  return s;
}
export function panelSueltos(e, p, z) {
  const ls = z.sueltos || [],
    sel = ls.find(m => m.id === ui.suelto);
  const filas =
    `<div class="cz-sul">` +
    ls
      .map(
        (m, i) =>
          `<button type="button" class="cz-sur ${m.id === ui.suelto ? 'on' : ''}" data-sus="${esc(m.id)}"><i` +
          ` class="cz-tag">S${i + 1}` +
          `</i> ${esc(SU()[m.cat].n)} · ${esc(SU()[m.cat].tipos[m.tipo] || m.tipo)} · ${fmt(m.w)} × ${fmt(m.h)}</button>`,
      )
      .join('') +
    `</div>`;
  let html = `<div class="cz-su"><div class="cz-clh"><b class="cz-zt ks">S · Módulos sueltos</b></div>${filas}`;
  if (sel) {
    const S = SU()[sel.cat],
      campo = (k, t) =>
        `<label>${t}<span class="cz-numl"><input class="cz-num" data-suk="${k}" inputmode="numeric"` +
        ` value="${Math.round(sel[k])}"><span>mm</span></span></label>`;
    html +=
      `<div class="cz-sueltof"><div class="cz-blh"><span class="cz-ptit">${esc(S.n)} <small>S${ls.indexOf(sel) + 1}` +
      `</small></span>${dpad(p, true, 'msu')}</div> <label class="cz-clr ks"><span>Color ` +
      muestra(sel.color || (/^(alto|maletero)$/.test(sel.cat) ? color2Esp(actual().e) || colorEsp(actual().e) : colorEsp(actual().e))) +
      `</span><select data-sucol aria-label="Color del módulo suelto"><option value="">Igual que el espacio</option>` +
      estado.ctx
        .colores()
        .map(x => `<option ${x.nombre === sel.color ? 'selected' : ''}>${esc(x.nombre)}</option>`)
        .join('') +
      `</select></label> <label class="cz-clr ks"><span>Tipo</span><select data-sutipo>` +
      Object.entries(S.tipos)
        .map(([k, n]) => `<option value="${k}" ${k === sel.tipo ? 'selected' : ''}>${n}</option>`)
        .join('') +
      `</select></label> <div class="cz-grid2">` +
      `${campo('w', 'Ancho')}${campo('h', 'Alto')}${S.fijoF ? '' : campo('f', 'Fondo')}${campo('x', 'Desde la izquierda')}${campo('piso', 'Desde el piso')}` +
      `</div> <div class="cz-acc"><button type="button" class="cz-link" data-sulisto>✓ Listo</button><button` +
      ` type="button" class="cz-link warn" data-suq>Quitar este módulo</button></div></div>`;
  }
  html += ui.suAgregar
    ? `<div class="cz-addesp">` +
      Object.entries(SU())
        .map(([k, S]) => `<button class="btn btn-ghost btn-sm" type="button" data-sucat="${k}">${S.n}</button>`)
        .join('') +
      `</div>`
    : `<button class="btn btn-ghost btn-sm" type="button" data-suadd>+ Agregar módulo suelto</button>`;
  return html + '</div>';
}
export function cambiarSuelto(fn) {
  const r = actual();
  if (!r) return;
  const pid = ui.pared[r.e.id],
    p = paredes(r.e).find(x => x.s.id === pid);
  if (!p) return;
  cambiar(e => {
    const zz = { ...zonasDe(e, p.s) };
    zz.sueltos = (zz.sueltos || []).map(m => ({ ...m }));
    fn(zz.sueltos, p, e);
    e.paredes[pid] = zz;
  });
}
export function moverSuelto(dir) {
  cambiarSuelto((ls, p, e) => {
    const m = ls.find(x => x.id === ui.suelto);
    if (!m) return;
    const H = e.techo || ALTOS.techo;
    if (dir === 'up' || dir === 'down') m.piso = clamp(m.piso + (dir === 'up' ? PASO : -PASO), 0, Math.max(0, H - m.h));
    else m.x = clamp(m.x + (dir === 'right' ? PASO : -PASO), 0, Math.max(0, p.s.l - m.w));
  });
  const r = actual(),
    p = paredes(r.e).find(x => x.s.id === ui.pared[r.e.id]),
    m = (zonasDe(r.e, p.s).sueltos || []).find(x => x.id === ui.suelto);
  if (m)
    root()
      .querySelectorAll('[data-suk]')
      .forEach(i => {
        i.value = Math.round(m[i.dataset.suk]);
      });
  redibujar();
}
