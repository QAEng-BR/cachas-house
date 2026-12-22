/* Pantalla del presupuesto. */
import * as Cotizar from '../cotizar/publico.js';
import { P, ui } from './base.js';
import { porConfirmar } from './precios.js';
import { cfgDe, faltaBase, mesonesDe, metrosMeson, textoDe } from './calculo.js';
import { unidades } from './vista.js';

export function vPresu(c, r, ok) {
  const { esc, fmt } = Cotizar,
    cop = P().cop,
    cfg = cfgDe(c),
    s = c.presu || {},
    es = c.espacios;
  const num = (k, t, v, u) =>
    `<label>${t}<span class="cz-numl"><input class="cz-num" data-pcfg="${k}" inputmode="decimal" value="${v}"><span>` +
    `${u}</span></span></label>`;
  const nombreE = id => es.find(e => e.id === id).nombre;
  const ref = [...new Set(r.porEsp.flatMap(x => x.r.lineas.filter(l => porConfirmar(l.k)).map(l => l.nombre)))];
  const cant = n => String(Math.round(n * 100) / 100).replace('.', ',');
  return (
    (!ok
      ? `<div class="pz-aviso"><b>` +
        `Faltan precios para cotizar:</b> ${faltaBase().map(esc).join(', ')}. ` +
        `Cárgalos una vez desde Costos.xlsx o escríbelos en la lista, y los totales salen solos.<button` +
        ` class="btn btn-sm" type="button" data-ir="cotizar-precios">Cargar precios</button></div>`
      : '') +
    `<section class="pz-presu"><div class="h-sec"><h2>Presupuesto</h2><button class="cz-link" type="button"` +
    ` data-ir="cotizar-precios">Lista de precios</button></div> ` +
    (ok && r.faltan.length
      ? `<div class="pz-aviso warn"><b>Sin precio:</b> ${r.faltan.map(esc).join(', ')}. ` +
        `Cuentan en $0 hasta que los escribas en la lista de precios.</div>`
      : '') +
    (ok && ref.length
      ? `<div class="pz-aviso warn"><b>Por confirmar con el proveedor:</b> ${ref.map(esc).join(', ')}. ` +
        `Se está usando un precio de referencia de internet.</div>`
      : '') +
    ` ` +
    r.porEsp
      .map(({ id, r: x }) => {
        const e = es.find(q => q.id === id),
          t = textoDe(c, e, r.info[id]),
          ab = ui.detalle[id],
          tx = ui.textos[id];
        return (
          `<div class="pz-fila"><div class="pz-fh"><b>${esc(e.nombre)}</b><span class="pz-tot">${ok ? cop(x.final) : '—'}` +
          `</span></div> <p class="muted">` +
          `${cant(x.laminas)} láminas · ${fmt(Math.round(r.info[id].nMod))} módulos${x.led ? ` · ${cant(x.led)} m de LED` : ''} · ` +
          `costo ${ok ? cop(x.sub) : '—'}</p> <div class="cz-grid2"><label>Días de carpintero<span class="cz-numl"><input` +
          ` class="cz-num" data-pdia="carpintero" data-pe="${esc(id)}" inputmode="decimal"` +
          ` value="${String(x.dias.carpintero).replace('.', ',')}"><span>días</span></span></label> <label>` +
          `Días de ayudante<span class="cz-numl"><input class="cz-num" data-pdia="ayudante" data-pe="${esc(id)}"` +
          ` inputmode="decimal" value="${String(x.dias.ayudante).replace('.', ',')}"><span>días</span></span></label>` +
          `</div> <div class="pz-links"><button type="button" class="cz-link" data-pdet="${esc(id)}">` +
          `${ab ? 'Ocultar costos' : 'Ver costos'}</button><button type="button" class="cz-link" data-ptex="${esc(id)}">` +
          `${tx ? 'Ocultar textos' : 'Textos del PDF'}</button></div> ` +
          (ab
            ? `<div class="cz-desp"><table><thead><tr><th>Partida</th><th>Subtotal</th></tr></thead><tbody>` +
              P()
                .CATS.map(([k, n]) => {
                  const L = x.lineas.filter(l => l.cat === k);
                  return L.length
                    ? `<tr class="pz-cat"><td>${n}</td><td>${cop(L.reduce((a, l) => a + l.sub, 0))}</td></tr>` +
                        L.map(
                          l =>
                            `<tr class="${l.precio == null ? 'pz-falta' : ''}"><td>${esc(l.nombre)}<small>` +
                            `${cant(l.cant)} ${unidades(l)} × ${l.precio == null ? 'sin precio' : cop(l.precio)}</small></td><td>` +
                            `${cop(l.sub)}</td></tr>`,
                        ).join('')
                    : '';
                })
                .join('') +
              ` <tr class="pz-cat"><td>Costo</td><td>${cop(x.sub)}</td></tr><tr><td>Imprevistos ${cfg.imprev} %</td><td>` +
              `${cop(x.imp)}</td></tr><tr><td>Herramientas ${cfg.herr} %</td><td>${cop(x.her)}</td></tr><tr><td>` +
              `Ganancia ${cfg.util} % del precio</td><td>${cop(x.total - x.sub - x.imp - x.her)}</td></tr></tbody></table>` +
              `</div>`
            : '') +
          ` ` +
          (tx
            ? `<div class="pz-tex"><label>Descripción<textarea rows="2" maxlength="400" data-ptx="desc" data-pe="${esc(id)}">` +
              `${esc(t.desc)}</textarea></label><label>Qué lleva (una línea por punto)<textarea rows="5" maxlength="900"` +
              ` data-ptx="vinetas" data-pe="${esc(id)}">${esc(t.vinetas)}</textarea></label><label>Nota<textarea rows="2"` +
              ` maxlength="300" data-ptx="nota" data-pe="${esc(id)}">${esc(t.nota)}</textarea></label><button type="button"` +
              ` class="cz-link" data-ptauto="${esc(id)}">Volver al texto automático</button></div>`
            : '') +
          `</div>`
        );
      })
      .join('') +
    ` <div class="pz-cfg"><div class="cz-grid2">` +
    num('util', 'Ganancia', cfg.util, '%') +
    num('imprev', 'Imprevistos', cfg.imprev, '%') +
    num('herr', 'Herramientas', cfg.herr, '%') +
    num('descuento', 'Descuento al cliente', cfg.descuento, '%') +
    `</div> <label class="cz-sw"><input type="checkbox" data-pacarreo ${s.acarreo === false ? '' : 'checked'}><span>` +
    `Cobrar acarreo</span></label><label class="cz-sw"><input type="checkbox" data-pinox ${s.inox ? 'checked' : ''}><span>` +
    `Bisagras en acero inoxidable</span></label></div> ` +
    vMeson(c) +
    `<div class="pz-total"><span>` +
    `Total${cfg.descuento ? ` <s>${cop(r.precio)}</s>` : ''}</span><b>${ok ? cop(r.final) : '—'}</b><small>` +
    `Anticipo ${cfg.anticipo} %: ${ok ? cop(r.anticipo) : '—'} · válida ${cfg.validez} días</small></div></section>`
  );
}
/* mesón en piedra: opciones aparte del total */
function vMeson(c) {
  if (!(c.espacios || []).some(e => e.tipo === 'cocina')) return '';
  const m = metrosMeson(c),
    ops = mesonesDe(c),
    cop = P().cop;
  return (
    `<div class="pz-cfg pz-meson"><b>Mesón en piedra</b><p class="muted">Va en el PDF como opción aparte, no suma al total.</p>` +
    `<div class="cz-grid2"><label>Metros<span class="cz-numl"><input class="cz-num" data-pmeson inputmode="decimal"` +
    ` value="${String(m).replace('.', ',')}"><span>m</span></span></label></div>` +
    (!m
      ? '<p class="muted">En 0 no se ofrece.</p>'
      : ops.length
        ? `<ul>${ops.map(o => `<li>${o.nombre}: <b>${cop(o.total)}</b> <small>${cop(o.precio)} por metro</small></li>`).join('')}</ul>`
        : '<p class="muted">Escribe el precio por metro de cada piedra en la lista de precios.</p>') +
    `</div> `
  );
}
