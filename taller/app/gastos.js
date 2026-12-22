/* Hoja para registrar o editar un gasto. */
import { estado } from './estado.js';
import { $, CATS, db, esc, fail, quien, toast } from './nucleo.js';
import { delTaller, hoyISO, pesos, soloNum, stageOf } from './formato.js';
import { closeSheets, openSheet } from './navegacion.js';
import { openCost } from './costo-proyecto.js';

/* hoja de gasto (desde un proyecto o desde el botón + Gasto) */
let gaCat = 'madera',
  gaVolver = null;
$('ga-cat').innerHTML = Object.entries(CATS)
  .map(([k, v]) => `<button type="button" class="chip" data-c="${k}">${esc(v)}</button>`)
  .join('');
const pickCat = c => {
  gaCat = c;
  $('ga-cat')
    .querySelectorAll('[data-c]')
    .forEach(b => b.classList.toggle('on', b.dataset.c === c));
};
$('ga-cat').addEventListener('click', e => {
  const b = e.target.closest('[data-c]');
  if (b) pickCat(b.dataset.c);
});
function openGasto(code) {
  $('ga-proj').value = code || '';
  $('ga-monto').value = '';
  $('ga-nota').value = '';
  $('ga-err').textContent = '';
  $('ga-fecha').value = hoyISO();
  $('ga-fecha').max = hoyISO();
  pickCat(gaCat);
  openSheet('s-gasto');
  gaVolver = code || null;
}
$('g-add').addEventListener('click', () => openGasto(null));
$('co-gadd').addEventListener('click', () => openGasto(estado.costCode));
$('ga-form').addEventListener('submit', async e => {
  e.preventDefault();
  const code = $('ga-proj').value,
    monto = soloNum($('ga-monto').value),
    f = $('ga-fecha').value;
  if (!code) {
    $('ga-err').textContent = 'Elige el proyecto.';
    return;
  }
  if (!monto) {
    $('ga-err').textContent = 'Escribe el valor del gasto.';
    return;
  }
  if (!f) {
    $('ga-err').textContent = 'Elige la fecha.';
    return;
  }
  $('ga-save').disabled = true;
  try {
    await db.ref('taller-costos/' + code + '/gastos').push({
      monto,
      cat: gaCat,
      fecha: new Date(f + 'T12:00:00').getTime(),
      nota: $('ga-nota').value.trim().slice(0, 200),
      autor: quien(),
    });
    toast('Gasto de ' + pesos(monto) + ' registrado');
    if (gaVolver) openCost(gaVolver);
    else closeSheets();
  } catch (err) {
    fail(err);
  } finally {
    $('ga-save').disabled = false;
  }
});
export function fillProjSelects() {
  const all = delTaller().sort(
    (a, b) => +(stageOf(a[1]) >= 6) - +(stageOf(b[1]) >= 6) || String(a[1].project).localeCompare(String(b[1].project)),
  );
  const act = all.filter(([, p]) => stageOf(p) < 6);
  $('m-proj').innerHTML =
    '<option value="">— Ninguno —</option>' + act.map(([c, p]) => `<option value="${esc(c)}">${esc(p.project || c)}</option>`).join('');
  $('ga-proj').innerHTML =
    '<option value="">Elige el proyecto…</option>' +
    all.map(([c, p]) => `<option value="${esc(c)}">${esc(p.project || c)}${stageOf(p) >= 6 ? ' (entregado)' : ''}</option>`).join('');
}
