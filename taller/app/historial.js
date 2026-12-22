/* Historial de movimientos. */
import { estado } from './estado.js';
import { $, esc } from './nucleo.js';
import { cantTxt, esMadera } from './catalogo.js';
import { hora, plural, projName } from './formato.js';

/* ─── HISTORIAL ─── */
$('h-filter').addEventListener('click', e => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  estado.hFilter = b.dataset.f;
  $('h-filter')
    .querySelectorAll('button')
    .forEach(x => x.classList.toggle('on', x === b));
  renderHist();
});
export const TIPO = {
  entrada: 'Entrada',
  salida: 'Salida',
  ajuste: 'Ajuste',
  nuevo: 'Nueva tabla',
  borrado: 'Eliminada',
  traslado: 'Traslado',
};
/* "sacó 2 tablas para Cocina…", "entró 6 pares", "ajustó", … (con la unidad del elemento si todavía existe) */
function quienHizo(x) {
  const n = Math.abs(x.delta || 0),
    it = estado.inventario[x.itemId];
  const cant = it ? cantTxt(it, n) : / RH( ·|$)/.test(x.desc || '') ? plural(n, 'tabla', 'tablas') : String(n);
  const para = x.proyecto ? ' para ' + projName(x.proyecto) : '';
  if (x.tipo === 'traslado')
    return (
      'pasó ' +
      (/ RH( ·|$)/.test(x.desc || '') || (it && esMadera(it)) ? plural(n, 'tabla', 'tablas') : String(n)) +
      ' de ' +
      (x.origen || '?') +
      ' → ' +
      (x.destino || '?')
    );
  return x.tipo === 'salida'
    ? 'sacó ' + cant + para
    : x.tipo === 'entrada'
      ? 'entró ' + cant
      : x.tipo === 'nuevo'
        ? 'agregó ' + cant
        : x.tipo === 'borrado'
          ? 'eliminó la referencia'
          : x.delta
            ? 'ajustó la cantidad (' + (x.delta > 0 ? '+' : '−') + n + ')'
            : 'hizo un ajuste';
}
export function renderHist() {
  if (!estado.loaded.movs) return;
  const list = Object.values(estado.movs)
    .filter(x => estado.hFilter === 'todos' || (estado.hFilter === 'in' ? x.delta > 0 : x.delta < 0))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const el = $('h-list');
  if (!list.length) {
    el.innerHTML = '<div class="empty"><b>🕑</b>Aquí aparece cada tabla que entra o sale del taller.</div>';
    return;
  }
  const hoy = new Date();
  const ayer = new Date(Date.now() - 864e5);
  const dayKey = ts => new Date(ts).toDateString();
  const dayLabel = ts =>
    dayKey(ts) === hoy.toDateString()
      ? 'Hoy'
      : dayKey(ts) === ayer.toDateString()
        ? 'Ayer'
        : new Date(ts).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short' });
  let prev = '';
  el.innerHTML = list
    .map(x => {
      const k = dayKey(x.createdAt || Date.now());
      const head = k !== prev ? `<div class="day">${esc(dayLabel(x.createdAt || Date.now()))}</div>` : '';
      prev = k;
      const cls = x.tipo === 'ajuste' ? 'adj' : x.delta > 0 ? 'in' : 'out';
      const n = (x.delta > 0 ? '+' : x.delta < 0 ? '−' : '') + Math.abs(x.delta || 0);
      return (
        head +
        (`<div class="mv"><span class="mv-n ${cls}">${n}</span><div class="mv-main"> <div class="mv-who">👤 <b>` +
          `${esc(x.authorName || 'Alguien')}</b> ${esc(quienHizo(x))}</div> <div class="mv-desc">${esc(x.desc || 'Tabla')}` +
          `</div> <div class="mv-meta">${esc(TIPO[x.tipo] || x.tipo)} · ${esc(hora(x.createdAt || Date.now()))} · ` +
          `quedan ${x.cantidad || 0}</div> ${x.nota ? `<div class="mv-note">${esc(x.nota)}</div>` : ''}</div></div>`)
      );
    })
    .join('');
}
