/* Descargar el inventario en Excel. */
import { estado } from './estado.js';
import { $, POCAS, db, esc, fail, toast } from './nucleo.js';
import { CATS_INV, cantTxt, catDe, idDe, numId, otros, tablas, unidadDe } from './catalogo.js';
import { hora, hoyISO, plural, projName } from './formato.js';
import { closeSheets, openSheet } from './navegacion.js';
import { entregarArchivo, fechaCSV } from './csv.js';
import { colorDe } from './inventario.js';
import { TIPO } from './historial.js';

/* ─── DESCARGAR INVENTARIO EN EXCEL (todo el equipo) ───
   Primero una ventana con casillas en árbol: Todo › Madera › cada color, Herrajes › cada elemento, … e Historial.
   Cada categoría marcada sale en su propia hoja del Excel (taller/xlsx.js). */
let exSel = new Set(),
  exAbiertas = new Set();
function arbolExport() {
  const cats = [];
  const tb = tablas().filter(it => (it.cantidad || 0) > 0),
    colores = {};
  tb.forEach(it => {
    const k = colorDe(it);
    (colores[k] = colores[k] || []).push(it);
  });
  const hm = Object.entries(colores)
    .sort((a, b) => String(a[1][0].color).localeCompare(String(b[1][0].color)))
    .map(([k, arr]) => ({
      key: 'm:' + k,
      label: arr[0].color + (arr[0].marca ? ' · ' + arr[0].marca : ''),
      det: plural(
        arr.reduce((s2, it) => s2 + (it.cantidad || 0), 0),
        'tabla',
        'tablas',
      ),
      ids: arr.map(it => it.id),
    }));
  if (hm.length)
    cats.push({
      key: 'Madera',
      label: 'Madera',
      det: plural(
        tb.reduce((s2, it) => s2 + (it.cantidad || 0), 0),
        'tabla',
        'tablas',
      ),
      hijos: hm,
    });
  const porCat = {};
  otros().forEach(it => (porCat[catDe(it)] = porCat[catDe(it)] || []).push(it));
  Object.keys(porCat)
    .sort((a, b) => (CATS_INV.indexOf(a) + 1 || 99) - (CATS_INV.indexOf(b) + 1 || 99) || a.localeCompare(b))
    .forEach(c => {
      const arr = porCat[c].sort((a, b) => String(a.color).localeCompare(String(b.color)));
      cats.push({
        key: 'c:' + c,
        label: c,
        det: plural(arr.length, 'elemento', 'elementos'),
        hijos: arr.map(it => ({
          key: 'o:' + it.id,
          label: it.color + (it.marca ? ' · ' + it.marca : ''),
          det: cantTxt(it, it.cantidad || 0),
          ids: [it.id],
        })),
      });
    });
  cats.push({ key: 'hist', label: 'Historial de entradas y salidas', det: 'de lo que marques', hijos: [] });
  return cats;
}
const hojasDe = c => (c.hijos.length ? c.hijos.map(h => h.key) : [c.key]);
function renderExport() {
  const cats = arbolExport(),
    todas = cats.flatMap(hojasDe);
  const marcados = todas.filter(k => exSel.has(k)).length;
  $('ex-tree').innerHTML =
    `<label class="ex-row ex-todo"><input type="checkbox" data-todo> <span><b>Todo</b></span></label>` +
    cats
      .map(c => {
        const ks = hojasDe(c),
          n = ks.filter(k => exSel.has(k)).length,
          abierta = exAbiertas.has(c.key);
        return (
          `<div class="ex-cat ${abierta ? 'open' : ''}"> <div class="ex-row ex-cat-row"><input type="checkbox"` +
          ` data-cat="${esc(c.key)}" aria-label="${esc(c.label)}"> ` +
          (c.hijos.length
            ? `<button type="button" class="ex-tg" data-tg="${esc(c.key)}" aria-expanded="${abierta}"><b>${esc(c.label)}` +
              `</b> <small>${esc(c.det)}${n && n < ks.length ? ' · ' + n + ' de ' + ks.length : ''}</small><span` +
              ` class="cg-chev">›</span></button>`
            : `<span><b>${esc(c.label)}</b> <small>${esc(c.det)}</small></span>`) +
          `</div> ` +
          (c.hijos.length && abierta
            ? `<div class="ex-hijos">` +
              c.hijos
                .map(
                  h =>
                    `<label class="ex-row"><input type="checkbox" data-k="${esc(h.key)}" ${exSel.has(h.key) ? 'checked' : ''}> <span>` +
                    `${esc(h.label)} <small>${esc(h.det)}</small></span></label>`,
                )
                .join('') +
              `</div>`
            : '') +
          ` </div>`
        );
      })
      .join('');
  // estados de las casillas de grupo (marcada, sin marcar o a medias)
  const marcar = (el, ks) => {
    const n = ks.filter(k => exSel.has(k)).length;
    el.checked = n === ks.length && n > 0;
    el.indeterminate = n > 0 && n < ks.length;
  };
  marcar($('ex-tree').querySelector('[data-todo]'), todas);
  cats.forEach(c => marcar($('ex-tree').querySelector(`[data-cat="${CSS.escape(c.key)}"]`), hojasDe(c)));
  $('ex-go').disabled = !cats.some(c => c.key !== 'hist' && hojasDe(c).some(k => exSel.has(k)));
  $('ex-sub').textContent =
    marcados === todas.length
      ? 'Todo marcado. Cada categoría sale en su propia hoja de Excel.'
      : 'Cada categoría marcada sale en su propia hoja de Excel.';
}
function abrirExport() {
  exSel = new Set(arbolExport().flatMap(hojasDe)); // por defecto todo
  exAbiertas = new Set();
  renderExport();
  openSheet('s-export');
}
$('ex-tree').addEventListener('click', e => {
  const tg = e.target.closest('[data-tg]');
  if (tg) {
    e.preventDefault();
    exAbiertas.has(tg.dataset.tg) ? exAbiertas.delete(tg.dataset.tg) : exAbiertas.add(tg.dataset.tg);
    renderExport();
  }
});
$('ex-tree').addEventListener('change', e => {
  const cb = e.target;
  if (cb.type !== 'checkbox') return;
  const cats = arbolExport();
  const ks = cb.hasAttribute('data-todo')
    ? cats.flatMap(hojasDe)
    : cb.dataset.cat
      ? hojasDe(cats.find(c => c.key === cb.dataset.cat))
      : [cb.dataset.k];
  ks.forEach(k => (cb.checked ? exSel.add(k) : exSel.delete(k)));
  renderExport();
});
async function descargarInventario() {
  const cats = arbolExport(),
    hojas = [],
    ids = new Set();
  const cuanto = (it, f, p) => (!it.cantidad ? f : it.cantidad <= POCAS ? p : 'Disponible');
  for (const c of cats.filter(c => c.hijos.length)) {
    const elegidos = c.hijos.filter(h => exSel.has(h.key));
    if (!elegidos.length) continue;
    const lista = elegidos
      .flatMap(h => h.ids)
      .map(id => ({ id, ...estado.inventario[id] }))
      .filter(it => it.color);
    lista.forEach(it => ids.add(it.id));
    if (c.key === 'Madera') {
      lista.sort(
        (a, b) =>
          String(a.color).localeCompare(String(b.color)) ||
          String(a.marca || '').localeCompare(String(b.marca || '')) ||
          numId(a) - numId(b) ||
          (b.largo || 0) - (a.largo || 0) ||
          (b.ancho || 0) - (a.ancho || 0) ||
          (a.grosor || 0) - (b.grosor || 0),
      );
      hojas.push({
        nombre: 'Madera',
        anchos: [24, 14, 12, 11, 11, 12, 10, 12],
        filas: [
          ['Color', 'Marca', 'ID', 'Alto (mm)', 'Ancho (mm)', 'Grosor (mm)', 'Cantidad', 'Estado'],
          ...lista.map(it => [
            it.color,
            it.marca || '',
            idDe(it),
            it.largo || '',
            it.ancho || '',
            it.grosor || '',
            it.cantidad || 0,
            cuanto(it, 'Agotada', 'Pocas'),
          ]),
          ['TOTAL', '', '', '', '', '', lista.reduce((t, it) => t + (it.cantidad || 0), 0), ''],
        ],
      });
    } else {
      hojas.push({
        nombre: c.label,
        anchos: [34, 16, 10, 12, 12],
        filas: [
          ['Elemento', 'Marca', 'Cantidad', 'Unidad', 'Estado'],
          ...lista.map(it => [it.color, it.marca || '', it.cantidad || 0, unidadDe(it), cuanto(it, 'Agotado', 'Pocos')]),
        ],
      });
    }
  }
  if (!hojas.length) {
    toast('Marca al menos una categoría.');
    return;
  }
  if (exSel.has('hist')) {
    let lista = [];
    try {
      lista = Object.values((await db.ref('taller/movimientos').get()).val() || {});
    } catch (e) {
      lista = Object.values(estado.movs);
    }
    const todo = cats.flatMap(hojasDe).every(k => exSel.has(k));
    lista = lista.filter(m => todo || ids.has(m.itemId)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    hojas.push({
      nombre: 'Historial',
      anchos: [12, 10, 12, 44, 10, 10, 26, 18, 30],
      filas: [
        ['Fecha', 'Hora', 'Tipo', 'Elemento', 'Cantidad', 'Quedan', 'Proyecto', 'Quién', 'Nota'],
        ...lista.map(m => [
          fechaCSV(m.createdAt),
          m.createdAt ? hora(m.createdAt) : '',
          TIPO[m.tipo] || m.tipo || '',
          m.desc || '',
          m.delta || 0,
          m.cantidad || 0,
          m.proyecto ? projName(m.proyecto) : '',
          m.authorName || '',
          m.nota || '',
        ]),
      ],
    });
  }
  closeSheets();
  await entregarArchivo(CHXlsx.libro(hojas), 'cachas-taller_inventario_' + hoyISO() + '.xlsx', 'Inventario del taller');
}
$('ex-go').addEventListener('click', () => descargarInventario().catch(fail));
$('i-csv').addEventListener('click', abrirExport);
$('o-csv').addEventListener('click', abrirExport);
