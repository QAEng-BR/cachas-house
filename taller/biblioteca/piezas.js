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
/* cantos de siempre: largo·largo·ancho·ancho */
export const CANTO = { caja: '1·1·1·1', tira: '1·1·0·0', frente: '2·2·2·2', nada: '0·0·0·0' };
/* el riel más largo que cabe con 20 mm libres (400 / 450); en muebles angostos, 350 o 300 */
export const rielPara = f => [450, 400].find(l => l <= f - 20) || [350, 300].find(l => l <= f) || R.rieles[0];
export const puertasPor = w => (w <= R.puertaMaxAncho ? 1 : Math.ceil(w / R.puertaMaxAncho));
/* alto de los laterales de la caja según el alto del frente: las medidas que ya usa el taller */
export const altoCajon = frente => Math.min(frente < 180 ? 95 : frente < 270 ? 125 : frente < 340 ? 155 : 200, Math.max(60, frente - 25));
/** caja de un cajón: ai = hueco entre laterales, riel = su largo, alto = el de los laterales. @returns {Pieza[]} */
export function cajaCajon(ai, riel, alto, cual = 'cajón') {
  const prof = riel - R.cajon.riel,
    ancho = ai - R.cajon.holgura - 2 * G;
  return [
    pz('Lateral de ' + cual, 2, prof, alto, CANTO.tira),
    pz('Frente y trasera interna de ' + cual, 2, ancho, alto - R.cajon.baja, CANTO.tira),
    pz('Piso de ' + cual, 1, ancho, prof, CANTO.tira),
  ];
}
export const rielHj = (riel, n) => hj('Riel oculto ' + riel + ' mm (par)', n, 'pares');
export const amarres = (ancho, lat) =>
  pz(
    'Amarre trasero',
    lat > R.amarreMedioDesde ? 3 : 2,
    ancho,
    R.amarre,
    CANTO.tira,
    lat > R.amarreMedioDesde ? 'arriba, en la mitad y abajo' : 'arriba y abajo',
  );
/* entrepaños: sencillos de 15; dobles (RG = reengruese, dos piezas pegadas) solo en torres iluminadas de TV y el soporte de la campana */
export const entrepanos = (n, ancho, prof, doble = false, nombre = 'Entrepaño', nota = '') =>
  doble
    ? pz(nombre + ' (RG)', n * 2, ancho, prof, CANTO.caja, ['reengruese: 2 piezas pegadas por entrepaño', nota].filter(Boolean).join('; '))
    : pz(nombre, n, ancho, prof, CANTO.caja, nota);
export const fondo6 = (altoHueco, anchoHueco) => {
  const mas = 2 * (R.ranura.prof - R.ranura.juego);
  return pz('Fondo', 1, altoHueco + mas, anchoHueco + mas, CANTO.nada, 'ranurado', R.fondoGrosor);
};
export const RANURA = 'ranura fondo 6 mm a 15 mm del borde, 8 mm de profundo';
/* caja: laterales, piso debajo, techo encima, amarres atrás y fondo de 6 mm en ranura */
export function caja(w, h, f) {
  const lat = h - 2 * G,
    ai = w - 2 * G;
  return [
    pz('Lateral', 2, lat, f, CANTO.caja, RANURA),
    pz('Piso', 1, w, f, CANTO.caja, RANURA),
    pz('Techo', 1, w, f, CANTO.caja, RANURA),
    amarres(ai, lat),
    fondo6(lat, ai),
  ];
}
/* torre iluminada del mueble de TV: fondo de 15 mm metido 15 mm; doble = otro lateral pegado por fuera */
export function cajaVista(w, h, f, doble) {
  const lat = h - 2 * G,
    ai = w - (doble ? 4 : 2) * G;
  return [
    pz('Lateral', doble ? 4 : 2, lat, f, CANTO.caja, doble ? 'dobles: 2 piezas por lado' : ''),
    pz('Piso', 1, w, f, CANTO.caja),
    pz('Techo', 1, w, f, CANTO.caja),
    pz('Fondo de 15 mm', 1, lat, ai, CANTO.nada, 'entre laterales, a 15 mm del borde de atrás: por ahí va el cableado'),
  ];
}
/** @param {number} w @param {number} h @param {number} n @returns {Despiece} */
export function puertas(w, h, n) {
  const pw = w / n - R.luz,
    ph = h - R.luz;
  return { piezas: [pz('Puerta', n, ph, pw, CANTO.frente)], herrajes: [hj('Bisagra cazoleta 35 mm cierre lento', n * R.bisagras(ph))] };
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
