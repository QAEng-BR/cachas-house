/* Lista de cotizaciones. */
import { estado } from './estado.js';
import { TIPOS, esc } from './datos.js';
import { ui } from './base.js';
import { guardar } from './nube.js';
import { render, sync } from './pantalla.js';

/* lista de cotizaciones */
function resumenEsp(c) {
  const n = {};
  (c.espacios || []).forEach(e => {
    n[e.tipo] = (n[e.tipo] || 0) + 1;
  });
  return Object.entries(n)
    .map(([t, k]) => (k > 1 ? k + ' ' + (t === 'closet' ? 'closets' : TIPOS[t].n.toLowerCase() + 's') : TIPOS[t].n))
    .join(' · ');
}
const DM = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' }); // uno solo: crear el formato en cada tarjeta es lo que más demora
export function hace(t) {
  const m = Math.round((Date.now() - (t || 0)) / 60000);
  return m < 1 ? 'ahora' : m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.round(m / 60) + ' h' : DM.format(new Date(t));
}
export function vLista() {
  return (
    `<button class="btn" type="button" id="cz-nueva">+ Nueva cotización</button> ${sync()}` +
    (estado.ctx.hay('proyectos') || !window.CHRecordatorios ? '' : CHRecordatorios.html()) +
    ` <input class="search" id="cz-busca" type="search" placeholder="Buscar cliente o lugar"` +
    ` value="${esc(ui.busca)}"> <div id="cz-lista">${listaHtml()}</div>`
  );
}
export const confirmarBorrar = c =>
  `<div class="cz-delc" role="alert"><span>¿Borrar la cotización de <b>${esc(c.cliente)}</b>? ` +
  `Se borra en todos los equipos.</span><div class="row-btns"><button class="btn btn-ghost btn-sm" type="button"` +
  ` data-delno>No</button><button class="btn btn-danger btn-sm" type="button" data-delsi="${esc(c.id)}">Sí, ` +
  `borrar</button></div></div>`;
export function borrarCot(id, quedarse) {
  const c = estado.cots[id];
  if (!c) return;
  if (c.ver && window.CHCompartir) CHCompartir.quitar(c).catch(e => console.warn('taller-ver', e.code || e.message)); // el link del cliente deja de abrir
  c.borrada = true;
  guardar(c);
  ui.confirm = null;
  estado.ctx.toast('Cotización borrada');
  if (quedarse) return;
  if (location.hash !== '#cotizar') location.hash = 'cotizar';
  else render();
}
const ESTADO = { pendiente: 'Cotización creada', aceptada: 'Proyecto en progreso' };
export function listaHtml() {
  const q = estado.ctx.norm(ui.busca);
  const arr = Object.values(estado.cots)
    .filter(c => !c.borrada && (!q || estado.ctx.norm(c.cliente + ' ' + c.ubicacion).includes(q)))
    .sort((a, b) => (b.actualizado || 0) - (a.actualizado || 0));
  if (!arr.length)
    return (
      `<div class="empty">` +
      (q ? 'No hay cotizaciones con esa búsqueda.' : 'Aún no hay cotizaciones.<br>Crea la primera con <b>+ Nueva cotización</b>.') +
      `</div>`
    );
  return arr
    .map(c => {
      const es = c.espacios || [],
        med = es.filter(e => e.medido).length;
      return (
        `<div class="cz-cardw"><button class="cz-card" type="button" data-cot="${esc(c.id)}"> <b>${esc(c.cliente)}</b>` +
        `<span class="cz-ubi">${esc(c.ubicacion || '')}</span> <span class="cz-esp">${esc(resumenEsp(c))}</span> <span` +
        ` class="cz-meta"><span class="cz-chip ${med === es.length && es.length ? 'ok' : ''}">` +
        `${med} de ${es.length} medidos</span>` +
        (ESTADO[c.estado] ? `<span class="cz-chip ok">${ESTADO[c.estado]}</span>` : '') +
        (c.pend ? '<span class="cz-chip wait">en este equipo</span>' : '') +
        `<span>${hace(c.actualizado)}</span></span> </button><button class="cz-del" type="button"` +
        ` data-delcot="${esc(c.id)}" aria-label="Borrar la cotización de ${esc(c.cliente)}" title="Borrar">` +
        `🗑</button> ${ui.confirm === 'del:' + c.id ? confirmarBorrar(c) : ''}</div>`
      );
    })
    .join('');
}
