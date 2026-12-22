/* Estado de la pantalla (ui) y ayudas cortas que usan todos los archivos de Cotizar. */

/** @type {Record<string, any>} */
export const ui = {
  ruta: '',
  sel: null,
  cuerpo: null,
  mod: null,
  suelto: null,
  suAgregar: false,
  verColor: false,
  modo: 'tocar',
  colocar: null,
  paso: {},
  pared: {},
  pre: {},
  card: {},
  marc: { de: '', s: new Set() },
  confirm: null,
  wz: null,
  busca: '',
  editar: false,
  otroTipo: false,
};
export const $ = id => document.getElementById(id);
export const root = () => $('t-cotizar');
export const nid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
