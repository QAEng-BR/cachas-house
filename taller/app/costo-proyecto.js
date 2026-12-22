/* Hoja de costos de un proyecto: cobros, reparto, abonos y gastos. */
import { estado } from './estado.js';
import { $, CATS, REPARTO, TS, db, esc, fail, quien, toast } from './nucleo.js';
import { dia, pct, pesos, soloNum } from './formato.js';
import { openSheet } from './navegacion.js';
import { borrarGasto, cuentas } from './costos.js';

/* barra de una parte del reparto: lo gastado contra lo que el cliente ya pagó para esa parte.
   "Quedan" = cobrado − gastado, así se mueve con cada abono y con cada gasto. */
function barra(label, gastado, cobrado, esperado) {
  if (!esperado)
    return (
      `<div class="rep"><div class="rep-top"><b>${label}</b><span>${pesos(gastado)}</span></div> <small>` +
      `Pon el valor del proyecto para ver el presupuesto.</small></div>`
    );
  const over = gastado > cobrado,
    falta = Math.max(0, esperado - cobrado);
  const ancho = cobrado ? Math.min(100, pct(gastado, cobrado)) : gastado ? 100 : 0;
  const extra = [falta ? 'falta cobrar ' + pesos(falta) : '', gastado > esperado ? 'pasó el presupuesto de ' + pesos(esperado) : '']
    .filter(Boolean)
    .join(' · ');
  return (
    `<div class="rep"><div class="rep-top"><b>${label}</b><span>${pesos(gastado)} de ${pesos(cobrado)} cobrado</span>` +
    `</div> <div class="bar"><i class="${over ? 'over' : ''}" style="width:${ancho}%"></i></div> <small` +
    ` class="${over ? 'late' : 'ok'}">` +
    (over ? 'Te pasaste ' + pesos(gastado - cobrado) : 'Quedan ' + pesos(cobrado - gastado)) +
    `${extra ? ' (' + extra + ')' : ''}</small></div>`
  );
}
/* reparto de lo cobrado: anticipo (materiales) → mano de obra → ganancia */
function cobrosHtml(k) {
  if (!k.valor) return '';
  const c = k.cobros;
  const fila = (label, cob, esp, nota) =>
    `<div class="cob-row"><div class="cob-top"><b>${label}</b><span>${pesos(cob)} de ${pesos(esp)}</span></div> <div` +
    ` class="bar"><i style="width:${pct(cob, esp)}%"></i></div><small class="${cob >= esp - 1 ? 'ok' : ''}">` +
    `${cob >= esp - 1 ? 'Completo ✓' : 'Falta ' + pesos(esp - cob)}${nota || ''}</small></div>`;
  return (
    `<div class="cobros"><h5>Lo que ha pagado el cliente</h5> ` +
    fila(`Anticipo · materiales (${REPARTO.materiales * 100}%)`, c.cobMat, c.antEsp) +
    ` ` +
    fila(`Mano de obra (${REPARTO.mano * 100}%)`, c.cobMano, c.manoEsp, c.cobMano ? ' · abonado con lo que pasó del anticipo' : '') +
    ` ` +
    fila(`Ganancia (${REPARTO.ganancia * 100}%)`, c.cobGan, c.ganEsp) +
    ` ` +
    (c.sobra ? `<p class="cob-nota">El cliente pagó ${pesos(c.sobra)} más que el valor del proyecto.</p>` : '') +
    ` <p class="cob-nota">` +
    `Todo lo que el cliente pague por encima del anticipo se descuenta primero de la mano de obra y después de la ganancia.</p>` +
    `</div>`
  );
}
function aviso(msg) {
  $('co-max').textContent = msg;
  $('co-max').classList.add('err');
  toast(msg);
}
export function renderCostSheet() {
  const c = estado.costos[estado.costCode] || {},
    k = cuentas(estado.costCode);
  const falta = Math.max(0, k.valor - k.recaudado);
  $('co-max').classList.remove('err');
  $('co-max').textContent = !k.valor
    ? 'Pon el valor del proyecto para poder registrar abonos.'
    : falta
      ? 'Máximo para este abono: ' + pesos(falta) + ' (lo que falta por cobrar).'
      : 'El proyecto ya está pagado completo.';
  $('co-add').disabled = !k.valor || !falta;
  const r = k.valor ? k.ganReal / k.valor : 0;
  $('co-reparto').innerHTML =
    barra(`Materiales y gastos (${REPARTO.materiales * 100}%)`, k.mat, k.cobros.cobMat, k.presMat) +
    barra(`Mano de obra (${REPARTO.mano * 100}%)`, k.mano, k.cobros.cobMano, k.presMano) +
    (`<div class="rep"><div class="rep-top"><b>Ganancia (${REPARTO.ganancia * 100}% esperado)</b><span>` +
      `${pesos(k.ganReal)} de ${pesos(k.ganEsperada)}</span></div> <small class="` +
      (!k.valor ? '' : r >= REPARTO.ganancia - 0.005 ? 'ok' : 'late') +
      `">` +
      (!k.valor
        ? 'Pon el valor del proyecto para ver la ganancia.'
        : 'Ganancia real hoy: ' +
          Math.round(r * 100) +
          '% (valor − gastos). ' +
          (k.ganReal >= k.ganEsperada
            ? 'Vas bien.'
            : 'Faltan ' + pesos(k.ganEsperada - k.ganReal) + ' para el ' + REPARTO.ganancia * 100 + '%.')) +
      `</small></div> ${cobrosHtml(k)} <div class="calc" style="margin-top:.5rem"><div><span>Recaudado</span><b>` +
      `${pesos(k.recaudado)}</b></div><div><span>Pendiente por cobrar</span><b style="color:var(--warn)">` +
      `${pesos(k.pendiente)}</b></div> <div><span>Caja (recaudado − gastado)</span><b` +
      ` style="${k.caja < 0 ? 'color:var(--warn)' : ''}">${pesos(k.caja)}</b></div><div><span>Gastos registrados</span>` +
      `<b>${k.nGastos}</b></div></div>`);
  const gs = Object.entries(c.gastos || {}).sort((a, b) => (b[1].fecha || 0) - (a[1].fecha || 0));
  $('co-gtot').textContent = pesos(k.gastado);
  $('co-gastos').innerHTML = gs.length
    ? gs
        .map(
          ([id, g]) =>
            ` <div class="gasto"><b>${pesos(g.monto)}</b><div><i>${esc(g.nota || CATS[g.cat] || '')}</i>` +
            `${esc(dia(g.fecha))} · <span class="gchip ${g.cat === 'mano' ? 'mano' : ''}">${esc(CATS[g.cat] || g.cat)}</span>` +
            `</div> <button class="mod-x" type="button" data-del-g="${esc(estado.costCode)}|${esc(id)}"` +
            ` aria-label="Borrar gasto">×</button></div>`,
        )
        .join('')
    : '<div class="empty" style="padding:.8rem">Sin gastos todavía.</div>';
  const ab = Object.entries(c.abonos || {}).sort((a, b) => (b[1].fecha || 0) - (a[1].fecha || 0));
  $('co-atot').textContent = pesos(k.recaudado);
  $('co-abonos').innerHTML = ab.length
    ? ab
        .map(
          ([id, a]) =>
            ` <div class="abono"><b>${pesos(a.monto)}</b><div>` +
            `${esc(dia(a.fecha))} · ${esc(a.autor || '')}${a.nota ? `<i>${esc(a.nota)}</i>` : ''}</div> <button class="mod-x"` +
            ` type="button" data-del-ab="${esc(id)}" aria-label="Borrar abono">×</button></div>`,
        )
        .join('')
    : '<div class="empty" style="padding:.8rem">Todavía no hay abonos.</div>';
}
export function openCost(code) {
  const p = estado.projects[code] || {},
    c = estado.costos[code] || {};
  $('co-title').textContent = p.project || code;
  $('co-sub').textContent = [p.client, code].filter(Boolean).join(' · ');
  $('co-valor').value = c.valor ? pesos(c.valor) : '';
  $('co-monto').value = '';
  $('co-nota').value = '';
  openSheet('s-cost');
  estado.costCode = code;
  renderCostSheet();
}
$('co-save').addEventListener('click', () => {
  const valor = soloNum($('co-valor').value);
  if (!valor) {
    toast('Escribe el valor del proyecto.');
    return;
  }
  const ya = cuentas(estado.costCode).recaudado;
  if (valor < ya) {
    toast('El valor no puede ser menor a lo que el cliente ya abonó (' + pesos(ya) + ').');
    return;
  }
  db.ref('taller-costos/' + estado.costCode)
    .update({ valor, updatedAt: TS, updatedBy: quien() })
    .then(() => {
      $('co-valor').value = pesos(valor);
      toast('Valor guardado');
    })
    .catch(fail);
});
/* ningún abono puede hacer que lo cobrado pase del valor del proyecto */
$('co-add').addEventListener('click', () => {
  const monto = soloNum($('co-monto').value),
    k = cuentas(estado.costCode);
  if (!k.valor) {
    aviso('Primero pon y guarda el valor del proyecto.');
    return;
  }
  if (!monto) {
    aviso('Escribe el monto del abono.');
    return;
  }
  const falta = k.valor - k.recaudado;
  if (falta <= 0) {
    aviso('Este proyecto ya está pagado completo.');
    return;
  }
  if (monto > falta) {
    aviso('El abono no puede pasar del total del proyecto. Solo falta por cobrar ' + pesos(falta) + '.');
    return;
  }
  db.ref('taller-costos/' + estado.costCode + '/abonos')
    .push({ monto, nota: $('co-nota').value.trim().slice(0, 200), fecha: TS, autor: quien() })
    .then(() => {
      $('co-monto').value = '';
      $('co-nota').value = '';
      toast('Abono de ' + pesos(monto) + ' registrado');
    })
    .catch(fail);
});
$('co-abonos').addEventListener('click', e => {
  const b = e.target.closest('[data-del-ab]');
  if (!b) return;
  const a = ((estado.costos[estado.costCode] || {}).abonos || {})[b.dataset.delAb];
  if (!a) return;
  if (confirm('¿Borrar el abono de ' + pesos(a.monto) + '?'))
    db.ref('taller-costos/' + estado.costCode + '/abonos/' + b.dataset.delAb)
      .remove()
      .catch(fail);
});
$('co-gastos').addEventListener('click', e => {
  const b = e.target.closest('[data-del-g]');
  if (b) {
    const [c, i] = b.dataset.delG.split('|');
    borrarGasto(c, i);
  }
});
