/* Flechas: mueven lo elegido en la planta. */
import { estado } from './estado.js';
import { ALTOS, AVISO_ESQ, PASO } from './datos.js';
import { clamp, enEsquina, paredes } from './geometria.js';
import { $, ui } from './base.js';
import { redibujar } from './pantalla.js';
import { pasoDe } from './tarjetas.js';
import { distBloque } from './planta.js';
import { actual, cambiar } from './edicion.js';

/* flechas del elemento fijo: en la planta lo corren a lo largo de la pared; en el frente, a los lados y arriba/abajo */
export function mover(dir) {
  const r = actual();
  if (!r || !ui.sel || ui.sel.k !== 'blq') return;
  const enFrente = pasoDe(r.e) === 'frente',
    v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
  let movio = false,
    tope = false;
  cambiar(e => {
    const b = e.bloques.find(x => x.id === ui.sel.id);
    if (!b) return;
    const p = paredes(e).find(x => x.s.id === b.p);
    if (!p) return;
    const antes = b.d + '|' + b.piso;
    if (enFrente && !v[0]) b.piso = clamp((b.piso || 0) - v[1] * PASO, 0, Math.max(0, (e.techo || ALTOS.techo) - (b.alto || 0)));
    else {
      const dot = enFrente ? v[0] : v[0] * p.dx + v[1] * p.dy;
      if (Math.abs(dot) >= 0.5) {
        const d0 = b.d;
        b.d = clamp(b.d + Math.sign(dot) * PASO, 0, Math.max(0, p.s.l - b.w));
        if (enEsquina(e, b) && !enEsquina(e, { ...b, d: d0 })) {
          b.d = d0;
          tope = true;
        }
      } // no entra a la esquina
    }
    movio = antes !== b.d + '|' + b.piso;
  });
  const b = actual().e.bloques.find(x => x.id === ui.sel.id),
    f = $('cz-blf');
  if (f && b) {
    f.querySelectorAll('[data-k]').forEach(i => {
      i.value = b[i.dataset.k];
    });
    const d = f.querySelector('.cz-bdist'),
      p = paredes(actual().e).find(x => x.s.id === b.p);
    if (d && p) d.outerHTML = distBloque(b, p);
  }
  if (tope && !avisoEsq) {
    estado.ctx.toast(AVISO_ESQ);
    avisoEsq = true;
    setTimeout(() => {
      avisoEsq = false;
    }, 2500);
  }
  if (movio) redibujar();
}
let avisoEsq = false;
export const pararMover = () => {
  clearTimeout(estado.tMover);
  clearInterval(estado.tMover);
  estado.tMover = null;
};
