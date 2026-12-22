/* Piezas y herrajes que comparten todos los módulos. */
import { G, R } from './reglas.js';

/** @returns {Pieza} */
export const pz = (nombre, cant, largo, ancho, cantos = '0·0·0·0', detalle = '', grosor = G) => ({
  nombre,
  cant,
  largo: Math.round(largo),
  ancho: Math.round(ancho),
  grosor,
  cantos,
  detalle,
});
/** @returns {Herraje} */
export const hj = (nombre, cant, unidad = 'unidades') => ({ nombre, cant, unidad });
/* nichos abiertos y vitrinas llevan cinta LED en los dos laterales (por confirmar perfil y ranura en el cuestionario, sección O) */
export const led = (it, herrajes, y, h) => {
  if (h < 150) return;
  it.push({ k: 'led', y, h });
  herrajes.push(hj('Cinta LED en los 2 laterales (m)', Math.round((2 * h) / 10) / 100, 'm'));
};
export const rielPara = f => R.rieles.filter(l => l <= f - 30).pop() || R.rieles[0];
export const puertasPor = w => (w <= R.puertaMaxAncho ? 1 : Math.ceil(w / R.puertaMaxAncho));
/* caja: laterales, piso debajo, techo encima, fondo de 6 mm en ranura */
export function caja(w, h, f, { nombre = 'Lateral', techo = true } = {}) {
  const lat = h - G - (techo ? G : 0);
  return [
    pz(nombre, 2, lat, f, '1·0·0·0', 'ranura fondo 6 mm a 15 mm del borde, 8 mm de profundo'),
    pz('Piso', 1, w, f, '1·0·0·0'),
    ...(techo ? [pz('Techo', 1, w, f, '1·0·0·0')] : []),
    pz('Fondo', 1, lat + 2 * R.ranura.prof, w - 2 * G + 2 * R.ranura.prof, '0·0·0·0', 'ranurado', R.fondoGrosor),
  ];
}
/** @param {number} w @param {number} h @param {number} n @returns {Despiece} */
export function puertas(w, h, n) {
  const pw = w / n - R.luz,
    ph = h - R.luz;
  return { piezas: [pz('Puerta', n, ph, pw, '2·2·2·2')], herrajes: [hj('Bisagra cazoleta 35 mm cierre lento', n * R.bisagras(ph))] };
}
/* suma piezas iguales (mismo nombre, medidas, grosor, cantos y detalle) */
/** @param {Despiece[]} lista @returns {Despiece} */
export function juntar(lista) {
  const piezas = new Map(),
    herrajes = new Map();
  for (const d of lista) {
    for (const p of d.piezas) {
      const k = [p.nombre, p.largo, p.ancho, p.grosor, p.cantos, p.detalle].join('|');
      const x = piezas.get(k);
      if (x) x.cant += p.cant;
      else piezas.set(k, { ...p });
    }
    for (const h of d.herrajes) {
      const k = h.nombre + '|' + h.unidad;
      const x = herrajes.get(k);
      if (x) x.cant = Math.round((x.cant + h.cant) * 100) / 100;
      else herrajes.set(k, { ...h });
    }
  }
  return { piezas: [...piezas.values()], herrajes: [...herrajes.values()] };
}
