/* Una cotización: datos del cliente, WhatsApp y sus espacios. */
import { estado } from './estado.js';
import { FORMAS, TIPOS, esc, fmt, muestra } from './datos.js';
import { paredes } from './geometria.js';
import { ui } from './base.js';
import { sync } from './pantalla.js';
import { confirmarBorrar } from './lista.js';
import { choquesEsp } from './choques.js';

/* una cotización: datos y espacios */
export function waLink(t) {
  let d = String(t || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length === 10 && d[0] === '3') d = '57' + d;
  return 'https://wa.me/' + d;
}
export function vCot(c) {
  const es = c.espacios || [],
    med = es.filter(e => e.medido).length;
  const wa = waLink(c.telefono);
  const datos = ui.editar
    ? `<form class="cz-datos cz-edit" id="cz-edit"> <label>Cliente<input id="qe-cliente" maxlength="80"` +
      ` value="${esc(c.cliente)}"></label> <label>Ubicación<input id="qe-ubi" maxlength="120"` +
      ` value="${esc(c.ubicacion)}"></label> <label>Teléfono<input id="qe-tel" type="tel" inputmode="tel"` +
      ` maxlength="30" value="${esc(c.telefono || '')}"></label> <label>Color<select id="qe-color"><option value="">` +
      `Aún no se sabe</option>` +
      estado.ctx
        .colores()
        .map(x => `<option ${x.nombre === c.color ? 'selected' : ''}>${esc(x.nombre)}</option>`)
        .join('') +
      `</select></label> <div class="row-btns"><button class="btn btn-ghost btn-sm" type="button" id="qe-cancel">` +
      `Cancelar</button><button class="btn btn-sm" type="submit">Guardar</button></div> </form>`
    : `<div class="cz-datos"> <div class="cz-dh"><div><b>${esc(c.cliente)}</b><span>${esc(c.ubicacion)}</span></div>` +
      `<button class="btn btn-ghost btn-sm" type="button" id="cz-editar">Editar</button><button class="cz-del cz-del2"` +
      ` type="button" data-delcot="${esc(c.id)}" aria-label="Borrar cotización" title="Borrar cotización">🗑</button>` +
      `</div> ${ui.confirm === 'del:' + c.id ? confirmarBorrar(c) : ''} <div class="cz-dl">` +
      (c.color
        ? `<span class="cz-chip cz-chipc">${muestra(c.color)}${esc(c.color)}</span>`
        : '<span class="cz-chip">🎨 color por definir</span>') +
      ` ` +
      (c.telefono
        ? wa
          ? `<a class="cz-chip wa" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp ${esc(c.telefono)}</a>`
          : `<span class="cz-chip">${esc(c.telefono)}</span>`
        : '') +
      `</div> </div>`;
  const tipos = Object.keys(TIPOS)
    .map(t => `<button class="btn btn-ghost btn-sm" type="button" data-addesp="${t}">${TIPOS[t].n}</button>`)
    .join('');
  const listos = es.length && med === es.length;
  return (
    `${datos}${sync()} <div class="h-sec"><h2>Espacios</h2><span>${med} de ${es.length} medidos</span></div> <div` +
    ` class="cz-esps">` +
    es
      .map(e => {
        const P = paredes(e),
          sin = P.filter(p => !p.s.ok).length;
        const est = choquesEsp(e).length
          ? ['warn', '⚠ Muebles cruzados']
          : e.medido
            ? ['ok', 'Medido ✓']
            : P.length
              ? ['wait', sin ? 'Faltan ' + sin + (sin > 1 ? ' medidas' : ' medida') : 'En proceso']
              : ['', 'Sin medir'];
        return (
          `<button class="cz-espr" type="button" data-esp="${esc(e.id)}"><span class="cz-espn"><b>${esc(e.nombre)}</b>` +
          `<small>` +
          (e.forma ? FORMAS[e.forma][0] + (P.length ? ' · ' + P.map(p => fmt(p.s.l)).join(' + ') + ' mm' : '') : TIPOS[e.tipo].n) +
          `</small></span><span class="cz-chip ${est[0]}">${est[1]}</span></button>`
        );
      })
      .join('') +
    `</div> ` +
    (ui.otroTipo
      ? `<div class="cz-addesp">${tipos}</div>`
      : '<button class="btn btn-ghost" type="button" id="cz-addesp">+ Agregar espacio</button>') +
    ` <div class="cz-sig"> <button class="btn btn-dark"` +
    ` type="button" ${listos ? `data-ir="q-${esc(c.id)}/propuestas"` : 'disabled'} id="cz-prop">` +
    `Ver propuestas y 3D</button> <p class="muted">` +
    (listos ? 'Todo medido: escoge una propuesta por espacio y mírala en 3D.' : 'Primero mide todos los espacios.') +
    `</p> </div> ` +
    (c.finalizada && !estado.ctx.hay('proyectos')
      ? `<button class="btn btn-ghost" type="button" data-ir="c-${esc(c.id)}">Presupuesto, despiece y planos</button>`
      : '') +
    ` <button class="btn btn-danger" type="button" id="cz-borrar">` +
    (ui.confirm === 'cot' ? 'Toca otra vez para borrar la cotización' : 'Borrar cotización') +
    `</button>`
  );
}
