/* Comentarios del proyecto, lo no leído y las notificaciones. */
import { estado } from './estado.js';
import { $, TS, db, fail, hay, quien, toast } from './nucleo.js';
import { delTaller, projName } from './formato.js';
import { renderDetail } from './detalle.js';

export const resueltoDe = (code, id) => {
  const x = (estado.marcas['ok_' + code] || {})[id];
  return x ? { por: x.updatedBy || x.name || '', at: x.updatedAt || 0 } : null;
};
export const cmtsOf = code => Object.entries(estado.comentarios[code] || {}).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
const crecer = () => {
  const t = $('d-cmt-input');
  t.style.height = '46px';
  t.style.height = Math.min(132, t.scrollHeight + 4) + 'px';
};
$('d-cmt-input').addEventListener('input', crecer);
$('d-cmt-form').addEventListener('submit', e => {
  e.preventDefault();
  const text = $('d-cmt-input').value.trim();
  if (!text || !estado.current) return;
  const code = estado.current;
  db.ref('taller/comentarios/' + code)
    .push({ text: text.slice(0, 1000), authorUid: estado.me.uid, authorName: quien(), createdAt: TS })
    .then(() => {
      $('d-cmt-input').value = '';
      crecer();
      ultimoComentario = { code, text };
      renderDetail();
      toast('Comentario publicado: el equipo lo verá en la app');
    })
    .catch(fail);
});
/* Ok: marcar un comentario como solucionado (o volverlo a pendiente) */
$('d-cmts').addEventListener('click', e => {
  const b = e.target.closest('[data-ok]');
  if (!b || !estado.current) return;
  const id = b.dataset.ok,
    c = (estado.comentarios[estado.current] || {})[id];
  if (!c) return;
  const ref = db.ref('taller/modulos/ok_' + estado.current + '/' + id);
  if (resueltoDe(estado.current, id)) {
    if (confirm('¿Marcar este comentario como pendiente otra vez?')) ref.remove().catch(fail);
    return;
  }
  ref
    .set({ name: quien().slice(0, 80), done: true, updatedBy: quien().slice(0, 60), updatedAt: TS })
    .then(() => toast('Comentario marcado como solucionado ✓'))
    .catch(fail);
});
$('d-cmt-wa').addEventListener('click', e => {
  if (e.target.closest('[data-wa-cmt]'))
    setTimeout(() => {
      ultimoComentario = null;
      renderDetail();
    }, 500);
});
/* ─── AVISOS DE COMENTARIOS ───
   · Contador de comentarios nuevos (de otras personas) en la pestaña Proyectos y en cada tarjeta.
     Lo leído se guarda en este celular.
   · Con la app abierta o en segundo plano: aviso dentro de la app y, si se dio permiso, notificación del celular.
   · Con la app cerrada no llegan avisos (eso requiere el plan de pago de Firebase); se ven al abrirla.
   · Después de comentar, botón para avisar al grupo por WhatsApp. */
let visto = null,
  ultimoComentario = null;
const lsKey = () => 'cachas-taller:visto:' + estado.me.uid;
export function cargarVisto() {
  try {
    visto = JSON.parse(localStorage.getItem(lsKey()) || 'null');
  } catch (e) {
    visto = null;
  }
  if (!visto || typeof visto !== 'object') {
    visto = { _desde: Date.now() };
    guardarVisto();
  }
}
function guardarVisto() {
  try {
    localStorage.setItem(lsKey(), JSON.stringify(visto));
  } catch (e) {
    /* sin almacenamiento */
  }
}
const desde = code => (visto && (visto[code] || visto._desde)) || Date.now();
export const nuevos = code =>
  !visto
    ? 0
    : Object.values(estado.comentarios[code] || {}).filter(c => c.authorUid !== estado.me.uid && (c.createdAt || 0) > desde(code)).length;
export function marcarVisto(code) {
  if (!visto || !estado.comentarios[code] || $('t-proyecto').classList.contains('hidden')) return;
  const ult = Math.max(0, ...Object.values(estado.comentarios[code] || {}).map(c => c.createdAt || 0));
  if (ult > desde(code)) {
    visto[code] = ult;
    guardarVisto();
    renderBadge();
  }
}
export function renderBadge() {
  const n = delTaller().reduce((s, [c]) => s + nuevos(c), 0) + (hay('cotizar') && window.CHRecordatorios ? CHRecordatorios.cuantos() : 0);
  const b = document.querySelector('[data-tab="proyectos"]');
  let dot = b.querySelector('.tab-badge');
  if (!dot) {
    dot = document.createElement('span');
    dot.className = 'tab-badge';
    b.appendChild(dot);
  }
  dot.textContent = !n ? '' : n > 9 ? '9+' : String(n);
  dot.hidden = !n;
}
export function avisarComentarios() {
  if (!estado.me) return;
  const nuevosAhora = [];
  Object.entries(estado.comentarios).forEach(([code, m]) =>
    Object.values(m || {}).forEach(c => {
      if (c.authorUid !== estado.me.uid && (c.createdAt || 0) > estado.avisadoHasta && estado.avance[code])
        nuevosAhora.push({ code, ...c });
    }),
  );
  if (!nuevosAhora.length) return;
  estado.avisadoHasta = Math.max(estado.avisadoHasta, ...nuevosAhora.map(c => c.createdAt || 0));
  const c = nuevosAhora.sort((a, b) => b.createdAt - a.createdAt)[0];
  const titulo = '💬 ' + String(c.authorName || 'Equipo').split(' ')[0] + ' · ' + projName(c.code);
  if (!(estado.current === c.code && document.visibilityState === 'visible')) toast(titulo + ': ' + c.text.slice(0, 80));
  if (
    document.visibilityState !== 'visible' &&
    'Notification' in window &&
    Notification.permission === 'granted' &&
    navigator.serviceWorker
  ) {
    navigator.serviceWorker.ready
      .then(reg =>
        reg.showNotification(titulo, {
          body: c.text.slice(0, 140),
          tag: 'cmt-' + c.code,
          icon: 'img/icon-192.png',
          badge: 'img/icon-192.png',
          data: { url: './#p-' + c.code },
        }),
      )
      .catch(() => {});
  }
}
export const waJefe = (c, tel) =>
  'https://wa.me/' +
  tel +
  '?text=' +
  encodeURIComponent(
    '💬 Nuevo comentario en *' +
      projName(c.code) +
      '*\nDe: ' +
      quien() +
      '\n\n' +
      c.text +
      '\n\nVer en la app: ' +
      CH.SITE_URL +
      '/taller/#p-' +
      c.code,
  );
export const waEquipo = c =>
  'https://wa.me/?text=' +
  encodeURIComponent(
    '💬 ' +
      projName(c.code) +
      '\n' +
      String(quien()).split(' ')[0] +
      ': ' +
      c.text +
      '\n\nVer en la app: ' +
      CH.SITE_URL +
      '/taller/#p-' +
      c.code,
  );
export function renderAvisosCard() {
  const recs = hay('cotizar') && window.CHRecordatorios ? CHRecordatorios.html() : '';
  if ($('p-recs').innerHTML !== recs) $('p-recs').innerHTML = recs;
  const el = $('p-avisos');
  if (!el) return;
  const puede = 'Notification' in window && 'serviceWorker' in navigator && Notification.permission === 'default';
  el.innerHTML = puede
    ? '<button class="avisos" type="button" id="avisos-on">🔔 Activar avisos de comentarios en este celular</button>'
    : '';
}
$('p-avisos').addEventListener('click', async e => {
  if (!e.target.closest('#avisos-on')) return;
  try {
    const r = await Notification.requestPermission();
    toast(r === 'granted' ? 'Listo: te avisaremos de comentarios nuevos.' : 'No se activaron los avisos.');
  } catch (err) {
    /* no soportado */
  }
  renderAvisosCard();
});
export { ultimoComentario };
