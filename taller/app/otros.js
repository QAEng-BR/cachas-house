/* Otros elementos del inventario: herrajes, cantos, tornillos… */
import { estado } from './estado.js';
import { $, POCAS, TS, db, esc, fail, quien, toast } from './nucleo.js';
import { CATS_INV, UNIDADES, cantTxt, catDe, otros, unidadDe } from './catalogo.js';
import { norm, plural } from './formato.js';
import { closeSheets, openSheet } from './navegacion.js';
import { logMove, moveQty, openMove } from './inventario-mover.js';

/* ─── OTROS ELEMENTOS DEL INVENTARIO (herrajes, cantos, tornillos…) ─── */
$('o-search').addEventListener('input', renderOtros);
export function renderOtros() {
  if (!estado.loaded.inventario) return;
  const all = otros(),
    q = norm($('o-search').value);
  $('o-total').textContent = String(all.length);
  $('o-cats').textContent = String(new Set(all.map(catDe)).size);
  $('o-low').textContent = String(all.filter(it => (it.cantidad || 0) <= POCAS).length);
  const el = $('o-list');
  if (!all.length) {
    el.innerHTML =
      '<div class="empty"><b>🔩</b>Aquí van herrajes, cantos, tornillos, pegantes y demás.<br>Toca <b ' +
      'style="display:inline;font-size:inherit">+ Nuevo elemento</b> para registrar el primero.</div>';
    return;
  }
  const vis = all.filter(it => !q || norm([it.color, it.marca, catDe(it)].join(' ')).includes(q));
  if (!vis.length) {
    el.innerHTML = '<div class="empty">Ningún elemento coincide.</div>';
    return;
  }
  const orden = c => CATS_INV.indexOf(c) + 1 || 99;
  const grupos = {};
  vis.forEach(it => (grupos[catDe(it)] = grupos[catDe(it)] || []).push(it));
  el.innerHTML = Object.keys(grupos)
    .sort((a, b) => orden(a) - orden(b) || a.localeCompare(b))
    .map(cat => {
      const arr = grupos[cat].sort((a, b) => String(a.color).localeCompare(String(b.color)));
      return (
        `<div class="group-h" style="margin-top:1rem"><span>${esc(cat)}</span><span>` +
        `${plural(arr.length, 'elemento', 'elementos')}</span></div>` +
        arr
          .map(
            it =>
              ` <div class="item otro ${!it.cantidad ? 'zero' : it.cantidad <= POCAS ? 'low' : ''}"> <button class="item-main"` +
              ` type="button" data-open="${esc(it.id)}"> <div class="item-name">${esc(it.color)}</div> <div class="item-dim">` +
              `${it.marca ? esc(it.marca) + ' · ' : ''}${esc(unidadDe(it))}</div> </button> <div class="stepper"> <button` +
              ` type="button" data-q="out" data-id="${esc(it.id)}" aria-label="Sacar">−</button> <span class="qty">` +
              `${it.cantidad || 0}</span> <button type="button" class="plus" data-q="in" data-id="${esc(it.id)}"` +
              ` aria-label="Entrar">+</button> </div> </div>`,
          )
          .join('')
      );
    })
    .join('');
}
$('o-list').addEventListener('click', e => {
  const q = e.target.closest('[data-q]');
  if (q) {
    openMove(q.dataset.id, q.dataset.q);
    return;
  }
  const o = e.target.closest('[data-open]');
  if (o) openMove(o.dataset.open, 'out');
});
let otId = null,
  otCat = 'Herrajes';
$('ot-unidad').innerHTML = Object.keys(UNIDADES)
  .map(u => `<option value="${u}">${u}</option>`)
  .join('');
$('ot-cat').innerHTML = CATS_INV.map(c => `<button type="button" class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join('');
const pickOtCat = c => {
  otCat = c;
  $('ot-cat')
    .querySelectorAll('[data-c]')
    .forEach(b => b.classList.toggle('on', b.dataset.c === c));
};
$('ot-cat').addEventListener('click', e => {
  const b = e.target.closest('[data-c]');
  if (b) pickOtCat(b.dataset.c);
});
export function openOtro(id) {
  const it = id ? estado.inventario[id] : null;
  $('ot-title').textContent = it ? 'Editar elemento' : 'Nuevo elemento';
  $('ot-sub').textContent = it
    ? 'Corrige los datos o la cantidad real (por ejemplo, después de contar).'
    : 'Herrajes, cantos, tornillos, pegantes… Si ya existe uno igual, se suma a ese.';
  $('ot-err').textContent = '';
  pickOtCat(it ? catDe(it) : 'Herrajes');
  $('ot-name').value = it ? it.color : '';
  $('ot-marca').value = it ? it.marca || '' : '';
  $('ot-unidad').value = it ? unidadDe(it) : 'unidades';
  $('ot-qty').value = it ? it.cantidad || 0 : 1;
  $('ot-qty').min = it ? 0 : 1;
  $('ot-note').value = '';
  $('ot-note-f').classList.toggle('hidden', !it);
  $('ot-del').classList.toggle('hidden', !it);
  $('ot-save').textContent = it ? 'Guardar cambios' : 'Agregar al inventario';
  openSheet('s-otro');
  otId = id || null;
}
$('o-add').addEventListener('click', () => openOtro(null));
const mismoOtro = (a, b) => norm(a.color) === norm(b.color) && norm(a.marca) === norm(b.marca) && norm(a.material) === norm(b.material);
$('ot-form').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('ot-name').value.trim().replace(/\s+/g, ' '),
    marca = $('ot-marca').value.trim().replace(/\s+/g, ' '),
    cantidad = parseInt($('ot-qty').value, 10);
  if (!name) {
    $('ot-err').textContent = 'Escribe el nombre del elemento.';
    return;
  }
  if (!(cantidad >= (otId ? 0 : 1) && cantidad <= 100000)) {
    $('ot-err').textContent = otId ? 'La cantidad no puede ser negativa.' : 'La cantidad debe ser 1 o más.';
    return;
  }
  const d = {
    material: (otCat + '|' + $('ot-unidad').value).slice(0, 40),
    marca: marca.slice(0, 30),
    color: name.slice(0, 60),
    tipo: 'estandar',
    largo: 1,
    ancho: 1,
    cantidad,
  };
  $('ot-save').disabled = true;
  try {
    if (!otId) {
      const dup = otros().find(x => mismoOtro(x, d));
      if (dup) {
        await moveQty(dup.id, d.cantidad, 'entrada', { nota: 'Agregado como elemento nuevo' });
        toast('Ya existía: se sumaron ' + cantTxt(d, d.cantidad) + ' a ' + dup.color);
      } else {
        const ref = db.ref('taller/inventario').push();
        await ref.set({ ...d, updatedAt: TS, updatedBy: quien() });
        await logMove(ref.key, d, d.cantidad, 'nuevo');
        toast('Elemento agregado al inventario');
      }
    } else {
      const old = estado.inventario[otId];
      if (!old) throw new Error('no-existe');
      const dup = otros().find(x => x.id !== otId && mismoOtro(x, d));
      if (dup) {
        $('ot-err').textContent = 'Ya existe otro elemento igual (' + dup.color + '). Cambia algún dato o ajusta ese.';
        return;
      }
      const { cantidad: cant, ...datos } = d;
      await db.ref('taller/inventario/' + otId).update({ ...datos, updatedAt: TS, updatedBy: quien() });
      const delta = cant - (old.cantidad || 0);
      if (delta) await moveQty(otId, delta, 'ajuste', { nota: $('ot-note').value.trim() || 'Corrección de cantidad' });
      toast('Cambios guardados');
    }
    closeSheets();
  } catch (err) {
    fail(err);
  } finally {
    $('ot-save').disabled = false;
  }
});
$('ot-del').addEventListener('click', async () => {
  const it = estado.inventario[otId];
  if (!it) return;
  if (!confirm('¿Eliminar "' + it.color + '" del inventario? Quedará registrado en el historial.')) return;
  try {
    await db.ref('taller/inventario/' + otId).remove();
    await logMove(otId, { ...it, cantidad: 0 }, -(it.cantidad || 0), 'borrado', { nota: 'Elemento eliminado' });
    closeSheets();
    toast('Elemento eliminado');
  } catch (err) {
    fail(err);
  }
});
