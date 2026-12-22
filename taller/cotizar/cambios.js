/* Campos, listas y casillas de un espacio. Cada función devuelve true si el cambio era para ella. */
import { estado } from './estado.js';
import { RB } from './datos.js';
import { num, paredes, zonasDe } from './geometria.js';
import { root, ui } from './base.js';
import { redibujar, render } from './pantalla.js';
import { cambiarSuelto } from './sueltos.js';
import { marcados } from './despiece.js';
import { cambiarTV, tvDe } from './tv.js';
import { closetDe } from './closet.js';
import { actual, cambiar, conMedida } from './edicion.js';

/* Nombre, colores, diseño listo y cotas. */
export function cambioEspacio(t, r) {
  if (t.id === 'qf-nombre') {
    const v = t.value.trim();
    if (v) {
      cambiar(e => {
        e.nombre = v.slice(0, 60);
      });
      estado.ctx.retitular();
    }
    return true;
  }
  if (t.dataset.cotas !== undefined) {
    ui.cotas = t.checked;
    render();
    return true;
  }
  if (t.id === 'cz-pre') {
    ui.pre[r.e.id] = t.value;
    ui.confirm = null;
    render();
    return true;
  }
  if (t.id === 'qf-color') {
    cambiar(e => {
      e.color = t.value;
    });
    return true;
  }
  if (t.dataset.color1 !== undefined) {
    cambiar(e => {
      e.color = t.value;
    });
    render();
    return true;
  }
  if (t.id === 'qf-color2' || t.dataset.color2 !== undefined) {
    cambiar(e => {
      e.color2 = t.value;
    });
    render();
    return true;
  }
}
/* Largo de la pared y altura del techo. */
export function cambioMedida(t, r) {
  if (t.id === 'qf-l' || t.id === 'qf-techo') {
    const v = num(t.value);
    if (!t.value.trim()) return true;
    if (!(v >= 50) || v > 20000) {
      estado.ctx.toast('Medida no válida');
      return true;
    }
    const pid = ui.pared[r.e.id];
    conMedida(e => {
      if (t.id === 'qf-techo') e.techo = v;
      else {
        const s = paredes(e).find(p => p.s.id === pid).s;
        s.l = v;
        s.ok = true;
      }
      e.medido = false;
    });
    redibujar();
    return true;
  }
}
/* Módulo suelto elegido. */
export function cambioSuelto(t) {
  if (t.dataset.suk) {
    const v = num(t.value);
    if (!t.value.trim() || !(v >= 0) || v > 20000) {
      estado.ctx.toast('Medida no válida');
      return true;
    }
    cambiarSuelto(ls => {
      const m = ls.find(x => x.id === ui.suelto);
      if (m) m[t.dataset.suk] = t.dataset.suk === 'w' || t.dataset.suk === 'h' ? Math.max(RB.bajo.anchoMin / 2, v) : v;
    });
    redibujar();
    return true;
  }
  if (t.dataset.sucol !== undefined) {
    cambiarSuelto(ls => {
      const m = ls.find(x => x.id === ui.suelto);
      if (m) m.color = t.value;
    });
    render();
    return true;
  }
  if (t.dataset.sutipo !== undefined) {
    cambiarSuelto(ls => {
      const m = ls.find(x => x.id === ui.suelto);
      if (m) m.tipo = t.value;
    });
    render();
    return true;
  }
}
/* Mueble de TV. */
export function cambioTV(t, r) {
  if (t.dataset.tvsel) {
    cambiarTV(tv => {
      tv[t.dataset.tvsel] = t.value;
      if (t.dataset.tvsel === 'vLado') {
        tv.vX = null;
        tv.vP = null;
      }
    });
    render();
    return true;
  }
  if (t.dataset.tvk) {
    const v = num(t.value);
    if (!t.value.trim() || !(v >= 0) || v > 20000) {
      estado.ctx.toast('Medida no válida');
      return true;
    }
    const k = t.dataset.tvk;
    cambiarTV((tv, lay) => {
      tv[k] = k === 'pulg' ? Math.max(20, Math.min(120, parseInt(t.value, 10) || 55)) : v;
      if (k === 'vPiso') tv.vP = null;
      if (k === 'pulg') {
        tv.tvW = null;
        tv.tvH = null;
      } // pulgadas: vuelve a la medida estándar
      if (k === 'tvW' || k === 'tvH') {
        tv[k] = Math.max(200, v);
        if (!tv.tvW) tv.tvW = lay.tv.w;
        if (!tv.tvH) tv.tvH = lay.tv.h;
      }
    });
    if (k === 'pulg' || k === 'tvW' || k === 'tvH') {
      const pr = paredes(r.e).find(x => x.s.id === ui.pared[r.e.id]),
        ly = tvDe(actual().e, pr, zonasDe(actual().e, pr.s));
      root()
        .querySelectorAll('[data-tvk="tvW"],[data-tvk="tvH"]')
        .forEach(i => {
          if (i !== t) i.value = i.dataset.tvk === 'tvW' ? ly.tv.w : ly.tv.h;
        });
    }
    redibujar();
    return true;
  }
  if (
    t.dataset.tvrec !== undefined ||
    t.dataset.tvfondo !== undefined ||
    t.dataset.tvp !== undefined ||
    t.dataset.tvdist !== undefined ||
    t.dataset.tvtabla !== undefined
  ) {
    cambiarTV((tv, lay) => {
      if (t.dataset.tvtabla !== undefined) tv.tabla = t.checked;
      else if (t.dataset.tvrec !== undefined) tv.rec = t.checked;
      else if (t.dataset.tvfondo !== undefined) tv.recFondo = t.checked;
      else if (t.dataset.tvp !== undefined) actual().e.cerrado = t.checked;
      else {
        tv.dist = lay.mods.map(m => m.tipo);
        tv.dist[+t.dataset.tvdist] = t.value;
        ui.cuerpo = +t.dataset.tvdist;
      }
    });
    render();
    return true;
  }
}
/* Color de los módulos marcados. */
export function cambioColores(t, r) {
  if (t.dataset.marc !== undefined) {
    const m = marcados();
    if (t.checked) m.add(t.dataset.marc);
    else m.delete(t.dataset.marc);
    redibujar();
    const f = root().querySelector(`.cz-sec.on [data-marc="${t.dataset.marc}"]`);
    if (f) f.focus({ preventScroll: true });
    return true;
  }
  if (t.dataset.mcolor !== undefined) {
    const pid = ui.pared[r.e.id],
      p = paredes(r.e).find(x => x.s.id === pid),
      ks = [...marcados()],
      v = t.value === '-' ? '' : t.value;
    if (!p || !ks.length) return true;
    const donde = r.e.tipo === 'cocina' ? 'mod' : r.e.tipo === 'tv' ? 'tv' : 'cl';
    cambiar(e => {
      const zz = { ...zonasDe(e, p.s) },
        q = { ...(zz[donde] || {}) },
        col = { ...(q.col || {}) };
      ks.forEach(k => {
        if (v) col[k] = v;
        else delete col[k];
      });
      q.col = col;
      zz[donde] = q;
      e.paredes[pid] = zz;
    });
    marcados().clear();
    render();
    estado.ctx.toast(v ? `${v} en ${ks.length === 1 ? '1 módulo' : ks.length + ' módulos'}` : 'Vuelve al color del espacio');
    return true;
  }
}
/* Módulos de la cocina. */
export function cambioCocina(t, r) {
  if (t.dataset.kcamp) {
    const pid = ui.pared[r.e.id],
      p = paredes(r.e).find(x => x.s.id === pid);
    if (!p) return true;
    cambiar(e => {
      const zz = { ...zonasDe(e, p.s) },
        mod = { ...(zz.mod || {}) };
      mod.campana = { w: 600, h: 100, ...(mod.campana || {}), [t.dataset.kcamp]: +t.value };
      zz.mod = mod;
      e.paredes[pid] = zz;
    });
    render();
    return true;
  }
  if (t.dataset.kb !== undefined || t.dataset.ka !== undefined || t.dataset.kp !== undefined) {
    const pid = ui.pared[r.e.id],
      p = paredes(r.e).find(x => x.s.id === pid);
    if (!p) return true;
    cambiar(e => {
      const zz = { ...zonasDe(e, p.s) },
        mod = { ...(zz.mod || {}) };
      if (t.dataset.kp !== undefined) e.cerrado = t.checked;
      else if (t.dataset.kb !== undefined) {
        mod.b = { ...(mod.b || {}), [t.dataset.kb]: t.value };
        ui.mod = t.dataset.kb;
      } else {
        mod.a = { ...(mod.a || {}), [t.dataset.ka]: t.value };
        ui.mod = t.dataset.ka;
      }
      zz.mod = mod;
      e.paredes[pid] = zz;
    });
    render();
    return true;
  }
}
/* Cuerpos y puertas del closet. */
export function cambioCloset(t, r) {
  if (t.dataset.clbv !== undefined) {
    const pid = ui.pared[r.e.id],
      p = paredes(r.e).find(x => x.s.id === pid);
    if (!p) return true;
    cambiar(e => {
      const zz = { ...zonasDe(e, p.s) };
      zz.cl = { ...(zz.cl || {}), bv: { ...((zz.cl || {}).bv || {}), [t.dataset.clbv]: t.value } };
      e.paredes[pid] = zz;
    });
    render();
    return true;
  }
  if (t.dataset.clt !== undefined) {
    const pid = ui.pared[r.e.id],
      p = paredes(r.e).find(x => x.s.id === pid);
    if (!p) return true;
    cambiar(e => {
      const zz = { ...zonasDe(e, p.s) };
      zz.cl = { ...(zz.cl || {}), tipoP: t.value };
      e.paredes[pid] = zz;
    });
    render();
    return true;
  }
  if (t.dataset.cdist !== undefined || t.dataset.clp !== undefined) {
    const pid = ui.pared[r.e.id],
      p = paredes(r.e).find(x => x.s.id === pid);
    if (!p) return true;
    const actuales = closetDe(r.e, p, zonasDe(r.e, p.s)).cuerpos.map(c => c.dist);
    cambiar(e => {
      const zz = { ...zonasDe(e, p.s) },
        cl = { ...(zz.cl || {}) };
      if (t.dataset.clp !== undefined) e.cerrado = t.checked;
      else {
        const i = +t.dataset.cdist;
        cl.dist = actuales.slice();
        cl.dist[i] = t.value;
        ui.cuerpo = i;
        if (cl.cj) {
          cl.cj = cl.cj.slice();
          cl.cj[i] = null;
        }
        if (cl.en) {
          cl.en = cl.en.slice();
          cl.en[i] = null;
        }
        if (cl.cy) {
          cl.cy = cl.cy.slice();
          cl.cy[i] = null;
        } // otra distribución: vuelve a su número de cajones y entrepaños
      }
      zz.cl = cl;
      e.paredes[pid] = zz;
    });
    render();
    return true;
  }
}
/* Qué lleva la pared: bajos, alacenas, closet o mueble. */
export function cambioZona(t, r) {
  if (t.dataset.zona) {
    const pid = ui.pared[r.e.id];
    cambiar(e => {
      const z = { ...zonasDe(e, { id: pid }) };
      z[t.dataset.zona] = t.checked;
      e.paredes[pid] = z;
    });
    render();
  }
}
