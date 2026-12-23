/* Un proyecto abierto. */
import * as Cotizar from '../cotizar/publico.js';
import { estado } from './estado.js';
import { $, STAGES, esc, hay, isJefe, pinta } from './nucleo.js';
import { cuando, dia, difTxt, fecha, pct, plural, stageOf, tiempos, waDigits } from './formato.js';
import { terminadosHtml } from './avance.js';
import { renderAvisoCliente } from './avisos.js';
import { cmtsOf, marcarVisto, resueltoDe, ultimoComentario, waEquipo, waJefe } from './comentarios.js';
import { renderMateriales } from './materiales.js';
import { renderPlanos } from './planos-proyecto.js';

/* detalle */
$('d-stage-sel').innerHTML = STAGES.map((s, i) => `<option value="${i}">${i + 1}. ${esc(s)}</option>`).join('');
export function renderDetail() {
  const p = estado.projects[estado.current];
  if (!p || (estado.loaded.avance && !estado.avance[estado.current])) {
    $('d-name').textContent = estado.loaded.projects && estado.loaded.avance ? 'Este proyecto ya no existe' : 'Cargando proyecto…';
    $('d-meta').textContent = estado.current;
    ['d-avance', 'd-time', 'd-cmts', 'd-steps', 'd-stage'].forEach(id => {
      $(id).innerHTML = '';
    });
    return;
  }
  const st = stageOf(p);
  $('top-title').textContent = p.project || estado.current;
  $('d-name').textContent = p.project || 'Proyecto';
  $('d-meta').textContent = [p.client, estado.current, p.deliveryDate ? 'entrega ' + fecha(p.deliveryDate) : '']
    .filter(Boolean)
    .join(' · ');
  $('d-steps').innerHTML = STAGES.map((_, i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join('');
  $('d-stage').innerHTML =
    `Etapa ${st + 1} de ${STAGES.length}: ${esc(STAGES[st])}` +
    (p.updatedAt
      ? ` <small>· desde ${esc(new Date(p.updatedAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }))}</small>`
      : '');
  if (document.activeElement !== $('d-stage-sel')) $('d-stage-sel').value = String(st);
  const ent = st >= STAGES.length - 1;
  $('d-entregar').textContent = ent ? 'Entregado ✓ · tocar para reabrir' : '✓ Marcar como entregado';
  $('d-entregar').classList.toggle('reabrir', ent);
  $('d-entregar').classList.toggle('hidden', !isJefe());
  const cot = hay('cotizar') && Cotizar.listo() ? Cotizar.todas().find(c => c.codigo === estado.current) : null;
  $('d-coti').classList.toggle('hidden', !cot);
  if (cot) $('d-coti').dataset.coti = cot.id;

  /* avance de módulos */
  const a = estado.avance[estado.current] || {},
    total = a.total || 0,
    hechos = a.hechos || 0,
    faltan = Math.max(0, total - hechos);
  $('d-av-hint').textContent = total ? pct(hechos, total) + '% listo' : '';
  const addBtn = isJefe() ? `<button class="av-add" type="button" id="av-add">+ Agregar módulo al proyecto</button>` : '';
  pinta(
    $('d-avance'),
    !total
      ? `<div class="empty" style="padding:1rem">` +
          (isJefe() ? 'Este proyecto todavía no tiene módulos.' : 'Nicolás todavía no ha puesto el número de módulos.') +
          `</div>${addBtn}`
      : `<div class="av-top"><div class="av-num">${hechos} <small>de ${total} hechos</small></div> <div` +
          ` class="av-left ${faltan ? '' : 'ok'}">${faltan ? 'faltan ' + faltan : '¡todos listos!'}</div></div> <div` +
          ` class="bar"><i style="width:${pct(hechos, total)}%"></i></div> <div class="av-btns"> <button class="av-minus"` +
          ` type="button" id="av-minus" aria-label="Quitar un módulo hecho" ${hechos ? '' : 'disabled'}>−</button> <button` +
          ` class="btn" type="button" id="av-plus" ${faltan ? '' : 'disabled'}>+ Terminamos un módulo</button> </div>` +
          `${addBtn}${terminadosHtml(estado.current, a)}`,
  );

  /* tiempos */
  const t = tiempos(estado.current),
    jefe = isJefe();
  const fila = (label, est, real) =>
    `<div class="trow"><span>${label}</span><b>${est ? plural(est, 'día', 'días') : '—'}</b>` +
    (real && est
      ? `<span class="diff ${real > est ? 'late' : 'ok'}">${esc(difTxt(real, est, t.st === 'hecho'))}</span>`
      : '<span></span>') +
    `</div>`;
  let html;
  if (!total) html = '';
  else if (t.st === 'espera') {
    html =
      `<div class="tcard"><div class="tcard-head"><span class="tbox-ico">⏱</span><div><b>Armado sin iniciar</b> <span>` +
      (t.equipo
        ? 'El equipo estimó ' + plural(t.equipo, 'día', 'días') + '.'
        : 'Antes de empezar, el equipo pone en cuántos días lo arma.') +
      `</span></div></div> ` +
      (jefe && t.nico ? `<div class="trows">${fila('Estimado de Nico', t.nico)}</div>` : '') +
      ` <div class="tstart"><div><label for="t-eq">¿En cuántos días lo arma el equipo?</label> <input id="t-eq"` +
      ` type="number" inputmode="numeric" min="1" max="365" value="${t.equipo || ''}" placeholder="Días"></div> <button` +
      ` class="btn btn-dark" type="button" id="t-start">Iniciar armado</button></div></div>`;
  } else {
    const head =
      t.st === 'hecho'
        ? `<b>Armado en ${plural(t.real, 'día hábil', 'días hábiles')}</b><span>Del ${esc(dia(t.inicio))} al ${esc(dia(t.fin))}</span>`
        : `<b>${t.late ? 'Atrasado · día ' + t.real : 'Día ' + t.real + ' de armado'}</b><span>Iniciado el ${esc(dia(t.inicio))}</span>`;
    html =
      `<div class="tcard ${t.late ? 'late' : 'ok'}"><div class="tcard-head"><span class="tbox-ico">` +
      `${t.st === 'hecho' ? '✓' : t.late ? '⚠' : '⏱'}</span><div>${head}</div></div> <div` +
      ` class="trows"> ${fila('Estimado de Nico', t.nico, t.real)} ` +
      (estado.editEq
        ? `<div class="trow teq"><span>Estimado del equipo</span><input id="t-eq2" type="number" inputmode="numeric"` +
          ` min="1" max="365" value="${t.equipo || ''}" aria-label="Días estimados por el equipo"> <button` +
          ` class="btn btn-dark btn-sm" type="button" id="t-eq-save">Guardar</button></div>`
        : fila(
            'Estimado del equipo' +
              (t.st !== 'hecho' || jefe ? ' <button class="t-edit" type="button" id="t-eq-edit">✏️ Editar</button>' : ''),
            t.equipo,
            t.real,
          )) +
      ` <div class="trow"><span>${t.st === 'hecho' ? 'Tiempo real' : 'Llevan'}</span><b>` +
      `${plural(t.real, 'día', 'días')}</b><span></span></div> </div></div>`;
  }
  pinta($('d-time'), html);

  renderAvisoCliente();
  renderMateriales();
  renderPlanos();
  const cm = cmtsOf(estado.current);
  marcarVisto(estado.current);
  const jefeTel = waDigits(estado.config.reviewerPhone),
    jefeNom = String(estado.config.reviewerName || 'al jefe');
  $('d-cmt-wa').innerHTML =
    ultimoComentario && ultimoComentario.code === estado.current
      ? `<div class="wa-row">` +
        (!isJefe() && jefeTel
          ? `<a class="btn btn-wa" href="${esc(waJefe(ultimoComentario, jefeTel))}" target="_blank" rel="noopener"` +
            ` data-wa-cmt>Avisar a ${esc(jefeNom)} por WhatsApp</a>`
          : '') +
        ` <a class="btn btn-wa" href="${esc(waEquipo(ultimoComentario))}" target="_blank" rel="noopener" data-wa-cmt` +
        ` id="d-cmt-wa-btn">Avisar al grupo por WhatsApp</a></div>`
      : '';
  const pend = cm.filter(([id]) => !resueltoDe(estado.current, id)).length;
  $('d-cmt-count').textContent = cm.length
    ? plural(cm.length, 'comentario', 'comentarios') + (pend ? ' · ' + plural(pend, 'pendiente', 'pendientes') : ' · todo ok')
    : '';
  pinta(
    $('d-cmts'),
    cm.length
      ? cm
          .map(([id, c]) => ({ id, c, ok: resueltoDe(estado.current, id) }))
          .map(
            ({ id, c, ok }) =>
              ` <div class="cmt ${ok ? 'resuelto' : ''}"><div class="cmt-top"><div class="cmt-meta">` +
              `${esc(c.authorName || '')} · ${esc(cuando(c.createdAt))}</div> <button class="cmt-ok ${ok ? 'on' : ''}"` +
              ` type="button" data-ok="${esc(id)}" aria-label="${ok ? 'Marcar como pendiente' : 'Marcar como solucionado'}">` +
              `${ok ? '✓ Ok' : 'Ok'}</button></div> <div class="cmt-text">${esc(c.text)}</div> ` +
              (ok ? `<div class="cmt-res">✓ Solucionado por ${esc(String(ok.por).split(' ')[0])} · ${esc(cuando(ok.at))}</div>` : '') +
              `</div>`,
          )
          .join('')
      : '<div class="empty" style="padding:1.2rem">Sin comentarios todavía.</div>',
  );
}
