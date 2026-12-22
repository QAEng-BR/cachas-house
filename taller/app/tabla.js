/* Hoja para agregar o editar una tabla. */
import { estado } from './estado.js';
import { $, TS, db, esc, fail, quien, toast } from './nucleo.js';
import { CATALOGO, MATERIAL, codigoColor, formatoId, idDe, medida, medidaTabla, nombre, siguienteId, tablas } from './catalogo.js';
import { norm } from './formato.js';
import { closeSheets, openSheet } from './navegacion.js';
import { logMove, moveQty } from './inventario-mover.js';
import { refrescarIdsFilas, verMulti } from './tablas-varias.js';
import { guardarNueva, guardarVarias } from './tablas-guardar.js';

/* nueva / editar tabla: color, alto y ancho */
export let itId = null;
const colorKey = (marca, color) => (marca || 'otro') + '|' + color;
/* lista de colores filtrada por lo que se escriba en el buscador (color o marca) */
function llenarColores(q) {
  const t = norm(q || '');
  /** @type {[string, string[]][]} */
  const marcas = Object.entries(CATALOGO);
  const grupos = marcas
    .map(([marca, cs]) => /** @type {[string, string[]]} */ ([marca, cs.filter(c => !t || norm(c).includes(t) || norm(marca).includes(t))]))
    .filter(([, cs]) => cs.length);
  $('it-color').innerHTML =
    (t ? (grupos.length ? '' : '<option value="">Ningún color coincide</option>') : '<option value="">Elige un color…</option>') +
    grupos
      .map(
        ([marca, cs]) =>
          `<optgroup label="${esc(marca)}">` +
          cs.map(c => `<option value="${esc(colorKey(marca, c))}">${esc(c)}</option>`).join('') +
          `</optgroup>`,
      )
      .join('') +
    '<option value="otro">Otro color…</option>';
  return grupos;
}
llenarColores('');
/* ID sugerido para la tabla: número + iniciales del color, p. ej. 01FE = tabla 01 de Fresno Europeo (el siguiente libre) */
export const colorForm = () => {
  const cv = $('it-color').value;
  return cv === 'otro' ? $('it-color-other').value.trim() : cv ? cv.split('|')[1] : '';
};
export let tidAuto = false; // true: el ID lo pone la app (siguiente libre); al escribir en el campo pasa a ser del usuario
function sugerirId() {
  const cod = codigoColor(colorForm());
  if (!cod) {
    $('it-tid').placeholder = 'Ej. 01FE';
    if (tidAuto) $('it-tid').value = '';
    verIdHint();
    refrescarIdsFilas();
    return '';
  }
  const sug = siguienteId(cod);
  $('it-tid').placeholder = 'Ej. ' + sug;
  if (tidAuto) $('it-tid').value = sug;
  verIdHint();
  refrescarIdsFilas();
  return sug;
}
/* debajo del campo: cómo va a quedar el ID (02 → 02TA, 02TAUPE → 02TA) */
function verIdHint() {
  const v = $('it-tid').value.trim(),
    cod = codigoColor(colorForm()),
    f = formatoId(v, colorForm());
  $('it-tid-hint').textContent = !v
    ? cod
      ? 'Sin ID. Escribe solo el número: las letras ' + cod + ' del color se ponen solas.'
      : 'Elige el color primero.'
    : f
      ? tidAuto && f === v
        ? 'Siguiente libre: ' + f + ' (puedes cambiarlo o borrarlo)'
        : 'Quedará: ' + f
      : !cod
        ? 'Elige el color primero.'
        : 'Escribe el número de la tabla (ej. 02).';
  $('it-tid-hint').classList.toggle('ok', !!(v && f));
}
const verOtro = () => {
  $('it-color-other').classList.toggle('hidden', $('it-color').value !== 'otro');
  sugerirId();
};
$('it-color').addEventListener('change', verOtro);
$('it-color-other').addEventListener('input', sugerirId);
$('it-tid').addEventListener('input', () => {
  // en mayúsculas y sin espacios, como 01FE
  const t = $('it-tid'),
    v = t.value.toUpperCase().replace(/[\s|]+/g, '');
  if (v !== t.value) t.value = v;
  tidAuto = false;
  verIdHint();
});
// un ID puesto por la app se selecciona al tocarlo: lo que escribas lo reemplaza
let tidRecien = false; // al tocar el campo, el clic no debe quitar la selección del ID automático
$('it-tid').addEventListener('focus', () => {
  if (tidAuto) {
    tidRecien = true;
    $('it-tid').select();
    setTimeout(() => {
      if (tidAuto) $('it-tid').select();
    }, 0);
  }
});
$('it-tid').addEventListener('mouseup', e => {
  if (tidRecien && tidAuto) {
    e.preventDefault();
    $('it-tid').select();
  }
  tidRecien = false;
});
$('it-color-q').addEventListener('input', () => {
  const q = $('it-color-q').value.trim(),
    grupos = llenarColores(q);
  if (!q) $('it-color').value = '';
  else if (grupos.length)
    $('it-color').value = colorKey(grupos[0][0], grupos[0][1][0]); // elige la primera coincidencia
  else {
    $('it-color').value = 'otro';
    $('it-color-other').value = q;
  } // no está en el catálogo: color propio
  verOtro();
});
export function openItem(id, preset) {
  const it = id ? estado.inventario[id] : null;
  $('it-title').textContent = it ? 'Editar tabla' : 'Nueva tabla';
  $('it-sub').textContent = it
    ? 'Corrige los datos o la cantidad real (por ejemplo, después de contar).'
    : 'Melamina RH. Si ya existe una igual (color y medidas), se suma a esa.';
  $('it-err').textContent = '';
  const src = it || preset;
  const enCatalogo = src && src.marca && (CATALOGO[src.marca] || []).includes(src.color);
  $('it-color-q').value = '';
  llenarColores('');
  $('it-color').value = !src ? '' : enCatalogo ? colorKey(src.marca, src.color) : 'otro';
  $('it-color-other').value = src && !enCatalogo ? src.color : '';
  $('it-color-other').classList.toggle('hidden', $('it-color').value !== 'otro');
  $('it-alto').value = it ? it.largo : '';
  $('it-ancho').value = it ? it.ancho : '';
  $('it-grosor').value = it && it.grosor ? it.grosor : '';
  $('it-tid').value = it ? idDe(it) : '';
  tidAuto = !it; // tabla nueva: el ID siguiente ya queda puesto
  estado.multi = false;
  $('it-multi').checked = false;
  estado.filas = [];
  verMulti();
  $('it-multi-f').classList.toggle('hidden', !!it);
  sugerirId();
  $('it-qty').value = it ? it.cantidad || 0 : 1;
  $('it-qty').min = it ? 0 : 1;
  $('it-note').value = '';
  $('it-note-f').classList.toggle('hidden', !it);
  $('it-del').classList.toggle('hidden', !it);
  openSheet('s-item');
  itId = id || null;
  $('it-save').textContent = it ? 'Guardar cambios' : 'Agregar al inventario';
}
$('i-add').addEventListener('click', () => openItem(null));
function readItemForm() {
  const cv = $('it-color').value;
  let marca = '',
    color = '';
  if (cv === 'otro') color = $('it-color-other').value.trim().replace(/\s+/g, ' ');
  else if (cv) [marca, color] = cv.split('|');
  const largo = parseInt($('it-alto').value, 10),
    ancho = parseInt($('it-ancho').value, 10);
  const cantidad = parseInt($('it-qty').value, 10);
  const tidTxt = $('it-tid').value.trim(),
    tid = tidTxt ? formatoId(tidTxt, color) : '';
  const gTxt = $('it-grosor').value.trim(),
    grosor = gTxt ? Math.round(parseFloat(gTxt.replace(',', '.')) * 10) / 10 : null;
  if (!color) return cv === 'otro' ? 'Escribe el color.' : 'Elige el color.';
  if (!(largo > 0 && largo <= 10000)) return 'Revisa el alto (en milímetros).';
  if (!(ancho > 0 && ancho <= 10000)) return 'Revisa el ancho (en milímetros).';
  if (gTxt && !(grosor >= 0.1 && grosor <= 200)) return 'Revisa el grosor (en milímetros, ej. 15).';
  if (!(cantidad >= (itId ? 0 : 1) && cantidad <= 100000))
    return itId ? 'La cantidad no puede ser negativa.' : 'La cantidad debe ser 1 o más.';
  if (tidTxt && !tid) return 'El ID lleva el número de la tabla (ej. 02); las letras del color se ponen solas.';
  return {
    material: tid ? MATERIAL + '|' + tid : MATERIAL,
    marca: marca.slice(0, 30),
    color: color.slice(0, 60),
    tipo: 'rh',
    largo,
    ancho,
    grosor,
    cantidad,
  };
}
export const sameItem = (a, b) =>
  norm(a.color) === norm(b.color) &&
  norm(a.marca) === norm(b.marca) &&
  a.largo === b.largo &&
  a.ancho === b.ancho &&
  (a.grosor || null) === (b.grosor || null) &&
  norm(idDe(a)) === norm(idDe(b));
$('it-form').addEventListener('submit', async e => {
  e.preventDefault();
  $('it-err').textContent = '';
  if (estado.multi && !itId) {
    $('it-save').disabled = true;
    try {
      const err = await guardarVarias();
      if (err) $('it-err').textContent = err;
      else closeSheets();
    } catch (err) {
      fail(err);
    } finally {
      $('it-save').disabled = false;
    }
    return;
  }
  const d = readItemForm();
  if (typeof d === 'string') {
    $('it-err').textContent = d;
    return;
  }
  $('it-save').disabled = true;
  try {
    const ocupado = tid => tid && tablas().find(x => x.id !== itId && idDe(x) === tid && !sameItem(x, d));
    const yaTiene = ocupado(idDe(d));
    if (yaTiene) {
      $('it-err').textContent =
        'El ID ' +
        idDe(d) +
        ' ya lo tiene otra tabla: ' +
        yaTiene.color +
        ' · ' +
        medidaTabla(yaTiene) +
        '. Usa otro número (ej. ' +
        siguienteId(codigoColor(d.color)) +
        ').';
      return;
    }
    if (!itId) {
      const sumada = await guardarNueva(d);
      toast(sumada ? 'Ya existía: se sumaron ' + d.cantidad + ' a ' + sumada.color : 'Tabla agregada al inventario');
    } else {
      const old = estado.inventario[itId];
      if (!old) throw new Error('no-existe');
      const dup = tablas().find(x => x.id !== itId && sameItem(x, d));
      if (dup) {
        $('it-err').textContent = 'Ya existe otra tabla igual (' + dup.color + '). Cambia algún dato o ajusta esa.';
        return;
      }
      const { cantidad, ...datos } = d;
      await db.ref('taller/inventario/' + itId).update({ ...datos, grosor: datos.grosor || null, updatedAt: TS, updatedBy: quien() });
      const delta = cantidad - (old.cantidad || 0);
      if (delta) await moveQty(itId, delta, 'ajuste', { nota: $('it-note').value.trim() || 'Corrección de cantidad' });
      toast('Cambios guardados');
    }
    closeSheets();
  } catch (err) {
    fail(err);
  } finally {
    $('it-save').disabled = false;
  }
});
$('it-del').addEventListener('click', async () => {
  const it = estado.inventario[itId];
  if (!it) return;
  if (!confirm('¿Eliminar "' + nombre(it) + ' · ' + medida(it) + '" del inventario? Quedará registrado en el historial.')) return;
  try {
    await db.ref('taller/inventario/' + itId).remove();
    await logMove(itId, { ...it, cantidad: 0 }, -(it.cantidad || 0), 'borrado', { nota: 'Referencia eliminada' });
    closeSheets();
    toast('Tabla eliminada');
  } catch (err) {
    fail(err);
  }
});
