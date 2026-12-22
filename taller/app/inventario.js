/* Tablas de melamina: lista, búsqueda por color y por medida. */
import { estado } from './estado.js';
import { $, POCAS, esc } from './nucleo.js';
import { idDe, medida, medidaTabla, numId, swatch, tablas } from './catalogo.js';
import { norm, plural } from './formato.js';
import { openMove } from './inventario-mover.js';
import { openItem } from './tabla.js';
import { renderOtros } from './otros.js';

/* ─── INVENTARIO (solo melamina RH) ─── */
$('i-search').addEventListener('input', renderInv);
let iModo = 'color';
$('i-modo').addEventListener('click', e => {
  const b = e.target.closest('[data-m]');
  if (!b) return;
  iModo = b.dataset.m;
  $('i-modo')
    .querySelectorAll('[data-m]')
    .forEach(x => x.classList.toggle('on', x === b));
  $('i-search').classList.toggle('hidden', iModo !== 'color');
  $('i-bmed').classList.toggle('hidden', iModo !== 'medida');
  renderInv();
  (iModo === 'medida' ? $('i-alto') : $('i-search')).focus();
});
['i-alto', 'i-ancho'].forEach(id => $(id).addEventListener('input', renderInv));
$('i-mcolor').addEventListener('change', renderInv);
/* lista agrupada por color: al tocar un color se despliegan todas sus tablas (medidas y cantidades) */
export const abiertos = new Set();
export const colorDe = it => norm(it.marca) + '|' + norm(it.color);
export function renderInv() {
  if (!estado.loaded.inventario) return;
  renderOtros();
  const todas = tablas(),
    all = todas.filter(it => (it.cantidad || 0) > 0); // una tabla en 0 no se muestra
  $('i-total').textContent = all.reduce((s, it) => s + (it.cantidad || 0), 0).toLocaleString('es-CO');
  $('i-refs').textContent = String(new Set(todas.map(colorDe)).size);
  $('i-low').textContent = String(all.filter(it => (it.cantidad || 0) <= POCAS).length);
  // colores para el filtro de "Por medida" (los que tienen tablas)
  const sel = $('i-mcolor').value,
    cols = {};
  all.forEach(it => {
    cols[colorDe(it)] = cols[colorDe(it)] || it;
  });
  $('i-mcolor').innerHTML =
    '<option value="">Todos los colores</option>' +
    Object.entries(cols)
      .sort((a, b) => String(a[1].color).localeCompare(String(b[1].color)))
      .map(([k, it]) => `<option value="${esc(k)}">${esc(it.color)}${it.marca ? ' · ' + esc(it.marca) : ''}</option>`)
      .join('');
  $('i-mcolor').value = cols[sel] ? sel : '';
  const porMedida = iModo === 'medida',
    colorSel = porMedida ? $('i-mcolor').value : '';
  const q = porMedida ? '' : norm($('i-search').value);
  const el = $('i-list');
  if (!todas.length) {
    el.innerHTML =
      '<div class="empty"><b>📦</b>El inventario está vacío.<br>Toca <b ' +
      'style="display:inline;font-size:inherit">+ Nueva tabla</b> para registrar las tablas del ' +
      'taller.</div>';
    return;
  }
  let bm = porMedida ? null : buscaMedida(q);
  if (porMedida) {
    const a = parseInt($('i-alto').value, 10) || 0,
      b = parseInt($('i-ancho').value, 10) || 0;
    if (a || b) bm = { a: a || b, b: a && b ? b : null, resto: '', key: colorSel };
    else if (!colorSel) {
      el.innerHTML =
        '<div class="empty"><b>📏</b>Escribe el alto y el ancho que necesitas.<br>Te muestro las tablas de la ' +
        'más cercana a la más lejana.</div>';
      return;
    }
  }
  if (bm) {
    el.innerHTML = cercanasHtml(all, bm);
    return;
  }
  const grupos = {};
  todas
    .filter(it => (!q || norm(it.color + ' ' + (it.marca || '') + ' ' + idDe(it)).includes(q)) && (!colorSel || colorDe(it) === colorSel))
    .forEach(it => (grupos[colorDe(it)] = grupos[colorDe(it)] || []).push(it));
  const lista = Object.entries(grupos).sort((a, b) => a[1][0].color.localeCompare(b[1][0].color));
  if (!lista.length) {
    el.innerHTML = '<div class="empty">Ningún color coincide.</div>';
    return;
  }
  const solo = (q || colorSel) && lista.length === 1; // si la búsqueda deja un solo color, se abre solo
  el.innerHTML =
    `<div class="group-h" style="margin-top:1rem"><span>Melamina RH · toca un color</span><span>` +
    lista.reduce((s, [, arr]) => s + arr.reduce((t, it) => t + (it.cantidad || 0), 0), 0) +
    ` tablas</span></div>` +
    lista
      .map(([key, arrTodas]) => {
        const f = arrTodas[0],
          arr = arrTodas.filter(it => (it.cantidad || 0) > 0),
          tot = arr.reduce((s, it) => s + (it.cantidad || 0), 0),
          open = solo || abiertos.has(key);
        arr.sort((a, b) => numId(a) - numId(b) || (b.largo || 0) - (a.largo || 0) || (b.ancho || 0) - (a.ancho || 0)); // por ID; sin ID al final
        return (
          `<div class="cgroup ${open ? 'open' : ''} ${!tot ? 'zero' : tot <= POCAS ? 'low' : ''}"> <button class="cg-head"` +
          ` type="button" data-color="${esc(key)}" aria-expanded="${open}"> <span class="sw"` +
          ` style="background:${swatch(f.color)}"></span> <span class="item-main"><span class="item-name">${esc(f.color)}` +
          `</span> <span class="item-dim">${f.marca ? esc(f.marca) + ' · ' : ''}` +
          (arr.length ? plural(arr.length, 'medida', 'medidas') : 'agotado') +
          `</span></span> <span class="cg-tot">${tot}<small>tablas</small></span><span class="cg-chev" aria-hidden="true">` +
          `›</span> </button> ` +
          (open
            ? `<div class="cg-body">` +
              arr
                .map(
                  it =>
                    ` <div class="item sub ${!it.cantidad ? 'zero' : it.cantidad <= POCAS ? 'low' : ''}"> <button class="item-main"` +
                    ` type="button" data-open="${esc(it.id)}"> <div class="item-name">` +
                    `${idDe(it) ? `<span class="tid">${esc(idDe(it))}</span> ` : ''}${esc(medida(it))}</div> </button> <div` +
                    ` class="stepper"> <button type="button" data-q="out" data-id="${esc(it.id)}" aria-label="Sacar">−</button> <span` +
                    ` class="qty">${it.cantidad || 0}</span> <button type="button" class="plus" data-q="in" data-id="${esc(it.id)}"` +
                    ` aria-label="Entrar">+</button> </div> </div>`,
                )
                .join('') +
              ` <button class="cg-add" type="button" data-addcolor="${esc(key)}">+ Otra medida de ${esc(f.color)}</button>` +
              `</div>`
            : '') +
          ` </div>`
        );
      })
      .join('');
}
/* ─── BUSCAR POR MEDIDA: "2222x345" (o 2222 × 345, 2222*345, "nogal 2222x345") o un solo número "2440" ───
   Muestra todas las tablas con cantidad, de la más cercana a la más lejana (se cuenta la tabla girada)
   y dice si alcanza para esa medida. El resto del texto filtra por color, marca o ID. */
export function buscaMedida(q) {
  const m = /(\d{2,5})\s*(?:x|×|\*|por)\s*(\d{2,5})/.exec(q);
  if (m) return { a: +m[1], b: +m[2], resto: q.replace(m[0], ' ').trim() };
  const u = /(?:^|\s)(\d{3,5})(?:\s*mm)?(?=\s|$)/.exec(q);
  if (u) return { a: +u[1], b: null, resto: q.replace(u[0], ' ').trim() };
  return null;
}
export function cercania(it, bm) {
  const L = it.largo || 0,
    W = it.ancho || 0;
  if (bm.b === null) {
    // un solo número: la medida (alto o ancho) más parecida
    const d = Math.min(Math.abs(L - bm.a), Math.abs(W - bm.a));
    return { d, alcanza: L >= bm.a || W >= bm.a };
  }
  const op = [
    [L, W],
    [W, L],
  ].map(([x, y]) => ({ x, y, d: Math.hypot(x - bm.a, y - bm.b), cabe: x >= bm.a && y >= bm.b }));
  const cabe = op.filter(o => o.cabe).sort((p, q2) => p.d - q2.d)[0];
  const mejor = op.sort((p, q2) => p.d - q2.d)[0];
  return { d: mejor.d, alcanza: !!cabe, sobra: cabe ? [cabe.x - bm.a, cabe.y - bm.b] : null };
}
function cercanasHtml(all, bm) {
  const lista = all
    .filter(
      it =>
        (!bm.resto || norm(it.color + ' ' + (it.marca || '') + ' ' + idDe(it)).includes(bm.resto)) && (!bm.key || colorDe(it) === bm.key),
    )
    .map(it => ({ it, c: cercania(it, bm) }))
    .sort((x, y) => x.c.d - y.c.d || (y.it.cantidad || 0) - (x.it.cantidad || 0));
  const titulo = bm.b === null ? bm.a + ' mm' : bm.a + ' × ' + bm.b + ' mm';
  if (!lista.length)
    return `<div class="empty">No hay tablas${bm.resto || bm.key ? ' de ese color' : ''} para buscar ${esc(titulo)}.</div>`;
  return (
    `<div class="group-h" style="margin-top:1rem"><span>Más cercanas a ${esc(titulo)}</span><span>` +
    `${plural(lista.length, 'tabla', 'tablas')}</span></div>` +
    lista
      .map(
        ({ it, c }) =>
          ` <div class="item sub cerca ${it.cantidad <= POCAS ? 'low' : ''}"> <span class="sw"` +
          ` style="background:${swatch(it.color)}"></span> <button class="item-main" type="button"` +
          ` data-open="${esc(it.id)}"> <div class="item-name">` +
          `${idDe(it) ? `<span class="tid">${esc(idDe(it))}</span> ` : ''}${esc(it.color)} · ${esc(medidaTabla(it))}` +
          `</div> <div class="item-dim ${c.alcanza ? 'fit' : 'nofit'}">` +
          (c.alcanza ? '✓ Alcanza' + (c.sobra ? ' · sobra ' + c.sobra[0] + ' × ' + c.sobra[1] + ' mm' : '') : '✕ No alcanza') +
          `${it.marca ? ' · ' + esc(it.marca) : ''}</div> </button> <div class="stepper"> <button type="button"` +
          ` data-q="out" data-id="${esc(it.id)}" aria-label="Sacar">−</button> <span class="qty">${it.cantidad || 0}` +
          `</span> <button type="button" class="plus" data-q="in" data-id="${esc(it.id)}" aria-label="Entrar">` +
          `+</button> </div> </div>`,
      )
      .join('')
  );
}
$('i-list').addEventListener('click', e => {
  const q = e.target.closest('[data-q]');
  if (q) {
    openMove(q.dataset.id, q.dataset.q);
    return;
  }
  const o = e.target.closest('[data-open]');
  if (o) {
    openMove(o.dataset.open, 'out');
    return;
  }
  const a = e.target.closest('[data-addcolor]');
  if (a) {
    const it = tablas().find(x => colorDe(x) === a.dataset.addcolor);
    if (it) openItem(null, { marca: it.marca, color: it.color });
    return;
  }
  const c = e.target.closest('[data-color]');
  if (c) {
    abiertos.has(c.dataset.color) ? abiertos.delete(c.dataset.color) : abiertos.add(c.dataset.color);
    renderInv();
  }
});
