/* Planta con el dedo, el lápiz o el mouse: dibujar paredes, elegir y arrastrar. */
import { RAD, fmt } from './datos.js';
import { puntos } from './geometria.js';
import { $, nid, root, ui } from './base.js';
import { redibujar, render } from './pantalla.js';
import { cardKey, ponerCard } from './tarjetas.js';
import { marcados } from './despiece.js';
import { actual, agregarSeg, cambiar, colocarBloque, selSeg } from './edicion.js';

/* dibujo con dedo o lápiz */
let traz = null;
function svgPunto(svg, ev) {
  const pt = svg.createSVGPoint();
  pt.x = ev.clientX;
  pt.y = ev.clientY;
  const m = svg.getScreenCTM();
  return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
}
function enganche(e, pt) {
  // final de una pared cercana o punto de la cuadrícula
  const u = 400;
  for (const t of e.tramos) {
    if (t.isla || !t.segs.length) continue;
    const p = puntos(t),
      f = p[p.length - 1];
    if (Math.hypot(f.x - pt.x, f.y - pt.y) < u) return { x: f.x, y: f.y, tramo: t.id };
  }
  return { x: Math.round(pt.x / 250) * 250, y: Math.round(pt.y / 250) * 250, tramo: null };
}
function finTrazo(ini, pt) {
  const dx = pt.x - ini.x,
    dy = pt.y - ini.y;
  const a = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 0 : 180) : dy >= 0 ? 90 : 270;
  const l = Math.round(Math.abs(a % 180 === 0 ? dx : dy) / 50) * 50;
  return { a, l, x: ini.x + Math.cos(a * RAD) * l, y: ini.y + Math.sin(a * RAD) * l };
}
/* lleva a los controles del elemento tocado en el dibujo y los resalta un momento */
function irA(foco, el) {
  el = el || root().querySelector(`[data-foco="${foco}"]`);
  if (!el) return;
  try {
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch (x) {
    el.scrollIntoView();
  }
  el.classList.remove('cz-flash');
  void el.offsetWidth;
  el.classList.add('cz-flash');
  setTimeout(() => el.classList.remove('cz-flash'), 1600);
}
export function montarSvg() {
  const fr = $('cz-svgf');
  if (fr)
    fr.addEventListener('click', ev => {
      const su = ev.target.closest('[data-suelto]');
      const E = actual().e;
      if (ui.card[cardKey(E)] === 'colores') {
        // en Colores, tocar un mueble lo marca o lo desmarca
        const q = x => ev.target.closest('[data-' + x + ']'),
          g = q('mal') || q('cuerpo') || q('tvm') || q('vert') || q('tvfoco') || q('mod'),
          d = g && g.dataset;
        const k = !d
          ? ''
          : d.mal != null
            ? 'm' + d.mal
            : d.cuerpo != null
              ? 'c' + d.cuerpo
              : d.tvm != null
                ? 'm' + d.tvm
                : d.vert != null
                  ? 'v' + d.vert
                  : d.tvfoco != null
                    ? /^(tabla|rec)$/.test(d.tvfoco)
                      ? d.tvfoco
                      : ''
                    : d.mod;
        if (k) {
          const m = marcados();
          if (m.has(k)) m.delete(k);
          else m.add(k);
          redibujar();
        }
        return;
      }
      if (su) {
        ui.sel = null;
        ponerCard(E, 'sueltos');
        ui.suelto = su.dataset.suelto;
        render();
        const f = root().querySelector('.cz-sueltof');
        if (f) f.scrollIntoView({ block: 'nearest' });
        return;
      }
      const vt = ev.target.closest('[data-vert]'),
        tf = ev.target.closest('[data-tvfoco]');
      if (vt || tf) {
        ui.sel = null;
        ponerCard(E, vt ? 'vert' : tf.dataset.tvfoco === 'tabla' ? 'tv' : tf.dataset.tvfoco);
        render();
        irA(vt ? 'v:' + vt.dataset.vert : tf.dataset.tvfoco === 'tabla' ? 'tv' : tf.dataset.tvfoco);
        return;
      }
      const b = ev.target.closest('[data-blq]'),
        c = ev.target.closest('[data-cuerpo],[data-tvm]'),
        m = ev.target.closest('[data-mod]');
      ui.sel = b ? { k: 'blq', id: b.dataset.blq } : null;
      if (!b && c) ponerCard(E, c.dataset.tvm !== undefined ? 'mods' : 'dentro');
      if (!b && !c && m) ponerCard(E, m.classList.contains('ka') ? 'altos' : 'bajos');
      ui.cuerpo = !b && c ? +(c.dataset.cuerpo || c.dataset.tvm) : null;
      ui.mod = !b && m ? m.dataset.mod : null;
      render();
      if (ui.cuerpo != null) {
        const s = root().querySelector(`[data-cdist="${ui.cuerpo}"],[data-tvdist="${ui.cuerpo}"]`);
        if (s) s.focus();
        if (c && c.dataset.tvm !== undefined) irA('m' + ui.cuerpo, s && s.closest('label'));
        else if (c) irA('c' + ui.cuerpo);
      }
      if (ui.mod) {
        const s = root().querySelector(`[data-kb="${ui.mod}"],[data-ka="${ui.mod}"]`);
        if (s) {
          s.focus();
          s.scrollIntoView({ block: 'nearest' });
        }
      }
    });
  const svg = $('cz-svg');
  if (!svg) return;
  svg.addEventListener('pointerdown', ev => {
    const r = actual();
    if (!r) return;
    const arrow = ev.target.closest('[data-arrow]');
    if (arrow) {
      ev.preventDefault();
      const [t, a] = arrow.dataset.arrow.split(':');
      agregarSeg(t, +a);
      return;
    }
    const blq = ev.target.closest('[data-blq]');
    const hit = ev.target.closest('[data-seg]');
    if (ui.colocar) {
      if (hit) {
        ev.preventDefault();
        colocarBloque(hit.dataset.seg, svgPunto(svg, ev));
      }
      return;
    }
    if (ui.modo === 'dibujar' || ev.pointerType === 'pen') {
      if (blq || (hit && ui.modo !== 'dibujar')) {
        /* con el lápiz también se puede tocar */
      } else {
        ev.preventDefault();
        traz = { ini: enganche(r.e, svgPunto(svg, ev)), id: ev.pointerId };
        try {
          svg.setPointerCapture(ev.pointerId);
        } catch (x) {
          /* ignore */
        }
        return;
      }
    }
    if (blq) {
      ui.sel = { k: 'blq', id: blq.dataset.blq };
      render();
      return;
    }
    if (hit) {
      selSeg(hit.dataset.seg);
      return;
    }
    if (ui.sel) {
      ui.sel = null;
      render();
    }
  });
  svg.addEventListener('pointermove', ev => {
    if (!traz || ev.pointerId !== traz.id) return;
    const f = finTrazo(traz.ini, svgPunto(svg, ev)),
      ln = $('cz-prev'),
      tx = $('cz-prevt');
    ln.setAttribute('x1', traz.ini.x);
    ln.setAttribute('y1', traz.ini.y);
    ln.setAttribute('x2', f.x);
    ln.setAttribute('y2', f.y);
    ln.setAttribute('visibility', 'visible');
    tx.setAttribute('x', (traz.ini.x + f.x) / 2);
    tx.setAttribute('y', (traz.ini.y + f.y) / 2 - +svg.dataset.u * 2.5);
    tx.textContent = fmt(f.l);
    tx.setAttribute('visibility', 'visible');
  });
  const fin = ev => {
    if (!traz || ev.pointerId !== traz.id) return;
    const ini = traz.ini;
    traz = null;
    const f = finTrazo(ini, svgPunto(svg, ev));
    if (f.l < 200) {
      const ln = $('cz-prev');
      if (ln) ln.setAttribute('visibility', 'hidden');
      const tx = $('cz-prevt');
      if (tx) tx.setAttribute('visibility', 'hidden');
      return;
    }
    const seg = { id: nid('s'), a: f.a, l: f.l, ok: false };
    cambiar(e => {
      const t = ini.tramo && e.tramos.find(x => x.id === ini.tramo);
      if (t) t.segs.push(seg);
      else e.tramos.push({ id: nid('t'), x: ini.x, y: ini.y, lado: 1, segs: [seg] });
      if (!e.forma) e.forma = 'libre';
      e.medido = false;
    });
    selSeg(seg.id);
  };
  svg.addEventListener('pointerup', fin);
  svg.addEventListener('pointercancel', () => {
    traz = null;
  });
}
