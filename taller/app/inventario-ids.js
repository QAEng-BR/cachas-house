/* Revisa una vez los IDs guardados con el formato viejo. */
import { estado } from './estado.js';
import { TS, db, isJefe, quien, toast } from './nucleo.js';
import { MATERIAL, codigoColor, formatoId, idDe, siguienteId, tablas } from './catalogo.js';
import { plural } from './formato.js';
import { logMove } from './inventario-mover.js';

/* IDs guardados antes con otro formato (02TAUPE, T-014, 2TA…) o repetidos: se pasan a número + 2 letras del color,
   dejando su número si se puede (si no tienen número o ya está usado, el siguiente libre). Queda en el historial. */
let idsRevisados = false;
export async function corregirIds() {
  if (idsRevisados || !isJefe() || !estado.loaded.inventario) return;
  idsRevisados = true;
  const conId = tablas()
    .filter(it => idDe(it))
    .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const usados = new Set(),
    malos = [];
  conId.forEach(it => {
    const id = idDe(it);
    if (formatoId(id, it.color) === id && !usados.has(id)) usados.add(id);
    else malos.push(it);
  });
  const cambios = malos.map(it => {
    let nuevo = formatoId(idDe(it), it.color);
    const cod = codigoColor(it.color);
    if (!nuevo || usados.has(nuevo)) nuevo = cod ? siguienteId(cod, usados) : '';
    if (nuevo) usados.add(nuevo);
    return { it, nuevo };
  });
  for (const { it, nuevo } of cambios) {
    const material = nuevo ? MATERIAL + '|' + nuevo : MATERIAL;
    await db.ref('taller/inventario/' + it.id).update({ material, updatedAt: TS, updatedBy: quien() });
    await logMove(it.id, { ...it, material }, 0, 'ajuste', { nota: 'ID corregido: ' + idDe(it) + ' → ' + (nuevo || 'sin ID') });
  }
  if (cambios.length) toast(plural(cambios.length, 'ID corregido', 'IDs corregidos') + ' al formato 02TA (número + letras del color).');
}
