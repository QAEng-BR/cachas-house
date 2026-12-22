/* De la cotización a las hojas de taller (lo que se guarda en taller/planos/{código}). */
import * as Cotizar from '../cotizar/publico.js';
import { BORDE, FONDO, fmt, r1 } from './base.js';

/* ─── datos ─── */
const limpiarIt = it =>
  it.map(i => {
    const o = { k: i.k, y: r1(i.y || 0) };
    ['h', 'x', 'w'].forEach(q => {
      if (i[q] != null) o[q] = r1(i[q]);
    });
    if (i.dentro) o.dentro = 1;
    if (i.abatible) o.abatible = 1;
    return o;
  });
export const piezas = d => d.piezas.map(p => [p.nombre, p.cant, p.largo, p.ancho, p.grosor, p.cantos, p.detalle || '']);
export const herrajes = d => d.herrajes.map(h => [h.nombre, Math.round(h.cant * 100) / 100, h.unidad]);
export function datos(c) {
  const Q = window.CHPropuestas,
    R = window.CHBiblio.R;
  return {
    v: 1,
    cliente: String(c.cliente || ''),
    lugar: String(c.ubicacion || ''),
    fecha: Date.now(),
    espacios: (c.espacios || []).map(e0 => {
      const e = Q.elegida(e0).e,
        sc = Q.escena(e),
        hojas = [],
        otras = [],
        paredes = [];
      Cotizar.paredes(e).forEach((p, i) => {
        const mc = sc.marcos[i],
          cods = {};
        for (const x of Cotizar.partesPared(e, p)) {
          const k = x.k || (x.grupo === 'sueltos' ? 's' + x.cod.slice(1) : ''),
            m = k && mc.mods.find(q => q.k === k);
          if (!m) {
            otras.push({ p: p.n, n: x.nombre, co: x.color, pz: piezas(x.d), hj: herrajes(x.d) });
            continue;
          }
          cods[k] = x.cod;
          const notas = [],
            alto = x.grupo === 'alacenas' || (m.y > 300 && !m.zoc);
          notas.push(
            m.zoc ? `Va sobre zócalo de ${fmt(m.y)} mm.` : m.y > 0 ? `Se instala a ${fmt(m.y)} mm del piso.` : 'Va directo al piso.',
          );
          if (m.it.some(q => q.k === 'led') || (x.grupo === 'cuerpos' && e.led !== false))
            notas.push(
              `Luz: ranura de ${R.led.ranura[0]} × ${R.led.ranura[1]} mm en la cara interna de los dos laterales, ` +
                `de arriba a abajo. El cable va por una ranura detrás del fondo.`,
            );
          else if (x.grupo === 'alacenas' && e.led !== false && !/campana|nevera/i.test(x.nombre) && m.y < 1700)
            notas.push(
              `Luz: ranura de ${R.led.ranura[0]} × ${R.led.ranura[1]} mm por debajo del piso, ` +
                `a la mitad del fondo (${fmt(m.f / 2)} mm). El cable va por una ranura detrás del fondo.`,
            );
          if (x.d.piezas.some(q => q.nombre === 'Fondo'))
            notas.push(`Fondo de ${FONDO} mm en ranura de 8 mm, a ${BORDE} mm del borde de atrás.`);
          hojas.push({
            p: p.n,
            c: x.cod,
            n: x.nombre,
            co: x.color,
            w: r1(m.w),
            h: r1(m.h),
            f: r1(m.f),
            y: r1(m.y),
            am: x.d.piezas.some(q => q.nombre === 'Amarre') ? 1 : 0,
            sp: m.piso === false ? 1 : 0,
            sf: x.d.piezas.some(q => q.nombre === 'Fondo') ? 0 : 1,
            zo: m.zoc ? 1 : 0,
            it: limpiarIt(m.it),
            pz: piezas(x.d),
            hj: herrajes(x.d),
            no: notas,
          });
        }
        if (mc.mods.length)
          paredes.push({
            n: p.n,
            l: p.s.l,
            mods: mc.mods.map(m => ({
              x: r1(m.x),
              w: r1(m.w),
              y: r1(m.y),
              h: r1(m.h),
              f: m.f,
              s: m.solido ? 1 : 0,
              c: cods[m.k] || '',
              it: limpiarIt(m.it.filter(q => /^(puerta|vidrio|cajon)$/.test(q.k))),
            })),
            meson: (mc.extras.find(x => x.mat === 'meson') || {}).y
              ? mc.extras.filter(x => x.mat === 'meson').map(x => ({ x: x.x, w: x.w, y: x.y, h: x.h, mat: 'meson' }))
              : [],
            tv: mc.extras
              .filter(x => x.k === 'tv' || (x.color && x.h > 300 && x.w > 300))
              .map(x => ({ k: x.k, x: x.x, y: x.y, w: x.w, h: x.h, color: x.color })),
            bl: mc.bloques.map(b => ({ t: b.t, d: b.d, w: b.w, piso: b.piso, alto: b.alto })),
          });
      });
      return { n: String(e.nombre), H: sc.techo, paredes, hojas, otras, nota: String(e.notas || '').slice(0, 1000) };
    }),
  };
}
export const todas = d => d.espacios.flatMap((e, ei) => e.hojas.map(h => ({ ...h, e: e.n, ei })));
