/* Guarda tablas nuevas (una o varias) y su movimiento. */
import { estado } from './estado.js';
import { $, TS, db, quien, toast } from './nucleo.js';
import { MATERIAL, formatoId, idDe, medidaTabla, tablas } from './catalogo.js';
import { plural } from './formato.js';
import { abiertos, colorDe } from './inventario.js';
import { logMove, moveQty } from './inventario-mover.js';
import { sameItem } from './tabla.js';

/* guarda una tabla nueva: si ya hay una igual (color, medida, grosor e ID) se suma a esa; si no, se crea */
export async function guardarNueva(d) {
  const dup = tablas().find(x => sameItem(x, d));
  if (dup) {
    await moveQty(dup.id, d.cantidad, 'entrada', { nota: 'Agregada como tabla nueva' });
    return dup;
  }
  const ref = db.ref('taller/inventario').push();
  await ref.set({ ...d, grosor: d.grosor || null, updatedAt: TS, updatedBy: quien() });
  await logMove(ref.key, d, d.cantidad, 'nuevo');
  abiertos.add(colorDe(d));
  return null;
}
export async function guardarVarias() {
  const cv = $('it-color').value;
  let marca = '',
    color = '';
  if (cv === 'otro') color = $('it-color-other').value.trim().replace(/\s+/g, ' ');
  else if (cv) [marca, color] = cv.split('|');
  if (!color) return cv === 'otro' ? 'Escribe el color.' : 'Elige el color.';
  const gTxt = $('it-grosor').value.trim(),
    grosor = gTxt ? Math.round(parseFloat(gTxt.replace(',', '.')) * 10) / 10 : null;
  if (gTxt && !(grosor >= 0.1 && grosor <= 200)) return 'Revisa el grosor (en milímetros, ej. 15).';
  const lista = [],
    vistos = new Map();
  for (let i = 0; i < estado.filas.length; i++) {
    const f = estado.filas[i],
      n = 'Tabla ' + (i + 1) + ': ';
    const largo = parseInt(f.alto, 10),
      ancho = parseInt(f.ancho, 10),
      cantidad = parseInt(f.qty, 10);
    if (!f.alto && !f.ancho) continue; // fila vacía: se ignora
    if (!(largo > 0 && largo <= 10000)) return n + 'revisa el alto (en milímetros).';
    if (!(ancho > 0 && ancho <= 10000)) return n + 'revisa el ancho (en milímetros).';
    if (!(cantidad >= 1 && cantidad <= 100000)) return n + 'la cantidad debe ser 1 o más.';
    const tid = f.tid.trim() ? formatoId(f.tid, color) : '';
    if (f.tid.trim() && !tid) return n + 'el ID lleva el número de la tabla (ej. 02).';
    const d = {
      material: tid ? MATERIAL + '|' + tid : MATERIAL,
      marca: marca.slice(0, 30),
      color: color.slice(0, 60),
      tipo: 'rh',
      largo,
      ancho,
      grosor,
      cantidad,
    };
    if (tid) {
      if (vistos.has(tid)) return n + 'el ID ' + tid + ' ya está en la tabla ' + vistos.get(tid) + ' de esta lista.';
      vistos.set(tid, i + 1);
      const otra = tablas().find(x => idDe(x) === tid && !sameItem(x, d));
      if (otra) return n + 'el ID ' + tid + ' ya lo tiene otra tabla: ' + otra.color + ' · ' + medidaTabla(otra) + '.';
    }
    lista.push(d);
  }
  if (!lista.length) return 'Escribe el alto y el ancho de al menos una tabla.';
  for (const d of lista) await guardarNueva(d);
  toast(plural(lista.length, 'tabla agregada', 'tablas agregadas') + ' · ' + color);
  return null;
}
