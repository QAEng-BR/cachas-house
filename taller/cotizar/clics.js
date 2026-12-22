/* Toques en la lista, la cotización nueva, una cotización y los pasos Forma y Planta. Cada función devuelve true si el toque era para ella. */
import { estado } from './estado.js';
import { TIPOS } from './datos.js';
import { paredes, plantilla } from './geometria.js';
import { $, root, ui } from './base.js';
import { guardar } from './nube.js';
import { render } from './pantalla.js';
import { borrarCot } from './lista.js';
import { nombresEsp, wzTomar } from './asistente.js';
import { LS_TODO, destino, ponerCard } from './tarjetas.js';
import { actual, avisoNoCupo, cambiar, invertirTramo, selSeg, siguienteSinMedir } from './edicion.js';

/* Lista de cotizaciones y botones que llevan a otra pantalla. */
export function clicLista(b, d) {
  if (d.ir) {
    location.hash = d.ir;
    return true;
  }
  if (b.id === 'cz-nueva') {
    ui.wz = null;
    location.hash = 'cotizar-nueva';
    return true;
  }
  if (d.cot) {
    location.hash = 'q-' + d.cot;
    return true;
  }
  if (d.delcot) {
    ui.confirm = 'del:' + d.delcot;
    render();
    return true;
  }
  if (d.delno !== undefined) {
    ui.confirm = null;
    render();
    return true;
  }
  if (d.delsi) {
    borrarCot(d.delsi);
    return true;
  }
}
/* Cotización nueva: atrás, cuántos espacios y color. */
export function clicAsistente(b, d) {
  if (b.id === 'wz-atras') {
    wzTomar();
    ui.wz.paso--;
    render();
    const i = $('wz-in');
    if (i) i.focus();
    return true;
  }
  if (d.wt || d.wp || d.wm) {
    const w = ui.wz,
      t = d.wt || d.wp || d.wm;
    w.n[t] = d.wm ? Math.max(0, w.n[t] - 1) : d.wp ? Math.min(12, w.n[t] + 1) : w.n[t] ? 0 : 1;
    render();
    return true;
  }
  if (d.wc !== undefined) {
    ui.wz.color = d.wc;
    ui.verColor = false;
    render();
    const t = root().querySelector('.cz-colsel');
    if (t) t.scrollIntoView({ block: 'nearest' });
    return true;
  }
  if (d.vercolor !== undefined) {
    ui.verColor = !ui.verColor;
    render();
    return true;
  }
}
/* Una cotización: editar, agregar un espacio, abrirlo o borrar. */
export function clicCotizacion(b, d, r) {
  if (b.id === 'cz-editar') {
    ui.editar = true;
    render();
    return true;
  }
  if (b.id === 'qe-cancel') {
    ui.editar = false;
    render();
    return true;
  }
  if (b.id === 'cz-addesp') {
    ui.otroTipo = true;
    render();
    return true;
  }
  if (d.addesp && r.c) {
    const n = { cocina: 0, closet: 0, tv: 0, otro: 0 };
    n[d.addesp] = 1;
    const [e] = nombresEsp(n);
    const mismos = r.c.espacios.filter(x => x.tipo === d.addesp).length;
    if (mismos) e.nombre = d.addesp === 'closet' ? 'Closet cuarto ' + (mismos + 1) : TIPOS[d.addesp].n + ' ' + (mismos + 1);
    r.c.espacios.push(e);
    guardar(r.c);
    ui.otroTipo = false;
    location.hash = 'q-' + r.c.id + '/' + e.id;
    return true;
  }
  if (d.esp && r.c) {
    location.hash = 'q-' + r.c.id + '/' + d.esp;
    return true;
  }
  if (b.id === 'cz-borrar' && r.c) {
    if (ui.confirm !== 'cot') {
      ui.confirm = 'cot';
      render();
      return true;
    }
    borrarCot(r.c.id);
    return true;
  }
}
/* Pasos y tarjetas del espacio. */
export function clicPasos(b, d, r) {
  if (d.paso) {
    ui.paso[r.e.id] = d.paso;
    ui.sel = null;
    ui.colocar = null;
    ui.confirm = null;
    render();
    if (d.paso === 'planta' && !paredes(r.e).every(p => p.s.ok)) {
      /* sin foco automático al cambiar de paso */
    }
    return true;
  }
  if (d.card) {
    ui.sel = null;
    ponerCard(r.e, d.card);
    render();
    return true;
  }
  if (d.sig !== undefined || d.atr !== undefined) {
    const q = destino(r.e, d.sig !== undefined ? 1 : -1);
    if (!q) return true;
    ui.sel = null;
    ui.colocar = null;
    ui.confirm = null;
    if (d.sig !== undefined) ui.modo = 'tocar';
    q.ir();
    render();
    const t = root().querySelector('.cz-prog');
    if (t && (t.getBoundingClientRect().top < 0 || t.getBoundingClientRect().top > innerHeight - 160))
      root().querySelector('.cz-pasos').scrollIntoView({ block: 'start' });
    return true;
  }
  if (d.todo !== undefined) {
    estado.verTodo = !estado.verTodo;
    try {
      localStorage.setItem(LS_TODO, estado.verTodo ? '1' : '0');
    } catch (x) {
      /* solo esta vez */
    }
    render();
    return true;
  }
  if (d.cver !== undefined) {
    ui.cuerpo = +d.cver;
    render();
    return true;
  }
}
/* Diseños listos, forma de la planta, 3D y borrar el espacio. */
export function clicForma(b, d, r) {
  if (d.preset) {
    const hay = r.e.bloques.length || Object.keys(r.e.paredes).length;
    if (hay && ui.confirm !== 'pre:' + d.preset) {
      ui.confirm = 'pre:' + d.preset;
      render();
      return true;
    }
    ui.confirm = null;
    delete ui.pre[r.e.id];
    let no = [];
    cambiar(e => {
      no = CHPresets.aplicar(e, d.preset, plantilla);
    });
    const e = actual().e,
      P = paredes(e);
    ui.modo = 'tocar';
    ui.pared[e.id] = P[0].s.id;
    if (P.length === 1 && e.tipo !== 'cocina') {
      ui.paso[e.id] = 'frente';
      ui.sel = null;
      render();
      const i = $('qf-l');
      if (i) i.focus();
    } else {
      ui.paso[e.id] = 'planta';
      const falta = P.find(q => !q.s.ok);
      if (falta) selSeg(falta.s.id);
      else {
        ui.sel = null;
        render();
      }
    }
    if (no.length) avisoNoCupo(no);
    else estado.ctx.toast(P.every(q => q.s.ok) ? 'Diseño listo con tus medidas' : 'Diseño listo: escribe las medidas y se acomoda solo');
    return true;
  }
  if (d.v3d !== undefined) {
    CHPropuestas.abrir3D(r.c, r.e, true);
    return true;
  }
  if (d.forma) {
    const f = d.forma,
      hay = r.e.tramos.length && r.e.tramos.some(t => t.segs.length);
    if (hay && ui.confirm !== 'forma:' + f) {
      ui.confirm = 'forma:' + f;
      render();
      return true;
    }
    ui.confirm = null;
    cambiar(e => {
      e.forma = f;
      e.tramos = plantilla(e.tipo, f);
      e.bloques = [];
      e.paredes = {};
      e.medido = false;
      e.preset = null;
      e.huella = null;
    });
    const e = actual().e,
      P = paredes(e);
    ui.modo = f === 'libre' ? 'dibujar' : 'tocar';
    if (P.length === 1 && e.tipo !== 'cocina') {
      ui.paso[e.id] = 'frente';
      ui.pared[e.id] = P[0].s.id;
      ui.sel = null;
      render();
      const i = $('qf-l');
      if (i) i.focus();
      return true;
    }
    ui.paso[e.id] = 'planta';
    if (P.length) selSeg(P[0].s.id);
    else {
      ui.sel = null;
      render();
    }
    return true;
  }
  if (b.id === 'cz-delesp') {
    if (ui.confirm !== 'esp') {
      ui.confirm = 'esp';
      render();
      return true;
    }
    r.c.espacios = r.c.espacios.filter(x => x.id !== r.e.id);
    guardar(r.c);
    ui.confirm = null;
    location.hash = 'q-' + r.c.id;
    return true;
  }
}
/* Planta: dibujar, agregar bloques y acciones de la pared elegida. */
export function clicPlanta(b, d, r) {
  if (d.modo) {
    ui.modo = d.modo;
    ui.colocar = null;
    render();
    return true;
  }
  if (d.add) {
    ui.colocar = ui.colocar === d.add ? null : d.add;
    ui.sel = null;
    render();
    return true;
  }
  if (d.cancelar !== undefined) {
    ui.colocar = null;
    render();
    return true;
  }
  if (d.siguiente !== undefined) {
    const s = siguienteSinMedir(r.e, null);
    if (s) selSeg(s.s.id);
    return true;
  }
  if (d.acc && ui.sel && ui.sel.k === 'seg') {
    const id = ui.sel.id;
    if (d.acc === 'lado') {
      cambiar(e => {
        const t = e.tramos.find(x => x.segs.some(s => s.id === id));
        if (t) invertirTramo(e, t);
      });
      render();
      return true;
    }
    if (d.acc === 'frente') {
      ui.paso[r.e.id] = 'frente';
      ui.pared[r.e.id] = id;
      ui.sel = null;
      ponerCard(r.e, 'pared');
      render();
      return true;
    }
    if (d.acc === 'borrar') {
      cambiar(e => {
        e.tramos.forEach(t => {
          t.segs = t.segs.filter(s => s.id !== id);
        });
        e.tramos = e.tramos.filter(t => t.segs.length);
        e.bloques = e.bloques.filter(x => x.p !== id);
        delete e.paredes[id];
        e.medido = false;
      });
      ui.sel = null;
      render();
      return true;
    }
  }
  if (d.borrarb !== undefined && ui.sel && ui.sel.k === 'blq') {
    const id = ui.sel.id;
    cambiar(e => {
      e.bloques = e.bloques.filter(x => x.id !== id);
    });
    ui.sel = null;
    render();
    return true;
  }
}
