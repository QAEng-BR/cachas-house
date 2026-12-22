/* Rutas (#hash), pestañas y hojas que suben desde abajo. */
import * as Cotizar from '../cotizar/publico.js';
import { estado } from './estado.js';
import { $, firstName, hay, inicio } from './nucleo.js';
import { projName } from './formato.js';
import { seguirProyectos } from './descargas.js';
import { renderProjects } from './proyectos.js';
import { renderDetail } from './detalle.js';

/* ─── NAVEGACIÓN (con #hash para que el botón atrás del celular funcione) ─── */
const TITLES = { proyectos: 'Proyectos', inventario: 'Inventario', costos: 'Costos', cotizar: 'Cotizaciones' };
document.querySelectorAll('[data-tab]').forEach(b =>
  b.addEventListener('click', () => {
    location.hash = b.dataset.tab;
  }),
);
$('p-back').addEventListener('click', () => {
  if (history.length > 1 && /^#p-/.test(location.hash)) history.back();
  else location.hash = 'proyectos';
});
window.addEventListener('hashchange', route);
$('i-view').addEventListener('click', e => {
  const b = e.target.closest('[data-v]');
  if (b) location.hash = b.dataset.v;
});
let ultimo; // proyecto abierto antes de este cambio
export function route() {
  if (!estado.me) return;
  closeSheets();
  const h = decodeURIComponent(location.hash.slice(1));
  estado.current = h.startsWith('p-') && hay('proyectos') ? h.slice(2) : null;
  if (estado.avisoEtapa && estado.avisoEtapa.code !== estado.current) estado.avisoEtapa = null;
  estado.editEq = false;
  if (estado.current !== ultimo) {
    estado.matEdit = null;
    estado.matVista = 'recepcion';
    estado.matFiltro = 'todo';
    estado.matTab = 'pieza';
    estado.matBusca = '';
    ultimo = estado.current;
  }
  const verHist = h === 'historial',
    verOtros = h === 'otros'; // historial y otros elementos viven dentro de Inventario
  const verOper = /^c-/.test(h) && hay('cotizar'); // una cotización ya creada, dentro de Proyectos
  const verCot = h === 'cotizar-nueva' || h === 'cotizar-precios' || /^q-/.test(h); // cotizaciones: nueva, una cotización o uno de sus espacios
  estado.tab = estado.current ? 'proyectos' : verHist || verOtros ? 'inventario' : verCot ? 'cotizar' : TITLES[h] ? h : 'proyectos';
  if (!hay(estado.tab)) {
    estado.tab = inicio();
    estado.current = null;
  }
  if (verOper && !hay('proyectos')) estado.tab = 'cotizar';
  if (estado.tab !== 'cotizar') document.body.classList.remove('cz-ancho');
  $('t-proyectos').classList.toggle('hidden', estado.tab !== 'proyectos' || !!estado.current || verOper);
  $('t-proyecto').classList.toggle('hidden', !estado.current);
  $('t-inventario').classList.toggle('hidden', estado.tab !== 'inventario');
  $('t-costos').classList.toggle('hidden', estado.tab !== 'costos');
  $('t-cotizar').classList.toggle('hidden', estado.tab !== 'cotizar' && !verOper);
  $('i-tablas').classList.toggle('hidden', verHist || verOtros);
  $('i-otros').classList.toggle('hidden', !verOtros);
  $('i-hist').classList.toggle('hidden', !verHist);
  $('i-view')
    .querySelectorAll('[data-v]')
    .forEach(b => b.classList.toggle('on', b.dataset.v === (verHist ? 'historial' : verOtros ? 'otros' : 'inventario')));
  document
    .querySelectorAll('[data-tab]')
    .forEach(b => b.classList.toggle('on', b.dataset.tab === (h === 'cotizar-precios' && hay('costos') ? 'costos' : estado.tab)));
  $('top-title').textContent = estado.current
    ? projName(estado.current)
    : verOper
      ? Cotizar.mostrar(h)
      : estado.tab === 'cotizar'
        ? Cotizar.mostrar(verCot ? h : 'cotizar')
        : TITLES[estado.tab];
  $('top-sub').textContent = 'Hola, ' + firstName() + (estado.me.role === 'admin' ? ' · admin' : '');
  seguirProyectos();
  if (estado.current) renderDetail();
  else if (estado.tab === 'proyectos' && !verOper) renderProjects();
  window.scrollTo(0, 0);
}
/* hojas */

export function openSheet(id) {
  closeSheets();
  $('sheet-bg').classList.add('open');
  $(id).classList.add('open');
}
export function closeSheets() {
  estado.costCode = null;
  $('sheet-bg').classList.remove('open');
  document.querySelectorAll('.sheet').forEach(s => s.classList.remove('open'));
}
$('sheet-bg').addEventListener('click', closeSheets);
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheets));
