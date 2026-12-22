/* Módulos terminados: cuántos van, quién los hizo, etapa y entrega. */
import { estado } from './estado.js';
import { $, STAGES, TS, db, esc, fail, isJefe, quien, toast } from './nucleo.js';
import { dia, hora, norm, plural, stageOf } from './formato.js';
import { closeSheets, openSheet } from './navegacion.js';
import { renderDetail } from './detalle.js';
import { ofrecerAvisoCliente } from './avisos.js';

/* marcas = taller/modulos (nodo de la primera versión, ya permitido en las reglas publicadas; se reusa para no tocar Firebase):
   · term_{code}/{id} = quién terminó cada módulo: { name: nombres, done: true, order: número de módulo, updatedBy: quién registró, updatedAt }
   · ok_{code}/{idComentario} = comentario solucionado: { name: quién, done: true, updatedBy: quién, updatedAt } */
export const terminadosDe = code =>
  Object.entries(estado.marcas['term_' + code] || {}).map(([id, t]) => ({
    id,
    n: t.order || 0,
    nombres: t.name || '',
    por: t.updatedBy || '',
    fecha: t.updatedAt || 0,
  }));
/* marcar módulos (transacción: dos personas a la vez no se pisan) */
/* "¿Quién terminó el módulo?": opciones fijas para escoger rápido + "Otro" (escribir el nombre).
   Se marca de una vez a quien inició sesión si es uno de ellos; se pueden marcar varios. */
const QUIEN_FIJOS = ['Tomás', 'Wilmer', 'Nicolás'];
let quienSel = new Set();
function renderQuien() {
  $('q-list').innerHTML = [...QUIEN_FIJOS, 'Otro']
    .map(
      n =>
        `<button type="button" class="chip q-chip ${quienSel.has(n) ? 'on' : ''}" data-q="${esc(n)}">` +
        `${quienSel.has(n) ? '✓ ' : ''}${esc(n)}</button>`,
    )
    .join('');
  $('q-otro-f').classList.toggle('hidden', !quienSel.has('Otro'));
  $('q-save').disabled = !elegidos().length;
}
const elegidos = () => [
  ...QUIEN_FIJOS.filter(n => quienSel.has(n)),
  ...(quienSel.has('Otro') && $('q-otro').value.trim() ? [$('q-otro').value.trim().replace(/\s+/g, ' ').slice(0, 60)] : []),
];
function abrirQuien() {
  const a = estado.avance[estado.current] || {};
  if (!a.total || (a.hechos || 0) >= a.total) return;
  const yo = QUIEN_FIJOS.find(n => norm(n) === norm(String(quien()).split(' ')[0]));
  quienSel = new Set(yo ? [yo] : []);
  $('q-otro').value = '';
  $('q-title').textContent = '¿Quién terminó el módulo ' + ((a.hechos || 0) + 1) + ' de ' + a.total + '?';
  renderQuien();
  openSheet('s-quien');
}
$('q-list').addEventListener('click', e => {
  const b = e.target.closest('[data-q]');
  if (!b) return;
  const n = b.dataset.q;
  quienSel.has(n) ? quienSel.delete(n) : quienSel.add(n);
  renderQuien();
  if (n === 'Otro' && quienSel.has('Otro')) $('q-otro').focus();
});
$('q-otro').addEventListener('input', () => {
  $('q-save').disabled = !elegidos().length;
});
$('q-save').addEventListener('click', async () => {
  const gente = elegidos();
  if (!gente.length) return;
  $('q-save').disabled = true;
  try {
    closeSheets();
    await cambiarHechos(1, gente);
  } catch (err) {
    fail(err);
  } finally {
    $('q-save').disabled = false;
  }
});
const nombresTxt = arr => (arr.length < 2 ? arr[0] || '' : arr.slice(0, -1).join(', ') + ' y ' + arr[arr.length - 1]);
async function cambiarHechos(delta, gente) {
  const r = await db.ref('taller/avance/' + estado.current).transaction(cur => {
    if (!cur || !cur.total) return cur;
    const h = Math.max(0, Math.min(cur.total, (cur.hechos || 0) + delta));
    if (h === (cur.hechos || 0)) return;
    const nx = { ...cur, hechos: h, updatedAt: Date.now(), updatedBy: quien() };
    if (!nx.inicio && delta > 0) nx.inicio = Date.now();
    if (h === cur.total) nx.fin = Date.now();
    else delete nx.fin;
    return nx;
  });
  if (r.committed) {
    const v = r.snapshot.val() || {};
    const tref = db.ref('taller/modulos/term_' + estado.current);
    if (delta > 0 && gente && gente.length) {
      await tref.push({
        name: nombresTxt(gente).slice(0, 80),
        done: true,
        order: v.hechos,
        updatedBy: quien().slice(0, 60),
        updatedAt: TS,
      });
    } else if (delta < 0) {
      // quitar un módulo borra el registro de quién lo terminó
      const up = {};
      terminadosDe(estado.current).forEach(t => {
        if (t.n > v.hechos) up[t.id] = null;
      });
      if (Object.keys(up).length) await tref.update(up);
    }
    toast(
      delta > 0
        ? v.hechos === v.total
          ? '¡Todos los módulos listos!'
          : 'Módulo marcado · van ' + v.hechos + ' de ' + v.total
        : 'Se quitó un módulo · van ' + v.hechos,
    );
  }
}
export function terminadosHtml(code, a) {
  const l = terminadosDe(code)
    .filter(t => (t.n || 0) <= (a.hechos || 0))
    .sort((x, y) => (y.n || 0) - (x.n || 0) || (y.fecha || 0) - (x.fecha || 0));
  if (!l.length) return '';
  return (
    `<div class="term"><h5>Quién terminó cada módulo</h5>` +
    l
      .map(
        t =>
          `<div class="term-row"><span class="term-n">${t.n}</span> <div><b>${esc(t.nombres || '')}</b><small>` +
          `${esc(dia(t.fecha || Date.now()))} · ${esc(hora(t.fecha || Date.now()))}` +
          (t.por && !norm(t.nombres).includes(norm(String(t.por).split(' ')[0])) ? ' · registró ' + esc(String(t.por).split(' ')[0]) : '') +
          `</small></div></div>`,
      )
      .join('') +
    `</div>`
  );
}
/* jefes: sumar un módulo al total del proyecto */
async function agregarModulo() {
  if (!isJefe() || !estado.current) return;
  const r = await db.ref('taller/avance/' + estado.current).transaction(cur => {
    const c = cur || { hechos: 0 };
    const total = (c.total || 0) + 1;
    if (total > 500) return;
    const nx = { ...c, total, hechos: c.hechos || 0, updatedAt: Date.now(), updatedBy: quien() };
    if (nx.fin && nx.hechos < total) delete nx.fin;
    return nx;
  });
  if (r.committed) {
    const v = r.snapshot.val() || {};
    toast('Módulo agregado · ahora son ' + v.total);
  }
}
$('d-avance').addEventListener('click', e => {
  if (e.target.closest('#av-add')) {
    agregarModulo().catch(fail);
    return;
  }
  if (e.target.closest('#av-plus')) abrirQuien();
  else if (e.target.closest('#av-minus')) {
    if (confirm('¿Quitar un módulo de los hechos?')) cambiarHechos(-1).catch(fail);
  }
});
$('d-time').addEventListener('click', e => {
  if (e.target.closest('#t-eq-edit')) {
    estado.editEq = true;
    renderDetail();
    const i = $('t-eq2');
    if (i) {
      i.focus();
      i.select();
    }
    return;
  }
  if (e.target.closest('#t-eq-save')) {
    const d = parseInt($('t-eq2').value, 10);
    if (!(d >= 1 && d <= 365)) {
      toast('Escribe en cuántos días lo arma el equipo.');
      return;
    }
    db.ref('taller/avance/' + estado.current)
      .update({ diasEquipo: d, updatedAt: TS, updatedBy: quien() })
      .then(() => {
        estado.editEq = false;
        renderDetail();
        toast('Estimado del equipo: ' + plural(d, 'día', 'días'));
      })
      .catch(fail);
    return;
  }
  if (!e.target.closest('#t-start')) return;
  const d = parseInt($('t-eq').value, 10);
  if (!(d >= 1 && d <= 365)) {
    toast('Escribe en cuántos días lo arma el equipo.');
    return;
  }
  db.ref('taller/avance/' + estado.current)
    .update({ diasEquipo: d, inicio: TS, updatedAt: TS, updatedBy: quien() })
    .then(() => toast('Armado iniciado: el equipo estima ' + plural(d, 'día', 'días')))
    .catch(fail);
});
$('d-stage-sel').addEventListener('change', e => {
  if (!estado.current || !isJefe()) return;
  const status = parseInt(e.target.value, 10);
  const code = estado.current;
  db.ref('cachas-projects/' + code)
    .update({ status, updatedAt: new Date().toISOString() })
    .then(() => {
      toast('Etapa actualizada: ' + STAGES[status]);
      ofrecerAvisoCliente(code, status);
    })
    .catch(err => {
      fail(err);
      renderDetail();
    });
});
$('d-entregar').addEventListener('click', () => {
  const p = estado.projects[estado.current];
  if (!p || !isJefe()) return;
  const ent = stageOf(p) >= STAGES.length - 1;
  if (
    !confirm(
      ent
        ? '¿Reabrir "' + p.project + '"? Vuelve a la etapa "' + STAGES[STAGES.length - 2] + '".'
        : '¿Marcar "' + p.project + '" como entregado? Pasa a la lista de Entregados.',
    )
  )
    return;
  const status = ent ? STAGES.length - 2 : STAGES.length - 1,
    code = estado.current;
  db.ref('cachas-projects/' + code)
    .update({ status, updatedAt: new Date().toISOString() })
    .then(() => {
      toast(ent ? 'Proyecto reabierto' : '¡Proyecto entregado!');
      ofrecerAvisoCliente(code, status);
    })
    .catch(fail);
});
