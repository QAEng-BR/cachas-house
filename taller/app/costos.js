/* Pestaña Costos: resumen, proyectos y gastos. */
import { estado } from './estado.js';
import { $, CATS, REPARTO, db, esc, fail, isJefe, toast } from './nucleo.js';
import { delTaller, dia, fmtInput, pct, pesos, plural, projName, stageOf } from './formato.js';
import { openCost } from './costo-proyecto.js';

/* ─── COSTOS (jefes) ─── */
$('c-view').addEventListener('click', e => {
  const b = e.target.closest('[data-v]');
  if (!b) return;
  estado.cView = b.dataset.v;
  $('c-view')
    .querySelectorAll('button')
    .forEach(x => x.classList.toggle('on', x === b));
  $('c-proyectos').classList.toggle('hidden', estado.cView !== 'proyectos');
  $('c-gastos').classList.toggle('hidden', estado.cView !== 'gastos');
  renderCostos();
});
$('c-filter').addEventListener('click', e => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  estado.cFilter = b.dataset.f;
  $('c-filter')
    .querySelectorAll('button')
    .forEach(x => x.classList.toggle('on', x === b));
  renderCostos();
});
$('g-cats').addEventListener('click', e => {
  const b = e.target.closest('[data-c]');
  if (b) {
    estado.gCat = b.dataset.c;
    renderCostos();
  }
});
export function cuentas(code) {
  const c = estado.costos[code] || {},
    valor = c.valor || 0;
  const recaudado = Object.values(c.abonos || {}).reduce((s, a) => s + (a.monto || 0), 0);
  const gastos = Object.values(c.gastos || {});
  const mano = gastos.filter(g => g.cat === 'mano').reduce((s, g) => s + (g.monto || 0), 0);
  const mat = gastos.filter(g => g.cat !== 'mano').reduce((s, g) => s + (g.monto || 0), 0);
  const gastado = mano + mat;
  /* Cómo se reparte lo que paga el cliente: el anticipo (60%) cubre materiales;
     todo lo que pase del anticipo cuenta como abono a la mano de obra (20%), y lo que pase de ahí, a la ganancia (20%). */
  const antEsp = valor * REPARTO.materiales,
    manoEsp = valor * REPARTO.mano,
    ganEsp = valor * REPARTO.ganancia;
  const cobMat = Math.min(recaudado, antEsp),
    extra = Math.max(0, recaudado - antEsp);
  const cobMano = Math.min(extra, manoEsp),
    cobGan = Math.min(Math.max(0, extra - manoEsp), ganEsp);
  const cobros = { antEsp, manoEsp, ganEsp, cobMat, cobMano, cobGan, extra, sobra: Math.max(0, recaudado - valor) };
  return {
    cobros,
    valor,
    recaudado,
    pendiente: Math.max(0, valor - recaudado),
    gastado,
    mano,
    mat,
    presMano: valor * REPARTO.mano,
    presMat: valor * REPARTO.materiales,
    ganEsperada: valor * REPARTO.ganancia,
    ganReal: valor - gastado,
    caja: recaudado - gastado,
    tiene: valor > 0,
    nGastos: gastos.length,
  };
}
const enFiltro = p => estado.cFilter === 'todos' || (estado.cFilter === 'activos' ? stageOf(p) < 6 : stageOf(p) >= 6);
function ganChip(k) {
  if (!k.tiene) return '';
  const r = k.ganReal / k.valor;
  const cls = r >= REPARTO.ganancia - 0.005 ? 'ok' : r > 0 ? 'mid' : 'bad';
  return `<span class="ganchip ${cls}">ganancia ${Math.round(r * 100)}%</span>`;
}
export function renderCostos() {
  if (!isJefe() || !estado.loaded.costos || !estado.loaded.projects || !estado.loaded.avance) return;
  $('c-reparto').textContent =
    `Reparto esperado del valor cobrado: ${REPARTO.materiales * 100}% materiales y gastos · ${REPARTO.mano * 100}% mano de obra · ${REPARTO.ganancia * 100}% ganancia.`;
  const list = delTaller()
    .filter(([, p]) => enFiltro(p))
    .map(([code, p]) => ({ code, p, k: cuentas(code) }))
    .sort((a, b) => +b.k.tiene - +a.k.tiene || b.k.pendiente - a.k.pendiente || String(a.p.project).localeCompare(String(b.p.project)));
  const t = list.reduce(
    (s, x) => {
      ['valor', 'recaudado', 'pendiente', 'gastado', 'ganReal', 'ganEsperada'].forEach(k => {
        s[k] += x.k[k];
      });
      return s;
    },
    { valor: 0, recaudado: 0, pendiente: 0, gastado: 0, ganReal: 0, ganEsperada: 0 },
  );
  const sinValor = list.filter(x => !x.k.tiene).length;
  $('c-sum').innerHTML =
    ` <div class="money-hero"><span>Pendiente por cobrar</span><b>${pesos(t.pendiente)}</b> <div class="bar"><i` +
    ` style="width:${pct(t.recaudado, t.valor)}%"></i></div> <small>` +
    `Recaudado ${pct(t.recaudado, t.valor)}% de ${pesos(t.valor)}` +
    (sinValor ? ' · ' + plural(sinValor, 'proyecto sin valor', 'proyectos sin valor') : '') +
    `</small></div> <div class="money-grid"> <div class="money"><span>Valor cobrado</span><b>${pesos(t.valor)}</b>` +
    `</div> <div class="money"><span>Recaudado</span><b>${pesos(t.recaudado)}</b></div> <div class="money"><span>` +
    `Gastado</span><b style="color:var(--warn)">${pesos(t.gastado)}</b></div> <div class="money g"><span>` +
    `Ganancia real</span><b style="${t.ganReal < t.ganEsperada ? 'color:var(--warn)' : ''}">${pesos(t.ganReal)}</b>` +
    `<span>esperada (${REPARTO.ganancia * 100}%) ${pesos(t.ganEsperada)}</span></div> </div>`;
  $('c-list').innerHTML = list.length
    ? list
        .map(({ code, p, k }) => {
          if (!k.tiene)
            return (
              ` <button class="crow nov" type="button" data-cost="${esc(code)}"> <div class="crow-top"><span class="crow-name">` +
              `${esc(p.project || code)}</span><span class="crow-val" style="color:var(--accentdk)">+ poner valor</span></div> ` +
              (k.gastado ? `<div class="crow-meta"><span>Gastado ${pesos(k.gastado)}</span></div>` : '') +
              ` </button>`
            );
          const pres = k.presMat + k.presMano,
            over = k.gastado > pres;
          return (
            ` <button class="crow" type="button" data-cost="${esc(code)}"> <div class="crow-top"><span class="crow-name">` +
            `${esc(p.project || code)}</span><span class="crow-val">${pesos(k.valor)}</span></div> <div class="crow-meta">` +
            `<span>Gastado ${pesos(k.gastado)} de ${pesos(pres)}</span>${ganChip(k)}</div> <div class="bar"><i` +
            ` style="width:${Math.min(100, pct(k.gastado, pres))}%;${over ? 'background:var(--warn)' : ''}"></i></div> <div` +
            ` class="crow-meta"><span>` +
            (k.cobros.cobMat < k.cobros.antEsp
              ? 'Anticipo: falta ' + pesos(k.cobros.antEsp - k.cobros.cobMat)
              : 'Anticipo ✓' + (k.cobros.cobMano ? ' · mano de obra ' + pesos(k.cobros.cobMano) + ' de ' + pesos(k.cobros.manoEsp) : '')) +
            `</span><span class="${k.pendiente ? 'due' : ''}">${k.pendiente ? 'debe ' + pesos(k.pendiente) : 'pagado ✓'}` +
            `</span></div> </button>`
          );
        })
        .join('')
    : '<div class="empty">No hay proyectos en este filtro.</div>';

  /* vista de gastos: lista de todos los gastos con totales */
  const gastos = [];
  list.forEach(({ code }) =>
    Object.entries((estado.costos[code] || {}).gastos || {}).forEach(([id, g]) => gastos.push({ id, code, ...g })),
  );
  const porCat = {};
  Object.keys(CATS).forEach(c => {
    porCat[c] = 0;
  });
  gastos.forEach(g => {
    porCat[g.cat] = (porCat[g.cat] || 0) + (g.monto || 0);
  });
  const totalG = gastos.reduce((s, g) => s + (g.monto || 0), 0);
  const hoy = new Date(),
    ini = new Date(hoy.getFullYear(), hoy.getMonth(), 1).getTime();
  const esteMes = gastos.filter(g => g.fecha >= ini).reduce((s, g) => s + (g.monto || 0), 0);
  $('g-sum').innerHTML =
    `<div class="money-hero"><span>Total gastado</span><b>${pesos(totalG)}</b> <small>` +
    `${plural(gastos.length, 'gasto', 'gastos')} · este mes ${pesos(esteMes)}</small></div>`;
  $('g-cats').innerHTML =
    `<button type="button" class="chip ${estado.gCat === '' ? 'on' : ''}" data-c="">Todos</button>` +
    Object.entries(CATS)
      .map(
        ([k, v]) =>
          `<button type="button" class="chip ${estado.gCat === k ? 'on' : ''}" data-c="${k}">${esc(v)} · ${pesos(porCat[k])}</button>`,
      )
      .join('');
  const vis = gastos.filter(g => !estado.gCat || g.cat === estado.gCat).sort((a, b) => (b.fecha || 0) - (a.fecha || 0));
  let prev = '';
  $('g-list').innerHTML = vis.length
    ? vis
        .map(g => {
          const k = new Date(g.fecha).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
          const head = k !== prev ? `<div class="day">${esc(k)}</div>` : '';
          prev = k;
          return (
            head +
            (`<div class="gasto"><b>${pesos(g.monto)}</b><div><i>${esc(projName(g.code))}${g.nota ? ' · ' + esc(g.nota) : ''}` +
              `</i> ${esc(dia(g.fecha))} · <span class="gchip ${g.cat === 'mano' ? 'mano' : ''}">${esc(CATS[g.cat] || g.cat)}` +
              `</span> · ${esc(g.autor || '')}</div> <button class="mod-x" type="button"` +
              ` data-del-g="${esc(g.code)}|${esc(g.id)}" aria-label="Borrar gasto">×</button></div>`)
          );
        })
        .join('')
    : '<div class="empty">Todavía no hay gastos. Toca <b style="display:inline;font-size:inherit">+ ' +
      'Gasto</b> para registrar el primero.</div>';
}
$('c-list').addEventListener('click', e => {
  const b = e.target.closest('[data-cost]');
  if (b) openCost(b.dataset.cost);
});
export function borrarGasto(code, id) {
  const g = ((estado.costos[code] || {}).gastos || {})[id];
  if (!g) return;
  if (confirm('¿Borrar el gasto de ' + pesos(g.monto) + ' (' + (CATS[g.cat] || g.cat) + ')?'))
    db.ref('taller-costos/' + code + '/gastos/' + id)
      .remove()
      .then(() => toast('Gasto borrado'))
      .catch(fail);
}
$('g-list').addEventListener('click', e => {
  const b = e.target.closest('[data-del-g]');
  if (b) {
    const [c, i] = b.dataset.delG.split('|');
    borrarGasto(c, i);
  }
});
['co-valor', 'co-monto', 'ga-monto'].forEach(id => $(id).addEventListener('blur', () => fmtInput($(id))));
