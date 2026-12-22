/* Closet: cuerpos, dibujo y panel. */
import { estado } from './estado.js';
import { ALTOS, BLQ, RB, esc, fmt } from './datos.js';
import { libresEn, zonasDe } from './geometria.js';
import { ui } from './base.js';
import { grupoMod, ledSvg } from './cocina.js';
import { claseDe, colorDe, listaColores } from './despiece.js';

/* closet: cuerpos (módulos de la biblioteca) con su distribución interior */
/* espacio para cuerpos de closet: sin puertas, ventanas ni columnas; en L o en U la segunda pared arranca después del fondo de la primera */
export function libresCloset(e, p) {
  const H = e.techo || ALTOS.techo,
    t = p.t,
    i = t.segs.indexOf(p.s),
    previo = i > 0 && zonasDe(e, t.segs[i - 1]).closet !== false;
  const ini = previo ? RB.closet.fondo + 20 : 0;
  return libresEn(e, p.s, b => {
    const B = BLQ[b.t];
    return !B.punto && (B.ocupa || b.piso < H);
  })
    .map(([a, b]) => [Math.max(a, ini), b])
    .filter(([a, b]) => b - a >= 1);
}
export function closetDe(e, p, z) {
  const H = e.techo || ALTOS.techo;
  return CHBiblio.distribuirCloset(p.s.l, H, libresCloset(e, p), z.cl || {});
}
/* ventanas del closet: debajo se puede poner un mueblecito (cajones o puertas) */
function ventanasCl(e, p) {
  const Z = RB.bajo.zocalo;
  return e.bloques.filter(b => b.p === p.s.id && b.t === 'ventana' && b.piso - Z - 30 >= 250);
}
export function bajosVentana(e, p, z) {
  const bv = (z.cl || {}).bv || {},
    Z = RB.bajo.zocalo;
  return ventanasCl(e, p)
    .filter(b => bv[b.id])
    .map(b => ({
      b,
      x: Math.max(0, b.d),
      w: Math.min(b.w, p.s.l - Math.max(0, b.d)),
      h: b.piso - Z - 30,
      tipo: bv[b.id],
      key: 'bv-' + b.id,
    }));
}
export function panelCloset(e, p, z) {
  const lay = closetDe(e, p, z),
    cl = z.cl || {},
    cs = lay.cuerpos;
  if (!cs.length) return {};
  const un = libresCloset(e, p).filter(([a, b]) => b - a - 2 * RB.relleno >= RB.bajo.anchoMin).length === 1;
  const planes = cs.map(c => CHBiblio.planCloset(c.dist, lay.alto - 2 * RB.grosor, c.opt)),
    det = planes.map(x => x.it);
  const cuenta = k => det.reduce((n, d) => n + d.filter(x => x.k === k).length, 0);
  const corr = cl.tipoP === 'corredizas',
    walk = cl.tipoP === 'walkin',
    bvs = bajosVentana(e, p, z);
  const hojas = corr ? CHBiblio.corredizas(cs[cs.length - 1].x + cs[cs.length - 1].w - cs[0].x, lay.alto).n : 0;
  const puertas = walk
    ? 0
    : corr
      ? hojas + (lay.maletero ? cs.reduce((n, c) => n + c.nd, 0) : 0)
      : cs.reduce((n, c) => n + c.nd * (lay.maletero ? 2 : 1), 0);
  const BV = CHBiblio.BAJO_VENTANA;
  const opts = sel =>
    Object.entries(CHBiblio.DIST)
      .map(([k, n]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${n}</option>`)
      .join('');
  const act = cs.some(c => c.i === ui.cuerpo) ? ui.cuerpo : cs[0].i,
    M = { colores: listaColores(e, p) };
  M.cuerpos =
    `<div class="cz-cl" data-v="cuerpos"><div class="cz-clh"><b>Cuerpos del closet</b>` +
    (un
      ? `<div class="wz-cnt"><button type="button" data-cln="-1" aria-label="Menos cuerpos">−</button><b>${cs.length}</b>` +
        `<button type="button" data-cln="1" aria-label="Más cuerpos">+</button></div>`
      : '') +
    `</div> <label class="cz-clr"><span>Puertas</span><select data-clt aria-label="Tipo de puertas"><option` +
    ` value="batientes">Batientes (con bisagra)</option><option value="corredizas" ${corr ? 'selected' : ''}>` +
    `Corredizas (riel abajo)</option><option value="walkin" ${walk ? 'selected' : ''}>` +
    `Walking closet (sin puertas)</option></select></label> ` +
    ventanasCl(e, p)
      .map(
        (b, k) =>
          `<label class="cz-clr"><span>Debajo de la ventana${ventanasCl(e, p).length > 1 ? ' ' + (k + 1) : ''} <small>` +
          `${fmt(b.w)} × ${fmt(b.piso - RB.bajo.zocalo - 30)} mm</small></span><select data-clbv="${esc(b.id)}"` +
          ` aria-label="Mueble debajo de la ventana"><option value="">Nada</option>` +
          Object.entries(BV)
            .map(([kk, n]) => `<option value="${kk}" ${(cl.bv || {})[b.id] === kk ? 'selected' : ''}>${n}</option>`)
            .join('') +
          `</select></label>`,
      )
      .join('') +
    `</div>`;
  M.dentro =
    `<div class="cz-cl" data-v="dentro">` +
    (cs.length > 1
      ? `<div class="cz-cver" role="group" aria-label="Cuerpo">` +
        cs.map(c => `<button type="button" class="chip ${c.i === act ? 'on' : ''}" data-cver="${c.i}">C${c.i + 1}</button>`).join('') +
        `</div>`
      : '') +
    ` ` +
    cs
      .map((c, k) => {
        const pl = planes[k],
          cnt = (attr, n, max, t) =>
            `<span class="cz-ccnt"><small>${t}</small><span class="wz-cnt"><button type="button" data-${attr}="${c.i}"` +
            ` data-cd="-1" aria-label="Menos ${t.toLowerCase()} en C${c.i + 1}" ${n ? '' : 'disabled'}>−</button><b>${n}</b>` +
            `<button type="button" data-${attr}="${c.i}" data-cd="1"` +
            ` aria-label="Más ${t.toLowerCase()} en C${c.i + 1}" ${n < max ? '' : 'disabled'}>+</button></span></span>`;
        return (
          `<div class="cz-clc ${ui.cuerpo === c.i ? 'on' : ''} ${c.i === act ? 'act' : ''}" data-foco="c${c.i}"><label` +
          ` class="cz-clr ${ui.cuerpo === c.i ? 'on' : ''}"><span>C${c.i + 1} · ${fmt(c.w)} mm` +
          (corr || walk ? '' : ` · ${c.nd} ${c.nd > 1 ? 'puertas' : 'puerta'}`) +
          `</span><select data-cdist="${c.i}" aria-label="Distribución del cuerpo ${c.i + 1}">${opts(c.dist)}</select>` +
          `</label> ` +
          (pl.maxCaj || pl.maxEnt || pl.nCaj || pl.nEnt
            ? `<div class="cz-cccnt">` +
              (pl.maxCaj || pl.nCaj ? cnt('ccj', pl.nCaj, pl.maxCaj, 'Cajones') : '') +
              (pl.maxEnt || pl.nEnt ? cnt('cen', pl.nEnt, pl.maxEnt, 'Entrepaños') : '') +
              `</div>`
            : '') +
          ` ` +
          (pl.nCaj && pl.yMax >= 50
            ? `<div class="cz-cccnt cz-cy"><span class="cz-ccnt"><small>Altura de los cajones</small><span class="wz-cnt">` +
              `<button type="button" data-ccy="${c.i}" data-cd="-1"` +
              ` aria-label="Bajar los cajones de C${c.i + 1}" ${pl.y0 > 0 ? '' : 'disabled'}>▼</button><b>` +
              `${Math.round(pl.y0 / 10)}–${Math.round((pl.y0 + pl.nCaj * pl.hf) / 10)} cm</b><button type="button"` +
              ` data-ccy="${c.i}" data-cd="1"` +
              ` aria-label="Subir los cajones de C${c.i + 1}" ${pl.y0 < pl.yMax ? '' : 'disabled'}>▲</button></span></span>` +
              `</div>`
            : '') +
          `</div>`
        );
      })
      .join('') +
    ` <details class="cz-cons"><summary>Consideraciones</summary><p class="cz-hint">Cajones: ` +
    `máximo ${RB.cajonesMax} en un grupo de hasta ${RB.cajoneraMax / 10} cm, ` +
    `cada uno con mínimo ${RB.cajonMinUtil / 10} cm útiles. El borde de arriba no pasa de ${RB.cajoneraMax / 10} cm. ` +
    `Entrepaños: mínimo ${RB.entrepanoMinLibre / 10} cm libres entre ellos.</p></details></div>`;
  let html =
    `<p class="cz-hint cz-clres">${cs.length} ${cs.length > 1 ? 'cuerpos' : 'cuerpo'} de ${fmt(lay.alto)} mm` +
    (lay.maletero ? ` + ${cs.length} ${cs.length > 1 ? 'maleteros' : 'maletero'} de ${fmt(lay.maletero)} mm` : '') +
    ` · ${walk ? 'walking closet, sin puertas' : puertas + ' puertas'}${corr ? ` (${hojas} hojas corredizas)` : ''}` +
    (bvs.length ? ` · ${bvs.length} ${bvs.length > 1 ? 'muebles' : 'mueble'} bajo ventana` : '') +
    ` · ${cuenta('cajon')} cajones · ${cuenta('entrepano')} entrepaños · ${cuenta('tubo')} tubos · ` +
    `fondo ${fmt(lay.fondo)} mm</p>`;
  M.resumen = `<div class="cz-cl" data-v="resumen">${html}</div>`;
  return M;
}
export function svgCloset(e, p, z, Y, u) {
  const lay = closetDe(e, p, z),
    Gr = RB.grosor,
    cl = z.cl || {},
    walk = cl.tipoP === 'walkin',
    verInt = !estado.CER || walk;
  let s = '';
  bajosVentana(e, p, z).forEach((v, k) => {
    s += `<rect class="cz-zoc" x="${v.x}" y="${Y(lay.Z)}" width="${v.w}" height="${lay.Z}"/>`;
    s += grupoMod(
      { x: v.x, w: v.w, tipo: v.tipo, key: v.key, color: colorDe(e, p, 'bv' + k, '') },
      'bajo',
      lay.Z,
      v.h,
      CHBiblio.moduloBajoVentana(v.tipo, v.w, v.h, lay.fondo),
      Y,
      u,
      estado.CER,
      'V' + (k + 1),
      'bv',
    );
  });
  for (const c of lay.cuerpos) {
    const x0 = c.x,
      x1 = c.x + c.w,
      on = ui.cuerpo === c.i || ui.marc.s.has('c' + c.i),
      MC = claseDe(e, p, 'c' + c.i, estado.MAD),
      MM = claseDe(e, p, 'm' + c.i, estado.MAD2),
      mm = ui.marc.s.has('m' + c.i) ? ' mk' : '';
    s += `<g class="cz-cuerpo ${on ? 'sel' : ''}" data-cuerpo="${c.i}">`;
    s += `<rect class="cz-zoc" x="${x0}" y="${Y(lay.Z)}" width="${c.w}" height="${lay.Z}"/>`;
    s += `<rect class="cz-mod${estado.CER ? MC : ''}" x="${x0}" y="${Y(lay.top)}" width="${c.w}" height="${lay.alto}"/>`;
    const base = lay.Z + Gr,
      xi = x0 + Gr,
      wi = c.w - 2 * Gr;
    if (estado.CER && walk) s += `<rect class="cz-hueco" x="${xi}" y="${Y(lay.top - Gr)}" width="${wi}" height="${lay.alto - 2 * Gr}"/>`;
    for (const d of verInt ? CHBiblio.interior(c.dist, lay.alto - 2 * Gr, c.opt) : []) {
      // cerrado: no se ve el interior (en walking closet sí)
      if (d.k === 'entrepano')
        s +=
          `<rect class="cz-ent ${wi > RB.reengrueseDesde ? 'rg' : ''}" x="${xi}" y="${Y(base + d.y + Gr)}" width="${wi}"` +
          ` height="${Gr * (wi > RB.reengrueseDesde ? 2 : 1)}"/>`;
      if (d.k === 'tubo')
        s +=
          `<line class="cz-tubo" x1="${xi + 30}" y1="${Y(base + d.y)}" x2="${xi + wi - 30}" y2="${Y(base + d.y)}"` +
          ` stroke-width="${u * 0.6}"/><path class="cz-gancho" d="M${xi + wi / 2},${Y(base + d.y)} l0,${u * 2.2}"` +
          ` stroke-width="${u * 0.25}"/>`;
      if (d.k === 'cajon')
        s +=
          `<rect class="cz-caj${estado.CER ? MC : ''}" x="${xi + 1.5}" y="${Y(base + d.y + d.h - 1.5)}" width="${wi - 3}"` +
          ` height="${d.h - 3}"/><line class="cz-tir" x1="${xi + wi / 2 - wi * 0.12}" y1="${Y(base + d.y + d.h - 40)}"` +
          ` x2="${xi + wi / 2 + wi * 0.12}" y2="${Y(base + d.y + d.h - 40)}" stroke-width="${u * 0.35}"/>`;
      if (d.k === 'zapato')
        s += `<line class="cz-zap" x1="${xi}" y1="${Y(base + d.y)}" x2="${xi + wi}" y2="${Y(base + d.y + 70)}" stroke-width="${Gr}"/>`;
      if (d.k === 'pantalon')
        for (let x = xi + 40; x < xi + wi - 30; x += 60)
          s +=
            `<line class="cz-tubo" x1="${x}" y1="${Y(base + d.y + d.h - 40)}" x2="${x}" y2="${Y(base + d.y + 100)}"` +
            ` stroke-width="${u * 0.3}"/>`;
    }
    if (e.led !== false && verInt) s += ledSvg(xi, wi, Y(lay.top - Gr), lay.alto - 2 * Gr, u); // luz en los dos laterales
    if (lay.maletero)
      s +=
        `<rect class="cz-mod male${mm}${estado.CER ? MM : ''}" data-mal="${c.i}" x="${x0}"` +
        ` y="${Y(lay.top + lay.maletero)}" width="${c.w}" height="${lay.maletero}"/>`;
    if (lay.maletero && estado.CER && walk)
      s += `<rect class="cz-hueco" x="${xi}" y="${Y(lay.top + lay.maletero - Gr)}" width="${wi}" height="${lay.maletero - 2 * Gr}"/>`;
    const hojas = (yb, h, M, mal) => {
      let t = '';
      for (let k = 0; k < c.nd; k++) {
        const pw = c.w / c.nd;
        t +=
          `<rect` +
          ` class="${estado.CER ? 'cz-pta' + M : 'cz-ptal'}" ${mal != null ? `data-mal="${mal}"` : ''} x="${x0 + k * pw + RB.luz / 2}"` +
          ` y="${Y(yb + h - RB.luz / 2)}" width="${pw - RB.luz}" height="${h - RB.luz}"/>`;
      }
      return t;
    };
    if (cl.tipoP !== 'corredizas' && !walk) s += hojas(lay.Z, lay.alto, MC);
    if (lay.maletero && !walk) s += hojas(lay.top, lay.maletero, MM, c.i);
    s += `<text class="cz-cnum" x="${(x0 + x1) / 2}" y="${Y(lay.Z / 2)}" font-size="${u * 1.7}">C${c.i + 1} · ${fmt(c.w)}</text></g>`;
  }
  if (cl.tipoP === 'corredizas' && lay.cuerpos.length) {
    const a = lay.cuerpos[0].x,
      W = lay.cuerpos[lay.cuerpos.length - 1].x + lay.cuerpos[lay.cuerpos.length - 1].w - a,
      c = CHBiblio.corredizas(W, lay.alto);
    for (let k = 0; k < c.n; k++)
      s +=
        `<rect class="` +
        (estado.CER ? 'cz-pta' + claseDe(e, p, 'pc', estado.MAD) : 'cz-ptal') +
        ` ${k % 2 ? 'atras' : ''}" x="${a + k * (c.hw - 30)}" y="${Y(lay.top - RB.luz / 2)}" width="${c.hw}"` +
        ` height="${lay.alto - RB.luz}"/>`;
  }
  return s;
}
