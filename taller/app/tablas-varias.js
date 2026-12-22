/* Agregar varias tablas del mismo color a la vez. */
import { estado } from './estado.js';
import { $, esc } from './nucleo.js';
import { codigoColor, formatoId, idDe, siguienteId } from './catalogo.js';
import { plural } from './formato.js';
import { colorForm, itId, tidAuto } from './tabla.js';

/* Varias tablas del mismo color en una pantalla: cada fila con su ID (consecutivo), alto, ancho y cantidad. */

const filaNueva = prev => ({ tid: '', auto: true, alto: prev ? prev.alto : '', ancho: prev ? prev.ancho : '', qty: '1' });
function idsFilas() {
  // IDs automáticos consecutivos que no choquen con el inventario ni con las otras filas
  const cod = codigoColor(colorForm());
  const usados = new Set(Object.values(estado.inventario).map(idDe).filter(Boolean));
  estado.filas.forEach(f => {
    if (!f.auto) {
      const x = formatoId(f.tid, colorForm());
      if (x) usados.add(x);
    }
  });
  estado.filas.forEach(f => {
    if (f.auto) {
      f.tid = cod ? siguienteId(cod, usados) : '';
      if (f.tid) usados.add(f.tid);
    }
  });
}
function renderFilas() {
  if (!estado.multi) return;
  idsFilas();
  $('it-filas').innerHTML = estado.filas
    .map(
      (f, i) =>
        ` <div class="fila" data-i="${i}"> <div class="fila-h"><b>Tabla ${i + 1}</b>` +
        (estado.filas.length > 1
          ? `<button type="button" class="fila-x" data-x="${i}" aria-label="Quitar tabla ${i + 1}">×</button>`
          : '') +
        `</div> <div class="fila-g"><div><small>ID (opcional)</small><input class="f-tid" data-k="tid"` +
        ` value="${esc(f.tid)}" maxlength="31" autocomplete="off" autocapitalize="characters"` +
        ` aria-label="ID de la tabla ${i + 1}"></div> <div><small>Cantidad</small><input data-k="qty" type="number"` +
        ` inputmode="numeric" min="1" value="${esc(f.qty)}" aria-label="Cantidad de la tabla ${i + 1}"></div></div> <div` +
        ` class="fila-g med"><input data-k="alto" type="number" inputmode="numeric" min="1" placeholder="Alto (mm)"` +
        ` value="${esc(f.alto)}" aria-label="Alto de la tabla ${i + 1}"> <span>×</span><input data-k="ancho"` +
        ` type="number" inputmode="numeric" min="1" placeholder="Ancho (mm)" value="${esc(f.ancho)}"` +
        ` aria-label="Ancho de la tabla ${i + 1}"></div> </div>`,
    )
    .join('');
}
export function verMulti() {
  $('it-filas-f').classList.toggle('hidden', !estado.multi);
  ['it-medidas', 'it-tid-f', 'it-qty-f'].forEach(id => $(id).classList.toggle('hidden', estado.multi));
  ['it-alto', 'it-ancho', 'it-qty', 'it-tid'].forEach(id => {
    $(id).disabled = estado.multi;
  }); // ocultos: no se validan
  $('it-grosor-l').textContent = estado.multi ? 'Grosor de todas (mm, opcional)' : 'Grosor (mm, opcional)';
  $('it-save').textContent = estado.multi
    ? 'Agregar ' + plural(estado.filas.length, 'tabla', 'tablas')
    : itId
      ? 'Guardar cambios'
      : 'Agregar al inventario';
  renderFilas();
}
$('it-multi').addEventListener('change', () => {
  estado.multi = $('it-multi').checked;
  if (estado.multi && !estado.filas.length) {
    const primera = filaNueva({ alto: $('it-alto').value, ancho: $('it-ancho').value });
    if (!tidAuto && $('it-tid').value.trim()) {
      primera.tid = $('it-tid').value.trim();
      primera.auto = false;
    }
    primera.qty = $('it-qty').value || '1';
    estado.filas = [primera, filaNueva(primera)];
  }
  verMulti();
});
$('it-fila-add').addEventListener('click', () => {
  estado.filas.push(filaNueva(estado.filas[estado.filas.length - 1]));
  verMulti();
  const ins = $('it-filas').querySelectorAll('[data-k=alto]');
  ins[ins.length - 1].focus();
});
$('it-filas').addEventListener('click', e => {
  const x = e.target.closest('[data-x]');
  if (x) {
    estado.filas.splice(+x.dataset.x, 1);
    verMulti();
  }
});
$('it-filas').addEventListener('input', e => {
  const inp = e.target.closest('[data-k]'),
    fila = e.target.closest('[data-i]');
  if (!inp || !fila) return;
  const f = estado.filas[+fila.dataset.i],
    k = inp.dataset.k;
  if (k === 'tid') {
    const v = inp.value.toUpperCase().replace(/[\s|]+/g, '');
    if (v !== inp.value) inp.value = v;
    f.tid = v;
    f.auto = false;
  } else f[k] = inp.value;
});
$('it-filas').addEventListener('focusin', e => {
  const inp = e.target.closest('[data-k=tid]'),
    fila = e.target.closest('[data-i]');
  if (inp && fila && estado.filas[+fila.dataset.i] && estado.filas[+fila.dataset.i].auto) setTimeout(() => inp.select(), 0);
});
// al cambiar un ID a mano, los automáticos de las demás filas se reacomodan EN SU LUGAR (sin redibujar: no se pierde lo que estás tocando)
export function refrescarIdsFilas() {
  if (!estado.multi) return;
  idsFilas();
  $('it-filas')
    .querySelectorAll('[data-i]')
    .forEach(el => {
      const f = estado.filas[+el.dataset.i],
        inp = el.querySelector('[data-k=tid]');
      if (f && f.auto && inp && inp.value !== f.tid) inp.value = f.tid;
    });
}
$('it-filas').addEventListener('change', e => {
  if (e.target.dataset.k === 'tid') refrescarIdsFilas();
});
