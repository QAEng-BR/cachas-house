/* Partes, piezas y herrajes de una pared, con el color de cada módulo. Es la única fuente del despiece. */
import { estado } from './estado.js';
import { ALTOS, MUESTRAS, RB, esc, fmt, muestra } from './datos.js';
import { zonasDe } from './geometria.js';
import { ui } from './base.js';
import { SU } from './sueltos.js';
import { color2Esp, colorEsp } from './colores.js';
import { cocinaDe } from './cocina.js';
import { tvDe } from './tv.js';
import { bajosVentana, closetDe } from './closet.js';
import { actual } from './edicion.js';

/* despiece de una pared por color (lo usa la cotización dentro de Proyectos: operacion.js) */
/* todo lo que se fabrica en una pared, mueble por mueble, con su color y su despiece. De aquí salen los colores por módulo, el despiece,
   el presupuesto (propuestas/) y los planos del taller (planos/). k = clave para guardar su color; n = cuánto cuenta como módulo */
/** @param {Espacio} e @param {Pared} p @returns {Parte[]} */
export function partesPared(e, p) {
  const z = zonasDe(e, p.s),
    base = colorEsp(e),
    arriba = color2Esp(e) || base,
    out = [],
    H = e.techo || ALTOS.techo;
  const col = e.tipo === 'cocina' ? (z.mod || {}).col : e.tipo === 'tv' ? (z.tv || {}).col : (z.cl || {}).col,
    C = col || {};
  const add = (k, cod, grupo, nombre, def, d, mas = {}) =>
    out.push({ k, cod, grupo, nombre, def, color: (k && C[k]) || def, propio: !!(k && C[k]), d, n: 1, ...mas });
  if (e.tipo === 'cocina' && (z.bajos || z.altos)) {
    const lay = cocinaDe(e, p, z),
      nada = { ...lay, bajos: [], altos: [], golas: [], rellenos: [], sinPanel: true },
      D = x => CHBiblio.despieceCocina({ ...nada, ...x }, H);
    let b = 0,
      a = 0;
    for (const m of lay.bajos)
      if (m.tipo !== '_nevera')
        add(m.key, 'B' + ++b, 'bajos', CHBiblio.BAJOS[m.tipo] || 'Mueble bajo', base, D({ bajos: [m] }), {
          m,
          torre: /^torre/.test(m.tipo),
        });
    for (const g of lay.golas) add('', '', 'bajos', 'Gola superior corrida', base, g, { n: 0 });
    for (const m of lay.bajos)
      if (m.tipo === '_nevera' && m.tablas.length) add('', '', 'alacenas', 'Tabla de la nevera', arriba, D({ bajos: [m] }), { n: 0, m });
    for (const m of lay.altos) {
      a++;
      if (m.tipo !== 'ninguna') add(m.key, 'A' + a, 'alacenas', CHBiblio.ALTAS[m.tipo] || 'Alacena', arriba, D({ altos: [m] }), { m });
    }
    const luz = CHBiblio.panelLuz(lay.altos);
    if (luz) add('', '', 'alacenas', 'Panel de luz LED', arriba, luz, { n: 0 });
    for (const q of lay.rellenos)
      add('', '', q.zona === 'alto' ? 'alacenas' : 'bajos', 'Relleno', q.zona === 'alto' ? arriba : base, D({ rellenos: [q] }), { n: 0 });
  }
  if (z.closet) {
    const lay = closetDe(e, p, z),
      tp = (z.cl || {}).tipoP,
      corr = tp === 'corredizas',
      walk = tp === 'walkin',
      M = CHBiblio.MODULOS;
    for (const c of lay.cuerpos)
      add(
        'c' + c.i,
        'C' + (c.i + 1),
        'cuerpos',
        CHBiblio.DIST[c.dist],
        base,
        M.closet.despiece({ w: c.w, h: lay.alto, f: lay.fondo, dist: c.dist, puertas: !corr && !walk, opt: c.opt }),
        { m: c },
      );
    if (lay.maletero)
      for (const c of lay.cuerpos)
        add(
          'm' + c.i,
          'MA' + (c.i + 1),
          'maleteros',
          'Maletero',
          arriba,
          CHBiblio.despieceMaletero({ w: c.w, h: lay.maletero, f: lay.fondo, puertas: !walk }),
          { n: 0.5, m: c },
        );
    if (corr && lay.cuerpos.length) {
      const a = lay.cuerpos[0].x,
        b = lay.cuerpos[lay.cuerpos.length - 1];
      add('pc', 'PC', 'puertas', 'Puertas corredizas', base, CHBiblio.corredizas(b.x + b.w - a, lay.alto), { n: 0 });
    }
    bajosVentana(e, p, z).forEach((v, i) =>
      add(
        'bv' + i,
        'BV' + (i + 1),
        'bajo la ventana',
        CHBiblio.BAJO_VENTANA[v.tipo],
        base,
        CHBiblio.moduloBajoVentana(v.tipo, v.w, v.h, lay.fondo),
        { m: v },
      ),
    );
  }
  if (e.tipo === 'tv' && z.mueble) {
    const lay = tvDe(e, p, z),
      nada = { ...lay, mods: [], verts: [], tabla: null, rec: null };
    for (const m of lay.mods)
      add('m' + m.i, 'M' + (m.i + 1), 'mueble', CHBiblio.TVTIPOS[m.tipo], base, CHBiblio.moduloTV(m.tipo, m.w, lay.alto, lay.fondo), { m });
    add(
      '',
      '',
      'mueble',
      lay.flotante ? 'Cubierta, puntas y anclaje' : 'Cubierta, puntas y zócalo',
      base,
      CHBiblio.despieceTV(nada, 'abajo'),
      { n: 0 },
    );
    lay.verts.forEach((v, i) =>
      add(
        'v' + v.lado,
        'V' + (i + 1),
        'verticales',
        CHBiblio.VERTICAL[v.tipo],
        arriba,
        CHBiblio.moduloVertical(v.tipo, v.w, v.h, v.f, v.apoyo),
        { m: v },
      ),
    );
    if (lay.tabla)
      add('tabla', 'T', 'tabla', 'Tabla detrás del TV', arriba, CHBiblio.despieceTV({ ...nada, tabla: lay.tabla }, 'arriba'), { n: 0.5 });
    if (lay.rec)
      add('rec', 'L', 'listones', 'Recubrimiento con listones', arriba, CHBiblio.despieceTV({ ...nada, rec: lay.rec }, 'arriba'), { n: 2 });
  }
  (z.sueltos || []).forEach((m, i) => {
    const S = SU()[m.cat],
      def = /^(alto|maletero)$/.test(m.cat) ? arriba : base;
    out.push({
      k: '',
      cod: 'S' + (i + 1),
      grupo: 'sueltos',
      nombre: `${S.n}: ${S.tipos[m.tipo] || m.tipo}`,
      def,
      color: m.color || def,
      propio: !!m.color,
      d: CHBiblio.moduloSuelto(m),
      n: 1,
      m,
    });
  });
  return out;
}
export const claseDe = (e, p, k, def) => {
  const c = colorDe(e, p, k, '');
  return MUESTRAS.includes(c) ? ' mc' + MUESTRAS.indexOf(c) : def;
};
export const colorDe = (e, p, k, def) => {
  const z = zonasDe(e, p.s),
    c = ((e.tipo === 'cocina' ? z.mod : e.tipo === 'tv' ? z.tv : z.cl) || {}).col || {};
  return c[k] || def;
};
/* despiece de una pared separado por color (se ve en Proyectos) */
export function despiecePared(e, p) {
  const por = new Map();
  partesPared(e, p).forEach(x => {
    if (!por.has(x.color)) por.set(x.color, []);
    por.get(x.color).push(x);
  });
  return [...por]
    .map(
      ([c, xs]) =>
        (por.size > 1
          ? `<h4 class="cz-dcol">${muestra(c)} ${esc(c || 'Color por definir')} · ${[...new Set(xs.map(x => x.grupo))].join(' y ')}</h4>`
          : '') + tablaDespiece(CHBiblio.juntar(xs.map(x => x.d))),
    )
    .join('');
}
/* cambiar el color de varios módulos a la vez: se marcan con la casilla (o tocándolos en el dibujo desde la tarjeta Colores) y se escoge el color */
export const marcados = () => {
  const r = actual(),
    k = r ? r.e.id + '/' + ui.pared[r.e.id] : '';
  if (ui.marc.de !== k) ui.marc = { de: k, s: new Set() };
  return ui.marc.s;
};
export const casilla = x =>
  `<label class="cz-mk"><input type="checkbox"` +
  ` data-marc="${esc(x.k)}" ${marcados().has(x.k) ? 'checked' : ''} aria-label="Marcar ${x.cod} para cambiarle el color">` +
  `</label>`;
export function barraColor() {
  const n = marcados().size;
  if (!n) return '';
  return (
    `<div class="cz-aplica" role="group" aria-label="Color de los módulos marcados"><b>` +
    `${n === 1 ? '1 marcado' : n + ' marcados'}</b><select data-mcolor aria-label="Color para los marcados"><option` +
    ` value="" selected disabled>Escoge el color…</option><option value="-">Quitar color propio</option>` +
    estado.ctx
      .colores()
      .map(x => `<option value="${esc(x.nombre)}">${esc(x.nombre)}</option>`)
      .join('') +
    `</select><button type="button" class="cz-link" data-mnada>Desmarcar</button></div>`
  );
}
const TIT_G = {
  bajos: 'Muebles de abajo',
  alacenas: 'Alacenas',
  cuerpos: 'Cuerpos',
  maleteros: 'Maleteros',
  puertas: 'Puertas corredizas',
  'bajo la ventana': 'Bajo la ventana',
  mueble: 'Módulos del mueble',
  verticales: 'Verticales',
  tabla: 'Tabla del TV',
  listones: 'Listones',
};
export function listaColores(e, p) {
  const L = partesPared(e, p).filter(x => x.k),
    gs = [...new Set(L.map(x => x.grupo))],
    s = marcados();
  return (
    gs
      .map(g => {
        const xs = L.filter(x => x.grupo === g),
          todos = xs.every(x => s.has(x.k));
        return (
          `<div class="cz-mg"><div class="cz-clh"><b>${TIT_G[g] || g}</b>` +
          (xs.length > 1
            ? `<button type="button" class="cz-link" data-mgrupo="${esc(xs.map(x => x.k).join('|'))}">` +
              `${todos ? 'Desmarcar' : 'Marcar todos'}</button>`
            : '') +
          `</div> <div class="cz-mks">` +
          xs
            .map(
              x =>
                `<label class="cz-mch ${s.has(x.k) ? 'on' : ''}"><input type="checkbox"` +
                ` data-marc="${esc(x.k)}" ${s.has(x.k) ? 'checked' : ''}><span>${x.cod}</span>${muestra(x.color)}</label>`,
            )
            .join('') +
          `</div></div>`
        );
      })
      .join('') +
    `${barraColor()} <p class="cz-hint">` +
    `Marca uno o varios módulos (aquí o tocándolos en el dibujo) y escoge su color.</p>`
  );
}
function tablaDespiece(d) {
  return (
    `<div class="cz-desp"><table><thead><tr><th>Pieza</th><th>Cant.</th><th>Largo × ancho</th><th>Gr.</th><th>` +
    `Cantos</th></tr></thead><tbody>` +
    d.piezas
      .map(
        x =>
          `<tr><td>${esc(x.nombre)}${x.detalle ? `<small>${esc(x.detalle)}</small>` : ''}</td><td>${x.cant}</td><td>` +
          `${fmt(x.largo)} × ${fmt(x.ancho)}</td><td>${x.grosor}</td><td>${esc(x.cantos)}</td></tr>`,
      )
      .join('') +
    `</tbody></table> <p class="cz-hint"><b>Herrajes:</b> ` +
    (d.herrajes.map(h => `${h.unidad === 'm' ? String(h.cant).replace('.', ',') : h.cant} ${esc(h.nombre)}`).join(' · ') || 'ninguno') +
    `</p> <p class="cz-hint">Por proyecto: ` +
    RB.porProyecto.map(h => `${h.cant} ${esc(h.nombre.toLowerCase())}`).join(' · ') +
    ` (va una vez en la cotización, no por módulo).</p></div>`
  );
}
export function despieceDe(lay, tipoP, parte, bvs = []) {
  const M = CHBiblio.MODULOS,
    ds = [],
    corr = tipoP === 'corredizas',
    walk = tipoP === 'walkin';
  for (const c of lay.cuerpos) {
    if (parte !== 'arriba')
      ds.push(M.closet.despiece({ w: c.w, h: lay.alto, f: lay.fondo, dist: c.dist, puertas: !corr && !walk, opt: c.opt }));
    if (lay.maletero && parte !== 'abajo') ds.push(CHBiblio.despieceMaletero({ w: c.w, h: lay.maletero, f: lay.fondo, puertas: !walk }));
  }
  if (parte !== 'arriba') {
    if (corr && lay.cuerpos.length) {
      const a = lay.cuerpos[0].x,
        b = lay.cuerpos[lay.cuerpos.length - 1];
      ds.push(CHBiblio.corredizas(b.x + b.w - a, lay.alto));
    }
    for (const v of bvs) ds.push(CHBiblio.moduloBajoVentana(v.tipo, v.w, v.h, lay.fondo));
  }
  return CHBiblio.juntar(ds);
}
