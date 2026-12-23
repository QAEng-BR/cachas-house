/* Pantalla de la lista de precios. */
import * as Cotizar from '../cotizar/publico.js';
import { estado } from './estado.js';
import { deFactura, emp, permiso, porConfirmar, resumen } from './precios.js';
import { $, P, ui } from './base.js';
import { PRIVADAS } from './precios-base.js';
import { costosMd } from './costos-md.js';

/* ─── lista de precios ─── */
export function vistaPrecios() {
  const { esc } = Cotizar,
    E = emp(),
    falta = !CH.taller && PRIVADAS.slice(0, 4).some(k => estado.precios[k] == null),
    CATS = falta ? [...P().CATS].sort((a, b) => +(b[0] === 'trabajadores') - +(a[0] === 'trabajadores')) : P().CATS; // lo que falta, de primero
  const c = (k, t, area) =>
    `<label>${t}` +
    (area
      ? `<textarea rows="${area}" maxlength="900" data-pemp="${k}">${esc(E[k])}</textarea>`
      : `<input data-pemp="${k}" maxlength="120" value="${esc(E[k])}">`) +
    `</label>`;
  return (
    `<div class="pz"><div class="cz-ehead"><button class="cz-back" type="button" id="pz-volver">← Volver</button>` +
    `</div> <div class="h-sec"><h2>Lista de precios</h2></div><p class="muted" id="pz-lista" role="status">${esc(resumen())}</p> ` +
    (ui.aviso ? `<p class="pz-aviso ${ui.aviso.mal ? 'warn pz-mal' : ''}" id="pz-carga" role="alert">${esc(ui.aviso.t)}</p> ` : '') +
    `<div class="pz-aviso">Los precios de proveedor ya vienen en la app. Cámbialos aquí abajo cuando suban; lo que escribas lo ven ` +
    `únicamente los jefes.<div class="pz-links"><button class="btn btn-ghost btn-sm" type="button" id="pz-bajar">Descargar costos.md` +
    `</button></div></div> ` +
    (falta
      ? `<div class="pz-aviso warn"><b>Falta la mano de obra.</b> Escríbela una sola vez: queda guardada para todos los jefes.</div>`
      : '') +
    (P().PARTIDAS.some(p => deFactura(p[0]))
      ? `<div class="pz-aviso warn"><b>Hay precios cambiados a mano</b> que no coinciden con la última factura.` +
        `<button class="btn btn-sm" type="button" id="pz-fact">Usar los de las facturas</button></div>`
      : '') +
    (permiso
      ? ''
      : '<div class="pz-aviso warn">Los precios quedaron en este equipo. Para compartirlos falta publicar las ' +
        'reglas nuevas de Firebase.</div>') +
    ` <form id="pz-fprecios">` +
    CATS.map(
      ([k, n]) =>
        `<h3 class="cz-h3">${n}</h3><div class="pz-precios">` +
        P()
          .PARTIDAS.filter(p => p[2] === k)
          .map(
            p =>
              `<label class="${estado.precios[p[0]] == null ? 'pz-falta' : ''}"><span>${esc(p[1].trim())} <small>por ${p[3]}` +
              (deFactura(p[0]) ? ` · en la última factura: ${P().cop(deFactura(p[0]))}` : '') +
              (porConfirmar(p[0]) ? ` · por confirmar (${esc(porConfirmar(p[0]))})` : '') +
              `</small></span><input class="cz-num" inputmode="numeric" data-pprecio="${p[0]}" value="` +
              (estado.precios[p[0]] == null ? '' : estado.precios[p[0]].toLocaleString('es-CO')) +
              `" placeholder="sin precio" aria-label="${esc(p[1])}"></label>`,
          )
          .join('') +
        `</div>`,
    ).join('') +
    ` <h3 class="cz-h3">Datos de la empresa para el PDF</h3><div class="pz-emp">` +
    c('direccion', 'Dirección') +
    c('telefono', 'Teléfono') +
    c('email', 'Correo') +
    c('web', 'Página web') +
    c('observaciones', 'Observaciones (una línea por punto)', 5) +
    c('nota', 'Nota de las imágenes', 3) +
    c('lema', 'Frase final') +
    `</div> <button class="btn" type="submit">Guardar precios</button></form></div>`
  );
}
export const aNum = t => {
  const s = String(t).trim().replace(/[$\s]/g, '');
  if (!s) return null;
  const n = Number(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.'));
  return n >= 0 && isFinite(n) ? n : NaN;
};
/* la lista como archivo de texto, para guardarla o pasársela a Claude cuando cambie algo */
export function bajarPrecios() {
  const url = URL.createObjectURL(new Blob([costosMd()], { type: 'text/markdown;charset=utf-8' })),
    a = document.createElement('a');
  a.href = url;
  a.download = 'costos.md';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
/* el resultado de guardar queda escrito en la pantalla, no solo en el aviso que se va */
export const decir = (t, mal) => {
  ui.aviso = { t, mal: !!mal };
  Cotizar.render();
  const x = $('pz-carga');
  if (x) x.scrollIntoView({ block: 'center' });
};
