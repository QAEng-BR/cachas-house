/* Paso a paso por tarjetas dentro de un espacio: qué tarjeta sigue y a dónde llevan Atrás y Siguiente. */
import { estado } from './estado.js';
import { esc } from './datos.js';
import { paredes, zonasDe } from './geometria.js';
import { ui } from './base.js';
import { closetDe } from './closet.js';

/* Tarjetas: lo que hay que llenar va por partes (Atrás / Siguiente). Todas están en la página; solo se ve la activa.
   «Ver todo junto» las muestra de una vez (queda guardado en el equipo). */
export const LS_TODO = 'ch-cz-todo';
try {
  estado.verTodo = localStorage.getItem(LS_TODO) === '1';
} catch (x) {
  /* sin almacenamiento */
}
export const cardKey = e => e.id + ':' + pasoDe(e);
export function cardDe(e, S) {
  const k = ui.card[cardKey(e)];
  return S.some(s => s.k === k) ? k : S[0].k;
}
export function ponerCard(e, k) {
  ui.card[cardKey(e)] = k;
  if (k !== 'dentro') ui.cuerpo = null;
  else if (ui.cuerpo == null) ui.cuerpo = 0;
  if (k !== 'sueltos') {
    ui.suelto = null;
    ui.suAgregar = false;
  }
  ui.mod = null;
}
export function tarjetas(e, S) {
  const act = cardDe(e, S),
    i = S.findIndex(s => s.k === act),
    sig = destino(e, 1),
    atr = destino(e, -1);
  return (
    `<div class="cz-tar ${estado.verTodo ? 'todo' : ''}"> <nav class="cz-prog" aria-label="Partes por llenar"><p><b>` +
    `${esc(S[i].t)}</b> <small>${i + 1} de ${S.length}</small></p><div>` +
    S.map(
      (s, k) =>
        `<button type="button" data-card="${s.k}"` +
        ` class="${k === i ? 'on' : k < i ? 'ya' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${k + 1}. ${esc(s.t)}"` +
        ` title="${esc(s.t)}">${k + 1}</button>`,
    ).join('') +
    `</div></nav> ` +
    S.map(
      s => `<section class="cz-sec ${s.k === act ? 'on' : ''}" data-sec="${s.k}"><h3 class="cz-h3">${esc(s.t)}</h3>${s.h}</section>`,
    ).join('') +
    ` <div class="cz-nav">` +
    (atr ? `<button type="button" class="btn btn-ghost" data-atr>← ${esc(atr.t)}</button>` : '') +
    (sig ? `<button type="button" class="btn" data-sig>${esc(sig.t)} →</button>` : '') +
    `</div> <button type="button" class="cz-link cz-todob" data-todo>` +
    `${estado.verTodo ? 'Ver por partes' : 'Ver todo junto'}</button></div>`
  );
}
/* a dónde llevan Atrás (-1) y Siguiente (1): la tarjeta vecina, la otra pared o el otro paso. null = ya no hay más */
export const TAR_PLANTA = [
  { k: 'medidas', t: 'Medidas de las paredes' },
  { k: 'elementos', t: 'Lo que ya está fijo' },
];
export function destino(e, dir) {
  const paso = pasoDe(e),
    P = paredes(e);
  if (paso === 'planta') {
    const i = TAR_PLANTA.findIndex(s => s.k === cardDe(e, TAR_PLANTA)) + dir;
    if (TAR_PLANTA[i]) return { t: dir > 0 ? 'Siguiente' : 'Atrás', ir: () => ponerCard(e, TAR_PLANTA[i].k) };
    if (dir < 0)
      return {
        t: 'Forma',
        ir: () => {
          ui.paso[e.id] = 'forma';
        },
      };
    return P.length
      ? {
          t: 'Seguir con los muebles',
          ir: () => {
            ui.paso[e.id] = 'frente';
            ui.pared[e.id] = P[0].s.id;
            ponerCard(e, 'pared');
          },
        }
      : null;
  }
  const wi = Math.max(
      0,
      P.findIndex(x => x.s.id === ui.pared[e.id]),
    ),
    p = P[wi];
  if (!p) return null;
  const K = clavesFrente(e, p, zonasDe(e, p.s)).map(k => ({ k })),
    act = cardDe(e, K),
    i = K.findIndex(x => x.k === act);
  if (act === 'dentro') {
    const cs = closetDe(e, p, zonasDe(e, p.s)).cuerpos,
      c = cs.findIndex(x => x.i === (ui.cuerpo || 0)) + dir;
    if (cs[c])
      return {
        t: 'Cuerpo C' + (cs[c].i + 1),
        ir: () => {
          ui.cuerpo = cs[c].i;
        },
      };
  }
  if (K[i + dir]) return { t: dir > 0 ? 'Siguiente' : 'Atrás', ir: () => ponerCard(e, K[i + dir].k) };
  const q = P[wi + dir];
  if (q)
    return {
      t: (dir > 0 ? 'Seguir con la pared ' : 'Pared ') + q.n,
      ir: () => {
        ui.pared[e.id] = q.s.id;
        ponerCard(e, dir > 0 ? 'pared' : 'resumen');
      },
    };
  return dir < 0
    ? {
        t: 'Planta',
        ir: () => {
          ui.paso[e.id] = 'planta';
          ui.card[cardKey(e)] = 'elementos';
        },
      }
    : null;
}
export const TITULO = {
  pared: 'La pared',
  bajos: 'Muebles de abajo',
  altos: 'Alacenas',
  cuerpos: 'Cuerpos y puertas',
  dentro: 'Por dentro',
  mueble: 'El mueble',
  mods: 'Módulos',
  tv: 'El TV',
  vert: 'Mueble vertical',
  rec: 'Listones',
  colores: 'Colores',
  sueltos: 'Módulos sueltos',
  resumen: 'Resumen',
};
export function clavesFrente(e, p, z) {
  const K = ['pared'];
  if (z.closet) K.push('cuerpos', 'dentro', 'colores');
  if (e.tipo === 'cocina' && (z.bajos || z.altos)) K.push(...(z.bajos ? ['bajos'] : []), ...(z.altos ? ['altos'] : []), 'colores');
  if (e.tipo === 'tv' && z.mueble) K.push('mueble', 'mods', 'tv', 'vert', 'rec', 'colores');
  return K.concat('sueltos', 'resumen');
}
/* un espacio: forma → planta → frente */
export function pasoDe(e) {
  if (ui.paso[e.id]) return ui.paso[e.id];
  if (!e.forma) return 'forma';
  return 'planta';
}
