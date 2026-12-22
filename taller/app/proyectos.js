/* Lista de proyectos, filtros y métricas de tiempos. */
import * as Cotizar from '../cotizar/publico.js';
import { estado } from './estado.js';
import { $, STAGES, esc, hay, isJefe } from './nucleo.js';
import { delTaller, norm, pct, plural, stageOf, tiempos } from './formato.js';
import { cmtsOf, nuevos, renderAvisosCard, renderBadge } from './comentarios.js';

/* ─── PROYECTOS ─── */
$('p-filter').addEventListener('click', e => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  estado.pFilter = b.dataset.f;
  $('p-filter')
    .querySelectorAll('button')
    .forEach(x => x.classList.toggle('on', x === b));
  renderProjects();
});
$('p-search').addEventListener('input', renderProjects);
function tiempoChip(code) {
  const t = tiempos(code);
  if (t.st === 'espera') return '<span class="tchip">⏱ sin iniciar</span>';
  if (t.st === 'hecho') return `<span class="tchip ${t.late ? 'late' : 'ok'}">✓ armado en ${plural(t.real, 'día', 'días')}</span>`;
  const ref = t.equipo || t.nico;
  return `<span class="tchip ${t.late ? 'late' : 'ok'}">${t.late ? '⚠' : '⏱'} día ${t.real}${ref ? ' de ' + ref : ''}</span>`;
}
/* métricas: Nico vs equipo vs real en proyectos con armado terminado */
function renderMetrics() {
  const done = delTaller()
    .map(([c]) => tiempos(c))
    .filter(t => t.st === 'hecho');
  const el = $('p-metrics');
  if (!done.length) {
    el.innerHTML = '';
    return;
  }
  const avg = arr => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0);
  const f1 = n => n.toLocaleString('es-CO', { maximumFractionDigits: 1 });
  const nico = done.filter(t => t.nico),
    eq = done.filter(t => t.equipo);
  const errN = avg(nico.map(t => Math.abs(t.real - t.nico))),
    errE = avg(eq.map(t => Math.abs(t.real - t.equipo)));
  const quienAcierta =
    !nico.length || !eq.length
      ? ''
      : errN === errE
        ? 'Nico y el equipo aciertan igual.'
        : (errN < errE ? 'Nico' : 'El equipo') + ' se acerca más al tiempo real.';
  el.innerHTML =
    `<div class="metrics"><h3>Tiempos de armado · ` +
    plural(done.length, 'proyecto terminado', 'proyectos terminados') +
    `</h3> <div class="mgrid"> <div><span>Nico estimó</span><b>${nico.length ? f1(avg(nico.map(t => t.nico))) : '—'}` +
    `</b><span>días promedio</span></div> <div><span>Equipo estimó</span><b>` +
    `${eq.length ? f1(avg(eq.map(t => t.equipo))) : '—'}</b><span>días promedio</span></div> <div><span>Real</span>` +
    `<b>${f1(avg(done.map(t => t.real)))}</b><span>días promedio</span></div> </div> <p>Desfase promedio: ` +
    `Nico ${nico.length ? '±' + f1(errN) + ' días' : '—'} · ` +
    `equipo ${eq.length ? '±' + f1(errE) + ' días' : '—'}. ${quienAcierta}</p></div>`;
}
export function renderProjects() {
  if (!estado.loaded.projects || !estado.loaded.avance) return;
  renderMetrics();
  renderAvisosCard();
  renderBadge();
  const q = norm($('p-search').value);
  const list = delTaller()
    .filter(([, p]) => (estado.pFilter === 'activos' ? stageOf(p) < 6 : stageOf(p) >= 6))
    .filter(([c, p]) => !q || norm([c, p.project, p.client].join(' ')).includes(q))
    .sort((a, b) => String(b[1].updatedAt || '').localeCompare(String(a[1].updatedAt || '')));
  const el = $('p-list'),
    cots = estado.pFilter === 'activos' && hay('cotizar') && window.CHOperacion && Cotizar.listo() ? CHOperacion.tarjetas(q) : [];
  const antes = cots.length
    ? `<div class="h-sec"><h2>Cotizaciones creadas</h2><span>` +
      `${plural(cots.length, 'espera respuesta', 'esperan respuesta')}</span></div>${cots.join('')}<div class="h-sec">` +
      `<h2>Proyectos en progreso</h2><span>${list.length}</span></div>`
    : '';
  if (!list.length) {
    el.innerHTML =
      antes +
      (`<div class="empty"><b>🪵</b>` +
        (q
          ? 'Ningún proyecto coincide.'
          : estado.pFilter === 'activos'
            ? 'No hay proyectos en curso.' +
              (isJefe() ? '<br>Crea el primero con <b style="display:inline;font-size:inherit">+ Nuevo proyecto</b>.' : '')
            : 'Todavía no hay proyectos entregados.') +
        `</div>`);
    return;
  }
  el.innerHTML =
    antes +
    list
      .map(([code, p]) => {
        const a = estado.avance[code] || {},
          st = stageOf(p),
          last = cmtsOf(code)[0];
        return (
          `<button class="pcard" type="button" data-code="${esc(code)}"> <div class="pcard-top"> <div class="pcard-name">` +
          `${esc(p.project || 'Proyecto')}</div> ` +
          (p.client ? `<div class="pcard-meta">${esc(p.client)}</div>` : '') +
          ` <span class="stage ${st >= 6 ? 's6' : ''}">${st + 1}/${STAGES.length} · ${esc(STAGES[st])}</span>` +
          `${a.total ? tiempoChip(code) : ''} </div> <div class="prog">` +
          (a.total
            ? `<div class="bar"><i style="width:${pct(a.hechos || 0, a.total)}%"></i></div><span>${a.hechos || 0} de ${a.total} módulos</span>`
            : '<span>Sin número de módulos</span>') +
          `</div> ` +
          (last
            ? `<div class="pcard-note">` +
              (nuevos(code) ? `<b class="nuevo">${plural(nuevos(code), 'nuevo', 'nuevos')}</b> ` : '💬 ') +
              esc(last[1].authorName ? last[1].authorName.split(' ')[0] + ': ' : '') +
              `${esc(last[1].text)}</div>`
            : '') +
          ` </button>`
        );
      })
      .join('');
}
$('p-list').addEventListener('click', e => {
  const q = e.target.closest('[data-coti]');
  if (q) {
    location.hash = 'c-' + q.dataset.coti;
    return;
  }
  const b = e.target.closest('[data-code]');
  if (b) location.hash = 'p-' + encodeURIComponent(b.dataset.code);
});
