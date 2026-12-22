/* Atajos y estado de la pantalla. */
import * as Cotizar from '../cotizar/publico.js';

export const P = () => window.CHPresu,
  B = () => window.CHBiblio;
export const LSP = 'ch-precios-v1',
  $ = id => document.getElementById(id);
export const copia = o => JSON.parse(JSON.stringify(o));
export const ui = { detalle: {}, textos: {}, trabajando: false, aviso: null };
export const refrescar = () => {
  const a = document.activeElement;
  if (
    Cotizar.root() &&
    Cotizar.root().querySelector('.pz') &&
    !(a && Cotizar.root().contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName))
  )
    Cotizar.render();
};
