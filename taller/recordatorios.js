/* Recordatorios de cotizaciones quietas (Cachas Taller, jefes): a los 5, 10, 15, 30 y 60 días sin cambios (y después cada 30)
   la app pregunta en Proyectos si se sigue esperando, si se le escribe al cliente o si se borra.
   Un cambio en el diseño o en los datos vuelve a empezar la cuenta (c.movido, lo pone cotizar/nube.js al guardar). «Seguir esperando» no cuenta como cambio:
   solo apunta c.rec = { base, n } para no volver a preguntar hasta el siguiente plazo, y queda igual en todos los equipos.
   API: CHRecordatorios.para(c, ahora) → { dias, n } o null · lista(cots, ahora) · html() · cuantos() */
import * as Cotizar from './cotizar/publico.js';

const PLAZOS = [5, 10, 15, 30, 60],
  DIA = 864e5;

let ctx = null,
  borrar = null;
const base = c => c.movido || c.actualizado || c.creado || 0;
function para(c, ahora = Date.now()) {
  if (!c || c.borrada || c.estado === 'aceptada' || c.estado === 'rechazada' || !base(c)) return null;
  const dias = Math.floor((ahora - base(c)) / DIA),
    n = dias >= 90 ? Math.floor(dias / 30) * 30 : PLAZOS.filter(p => p <= dias).pop();
  if (!n || (c.rec && c.rec.base === base(c) && c.rec.n >= n)) return null;
  return { dias, n };
}
const lista = (cots, ahora) =>
  cots
    .map(c => ({ c, r: para(c, ahora) }))
    .filter(x => x.r)
    .sort((a, b) => b.r.dias - a.r.dias);
const activos = () => (ctx && Cotizar.listo() ? lista(Cotizar.todas()) : []);
function visto(c) {
  const r = para(c);
  if (r) {
    c.rec = { base: base(c), n: r.n };
    Cotizar.guardar(c, { quieta: true });
  }
}
function mensaje(c) {
  const l = window.CHCompartir ? CHCompartir.link(c) : '',
    n = String(c.cliente || '')
      .trim()
      .split(/\s+/)[0];
  return (
    `Hola ${n}, te escribimos de ${CH.MARCA.nombre}. ` +
    `¿Pudiste revisar tu diseño?${l ? ' Aquí lo tienes en 3D: ' + l : ''}\n\nSi quieres cambiar algo o empezar, ` +
    `cuéntanos.`
  );
}
function html() {
  const L = activos();
  if (!L.length) return '';
  const { esc, waLink } = Cotizar;
  return (
    `<section class="recs" aria-label="Recordatorios"><h2>` +
    (L.length === 1 ? 'Una cotización sin cambios' : L.length + ' cotizaciones sin cambios') +
    `</h2>` +
    L.map(({ c, r }) => {
      const wa = waLink(c.telefono);
      return (
        `<div class="rec" data-rec="${esc(c.id)}"><button type="button" class="rec-n" data-rver><b>${esc(c.cliente)}</b>` +
        `<span>${r.dias} días sin cambios · ` +
        (c.estado === 'pendiente' ? 'cotización creada' : 'en medición') +
        `</span></button> ` +
        (borrar === c.id
          ? `<div class="cz-delc" role="alert"><span>Se borra en todos los equipos y no se puede deshacer.</span><div` +
            ` class="row-btns"><button class="btn btn-ghost btn-sm" type="button" data-rno>No</button><button` +
            ` class="btn btn-danger btn-sm" type="button" data-rsi>Sí, borrar</button></div></div>`
          : `<div class="rec-b"><button type="button" class="btn btn-ghost btn-sm" data-resperar>Seguir esperando</button>` +
            (wa
              ? `<a class="btn btn-ghost btn-sm" data-rwa href="${esc(wa + '?text=' + encodeURIComponent(mensaje(c)))}"` +
                ` target="_blank" rel="noopener">Escribirle</a>`
              : '') +
            `<button type="button" class="btn btn-ghost btn-sm rec-x" data-rborrar>Borrar</button></div>`) +
        `</div>`
      );
    }).join('') +
    `</section>`
  );
}
const repintar = () => {
  ctx.alCambiar();
  if (!ctx.hay('proyectos')) Cotizar.render();
};
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('.rec button, .rec a');
  if (!b) return;
  const c = Cotizar.cot(b.closest('.rec').dataset.rec);
  if (!c) return;
  const d = b.dataset;
  if (d.rver !== undefined) {
    location.hash = (c.estado === 'pendiente' ? 'c-' : 'q-') + c.id;
    return;
  }
  if (d.rwa !== undefined) {
    setTimeout(() => {
      visto(c);
      repintar();
    }, 50);
    return;
  } // deja abrir WhatsApp y no vuelve a preguntar hasta el siguiente plazo
  if (d.resperar !== undefined) {
    visto(c);
    repintar();
    ctx.toast('Te recordamos en el siguiente plazo');
    return;
  }
  if (d.rborrar !== undefined) borrar = c.id;
  else if (d.rno !== undefined) borrar = null;
  else if (d.rsi !== undefined) {
    borrar = null;
    Cotizar.borrar(c.id);
  }
  repintar();
});
window.CHRecordatorios = {
  iniciar: c => {
    ctx = c;
    borrar = null;
  },
  para,
  lista,
  html,
  cuantos: () => activos().length,
  PLAZOS,
};
