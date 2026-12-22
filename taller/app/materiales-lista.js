/* Subir la lista de materiales desde el Excel de corte. */
import { estado } from './estado.js';
import { $, TS, db, esc, fail, isJefe, quien, toast } from './nucleo.js';
import { CATALOGO } from './catalogo.js';
import { norm, plural } from './formato.js';
import { closeSheets, openSheet } from './navegacion.js';
import { esMadMat, logMat, matItems } from './materiales.js';

/* subir el Excel de cortes (jefes): leerlo, mostrar la vista previa y guardar; si ya había lista, se conservan las marcas de lo que siga igual */
const claveMat = x => [x.tipo, norm(x.nombre), x.largo || '', x.ancho || '', norm(x.medida || '')].join('|');
$('d-mat-file').addEventListener('change', async () => {
  const f = $('d-mat-file').files[0];
  if (!f || !estado.current) return;
  try {
    const libro = await CHXlsxLeer.leer(await f.arrayBuffer());
    const catalogo = Object.entries(CATALOGO).flatMap(([marca, cs]) => cs.map(color => ({ marca, color })));
    const r = CHMateriales.interpretar(libro.hojas, catalogo);
    if (!r.items.length) {
      toast('No encontré piezas ni herrajes en ese Excel (busco las hojas "cortes" y "Herrajeria").');
      return;
    }
    estado.matPrev = { code: estado.current, archivo: f.name.slice(0, 120), ...r };
    const piezas = r.items.filter(esMadMat),
      herr = r.items.filter(x => !esMadMat(x));
    const porNombre = {};
    piezas.forEach(x => {
      porNombre[x.nombre] = (porNombre[x.nombre] || 0) + x.cantidad;
    });
    $('mp-title').textContent = f.name;
    $('mp-sub').textContent =
      plural(
        piezas.reduce((t, x) => t + x.cantidad, 0),
        'pieza',
        'piezas',
      ) +
      ' de madera en ' +
      plural(piezas.length, 'línea', 'líneas') +
      ' (iguales agrupadas) y ' +
      plural(herr.length, 'herraje o material', 'herrajes y materiales') +
      '.' +
      (estado.materiales[estado.current] && estado.materiales[estado.current].items
        ? ' Reemplaza la lista actual; lo ya marcado se conserva si la línea sigue igual.'
        : '');
    $('mp-body').innerHTML =
      (r.avisos.length ? `<div class="mp-avisos">⚠ ${r.avisos.map(esc).join('<br>⚠ ')}</div>` : '') +
      (`<div class="mp-prev"><div class="mp-h">Madera</div>` +
        (Object.entries(porNombre)
          .map(([n, c]) => `<div class="mp-row"><b>${esc(n)}</b><span>${c} piezas</span></div>`)
          .join('') || '<div class="mp-row"><span>—</span></div>') +
        ` <div class="mp-h">Herrajes y otros</div>` +
        (herr
          .map(
            x =>
              `<div class="mp-row"><b>${esc(x.nombre)}${x.medida ? ' · ' + esc(x.medida) : ''}</b><span>` +
              `${x.cantidad} ${esc(x.unidad)}</span></div>`,
          )
          .join('') || '<div class="mp-row"><span>—</span></div>') +
        `</div>`);
    openSheet('s-matprev');
  } catch (err) {
    console.warn(err);
    toast('No pude leer ese archivo. ¿Es el Excel (.xlsx) de cortes?');
  }
});
export function listaMat(lista, antes, archivo) {
  const items = {};
  lista.forEach((x, i) => {
    const it = {
      tipo: x.tipo,
      nombre: String(x.nombre).slice(0, 120),
      cantidad: x.cantidad,
      unidad: String(x.unidad || '').slice(0, 20),
      orden: i,
    };
    if (x.color) it.color = x.color.slice(0, 60);
    if (x.marca) it.marca = x.marca.slice(0, 30);
    if (x.grosor) it.grosor = x.grosor;
    if (x.largo) it.largo = x.largo;
    if (x.ancho) it.ancho = x.ancho;
    if (x.medida) it.medida = x.medida.slice(0, 40);
    if (x.detalle) it.detalle = x.detalle.slice(0, 300);
    if (x.cantos) it.cantos = x.cantos.slice(0, 40);
    if (x.servicio) it.servicio = x.servicio.slice(0, 300);
    if (x.sinCantidad) it.sinCantidad = true;
    const prev = antes[claveMat(it)]; // conserva la recepción de lo que no cambió
    if (prev)
      ['recibido', 'revisado', 'nota', 'por', 'at', 'deSobrantes', 'usoSobrante', 'aSobrantes'].forEach(k => {
        if (prev[k] !== undefined && prev[k] !== null && prev[k] !== '') it[k] = prev[k];
      });
    items['m' + String(i).padStart(4, '0')] = it;
  });
  const mad = lista.filter(esMadMat);
  return {
    info: {
      archivo: String(archivo).slice(0, 120),
      por: quien().slice(0, 60),
      at: TS,
      piezas: mad.reduce((t, x) => t + x.cantidad, 0),
      herrajes: lista.length - mad.length,
    },
    items,
  };
}
$('mp-save').addEventListener('click', async () => {
  if (!estado.matPrev || !isJefe()) return;
  const code = estado.matPrev.code,
    antes = Object.fromEntries(matItems(code).map(x => [claveMat(x), x]));
  const m = listaMat(estado.matPrev.items, antes, estado.matPrev.archivo);
  $('mp-save').disabled = true;
  try {
    await db.ref('taller/materiales/' + code).update(m);
    await logMat(code, 'subió la lista de materiales (' + estado.matPrev.archivo + ')');
    estado.matPrev = null;
    estado.matTab = 'pieza';
    estado.matFiltro = 'todo';
    estado.matVista = 'recepcion';
    closeSheets();
    toast('Lista de materiales guardada');
  } catch (err) {
    fail(err);
  } finally {
    $('mp-save').disabled = false;
  }
});
