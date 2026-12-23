/* Pantalla de la lista de precios. */
import * as Cotizar from '../cotizar/publico.js';
import { estado } from './estado.js';
import { deFactura, emp, permiso, porConfirmar, resumen } from './precios.js';
import { $, P, ui } from './base.js';

/* ─── lista de precios ─── */
export function vistaPrecios() {
  const { esc } = Cotizar,
    E = emp();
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
    `<div class="pz-aviso"><b>Costos.xlsx</b> Descárgala, cambia los valores en Excel y vuelve a cargarla, o escríbelos ` +
    `aquí abajo. Lo que cargues lo ven únicamente los jefes.<div class="pz-links"><button class="btn btn-sm" type="button"` +
    ` id="pz-bajar">Descargar Costos.xlsx</button> <label class="btn btn-ghost btn-sm pz-file">Cargar desde Excel<input` +
    ` type="file" id="pz-xlsx" accept=".xlsx"></label></div></div> ` +
    (P().PARTIDAS.some(p => deFactura(p[0]))
      ? `<div class="pz-aviso warn"><b>Tu lista no coincide con las facturas.</b> Hay precios distintos a los que de verdad se pagan ` +
        `(con descuento e IVA).<button class="btn btn-sm" type="button" id="pz-fact">Usar los de las facturas</button></div>`
      : '') +
    (permiso
      ? ''
      : '<div class="pz-aviso warn">Los precios quedaron en este equipo. Para compartirlos falta publicar las ' +
        'reglas nuevas de Firebase.</div>') +
    ` <form id="pz-fprecios">` +
    P()
      .CATS.map(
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
      )
      .join('') +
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
/* la lista como Excel, con el formato que la app vuelve a leer */
export function bajarPrecios() {
  const cat = Object.fromEntries(P().CATS),
    filas = [['Grupo', 'Producto servicio', 'Valor', 'Unidad', 'Nota']];
  P().PARTIDAS.forEach(([k, n, c, u]) =>
    filas.push([cat[c], n.trim(), estado.precios[k] ?? '', u, porConfirmar(k) ? 'Por confirmar. ' + porConfirmar(k) : '']),
  );
  const url = URL.createObjectURL(CHXlsx.libro([{ nombre: 'Base de datos precios', filas, anchos: [30, 46, 14, 12, 58] }])),
    a = document.createElement('a');
  a.href = url;
  a.download = 'Costos.xlsx';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
/* el resultado de cargar queda escrito en la pantalla, no solo en el aviso que se va */
export const decir = (t, mal) => {
  ui.aviso = { t, mal: !!mal };
  Cotizar.render();
  const x = $('pz-carga');
  if (x) x.scrollIntoView({ block: 'center' });
};
