/* Pasar un sobrante del proyecto al inventario. */
import { estado } from './estado.js';
import { $, TS, db, fail, quien, toast } from './nucleo.js';
import { MATERIAL, codigoColor, descItem, formatoId, idDe, siguienteId, tablas } from './catalogo.js';
import { plural, projName } from './formato.js';
import { closeSheets, openSheet } from './navegacion.js';
import { sameItem } from './tabla.js';
import { logMat, medMat } from './materiales.js';

/* pasar madera del proyecto a sobrantes: cada tabla con su ID consecutivo (o sin ID, todas juntas) */
let asob = null;
export function abrirASob(code, x) {
  if (!x) return;
  const disp = Math.max(0, (x.recibido || 0) - (x.aSobrantes || 0));
  asob = { code, x, disp, tidAuto: true };
  $('as-sub').textContent =
    x.nombre + ' · ' + medMat(x) + ' mm · hay ' + disp + ' en el proyecto. Pasan al inventario de sobrantes del taller.';
  $('as-qty').value = 1;
  $('as-qty').max = disp;
  $('as-nota').value = '';
  $('as-err').textContent = '';
  asobId();
  openSheet('s-asob');
}
function asobId() {
  if (!asob) return;
  const cod = codigoColor(asob.x.color || ''),
    n = parseInt($('as-qty').value, 10) || 1;
  if (asob.tidAuto) $('as-tid').value = cod ? siguienteId(cod) : '';
  const f = $('as-tid').value.trim() ? formatoId($('as-tid').value, asob.x.color || '') : '';
  $('as-tid-hint').textContent = !$('as-tid').value.trim()
    ? 'Sin ID: entran juntas como una sola línea.'
    : !f
      ? 'Escribe el número (ej. 02).'
      : n > 1
        ? 'Cada tabla con su ID: ' + f + ' y las siguientes libres.'
        : 'Quedará: ' + f;
}
$('as-minus').addEventListener('click', () => {
  $('as-qty').value = Math.max(1, (parseInt($('as-qty').value, 10) || 1) - 1);
  asobId();
});
$('as-plus').addEventListener('click', () => {
  $('as-qty').value = Math.min(asob ? asob.disp : 1, (parseInt($('as-qty').value, 10) || 1) + 1);
  asobId();
});
$('as-qty').addEventListener('input', asobId);
$('as-tid').addEventListener('input', () => {
  const t = $('as-tid'),
    v = t.value.toUpperCase().replace(/[\s|]+/g, '');
  if (v !== t.value) t.value = v;
  if (asob) asob.tidAuto = false;
  asobId();
});
$('as-save').addEventListener('click', async () => {
  if (!asob) return;
  const { code, x, disp } = asob,
    n = parseInt($('as-qty').value, 10) || 0,
    nota = $('as-nota').value.trim();
  if (!(n >= 1 && n <= disp)) {
    $('as-err').textContent = 'La cantidad va de 1 a ' + disp + '.';
    return;
  }
  const tTxt = $('as-tid').value.trim(),
    primero = tTxt ? formatoId(tTxt, x.color || '') : '';
  if (tTxt && !primero) {
    $('as-err').textContent = 'El ID lleva el número de la tabla (ej. 02).';
    return;
  }
  const usados = new Set(Object.values(estado.inventario).map(idDe).filter(Boolean));
  if (primero && usados.has(primero)) {
    $('as-err').textContent = 'El ID ' + primero + ' ya lo tiene otra tabla.';
    return;
  }
  const cod = codigoColor(x.color || ''),
    ids = [];
  if (primero) {
    ids.push(primero);
    usados.add(primero);
    for (let i = 1; i < n; i++) {
      const k = siguienteId(cod, usados);
      ids.push(k);
      usados.add(k);
    }
  }
  const base = {
    material: MATERIAL,
    marca: (x.marca || '').slice(0, 30),
    color: (x.color || x.nombre).slice(0, 60),
    tipo: 'rh',
    largo: x.largo,
    ancho: x.ancho,
  };
  if (x.grosor) base.grosor = x.grosor;
  const lotes = ids.length ? ids.map(id => ({ ...base, material: MATERIAL + '|' + id, cantidad: 1 })) : [{ ...base, cantidad: n }];
  $('as-save').disabled = true;
  try {
    for (const d of lotes) {
      const dup = tablas().find(t2 => sameItem(t2, d));
      let id, it;
      if (dup) {
        const r = await db
          .ref('taller/inventario/' + dup.id)
          .transaction(cur =>
            cur ? { ...cur, cantidad: (cur.cantidad || 0) + d.cantidad, updatedAt: Date.now(), updatedBy: quien() } : cur,
          );
        id = dup.id;
        it = r.snapshot.val();
      } else {
        const ref = db.ref('taller/inventario').push();
        id = ref.key;
        it = d;
        await ref.set({ ...d, updatedAt: TS, updatedBy: quien() });
      }
      await db.ref('taller/movimientos').push({
        itemId: id,
        tipo: 'traslado',
        delta: d.cantidad,
        cantidad: it ? it.cantidad || 0 : d.cantidad,
        desc: descItem(d).slice(0, 120),
        nota: nota.slice(0, 300),
        proyecto: code,
        origen: ('Proyecto ' + projName(code)).slice(0, 60),
        destino: 'Sobrantes del taller',
        authorUid: estado.me.uid,
        authorName: quien(),
        createdAt: TS,
      });
    }
    await db
      .ref('taller/materiales/' + code + '/items/' + x.id)
      .update({ aSobrantes: (x.aSobrantes || 0) + n, por: quien().slice(0, 60), at: TS });
    await logMat(code, 'pasó ' + n + ' ' + x.nombre + ' ' + medMat(x) + ' a sobrantes' + (ids.length ? ' (' + ids.join(', ') + ')' : ''));
    asob = null;
    closeSheets();
    toast(plural(n, 'tabla pasada', 'tablas pasadas') + ' a sobrantes' + (ids.length ? ': ' + ids.join(', ') : ''));
  } catch (err) {
    fail(err);
  } finally {
    $('as-save').disabled = false;
  }
});
