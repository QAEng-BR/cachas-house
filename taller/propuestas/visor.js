/* Visor 3D a pantalla completa. */
import * as Cotizar from '../cotizar/publico.js';
import { elegida } from './variantes.js';
import { escena } from './escena.js';

/* ─── visor 3D ─── */
export let visor = null;
export function abrir3D(c, e, suelta) {
  // suelta = lo que se está dibujando, sin mirar la propuesta elegida
  const v = suelta ? { k: '', e } : elegida(e);
  return visor3D({
    titulo: `${e.nombre}${v.k ? ` · propuesta ${v.k}` : ''}`,
    escena: escena(v.e),
    paredes: Cotizar.paredes(v.e).length,
    archivo: `${c.cliente} - ${e.nombre} 3D`,
  });
}
export async function visor3D(o) {
  const { esc } = CH,
    d = document.createElement('div');
  cerrar3D();
  d.className = 'c3';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-label', '3D de ' + o.titulo);
  const n = o.paredes || 0;
  d.innerHTML =
    `<div class="c3-top"><b>${esc(o.titulo)}</b><button type="button" class="c3-x" data-c3="x"` +
    ` aria-label="Cerrar 3D">✕</button></div><div class="c3-lz"><p class="c3-msg" role="status">Armando el 3D…</p>` +
    `</div> <div class="c3-bar"><button type="button" data-c3="abrir" aria-pressed="false">Abrir puertas</button>` +
    `<button type="button" data-c3="luces" aria-pressed="true">Luces</button><button type="button" data-c3="noche"` +
    ` aria-pressed="false">Noche</button><button type="button" data-c3="medidas" aria-pressed="false">` +
    `Medidas</button>` +
    Array.from({ length: n }, (_, i) => `<button type="button" data-c3f="${i}">${n > 1 ? 'P' + (i + 1) : 'De frente'}</button>`).join('') +
    `<button type="button" data-c3="foto">Guardar foto</button></div> <p class="c3-hint">` +
    `Toca una puerta o un cajón para abrirlo. Arrastra para girar, dos dedos para acercar.</p>`;
  document.body.appendChild(d);
  document.body.classList.add('c3-on');
  const volver = document.activeElement,
    bt = k => d.querySelector(`[data-c3="${k}"]`),
    marca = (k, si) => bt(k).setAttribute('aria-pressed', String(si));
  const tecla = ev => {
    if (ev.key === 'Escape') cerrar3D();
  };
  visor = {
    d,
    ctl: null,
    tecla,
    volver,
    sal: () => {
      if (visor) cerrar3D();
    },
  };
  const yo = visor;
  document.addEventListener('keydown', tecla);
  window.addEventListener('hashchange', visor.sal);
  const et = () => {
    const a = yo.ctl.algunoAbierto();
    bt('abrir').textContent = a ? 'Cerrar puertas' : 'Abrir puertas';
    marca('abrir', a);
  };
  d.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.c3 === 'x') {
      cerrar3D();
      return;
    }
    const t = yo.ctl;
    if (!t) return;
    const est = t.estado();
    if (b.dataset.c3f) t.frente(+b.dataset.c3f);
    else if (b.dataset.c3 === 'abrir') {
      t.abrir(!t.algunoAbierto());
      et();
    } else if (b.dataset.c3 === 'luces') {
      t.luces(!est.luces);
      marca('luces', !est.luces);
    } else if (b.dataset.c3 === 'noche') {
      t.noche(!est.noche);
      marca('noche', !est.noche);
      b.textContent = est.noche ? 'Noche' : 'Día';
    } else if (b.dataset.c3 === 'medidas') {
      t.medidas(!est.medidas);
      marca('medidas', !est.medidas);
    } else if (b.dataset.c3 === 'foto') {
      const a = document.createElement('a');
      a.href = t.foto();
      a.download = `${o.archivo}.jpg`;
      a.click();
    }
  });
  bt('x').focus();
  try {
    const ctl = await CHTres.montar(d.querySelector('.c3-lz'), o.escena, { alTocar: () => et() });
    if (visor !== yo) {
      ctl.cerrar();
      return;
    }
    yo.ctl = ctl;
  } catch (x) {
    console.warn('3D', x.message);
    const m = d.querySelector('.c3-lz');
    m.innerHTML = '<p class="c3-msg" role="alert">No se pudo abrir el 3D en este equipo. Prueba en otro navegador.</p>';
  }
}
function cerrar3D() {
  if (!visor) return;
  const v = visor;
  visor = null;
  if (v.ctl) v.ctl.cerrar();
  v.d.remove();
  document.body.classList.remove('c3-on');
  document.removeEventListener('keydown', v.tecla);
  window.removeEventListener('hashchange', v.sal);
  if (v.volver && v.volver.isConnected) v.volver.focus();
}
