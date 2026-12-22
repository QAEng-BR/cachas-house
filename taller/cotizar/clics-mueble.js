/* Toques del paso Frente: cuerpos, colores, módulos sueltos, cantidades y «Medido». */
import { estado } from './estado.js';
import { RB, fmt } from './datos.js';
import { paredes, zonasDe } from './geometria.js';
import { nid, root, ui } from './base.js';
import { redibujar, render } from './pantalla.js';
import { ponerCard } from './tarjetas.js';
import { choquesEsp } from './choques.js';
import { SU, cambiarSuelto } from './sueltos.js';
import { cocinaDe } from './cocina.js';
import { marcados } from './despiece.js';
import { cambiarTV } from './tv.js';
import { closetDe, libresCloset } from './closet.js';
import { cambiar, selSeg, siguienteSinMedir } from './edicion.js';

/* Pared elegida y cuerpos del closet: cuántos, cajones y entrepaños. */
export function clicCloset(b, d, r) {
  if (d.pared) {
    ui.pared[r.e.id] = d.pared;
    ui.sel = null;
    ui.cuerpo = null;
    ui.mod = null;
    ui.suelto = null;
    ui.suAgregar = false;
    ponerCard(r.e, 'pared');
    render();
    return true;
  }
  if (d.cln) {
    const pid = ui.pared[r.e.id],
      P = paredes(r.e),
      p = P.find(x => x.s.id === pid);
    if (!p) return true;
    const z = zonasDe(r.e, p.s),
      n = closetDe(r.e, p, z).cuerpos.length + Number(d.cln);
    const libre = libresCloset(r.e, p).reduce((m, [a, c]) => Math.max(m, c - a), 0) - 2 * RB.relleno;
    if (n < 1) return true;
    if (libre / n < RB.bajo.anchoMin) {
      estado.ctx.toast('No caben más cuerpos: cada uno debe medir al menos ' + RB.bajo.anchoMin + ' mm');
      return true;
    }
    cambiar(e => {
      const zz = { ...zonasDe(e, p.s) };
      zz.cl = { ...(zz.cl || {}), n };
      e.paredes[pid] = zz;
    });
    render();
    return true;
  }
  if (d.ccj !== undefined || d.cen !== undefined) {
    const pid = ui.pared[r.e.id],
      p = paredes(r.e).find(x => x.s.id === pid);
    if (!p) return true;
    const caj = d.ccj !== undefined,
      i = +(caj ? d.ccj : d.cen),
      lay = closetDe(r.e, p, zonasDe(r.e, p.s)),
      c = lay.cuerpos.find(x => x.i === i);
    if (!c) return true;
    const pl = CHBiblio.planCloset(c.dist, lay.alto - 2 * RB.grosor, c.opt),
      n = (caj ? pl.nCaj : pl.nEnt) + Number(d.cd),
      max = caj ? pl.maxCaj : pl.maxEnt;
    if (n < 0) return true;
    if (n > max) {
      estado.ctx.toast(
        caj
          ? `No caben más cajones: máximo ${RB.cajonesMax} en ${RB.cajoneraMax / 10} cm, cada uno con ${RB.cajonMinUtil / 10} cm útiles`
          : `No cabe otro entrepaño: deben quedar mínimo ${RB.entrepanoMinLibre / 10} cm libres`,
      );
      return true;
    }
    const k = caj ? 'cj' : 'en';
    cambiar(e => {
      const zz = { ...zonasDe(e, p.s) },
        cl = { ...(zz.cl || {}) };
      cl[k] = (cl[k] || []).slice();
      cl[k][i] = n;
      if (caj && cl.en) {
        cl.en = cl.en.slice();
        cl.en[i] = null;
      }
      if (caj && cl.cy) {
        cl.cy = cl.cy.slice();
        cl.cy[i] = null;
      }
      zz.cl = cl;
      e.paredes[pid] = zz;
    });
    ui.cuerpo = i;
    redibujar();
    return true;
  }
  if (d.ccy !== undefined) {
    // subir o bajar el grupo de cajones, de a 5 cm
    const pid = ui.pared[r.e.id],
      p = paredes(r.e).find(x => x.s.id === pid);
    if (!p) return true;
    const i = +d.ccy,
      lay = closetDe(r.e, p, zonasDe(r.e, p.s)),
      c = lay.cuerpos.find(x => x.i === i);
    if (!c) return true;
    const pl = CHBiblio.planCloset(c.dist, lay.alto - 2 * RB.grosor, c.opt),
      sube = Number(d.cd) > 0,
      y = Math.max(0, Math.min(pl.yMax, sube ? pl.y0 + 50 : pl.y0 >= pl.yMax && pl.yMax % 50 ? pl.yMax - (pl.yMax % 50) : pl.y0 - 50));
    if (y === pl.y0) {
      estado.ctx.toast(sube ? `Hasta ahí: el borde de arriba no pasa de ${RB.cajoneraMax / 10} cm` : 'Ya está en el piso del cuerpo');
      return true;
    }
    cambiar(e => {
      const zz = { ...zonasDe(e, p.s) },
        cl = { ...(zz.cl || {}) };
      cl.cy = (cl.cy || []).slice();
      cl.cy[i] = y;
      zz.cl = cl;
      e.paredes[pid] = zz;
    });
    ui.cuerpo = i;
    redibujar();
    return true;
  }
}
/* Colores por grupo y módulos sueltos. */
export function clicSueltos(b, d) {
  if (d.mgrupo !== undefined) {
    const m = marcados(),
      ks = d.mgrupo.split('|'),
      todos = ks.every(k => m.has(k));
    ks.forEach(k => (todos ? m.delete(k) : m.add(k)));
    redibujar();
    return true;
  }
  if (d.mnada !== undefined) {
    marcados().clear();
    redibujar();
    return true;
  }
  if (d.suadd !== undefined) {
    ui.suAgregar = true;
    render();
    return true;
  }
  if (d.sucat) {
    const S = SU()[d.sucat],
      id = nid('m');
    cambiarSuelto((ls, p) => {
      ls.push({
        id,
        cat: d.sucat,
        tipo: Object.keys(S.tipos)[0],
        w: Math.min(S.w, p.s.l),
        h: S.h,
        f: S.f,
        piso: S.piso,
        x: Math.max(0, Math.round((p.s.l - S.w) / 2)),
      });
    });
    ui.suAgregar = false;
    ui.suelto = id;
    render();
    const f = root().querySelector('.cz-sueltof');
    if (f) f.scrollIntoView({ block: 'nearest' });
    return true;
  }
  if (d.sus) {
    ui.suelto = ui.suelto === d.sus ? null : d.sus;
    render();
    return true;
  }
  if (d.sulisto !== undefined) {
    ui.suelto = null;
    render();
    return true;
  }
  if (d.suq !== undefined) {
    const id = ui.suelto;
    cambiarSuelto(ls => {
      const i = ls.findIndex(m => m.id === id);
      if (i >= 0) ls.splice(i, 1);
    });
    ui.suelto = null;
    render();
    return true;
  }
}
/* Cuántos módulos lleva el mueble de TV o un tramo de la cocina. */
export function clicModulos(b, d, r) {
  if (d.tvn) {
    cambiarTV((tv, lay) => {
      const n = Math.max(1, Math.min(8, lay.mods.length + Number(d.tvn)));
      if (lay.ancho / n < RB.bajo.anchoMin) return;
      tv.n = n;
      tv.dist = null;
    });
    render();
    return true;
  }
  if (d.kn !== undefined) {
    const pid = ui.pared[r.e.id],
      p = paredes(r.e).find(x => x.s.id === pid);
    if (!p) return true;
    const z0 = zonasDe(r.e, p.s),
      lay = cocinaDe(r.e, p, z0),
      ti = +d.kn;
    const actual = lay.bajos.filter(m => m.tramo === ti).length,
      W = (lay.libres[ti] || [0, 0])[1] - (lay.libres[ti] || [0, 0])[0],
      n = actual + Number(d.kd);
    if (n < 1) return true;
    if (W / n < RB.bajo.anchoMin) {
      estado.ctx.toast('No caben más módulos: cada uno debe medir al menos ' + RB.bajo.anchoMin + ' mm');
      return true;
    }
    if (W / n > RB.bajo.anchoMax) {
      estado.ctx.toast('Con menos módulos quedarían de más de ' + fmt(RB.bajo.anchoMax) + ' mm');
      return true;
    }
    cambiar(e => {
      const zz = { ...zonasDe(e, p.s) },
        mod = { ...(zz.mod || {}) };
      mod.n = { ...(mod.n || {}), [ti]: n };
      mod.b = {};
      mod.a = {};
      zz.mod = mod;
      e.paredes[pid] = zz;
    });
    render();
    return true;
  }
}
/* Marcar el espacio como medido: solo si no hay cruces ni medidas pendientes. */
export function clicMedido(b, d, r) {
  if (b.id === 'cz-medido' && !r.e.medido) {
    const ch = choquesEsp(r.e);
    if (ch.length) {
      estado.ctx.toast('Hay muebles que se cruzan en la pared ' + ch[0].p.n + ': corrígelo antes de seguir');
      ui.paso[r.e.id] = 'frente';
      ui.pared[r.e.id] = ch[0].p.s.id;
      render();
      return true;
    }
  }
  if (b.id === 'cz-medido') {
    const P = paredes(r.e),
      sin = P.filter(p => !p.s.ok).length;
    if (!r.e.medido && !P.length) {
      estado.ctx.toast('Primero dibuja o elige la forma');
      return true;
    }
    if (!r.e.medido && sin) {
      estado.ctx.toast(`Falta${sin > 1 ? 'n' : ''} ${sin} ${sin > 1 ? 'medidas' : 'medida'}`);
      ui.paso[r.e.id] = 'planta';
      selSeg(siguienteSinMedir(r.e, null).s.id);
      return true;
    }
    const ya = !r.e.medido;
    cambiar(e => {
      e.medido = ya;
    });
    if (ya) {
      estado.ctx.toast(r.e.nombre + ' medido ✓');
      location.hash = 'q-' + r.c.id;
    } else render();
  }
}
