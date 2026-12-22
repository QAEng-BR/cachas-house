/* Entradas y salidas de una tabla o elemento. */
import { estado } from './estado.js';
import { $, TS, db, fail, quien, toast } from './nucleo.js';
import { cantTxt, catDe, descItem, esMadera, idDe, medida, nombre, tablas } from './catalogo.js';
import { closeSheets, openSheet } from './navegacion.js';
import { abiertos, colorDe } from './inventario.js';
import { openItem } from './tabla.js';
import { openOtro } from './otros.js';

/* sacar / entrar tablas */
let mvId = null,
  mvMode = 'out';
function setMode(mode) {
  mvMode = mode;
  document.querySelectorAll('#s-move [data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
  $('m-proj-f').classList.toggle('hidden', mode !== 'out');
  $('m-save').textContent = mode === 'out' ? 'Sacar del inventario' : 'Entrar al inventario';
}
export function openMove(id, mode) {
  const it = estado.inventario[id];
  if (!it) return;
  mvId = id;
  $('m-title').textContent = nombre(it);
  $('m-sub').textContent =
    (esMadera(it) ? [it.marca, medida(it), idDe(it) && 'ID ' + idDe(it)] : [catDe(it), it.marca]).filter(Boolean).join(' · ') +
    ' · hay ' +
    cantTxt(it, it.cantidad || 0);
  $('m-qty').value = 1;
  $('m-note').value = '';
  $('m-proj').value = '';
  setMode(mode);
  openSheet('s-move');
}
document.querySelectorAll('#s-move [data-m]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.m)));
const qtyVal = () => Math.max(1, parseInt($('m-qty').value, 10) || 1);
$('m-minus').addEventListener('click', () => {
  $('m-qty').value = Math.max(1, qtyVal() - 1);
});
$('m-plus').addEventListener('click', () => {
  $('m-qty').value = qtyVal() + 1;
});
$('m-edit').addEventListener('click', () => (esMadera(estado.inventario[mvId]) ? openItem(mvId) : openOtro(mvId)));
/* cambio de cantidad con transacción (dos personas a la vez no se pisan) + registro en el historial */
export async function moveQty(id, delta, tipo, extra) {
  const ref = db.ref('taller/inventario/' + id);
  let short = null,
    shortIt = null,
    antes = null,
    borrada = false;
  const r = await ref.transaction(cur => {
    if (cur === null) return cur;
    const now = (cur.cantidad || 0) + delta;
    if (now < 0) {
      short = cur.cantidad || 0;
      shortIt = cur;
      return;
    }
    antes = cur;
    borrada = false;
    if (now === 0 && esMadera(cur) && tablas().some(x => x.id !== id && colorDe(x) === colorDe(cur))) {
      borrada = true;
      return null;
    }
    return { ...cur, cantidad: now, updatedAt: Date.now(), updatedBy: quien() };
  });
  if (!r.committed) {
    if (short !== null) toast('Solo hay ' + cantTxt(shortIt, short) + '.');
    return false;
  }
  await logMove(
    id,
    r.snapshot.val() || { .../** @type {any} */ (antes), cantidad: 0 },
    delta,
    tipo,
    borrada ? { ...extra, nota: [extra && extra.nota, 'Se acabó: salió del inventario'].filter(Boolean).join(' · ') } : extra,
  );
  if (r.snapshot.val() && esMadera(antes) && !(r.snapshot.val().cantidad > 0)) abiertos.delete(colorDe(antes));
  return true;
}
export function logMove(id, it, delta, tipo, extra = {}) {
  return db.ref('taller/movimientos').push({
    itemId: id,
    tipo,
    delta,
    cantidad: it ? it.cantidad || 0 : 0,
    desc: it ? descItem(it).slice(0, 120) : '',
    nota: (extra.nota || '').slice(0, 300),
    proyecto: extra.proyecto || '',
    authorUid: estado.me.uid,
    authorName: quien(),
    createdAt: TS,
  });
}
$('m-save').addEventListener('click', async () => {
  const n = qtyVal(),
    out = mvMode === 'out';
  $('m-save').disabled = true;
  try {
    const ok = await moveQty(mvId, out ? -n : n, out ? 'salida' : 'entrada', {
      nota: $('m-note').value.trim(),
      proyecto: out ? $('m-proj').value : '',
    });
    if (ok) {
      const it = estado.inventario[mvId];
      closeSheets();
      toast((out ? 'Salieron ' : 'Entraron ') + cantTxt(it, n));
    }
  } catch (err) {
    fail(err);
  } finally {
    $('m-save').disabled = false;
  }
});
