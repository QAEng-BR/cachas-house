/* Conexión a Firebase, quién entró, permisos y avisos cortos (toast). */
import { estado } from './estado.js';

export const { STAGES, esc } = CH;
const app = firebase.apps.find(x => x.name === 'taller') || firebase.initializeApp(CH.firebaseConfig, 'taller');
export const db = CH.baseDe(app.database()),
  auth = app.auth(); // solo ve los datos del taller de quien entró
export const TS = firebase.database.ServerValue.TIMESTAMP;
export const $ = id => document.getElementById(id);
/* pinta solo si cambió: si otra persona mueve algo, el botón que se está tocando no se reemplaza a mitad del toque */
const pintado = new WeakMap();
export const pinta = (el, html) => {
  if (pintado.get(el) === html && el.innerHTML) return;
  pintado.set(el, html);
  el.innerHTML = html;
};
export const POCAS = 2; // "con 2 o menos" = alerta de pocas tablas
/* Costos: reparto del valor cobrado. Mano de obra va a su propio presupuesto; el resto de gastos, a materiales. */
export const REPARTO = { ganancia: 0.2, mano: 0.2, materiales: 0.6 };
export const CATS = {
  madera: 'Madera',
  materiales: 'Materiales y herrajes',
  transporte: 'Transporte',
  mano: 'Mano de obra',
  otros: 'Otros',
};
/* partes encendidas en config.js (MODULOS) que además puede ver quien entró */
export const hay = m => CH.MODULOS[m] !== false && ((m !== 'costos' && m !== 'cotizar') || isJefe());
export const inicio = () => ['proyectos', 'cotizar', 'inventario', 'costos'].find(hay) || 'proyectos';
export const isJefe = () => !!estado.me && (estado.me.role === 'admin' || estado.me.role === 'supervisor'); // ★ jefe en el panel admin
export const firstName = () => String(estado.me.name || 'equipo').split(' ')[0];
export const quien = () => String(estado.me.name || '').slice(0, 60);
let toastT;
export function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
export const fail = err => {
  console.warn(err);
  toast(
    err && /permission/i.test(err.code || err.message || '')
      ? 'Sin permiso para guardar. Revisa que las reglas de Firebase estén publicadas.'
      : 'No se pudo guardar. Revisa tu conexión.',
  );
};
