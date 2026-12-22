/* Pantalla de propuestas: variantes por espacio con su dibujo. */
import * as Cotizar from '../cotizar/publico.js';
import { ctx } from './precios.js';
import { copia, ui } from './base.js';
import { elegida, variantes } from './variantes.js';

/* ─── dibujo pequeño de una variante (cada uno con sus propias texturas) ─── */
let nMini = 0;
const aislar = (s, id) =>
  s
    .replace(/<style>.*?<\/style>/g, '')
    .replace(/<pattern id="/g, '<pattern id="' + id)
    .replace(
      /class="([^"]*?) (mad2|mad|mc(\d+))(?: ([^"]*))?"/g,
      (_, a, k, n, z) =>
        `class="${a} ${z || ''}" style="fill:url(#${id}${k === 'mad' ? 'cz-madera' : k === 'mad2' ? 'cz-madera2' : 'cz-mc-' + n})"`,
    );
export function mini(e, p) {
  const Q = Cotizar,
    v = copia(e),
    id = 'm' + ++nMini + '-';
  v.cerrado = true;
  const guarda = { sel: Q.ui.sel, cuerpo: Q.ui.cuerpo, mod: Q.ui.mod, suelto: Q.ui.suelto, cotas: Q.ui.cotas };
  Object.assign(Q.ui, { sel: null, cuerpo: null, mod: null, suelto: null, cotas: false });
  if (e.tipo === 'closet') {
    const z = copia(Q.zonasDe(v, p.s));
    if ((z.cl || {}).tipoP !== 'corredizas') {
      z.cl = { ...(z.cl || {}), tipoP: 'walkin' };
      v.paredes[p.s.id] = z;
    }
  } // en la miniatura se ve cómo va por dentro
  let s;
  try {
    s = Q.svgFrente(v, p, Q.zonasDe(v, p.s));
  } finally {
    Object.assign(Q.ui, guarda);
  }
  return aislar(s, id).replace('id="cz-svgf" class="cz-svg cz-fr"', 'class="pz-mini"');
}
/* ─── vista: variantes, 3D y presupuesto ─── */
export function vista(c) {
  const { esc, choquesEsp } = Cotizar,
    es = c.espacios || [];
  const atras =
    `<div class="cz-ehead"><button class="cz-back" type="button" data-ir="q-${esc(c.id)}">← ${esc(c.cliente)}` +
    `</button><p class="cz-sync"></p></div>`;
  if (!es.length || es.some(e => !e.medido || choquesEsp(e).length))
    return `${atras}<div class="empty">Primero termina de medir todos los espacios.</div>`;
  if (ui.lista === c.id)
    return (
      `<div class="pz">${atras}<div class="pz-fin" role="status"><b>` +
      `¡Listo, ${esc(String(c.cliente).split(' ')[0])}!</b><p>Tu diseño quedó guardado. ` +
      `Más tarde te enviamos el presupuesto.</p> <div class="pz-acc">` +
      es.map(e => `<button class="btn btn-ghost btn-sm" type="button" data-p3d="${esc(e.id)}">${esc(e.nombre)} en 3D</button>`).join('') +
      `</div></div> <p class="muted pz-est" id="pz-est" role="status">${esc(ui.msg || '')}</p><button class="btn"` +
      ` type="button" data-ir="cotizar">Volver a las cotizaciones</button><div class="pz-links"><button class="cz-link"` +
      ` type="button" data-pseguir>Seguir cambiando el diseño</button><button class="cz-link" type="button"` +
      ` data-ir="c-${esc(c.id)}">` +
      (ctx.hay('proyectos') ? 'Abrir en Proyectos' : 'Abrir presupuesto') +
      ` (con costos)</button></div></div>`
    );
  /* esta pantalla la ve el cliente en la visita: aquí nunca van precios, costos ni despiece (están en Proyectos) */
  return (
    `<div class="pz">${atras} ${es.map(e => vEsp(c, e)).join('')} <button class="btn" type="button"` +
    ` id="pz-fin" ${ui.trabajando ? 'disabled' : ''}>Cotización finalizada</button> <p class="muted pz-est"` +
    ` id="pz-est" role="status">Guarda el diseño. El presupuesto se envía más tarde.</p></div>`
  );
}
function vEsp(c, e) {
  const { esc, paredes, zonasDe } = Cotizar,
    vs = variantes(e),
    sel = elegida(e).k,
    P1 = paredes(e);
  const conMuebles = P1.filter(p => {
      const z = zonasDe(e, p.s);
      return z.bajos || z.altos || z.closet || z.mueble || (z.sueltos || []).length;
    }),
    p = (conMuebles.length ? conMuebles : P1).slice().sort((a, b) => b.s.l - a.s.l)[0];
  return (
    `<section class="pz-esp"><div class="h-sec"><h2>${esc(e.nombre)}</h2><span>` +
    `${vs.length > 1 ? 'escoge una propuesta' : 'una propuesta'}</span></div> <div class="pz-vars" role="radiogroup"` +
    ` aria-label="Propuestas de ${esc(e.nombre)}">` +
    vs
      .map(
        v =>
          `<button type="button" role="radio" aria-checked="${v.k === sel}" class="pz-var ${v.k === sel ? 'on' : ''}"` +
          ` data-pvar="${v.k}" data-pe="${esc(e.id)}"><span class="pz-dib">${mini(v.e, p)}</span><span class="pz-vn"><b>` +
          `${v.k}</b> ${esc(v.n)}</span></button>`,
      )
      .join('') +
    `</div> <div class="pz-acc"><button class="btn btn-dark btn-sm" type="button" data-p3d="${esc(e.id)}">` +
    `Ver la ${sel} en 3D</button>` +
    (sel !== 'A' ? `<button class="btn btn-ghost btn-sm" type="button" data-pusar="${esc(e.id)}">Cambiar la ${sel} a mano</button>` : '') +
    (/^(cocina|closet|tv)$/.test(e.tipo)
      ? `<label class="cz-sw pz-led"><input type="checkbox" data-pled="${esc(e.id)}" ${e.led === false ? '' : 'checked'}>` +
        `<span>` +
        { cocina: 'Luz bajo las alacenas', closet: 'Luz en los laterales', tv: 'Luz detrás del panel' }[e.tipo] +
        `</span></label>`
      : '') +
    `</div></section>`
  );
}
export const unidades = l =>
  l.cant === 1 || /^(m|m²|und)$/.test(l.unidad) ? l.unidad : l.unidad === 'par' ? 'pares' : l.unidad.replace(/^(\S+)/, '$1s');
