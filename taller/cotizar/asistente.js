/* Cotización nueva: las 5 preguntas. */
import { estado } from './estado.js';
import { ALTOS, MUESTRAS, TIPOS, esc, muestra } from './datos.js';
import { $, nid, ui } from './base.js';
import { guardar } from './nube.js';
import { render } from './pantalla.js';

/* asistente de 5 preguntas */
const PREG = [
  '¿Nombre del cliente?',
  '¿Dónde es el proyecto?',
  '¿Qué incluye el proyecto?',
  '¿Color de la madera?',
  'Teléfono del cliente',
];
export function vWizard() {
  const w =
    ui.wz ||
    (ui.wz = { paso: 1, cliente: '', ubicacion: '', n: { cocina: 0, closet: 0, tv: 0, otro: 0 }, color: '', telefono: '', cbusca: '' });
  const dots = [1, 2, 3, 4, 5].map(i => `<i class="${i <= w.paso ? 'on' : ''}"></i>`).join('');
  let cuerpo = '';
  if (w.paso === 1)
    cuerpo =
      `<input class="wz-in" id="wz-in" autocomplete="off" autocapitalize="words" maxlength="80" placeholder="Ej.: ` +
      `Carolina Pérez" value="${esc(w.cliente)}" enterkeyhint="next">`;
  if (w.paso === 2)
    cuerpo =
      `<input class="wz-in" id="wz-in" autocomplete="off" maxlength="120" placeholder="Ciudad, barrio o dirección"` +
      ` value="${esc(w.ubicacion)}" enterkeyhint="next">`;
  if (w.paso === 3)
    cuerpo =
      `<p class="wz-help">Marca todo lo que se va a hacer. Los closets pueden ser de varios cuartos.</p><div` +
      ` class="wz-tipos">` +
      Object.keys(TIPOS)
        .map(
          t =>
            `<div class="wz-tipo ${w.n[t] ? 'on' : ''}"> <button type="button" class="wz-tname" data-wt="${t}">` +
            `${t === 'closet' ? 'Closets' : TIPOS[t].n}</button> <div class="wz-cnt"><button type="button" data-wm="${t}"` +
            ` aria-label="Menos">−</button><b>${w.n[t]}</b><button type="button" data-wp="${t}" aria-label="Más">+</button>` +
            `</div> </div>`,
        )
        .join('') +
      `</div>`;
  if (w.paso === 4) {
    const q = estado.ctx.norm(w.cbusca);
    const cs = estado.ctx.colores().filter(c => !q || estado.ctx.norm(c.nombre).includes(q));
    cuerpo =
      `${w.color ? detalleColor(w.color) : ''}<input class="search" id="wz-cbusca" type="search"` +
      ` placeholder="Buscar color" value="${esc(w.cbusca)}"> <div class="wz-colores"><button type="button"` +
      ` class="wz-color ${!w.color ? 'on' : ''}" data-wc="">Aún no se sabe</button>` +
      cs
        .map(
          c =>
            `<button type="button" class="wz-color ${w.color === c.nombre ? 'on' : ''}" data-wc="${esc(c.nombre)}">` +
            `${muestra(c.nombre)}<span>${esc(c.nombre)}<small>${esc(c.marca)}</small></span></button>`,
        )
        .join('') +
      `</div>`;
  }
  if (w.paso === 5)
    cuerpo =
      `<p class="wz-help">Opcional, para escribirle por WhatsApp.</p><input class="wz-in" id="wz-in" type="tel"` +
      ` inputmode="tel" autocomplete="off" maxlength="30" placeholder="300 123 4567"` +
      ` value="${esc(w.telefono)}" enterkeyhint="done">`;
  return (
    `<form class="wz" id="wz" novalidate> <div class="wz-dots" aria-label="Pregunta ${w.paso} de 5">${dots}</div> <p` +
    ` class="wz-n">Pregunta ${w.paso} de 5</p> <h2 class="wz-q">${PREG[w.paso - 1]}</h2> ${cuerpo} <p class="err"` +
    ` id="wz-err"></p> <div class="wz-nav">` +
    (w.paso > 1
      ? '<button class="btn btn-ghost" type="button" id="wz-atras">Atrás</button>'
      : '<button class="btn btn-ghost" type="button" data-ir="cotizar">Cancelar</button>') +
    ` <button class="btn" type="submit" id="wz-sig">${w.paso === 5 ? 'Crear cotización' : 'Siguiente'}</button>` +
    `</div> </form>`
  );
}
/* color elegido: muestra grande y, si se pide, foto de la textura y un ejemplo del catálogo de Madecentro */
function detalleColor(nombre) {
  const i = MUESTRAS.indexOf(nombre),
    cat = window.CHCatalogo && CHCatalogo.de(nombre);
  let h =
    `<div class="cz-colsel"><span class="cz-mu grande" ` +
    (i < 0 ? '' : `style="background-position:${(i % 6) * 20}% ${Math.floor(i / 6) * 20}%"`) +
    `></span> <div><b>${esc(nombre)}</b>` +
    (cat ? `<button type="button" class="cz-link" data-vercolor>${ui.verColor ? 'Ocultar detalle' : 'Ver más detalle'}</button>` : '') +
    `</div></div>`;
  if (cat && ui.verColor)
    h +=
      `<div class="cz-colfotos"> <figure><img` +
      ` src="${esc(cat.textura)}" alt="Textura ${esc(nombre)}" loading="lazy" onerror="this.closest('figure').classList.add('sin')">` +
      `<figcaption>Textura</figcaption></figure> ` +
      (cat.ambiente
        ? `<figure><img` +
          ` src="${esc(cat.ambiente)}" alt="Ejemplo con ${esc(nombre)}" loading="lazy" onerror="this.closest('figure').classList.add('sin')">` +
          `<figcaption>Ejemplo del catálogo</figcaption></figure>`
        : '') +
      ` <p class="cz-hint">Fotos de Madecentro (necesitan internet). <a href="${esc(cat.url)}" target="_blank"` +
      ` rel="noopener">Ver en madecentro.com</a></p></div>`;
  return h;
}
export function wzTomar() {
  const w = ui.wz,
    inp = $('wz-in');
  if (!inp) return;
  if (w.paso === 1) w.cliente = inp.value.trim();
  if (w.paso === 2) w.ubicacion = inp.value.trim();
  if (w.paso === 5) w.telefono = inp.value.trim();
}
export function wzSiguiente() {
  const w = ui.wz;
  wzTomar();
  const err = m => {
    $('wz-err').textContent = m;
    const i = $('wz-in');
    if (i) i.focus();
  };
  if (w.paso === 1 && !w.cliente) return err('Escribe el nombre del cliente.');
  if (w.paso === 2 && !w.ubicacion) return err('Escribe dónde es el proyecto.');
  if (w.paso === 3 && !Object.values(w.n).some(Boolean)) return err('Marca al menos un espacio.');
  if (w.paso < 5) {
    w.paso++;
    render();
    const i = $('wz-in');
    if (i) i.focus();
    return;
  }
  crear();
}
export function nombresEsp(n) {
  const out = [];
  const add = (tipo, nombre) =>
    out.push({
      id: nid('e'),
      tipo,
      nombre,
      forma: null,
      techo: ALTOS.techo,
      medido: false,
      notas: '',
      tramos: [],
      bloques: [],
      paredes: {},
    });
  for (let i = 0; i < n.cocina; i++) add('cocina', n.cocina > 1 ? 'Cocina ' + (i + 1) : 'Cocina');
  for (let i = 0; i < n.closet; i++) add('closet', i === 0 ? 'Closet principal' : 'Closet cuarto ' + (i + 1));
  for (let i = 0; i < n.tv; i++) add('tv', n.tv > 1 ? 'Mueble de TV ' + (i + 1) : 'Mueble de TV');
  for (let i = 0; i < n.otro; i++) add('otro', n.otro > 1 ? 'Otro mueble ' + (i + 1) : 'Otro mueble');
  return out;
}
function crear() {
  const w = ui.wz;
  const c = {
    id: nid('c'),
    cliente: w.cliente.slice(0, 80),
    ubicacion: w.ubicacion.slice(0, 120),
    telefono: w.telefono.slice(0, 30),
    color: w.color,
    estado: 'medicion',
    creado: Date.now(),
    espacios: nombresEsp(w.n),
  };
  guardar(c);
  ui.wz = null;
  estado.ctx.toast('Cotización creada · ahora mide cada espacio');
  location.hash = 'q-' + c.id;
}
