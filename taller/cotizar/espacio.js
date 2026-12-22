/* Un espacio: encabezado, pasos, diseños listos y forma. */
import { estado } from './estado.js';
import { FORMAS, TIPOS, esc, muestra } from './datos.js';
import { paredes } from './geometria.js';
import { ui } from './base.js';
import { sync } from './pantalla.js';
import { destino, pasoDe } from './tarjetas.js';
import { vPlanta } from './planta.js';
import { vFrente } from './frente.js';
import { selColor2 } from './colores.js';

export function vEspacio(c, e) {
  const paso = pasoDe(e);
  const tabs = [
    ['forma', '1 Forma'],
    ['planta', '2 Planta'],
    ['frente', '3 Frente'],
  ]
    .map(
      ([k, n]) =>
        `<button type="button" class="${paso === k ? 'on' : ''}"` +
        ` data-paso="${k}" ${k !== 'forma' && !e.forma ? 'disabled' : ''}>${n}</button>`,
    )
    .join('');
  let cuerpo = '';
  if (paso === 'forma') cuerpo = vForma(c, e);
  if (paso === 'planta') cuerpo = vPlanta(e);
  if (paso === 'frente') cuerpo = vFrente(e);
  return (
    `<div class="cz-ehead"><button class="cz-back" type="button" data-ir="q-${esc(c.id)}">← ${esc(c.cliente)}` +
    `</button>${sync()}</div> <div class="seg cz-pasos">${tabs}</div> ${cuerpo} ` +
    (paso !== 'forma' && paredes(e).length ? '<button class="btn btn-dark cz-v3d" type="button" data-v3d>Ver en 3D</button>' : '') +
    ` ` +
    (e.forma && (estado.verTodo || e.medido || !paredes(e).length || (paso === 'frente' && !destino(e, 1)))
      ? `<label class="cz-notas">Notas de la visita<textarea id="cz-notas" rows="2" maxlength="1000" placeholder="Ej.: ` +
        `la pared de la estufa no está a plomo">${esc(e.notas || '')}</textarea></label> <button` +
        ` class="btn ${e.medido ? 'btn-ghost' : ''}" type="button" id="cz-medido">` +
        (e.medido ? '✓ Espacio medido · marcar como pendiente' : 'Listo · espacio medido ✓') +
        `</button>`
      : '')
  );
}
/* diseños listos: se escogen en una lista y se ve la foto antes de usarlos */
function selPreset(e) {
  const L = CHPresets.lista(e.tipo);
  if (!L.length) return '';
  const id = ui.pre[e.id] !== undefined ? ui.pre[e.id] : e.preset || '',
    q = L.find(x => x.id === id);
  return (
    `<div class="cz-pres"><label>Diseño listo<select id="cz-pre"><option value="">Escoge uno para empezar</option>` +
    L.map(
      x => `<option value="${x.id}" ${x.id === id ? 'selected' : ''}>${x.n}: ${x.d.charAt(0).toLowerCase() + x.d.slice(1)}</option>`,
    ).join('') +
    `</select></label> ` +
    (q
      ? `<img src="img/presets/${q.id}.jpg" alt="Diseño ${q.n}" width="480" height="320"> ` +
        (ui.confirm === 'pre:' + q.id
          ? '<p class="cz-aviso">Se reemplazan los muebles de este espacio. Toca otra vez para seguir.</p>'
          : '') +
        ` <button type="button" class="btn" data-preset="${q.id}">` +
        (e.preset === q.id ? 'Volver a este diseño' : 'Usar este diseño') +
        `</button>`
      : '') +
    `</div>`
  );
}
function vForma(c, e) {
  const T = TIPOS[e.tipo];
  return (
    `<div class="cz-fdat"> <label>Nombre<input id="qf-nombre" maxlength="60" value="${esc(e.nombre)}">` +
    `</label> <label>Color ${muestra(e.color || c.color)}<select id="qf-color"><option value="">` +
    `Igual a la cotización${c.color ? ' (' + esc(c.color) + ')' : ''}</option>` +
    estado.ctx
      .colores()
      .map(x => `<option ${x.nombre === e.color ? 'selected' : ''}>${esc(x.nombre)}</option>`)
      .join('') +
    `</select></label> ${selColor2(e, 'id="qf-color2"')} </div> ${selPreset(e)} <h3 class="cz-h3">` +
    (CHPresets.lista(e.tipo).length ? 'O escoge la forma y ármalo' : '¿Qué forma tiene?') +
    `</h3> <div class="cz-formas">` +
    T.formas
      .map(
        f =>
          `<button type="button" class="cz-forma ${e.forma === f ? 'on' : ''}" data-forma="${f}"> <svg viewBox="0 0 40 36"` +
          ` aria-hidden="true"><path d="${FORMAS[f][1]}"/></svg><span>${FORMAS[f][0]}</span></button>`,
      )
      .join('') +
    `</div> ` +
    (ui.confirm && ui.confirm.startsWith('forma:')
      ? `<p class="cz-aviso">Ya hay paredes dibujadas. Toca otra vez <b>${FORMAS[ui.confirm.slice(6)][0]}</b> para reemplazarlas.</p>`
      : '') +
    ` <button class="btn btn-ghost btn-sm cz-delesp" type="button" id="cz-delesp">` +
    (ui.confirm === 'esp' ? 'Toca otra vez para quitar este espacio' : 'Quitar este espacio') +
    `</button>`
  );
}
