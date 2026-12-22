/* Módulos sueltos. */
import { G, R } from './reglas.js';
import { CANTO, hj, puertasPor, pz } from './piezas.js';
import { DIST, despieceCloset, despieceMaletero, interior } from './closet.js';
import { ALTAS, BAJOS, moduloCocina, panelLuz } from './cocina.js';
import { TVTIPOS, VERTICAL, moduloTV, moduloVertical } from './tv.js';

/* módulos sueltos: cualquier módulo de la biblioteca puesto donde se necesite */
const sinClave = (o, ks) => Object.fromEntries(Object.entries(o).filter(([k]) => !ks.includes(k)));
export const SUELTOS = {
  bajo: {
    n: 'Bajo de cocina',
    tipos: sinClave(BAJOS, ['torre', 'torre-horno', 'esquinero']),
    w: 600,
    h: R.bajo.alto,
    f: R.bajo.fondo,
    piso: R.bajo.zocalo,
    fijoF: true,
  },
  alto: {
    n: 'Alacena',
    tipos: sinClave(ALTAS, ['campana', 'sobre-nevera', 'esquinera', 'ninguna']),
    w: 600,
    h: 700,
    f: R.alacena.fondo,
    piso: 1520,
    fijoF: true,
  },
  torre: {
    n: 'Torre',
    tipos: { torre: BAJOS.torre, 'torre-horno': BAJOS['torre-horno'] },
    w: 600,
    h: 2200,
    f: R.bajo.fondo,
    piso: R.bajo.zocalo,
    fijoF: true,
  },
  closet: { n: 'Cuerpo de closet', tipos: DIST, w: 900, h: 1900, f: R.closet.fondo, piso: R.bajo.zocalo },
  maletero: { n: 'Maletero', tipos: { puertas: 'Con puertas' }, w: 900, h: 400, f: R.closet.fondo, piso: 2000 },
  tv: { n: 'Módulo de TV', tipos: TVTIPOS, w: 600, h: R.tv.alto, f: R.tv.fondo, piso: 300 },
  vertical: { n: 'Mueble vertical', tipos: VERTICAL, w: 400, h: 1800, f: 350, piso: R.bajo.zocalo },
};
export function moduloSuelto(m) {
  const { cat, tipo, w, h } = m,
    f = SUELTOS[cat].fijoF ? SUELTOS[cat].f : m.f || SUELTOS[cat].f,
    flot = m.piso > R.bajo.zocalo + 5;
  if (cat === 'bajo' || cat === 'torre') return moduloCocina(tipo, 'bajo', w, h);
  if (cat === 'alto') {
    const d = moduloCocina(tipo, 'alto', w, h);
    d.piezas.push(...panelLuz([{ x: 0, w, tipo }]).piezas);
    return d;
  }
  if (cat === 'tv') {
    const d = moduloTV(tipo, w, h, f);
    d.piezas.push(pz('Cubierta', 1, w, f + 20, CANTO.frente));
    if (flot) d.herrajes.push(hj('Soporte para mueble flotante', 2));
    return d;
  }
  if (cat === 'vertical') return moduloVertical(tipo, w, h, f, flot ? 'flotante' : 'piso');
  const nd = puertasPor(w),
    it = [];
  for (let i = 0; i < nd; i++) it.push({ k: 'puerta', y: 0, h, x: (i * w) / nd, w: w / nd });
  if (cat === 'maletero') return { it, ...despieceMaletero({ w, h, f }) };
  const d = despieceCloset({ w, h, f, dist: tipo }); // closet
  return {
    it: interior(tipo, h - 2 * G)
      .map(x => ({ ...x, y: x.y + G }))
      .concat(it),
    ...d,
  };
}
