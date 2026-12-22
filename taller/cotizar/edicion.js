/* Cambios sobre el espacio abierto: medidas, tramos y bloques. */
import { estado } from './estado.js';
import { AVISO_ESQ, BLQ } from './datos.js';
import { clamp, enEsquina, num, paredes, puntos, zonasEsq } from './geometria.js';
import { $, nid, ui } from './base.js';
import { guardar } from './nube.js';
import { rutaQ } from './rutas.js';
import { render } from './pantalla.js';

/* ─── acciones ─── */
export function actual() {
  const r = rutaQ();
  return r.c && r.e ? r : null;
}
export function cambiar(fn) {
  const r = actual();
  if (!r) return;
  fn(r.e, r.c);
  r.c.espacios = r.c.espacios.map(x => (x.id === r.e.id ? r.e : x));
  guardar(r.c);
}
export function siguienteSinMedir(e, desde) {
  const P = paredes(e),
    i = P.findIndex(p => p.s.id === desde);
  return P.slice(i + 1)
    .concat(P.slice(0, Math.max(i, 0)))
    .find(p => !p.s.ok);
}
function focoMedida() {
  const i = $('cz-l');
  if (i) {
    i.focus();
    try {
      i.select();
    } catch (x) {
      /* ignore */
    }
  }
}
export function selSeg(id) {
  ui.sel = id ? { k: 'seg', id } : null;
  ui.colocar = null;
  render();
  focoMedida();
}
export function aplicarMedida() {
  const r = actual();
  if (!r || !ui.sel || ui.sel.k !== 'seg') return;
  const inp = $('cz-l'),
    raw = inp.value.trim(),
    v = raw ? num(raw) : NaN;
  const P = paredes(r.e),
    p = P.find(x => x.s.id === ui.sel.id);
  if (!p) return;
  if (!raw && !p.s.ok) {
    estado.ctx.toast('Escribe la medida en milímetros');
    inp.focus();
    return;
  }
  if (raw && (!(v >= 50) || v > 20000)) {
    estado.ctx.toast('Medida no válida: escribe entre 50 y 20.000 mm');
    inp.focus();
    return;
  }
  conMedida(e => {
    const s = paredes(e).find(x => x.s.id === p.s.id).s;
    if (raw) s.l = v;
    s.ok = true;
    e.medido = false;
  });
  const sig = siguienteSinMedir(actual().e, p.s.id);
  if (sig) selSeg(sig.s.id);
  else {
    ui.sel = null;
    render();
    estado.ctx.toast('Todas las paredes tienen medida ✓');
  }
}
/* muebles al otro lado: la pared se recorre al revés, así el frente siempre se ve de izquierda a derecha parado frente a ella (igual que en el 3D) */
export function invertirTramo(e, t) {
  const pts = puntos(t),
    fin = pts[pts.length - 1];
  t.x = fin.x;
  t.y = fin.y;
  t.lado = 1;
  t.segs = t.segs
    .slice()
    .reverse()
    .map(s => ({ ...s, a: (s.a + 180) % 360 }));
  t.segs.forEach(s => {
    e.bloques.forEach(b => {
      if (b.p === s.id) b.d = Math.max(0, s.l - b.d - b.w);
    });
    const z = e.paredes[s.id];
    if (z && z.sueltos)
      z.sueltos.forEach(m => {
        m.x = Math.max(0, s.l - m.x - m.w);
      });
  });
}
/* cambia una medida y, si el espacio salió de un diseño listo y nadie lo ha cambiado, lo vuelve a acomodar */
export function conMedida(fn) {
  let no = null;
  cambiar(e => {
    const antes = e.preset ? CHPresets.huella(e) : '';
    fn(e);
    if (e.forma === 'paralela' && e.tramos[1] && e.tramos[1].segs.length === 1 && e.tramos[1].segs[0].a === 180)
      e.tramos[1].x = e.tramos[1].segs[0].l;
    if (e.preset) no = CHPresets.reacomodar(e, antes);
  });
  avisoNoCupo(no);
}
export const avisoNoCupo = no => {
  if (no && no.length) estado.ctx.toast(`Con esta medida no cabe: ${no.map(t => BLQ[t].n.toLowerCase()).join(', ')}`);
};
export function agregarSeg(tramoId, a) {
  const nuevo = { id: nid('s'), a, l: 1000, ok: false };
  cambiar(e => {
    const t = e.tramos.find(x => x.id === tramoId);
    if (t) t.segs.push(nuevo);
    e.medido = false;
  });
  selSeg(nuevo.id);
}
export function colocarBloque(segId, pt) {
  const r = actual();
  if (!r) return;
  const p = paredes(r.e).find(x => x.s.id === segId);
  if (!p) return;
  const B = BLQ[ui.colocar],
    proy = (pt.x - p.a.x) * p.dx + (pt.y - p.a.y) * p.dy;
  const w = Math.min(B.w, p.s.l),
    d = Math.round(clamp(proy - w / 2, 0, p.s.l - w) / 10) * 10;
  const b = {
    id: nid('b'),
    t: ui.colocar,
    p: segId,
    d,
    w,
    piso: B.piso,
    alto: ui.colocar === 'ventana' && r.e.tipo === 'cocina' ? 1000 : B.alto,
  }; // en cocinas la ventana va entre los bajos y las alacenas
  if (enEsquina(r.e, b)) {
    // en la esquina no: se corre al lado más cercano fuera de ella
    const ok = d2 => d2 >= 0 && d2 + w <= p.s.l && !enEsquina(r.e, { ...b, d: d2 });
    const cand = zonasEsq(r.e, p)
      .flatMap(([a, c]) => [c, a - w])
      .filter(ok)
      .sort((x, y) => Math.abs(x - d) - Math.abs(y - d));
    if (!cand.length) {
      estado.ctx.toast(AVISO_ESQ);
      ui.colocar = null;
      render();
      return;
    }
    b.d = Math.round(cand[0]);
    estado.ctx.toast('En la esquina solo va el esquinero mágico: lo puse al lado');
  }
  cambiar(e => {
    e.bloques.push(b);
    e.medido = false;
  });
  ui.colocar = null;
  ui.sel = { k: 'blq', id: b.id };
  render();
}
export let rechazoEsq = 0; // si al salir del campo se rechazó (esquina), el ✓ no cierra el panel
export function guardarBloque(form) {
  const id = form.dataset.b,
    b0 = actual().e.bloques.find(x => x.id === id),
    antes = b0 ? { d: b0.d, w: b0.w } : null;
  let mal = false,
    esq = false;
  cambiar(e => {
    const b = e.bloques.find(x => x.id === id);
    if (!b) return;
    const s = paredes(e).find(x => x.s.id === b.p).s;
    form.querySelectorAll('[data-k]').forEach(i => {
      const v = num(i.value);
      if (!(v >= 0) || v > 20000) {
        mal = true;
        return;
      }
      b[i.dataset.k] = v;
    });
    b.w = clamp(b.w, 10, s.l);
    b.d = clamp(b.d, 0, Math.max(0, s.l - b.w));
    if (antes && enEsquina(e, b)) {
      Object.assign(b, antes);
      esq = true;
    } // en la esquina solo va el esquinero mágico
  });
  if (esq) {
    rechazoEsq = Date.now();
    estado.ctx.toast(AVISO_ESQ);
    const b = actual().e.bloques.find(x => x.id === id);
    if (b)
      form.querySelectorAll('[data-k]').forEach(i => {
        i.value = b[i.dataset.k];
      });
    return false;
  }
  if (mal) estado.ctx.toast('Revisa las medidas: solo números en mm');
  return true;
}
