/* Presupuesto de una cotización y textos automáticos. */
import * as Cotizar from '../cotizar/publico.js';
import { estado } from './estado.js';
import { P } from './base.js';
import { elegida, partesDe } from './variantes.js';

/* ─── presupuesto de la cotización con las variantes elegidas ─── */
export const cfgDe = c => {
  const o = { ...P().CFG },
    s = c.presu || {};
  ['util', 'imprev', 'herr', 'descuento'].forEach(k => {
    if (s[k] != null && s[k] !== '') o[k] = +s[k];
  });
  if (s.acarreo === false) o.acarreo = false;
  if (s.inox) o.inox = true;
  return o;
};
export function calcular(c, otra) {
  // otra = { id, e }: mismo cálculo con otra variante en un espacio
  const dias = (c.presu || {}).dias || {},
    info = {};
  const lista = (c.espacios || []).map(e => {
    const v = otra && otra.id === e.id ? otra.e : elegida(e).e,
      x = partesDe(v);
    info[e.id] = x;
    return { id: e.id, partes: x.partes, nMod: x.nMod, dias: dias[e.id] };
  });
  return { ...P().cotizacion(lista, estado.precios, cfgDe(c)), info };
}
/* metros de mesón: el largo de los bajos de cada cocina, en medios metros; se puede corregir a mano. 0 = no se ofrece */
export function metrosMeson(c) {
  const s = (c.presu || {}).meson;
  if (s != null && s !== '') return +s || 0;
  const mm = (c.espacios || [])
    .filter(e => e.tipo === 'cocina')
    .reduce((a, e0) => {
      const e = elegida(e0).e;
      return (
        a +
        Cotizar.paredes(e).reduce((b, p) => {
          const z = Cotizar.zonasDe(e, p.s);
          return (
            b +
            (z.bajos
              ? Cotizar.cocinaDe(e, p, z)
                  .bajos.filter(m => !/^(_nevera|torre)/.test(m.tipo))
                  .reduce((x, m) => x + m.w, 0)
              : 0)
          );
        }, 0)
      );
    }, 0);
  return Math.ceil(mm / 500) / 2;
}
export const mesonesDe = c => P().mesones(metrosMeson(c), estado.precios);
/* sin mano de obra ni costos fijos la cotización saldría muy por debajo: no se dan totales ni PDF hasta tenerlos */
const OBLIGA = ['mel-color', 'carpintero', 'ayudante', 'fijos', 'admin'];
export const faltaBase = () => OBLIGA.filter(k => estado.precios[k] == null).map(k => P().DEF[k].n.trim());
export const hayPrecios = () => !faltaBase().length;
/* ─── textos para el cliente ─── */
export function textoAuto(c, e, x) {
  const cu = x.cu,
    cols = [...cu.colores].filter(Boolean),
    pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const q = {};
  x.partes.forEach(p =>
    p.d.herrajes.forEach(h => {
      const k = h.nombre.replace(/\s*\(.*/, '');
      q[k] = (q[k] || 0) + h.cant;
    }),
  );
  const hay = re => Object.keys(q).some(k => re.test(k)),
    suma = re =>
      Object.entries(q)
        .filter(([k]) => re.test(k))
        .reduce((a, b) => a + b[1], 0);
  const forma = { l: ' en L', u: ' en U', paralela: ' paralela', isla: ' con isla' }[e.forma] || '';
  const que =
    e.tipo === 'cocina'
      ? 'cocina integral' + forma
      : e.tipo === 'closet'
        ? (cu.tipoP === 'walkin' ? 'walking closet' : 'closet') + (e.forma === 'recto' ? '' : forma)
        : e.tipo === 'tv'
          ? 'mueble de TV' + (cu.flotante ? ' flotante' : '')
          : e.nombre.toLowerCase();
  const v = [];
  if (cu.bajos || cu.altos)
    v.push(
      [
        cu.bajos && pl(cu.bajos, 'mueble bajo', 'muebles bajos'),
        cu.altos && pl(cu.altos, 'alacena', 'alacenas') + ' hasta el techo',
        cu.torres && pl(cu.torres, 'torre', 'torres'),
      ]
        .filter(Boolean)
        .join(', '),
    );
  if (cu.cuerpos)
    v.push(
      pl(cu.cuerpos, 'cuerpo', 'cuerpos') +
        (cu.maleteros ? ' con maletero superior' : '') +
        ({ corredizas: ', puertas corredizas', walkin: ', abierto, sin puertas' }[cu.tipoP] || ', puertas batientes'),
    );
  if (cu.tv)
    v.push(pl(cu.tv, 'módulo', 'módulos') + ' en el mueble horizontal' + (cu.verts ? ` y ${pl(cu.verts, 'torre', 'torres')}` : ''));
  if (cu.tabla) v.push('Panel detrás del televisor');
  if (cu.rec) v.push('Pared recubierta con listones');
  const cj = suma(/^Riel oculto/);
  if (cj) v.push(pl(cj, 'cajón', 'cajones') + ' con riel oculto de cierre lento');
  if (hay(/^Bisagra/)) v.push('Puertas con bisagras de cierre lento');
  if (hay(/^Puerta de vidrio/)) v.push('Vitrinas de vidrio con marco de aluminio negro');
  if (hay(/^Cinta LED bajo/)) v.push('Luz LED cálida bajo las alacenas');
  if (hay(/^Cinta LED en los laterales del closet/)) v.push('Luz LED cálida en los laterales del closet');
  if (hay(/^Cinta LED detrás del panel/)) v.push('Luz LED cálida detrás del panel del televisor');
  if (hay(/^Cinta LED en los 2/)) v.push('Luz LED cálida en nichos y vitrinas');
  if (hay(/^Esquinero magic/)) v.push('Herraje mágico para aprovechar la esquina');
  if (hay(/^Escurridor/)) v.push('Platero con escurridor');
  if (hay(/^Canasta/)) v.push('Despensero con canasta extraíble');
  if (hay(/^Condimentero/)) v.push('Condimentero extraíble');
  if (e.tipo === 'cocina') v.push('Sistema de apertura tipo gola, sin manijas');
  return {
    desc: `Fabricación e instalación de ${que} en melamina RH${cols.length ? ' color ' + cols.join(' y ') : ''}.`,
    vinetas: v.join('\n'),
    nota: e.tipo === 'cocina' ? 'No incluye mesón, salpicadero ni electrodomésticos.' : '',
  };
}
export const textoDe = (c, e, x) => ({ ...textoAuto(c, e, x), ...(((c.presu || {}).textos || {})[e.id] || {}) });
