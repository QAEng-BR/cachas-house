/* Materiales por recibir de un proyecto. */
import { estado } from './estado.js';
import { $, STAGES, TS, db, esc, fail, hay, isJefe, quien, toast } from './nucleo.js';
import { idDe, medidaTabla, swatch, tablas } from './catalogo.js';
import { cuando, norm, pct, plural, projName, stageOf, waDigits } from './formato.js';
import { buscaMedida, cercania } from './inventario.js';
import { moveQty } from './inventario-mover.js';
import { abrirASob } from './sobrantes.js';

/* ─── MATERIALES DEL PROYECTO ───
   Lista del Excel de cortes (taller/materiales/{code}: info, items, log), agrupada por color, grosor y medida.
   · Recepción (desde la etapa "Material en el taller"): cada línea con ✓ Llegaron todas / ✕ Falta (cuántas llegaron + comentario).
     Se puede cambiar en cualquier revisión. Lo marca todo el equipo; la lista la suben los jefes.
   · Si falta madera y en sobrantes hay una tabla del mismo color que alcanza: aviso con "Usar esta tabla" y WhatsApp al jefe.
   · Inventario del proyecto: lo recibido; la madera se puede pasar a sobrantes (queda en el historial: de dónde, a dónde y quién). */
const ETAPA_RECEPCION = 1; // "Material en el taller"
let matEditN = 0;
export const matItems = code =>
  Object.entries((estado.materiales[code] || {}).items || {})
    .map(([id, x]) => ({ id, ...x }))
    .sort((a, b) => (a.orden || 0) - (b.orden || 0));
export const esMadMat = x => x.tipo === 'pieza' || x.tipo === 'fondo';
const recib = x => (x.recibido || 0) + (x.deSobrantes || 0);
const estadoMat = x => (!x.revisado ? 'pend' : recib(x) >= (x.cantidad || 0) ? 'ok' : 'falta');
const faltaMat = x => Math.max(0, (x.cantidad || 0) - recib(x));
const unidadMat = (x, n) =>
  esMadMat(x)
    ? n === 1
      ? 'pieza'
      : 'piezas'
    : x.unidad === 'metros'
      ? n === 1
        ? 'metro'
        : 'metros'
      : n === 1
        ? 'unidad'
        : x.unidad || 'unidades';
export const medMat = x => (esMadMat(x) ? x.largo + ' × ' + x.ancho : x.medida || '');
/* tabla de sobrantes del mismo color que alcanza para una pieza que falta (la más cercana) */
function sobranteParaMat(x) {
  if (!hay('inventario')) return null;
  if (!esMadMat(x) || !faltaMat(x) || !x.color) return null;
  const c = norm(x.color);
  return (
    tablas()
      .filter(it => (it.cantidad || 0) > 0 && norm(it.color) === c && (!x.grosor || !it.grosor || it.grosor === x.grosor))
      .map(it => ({ it, c: cercania(it, { a: x.largo, b: x.ancho }) }))
      .filter(o => o.c.alcanza)
      .sort((a, b) => a.c.d - b.c.d)[0] || null
  );
}
const waFaltante = (code, x, s) =>
  'https://wa.me/' +
  waDigits(estado.config.reviewerPhone) +
  '?text=' +
  encodeURIComponent(
    '⚠️ Falta material en *' +
      projName(code) +
      '*\n' +
      faltaMat(x) +
      ' ' +
      unidadMat(x, faltaMat(x)) +
      ' ' +
      x.nombre +
      ' · ' +
      medMat(x) +
      ' mm' +
      (s
        ? '\n\n✅ En sobrantes hay ' +
          (idDe(s.it) ? s.it.color + ' ' + idDe(s.it) : s.it.color) +
          ' de ' +
          medidaTabla(s.it) +
          ' que alcanza.'
        : '') +
      '\n\nVer en la app: ' +
      CH.SITE_URL +
      '/taller/#p-' +
      code,
  );
function filaMat(code, x, editable) {
  const est = estadoMat(x),
    n = x.cantidad || 0,
    f = faltaMat(x);
  const cant =
    est === 'pend'
      ? `${n}<small>${unidadMat(x, n)}</small>`
      : `${recib(x)}/${n}<small>${est === 'ok' ? 'llegaron' : 'faltan ' + f}</small>`;
  const info = esMadMat(x)
    ? `<b>${esc(x.nombre)}</b><span class="mat-med">${esc(medMat(x))} mm</span><small>` +
      esc([x.detalle, x.cantos && x.cantos !== 'varios' ? 'cantos ' + x.cantos : '', x.servicio].filter(Boolean).join(' · ')) +
      `</small>`
    : `<b>${esc(x.nombre)}</b>` +
      (x.medida ? `<span class="mat-med">${esc(x.medida)}</span>` : '') +
      `<small>${esc(unidadMat(x, n))}${x.sinCantidad ? ' · sin cantidad en el Excel' : ''}</small>`;
  let acc = '';
  if (estado.matEdit === x.id) {
    acc =
      `<div class="mat-edit"><label>¿Cuántas llegaron?</label> <div class="mat-step"><button type="button" data-mn="-1"` +
      ` aria-label="Menos">−</button><div><span id="mat-n">${matEditN}</span><small>de ${n}</small></div><button` +
      ` type="button" data-mn="1" aria-label="Más">+</button></div> <input id="mat-nota" maxlength="300"` +
      ` placeholder="Comentario (opcional)" value="${esc(x.nota || '')}"> <div class="row-btns"><button` +
      ` class="btn btn-ghost" type="button" data-mcancel>Cancelar</button><button class="btn" type="button"` +
      ` data-mguardar="${esc(x.id)}">Guardar</button></div></div>`;
  } else if (editable && est === 'pend') {
    acc =
      `<div class="mat-btns"><button type="button" class="mat-si" data-mok="${esc(x.id)}">✓ Llegaron ${n}</button>` +
      `<button type="button" class="mat-no" data-mfalta="${esc(x.id)}">✕ Falta</button></div>`;
  } else if (est !== 'pend') {
    acc =
      `<div class="mat-est"><span>` +
      `${est === 'ok' ? '✓ Completo' : '✕ Faltan ' + f}${x.por ? ' · ' + esc(String(x.por).split(' ')[0]) : ''}${x.at ? ' · ' + esc(cuando(x.at)) : ''}` +
      (x.deSobrantes
        ? ' · ' +
          x.deSobrantes +
          ' cubierta' +
          (x.deSobrantes > 1 ? 's' : '') +
          ' con sobrantes' +
          (x.usoSobrante ? ' (' + esc(x.usoSobrante) + ')' : '')
        : '') +
      `</span>` +
      (editable ? `<button type="button" data-mcambiar="${esc(x.id)}">Cambiar</button>` : '') +
      `</div>` +
      (x.nota ? `<div class="mat-nota">💬 ${esc(x.nota)}</div>` : '');
    const sug = est === 'falta' && editable ? sobranteParaMat(x) : null;
    if (sug)
      acc +=
        `<div class="mat-sug">💡 En sobrantes: ` +
        (idDe(sug.it) ? `<span class="tid">${esc(idDe(sug.it))}</span> ` : '') +
        `<b>${esc(sug.it.color)} ${esc(medidaTabla(sug.it))}</b> alcanza` +
        (sug.c.sobra ? ' (sobra ' + sug.c.sobra[0] + ' × ' + sug.c.sobra[1] + ' mm)' : '') +
        `. <div class="row-btns"><button class="btn btn-ok" type="button" data-musar="${esc(x.id)}|${esc(sug.it.id)}">` +
        `Usar esta tabla</button>` +
        (waDigits(estado.config.reviewerPhone).length >= 10
          ? `<a class="btn btn-wa" href="${esc(waFaltante(code, x, sug))}" target="_blank" rel="noopener">📲 Avisar</a>`
          : '') +
        `</div></div>`;
  }
  return (
    `<div class="mat ${est}" data-mid="${esc(x.id)}"><div class="mat-top">` +
    (esMadMat(x)
      ? `<span class="sw" style="background:${swatch(x.color || '')}"></span>`
      : '<span class="sw" style="background:#D9D2C5">🔩</span>') +
    ` <div class="mat-info">${info}</div><div class="mat-cant">${cant}</div></div>${acc}</div>`
  );
}
export function renderMateriales() {
  const code = estado.current,
    cont = $('d-mat');
  if (!cont) return;
  const m = estado.materiales[code],
    items = matItems(code),
    p = estado.projects[code] || {};
  const editable = stageOf(p) >= ETAPA_RECEPCION;
  $('d-mat-h').classList.toggle('hidden', !items.length && !isJefe());
  if (!m) {
    $('d-mat-hint').textContent = '';
    cont.innerHTML = isJefe() ? '<div class="loading">Cargando…</div>' : '';
    return;
  }
  if (!items.length) {
    $('d-mat-hint').textContent = '';
    cont.innerHTML = isJefe()
      ? `<div class="mat-card"><p class="mat-note" style="margin:0 0 .7rem">` +
        `Sube el Excel de cortes del proyecto (hojas "cortes" y "Herrajeria") para revisar lo que llega al taller.</p> <button` +
        ` class="btn btn-dark" type="button" data-msubir>📄 Subir lista de materiales</button></div>`
      : '';
    return;
  }
  const tot = items.length,
    ok = items.filter(x => estadoMat(x) === 'ok').length,
    faltan = items.filter(x => estadoMat(x) === 'falta'),
    pend = items.filter(x => estadoMat(x) === 'pend').length;
  $('d-mat-hint').textContent = (m.info && m.info.archivo) || '';
  const cubribles = faltan.filter(x => sobranteParaMat(x));
  let html =
    `<div class="mat-card"><div class="mat-res"><b>${ok}<small> de ${tot} completos</small></b>` +
    (faltan.length
      ? `<span class="falta">✕ ${plural(faltan.length, 'faltante', 'faltantes')}</span>`
      : pend
        ? `<span>${plural(pend, 'por revisar', 'por revisar')}</span>`
        : '<span class="ok">✓ Todo llegó</span>') +
    `</div> <div class="bar"><i style="width:${pct(ok, tot)}%"></i></div> ` +
    (editable ? '' : `<p class="mat-note">La recepción se marca cuando el proyecto esté en "${esc(STAGES[ETAPA_RECEPCION])}".</p>`) +
    ` ` +
    (editable && cubribles.length
      ? `<div class="mat-alerta">💡 <b>` +
        plural(cubribles.length, 'faltante se puede', 'faltantes se pueden') +
        ` cubrir con sobrantes del taller.</b> Míralos en la lista (Faltan). ` +
        (waDigits(estado.config.reviewerPhone).length >= 10
          ? `<a class="btn btn-wa" href="` +
            esc(
              'https://wa.me/' +
                waDigits(estado.config.reviewerPhone) +
                '?text=' +
                encodeURIComponent(
                  '⚠️ Faltantes en *' +
                    projName(code) +
                    '* que se pueden cubrir con sobrantes:\n' +
                    cubribles
                      .map(x => {
                        const s2 = sobranteParaMat(x);
                        return (
                          '• ' +
                          faltaMat(x) +
                          ' ' +
                          x.nombre +
                          ' ' +
                          medMat(x) +
                          ' → ' +
                          (idDe(s2.it) || s2.it.color) +
                          ' ' +
                          medidaTabla(s2.it)
                        );
                      })
                      .join('\n') +
                    '\n\nVer en la app: ' +
                    CH.SITE_URL +
                    '/taller/#p-' +
                    code,
                ),
            ) +
            `" target="_blank" rel="noopener">📲 Avisar a ${esc(estado.config.reviewerName || 'los jefes')} por WhatsApp</a>`
          : '') +
        `</div>`
      : '') +
    ` <div class="seg mat-tabs" id="mat-vista"><button type="button" data-mv="recepcion"` +
    ` class="${estado.matVista === 'recepcion' ? 'on' : ''}">📋 Recepción</button><button type="button"` +
    ` data-mv="inventario" class="${estado.matVista === 'inventario' ? 'on' : ''}">📦 Inventario</button></div></div>`;
  if (estado.matVista === 'inventario') html += inventarioProyectoHtml(code, items);
  else {
    const nP = items.filter(esMadMat).length,
      nH = items.length - nP;
    if (!nH) estado.matTab = 'pieza';
    if (!nP) estado.matTab = 'herraje';
    const vis = items.filter(
      x => (estado.matTab === 'pieza' ? esMadMat(x) : !esMadMat(x)) && (estado.matFiltro === 'todo' || estadoMat(x) === estado.matFiltro),
    );
    html +=
      `<div class="chips" id="mat-tabs">` +
      (nP ? `<button type="button" class="chip ${estado.matTab === 'pieza' ? 'on' : ''}" data-mt="pieza">Madera · ${nP}</button>` : '') +
      (nH
        ? `<button type="button" class="chip ${estado.matTab === 'herraje' ? 'on' : ''}" data-mt="herraje">` +
          `Herrajes y otros · ${nH}</button>`
        : '') +
      `</div> <div class="chips" id="mat-filtro">` +
      [
        ['todo', 'Todo'],
        ['pend', 'Por revisar'],
        ['falta', 'Faltan'],
        ['ok', 'Llegaron'],
      ]
        .map(([k, t]) => `<button type="button" class="chip ${estado.matFiltro === k ? 'on' : ''}" data-mf="${k}">${t}</button>`)
        .join('') +
      `</div>` +
      (vis.length
        ? vis.map(x => filaMat(code, x, editable)).join('')
        : '<div class="empty" style="padding:1rem">Nada en este filtro.</div>') +
      (editable && vis.some(x => estadoMat(x) === 'pend')
        ? `<div class="mat-acc"><button class="btn btn-ghost" type="button" data-mtodo>` +
          `✓ Marcar como recibido todo lo que falta revisar aquí</button></div>`
        : '');
  }
  if (isJefe())
    html += `<div class="mat-acc"><button class="btn btn-ghost" type="button" data-msubir>📄 Reemplazar con otro Excel</button></div>`;
  cont.innerHTML = html;
}
/* inventario del proyecto: lo que llegó, con buscador (color o medida) y botón para pasar madera a sobrantes */
function inventarioProyectoHtml(code, items) {
  const disp = x => Math.max(0, (x.recibido || 0) - (x.aSobrantes || 0));
  const q = norm(estado.matBusca),
    bm = buscaMedida(q);
  let lista = items.filter(x => disp(x) > 0);
  if (q)
    lista = lista.filter(x => {
      const t = norm([x.nombre, x.color, x.detalle, x.medida].join(' '));
      return bm ? !bm.resto || t.includes(bm.resto) : t.includes(q);
    });
  if (bm)
    lista = lista
      .filter(esMadMat)
      .map(x => ({ x, d: cercania(x, bm).d }))
      .sort((a, b) => a.d - b.d)
      .map(o => o.x);
  const vacio = !items.some(x => disp(x) > 0);
  return (
    `<input class="search" id="mat-busca" type="search" placeholder="Buscar color o medida (ej. 600x400)"` +
    ` value="${esc(estado.matBusca)}">` +
    (vacio
      ? '<div class="empty" style="padding:1rem">Todavía no ha llegado material a este proyecto. Lo que se ' +
        'marque en Recepción aparece aquí.</div>'
      : !lista.length
        ? '<div class="empty" style="padding:1rem">Nada coincide.</div>'
        : lista
            .map(
              x =>
                `<div class="item sub pinv">` +
                (esMadMat(x) ? `<span class="sw" style="background:${swatch(x.color || '')}"></span>` : '') +
                ` <div class="item-main"><div class="item-name">${esc(x.nombre)}` +
                (esMadMat(x) ? ' · ' + esc(medMat(x)) + ' mm' : x.medida ? ' · ' + esc(x.medida) : '') +
                `</div> <div class="item-dim">${disp(x)} ${esc(unidadMat(x, disp(x)))} en el proyecto` +
                (x.aSobrantes ? ' · ' + x.aSobrantes + ' pasadas a sobrantes' : '') +
                `${x.detalle ? ' · ' + esc(x.detalle) : ''}</div></div> ` +
                (esMadMat(x) ? `<button class="btn btn-ghost btn-sm" type="button" data-masob="${esc(x.id)}">→ Sobrantes</button>` : '') +
                `</div>`,
            )
            .join(''))
  );
}
$('d-mat').addEventListener('input', e => {
  if (e.target.id === 'mat-busca') {
    estado.matBusca = e.target.value;
    const pos = e.target.selectionStart;
    renderMateriales();
    const i = $('mat-busca');
    if (i) {
      i.focus();
      i.setSelectionRange(pos, pos);
    }
  }
});
$('d-mat').addEventListener('click', async e => {
  const t = e.target,
    code = estado.current,
    items = Object.fromEntries(matItems(code).map(x => [x.id, x]));
  const b = sel => t.closest(sel);
  if (b('[data-msubir]')) {
    $('d-mat-file').value = '';
    $('d-mat-file').click();
    return;
  }
  if (b('[data-mv]')) {
    estado.matVista = b('[data-mv]').dataset.mv;
    estado.matEdit = null;
    renderMateriales();
    return;
  }
  if (b('[data-mt]')) {
    estado.matTab = b('[data-mt]').dataset.mt;
    estado.matEdit = null;
    renderMateriales();
    return;
  }
  if (b('[data-mf]')) {
    estado.matFiltro = b('[data-mf]').dataset.mf;
    estado.matEdit = null;
    renderMateriales();
    return;
  }
  if (b('[data-mok]')) {
    const x = items[b('[data-mok]').dataset.mok];
    if (x) marcarMat(code, x, x.cantidad || 0, '').catch(fail);
    return;
  }
  if (b('[data-mfalta]') || b('[data-mcambiar]')) {
    const x = items[(b('[data-mfalta]') || b('[data-mcambiar]')).dataset.mfalta || b('[data-mcambiar]').dataset.mcambiar];
    if (!x) return;
    estado.matEdit = x.id;
    matEditN = x.revisado ? x.recibido || 0 : 0;
    renderMateriales();
    return;
  }
  if (b('[data-mn]')) {
    const x = items[estado.matEdit];
    if (!x) return;
    matEditN = Math.max(0, Math.min(x.cantidad || 0, matEditN + parseInt(b('[data-mn]').dataset.mn, 10)));
    $('mat-n').textContent = String(matEditN);
    return;
  }
  if (b('[data-mcancel]')) {
    estado.matEdit = null;
    renderMateriales();
    return;
  }
  if (b('[data-mguardar]')) {
    const x = items[b('[data-mguardar]').dataset.mguardar];
    if (!x) return;
    const nota = ($('mat-nota').value || '').trim();
    estado.matEdit = null;
    marcarMat(code, x, matEditN, nota).catch(fail);
    return;
  }
  if (b('[data-mtodo]')) {
    const pend = matItems(code).filter(
      x =>
        (estado.matTab === 'pieza' ? esMadMat(x) : !esMadMat(x)) &&
        estadoMat(x) === 'pend' &&
        (estado.matFiltro === 'todo' || estado.matFiltro === 'pend'),
    );
    if (!pend.length || !confirm('¿Marcar ' + plural(pend.length, 'línea', 'líneas') + ' como recibidas completas?')) return;
    const up = {};
    pend.forEach(x => {
      Object.assign(up, {
        [x.id + '/recibido']: x.cantidad || 0,
        [x.id + '/revisado']: true,
        [x.id + '/por']: quien().slice(0, 60),
        [x.id + '/at']: TS,
      });
    });
    try {
      await db.ref('taller/materiales/' + code + '/items').update(up);
      await logMat(
        code,
        'marcó como recibidas ' + plural(pend.length, 'línea', 'líneas') + ' de ' + (estado.matTab === 'pieza' ? 'madera' : 'herrajes'),
      );
      toast('Recibido ✓');
    } catch (err) {
      fail(err);
    }
    return;
  }
  if (b('[data-musar]')) {
    const [mid, iid] = b('[data-musar]').dataset.musar.split('|'),
      x = items[mid],
      it = estado.inventario[iid];
    if (!x || !it) return;
    if (
      !confirm(
        '¿Sacar 1 ' +
          it.color +
          ' ' +
          medidaTabla(it) +
          (idDe(it) ? ' (' + idDe(it) + ')' : '') +
          ' de sobrantes para cubrir ' +
          faltaMat(x) +
          ' ' +
          unidadMat(x, faltaMat(x)) +
          ' de ' +
          x.nombre +
          ' ' +
          medMat(x) +
          '?',
      )
    )
      return;
    try {
      const ok = await moveQty(iid, -1, 'salida', { proyecto: code, nota: ('Para faltante: ' + x.nombre + ' ' + medMat(x)).slice(0, 300) });
      if (!ok) return;
      await db.ref('taller/materiales/' + code + '/items/' + mid).update({
        deSobrantes: (x.deSobrantes || 0) + faltaMat(x),
        usoSobrante: (idDe(it) || it.color + ' ' + medidaTabla(it)).slice(0, 120),
        por: quien().slice(0, 60),
        at: TS,
      });
      await logMat(code, 'cubrió ' + faltaMat(x) + ' ' + x.nombre + ' ' + medMat(x) + ' con ' + (idDe(it) || it.color) + ' de sobrantes');
      toast('Listo: se sacó de sobrantes para este proyecto');
    } catch (err) {
      fail(err);
    }
    return;
  }
  if (b('[data-masob]')) {
    abrirASob(code, items[b('[data-masob]').dataset.masob]);
    return;
  }
});
export const logMat = (code, texto) =>
  db.ref('taller/materiales/' + code + '/log').push({ texto: (quien() + ' ' + texto).slice(0, 300), por: quien().slice(0, 60), at: TS });
async function marcarMat(code, x, n, nota) {
  await db
    .ref('taller/materiales/' + code + '/items/' + x.id)
    .update({ recibido: n, revisado: true, nota: nota.slice(0, 300), por: quien().slice(0, 60), at: TS });
  await logMat(code, 'marcó ' + x.nombre + ' ' + medMat(x) + ': llegaron ' + n + ' de ' + (x.cantidad || 0) + (nota ? ' · ' + nota : ''));
}
