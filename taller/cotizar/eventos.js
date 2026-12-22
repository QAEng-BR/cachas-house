/* Toques, cambios y teclas de Cotizar. */
import { estado } from './estado.js';
import { $, root, ui } from './base.js';
import { guardar } from './nube.js';
import { rutaQ } from './rutas.js';
import { redibujar, render } from './pantalla.js';
import { listaHtml } from './lista.js';
import { wzSiguiente } from './asistente.js';
import { moverSuelto } from './sueltos.js';
import { moverPantalla, moverRec, moverTV, moverVertical } from './tv.js';
import { aplicarMedida, cambiar, guardarBloque, rechazoEsq } from './edicion.js';
import { mover, pararMover } from './mover.js';
import { montarSvg } from './lienzo.js';
import { clicAsistente, clicCotizacion, clicForma, clicLista, clicPasos, clicPlanta } from './clics.js';
import { clicCloset, clicMedido, clicModulos, clicSueltos } from './clics-mueble.js';
import { cambioCloset, cambioCocina, cambioColores, cambioEspacio, cambioMedida, cambioSuelto, cambioTV, cambioZona } from './cambios.js';

export function montar() {
  const el = root();
  montarSvg();
  const lista = $('cz-busca');
  if (lista)
    lista.addEventListener('input', () => {
      ui.busca = lista.value;
      $('cz-lista').innerHTML = listaHtml();
    });
  const cb = $('wz-cbusca');
  if (cb)
    cb.addEventListener('input', () => {
      ui.wz.cbusca = cb.value;
      const pos = cb.selectionStart;
      render();
      const n = $('wz-cbusca');
      n.focus();
      try {
        n.setSelectionRange(pos, pos);
      } catch (x) {
        /* ignore */
      }
    });
  if (!el.dataset.on) {
    el.addEventListener('pointerdown', ev => {
      const b = ev.target.closest('[data-mv],[data-mt],[data-mr],[data-msu],[data-mp],[data-mvi],[data-mvd]');
      if (!b || b.disabled) return;
      const D = b.dataset;
      const fn = D.mt
        ? moverTV
        : D.mr
          ? moverRec
          : D.msu
            ? moverSuelto
            : D.mp
              ? moverPantalla
              : D.mvi
                ? x => moverVertical('izq', x)
                : D.mvd
                  ? x => moverVertical('der', x)
                  : mover;
      const dir = D.mt || D.mr || D.msu || D.mp || D.mvi || D.mvd || D.mv;
      ev.preventDefault();
      pararMover();
      fn(dir);
      estado.tMover = setTimeout(() => {
        estado.tMover = setInterval(() => fn(dir), 110);
      }, 420);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, pararMover));
  }
  if (!el.dataset.on) {
    el.dataset.on = '1';
    el.addEventListener('click', clic);
    el.addEventListener('submit', enviar);
    el.addEventListener('change', cambio);
    el.addEventListener('input', escribir);
    el.addEventListener(
      'toggle',
      ev => {
        if (ev.target.dataset.libres !== undefined) ui.libres = ev.target.open;
      },
      true,
    );
  }
}
const dePropuestas = ev => !!(ev.target.closest && ev.target.closest('.pz') && !ev.target.closest('[data-ir]')); // esos botones los maneja propuestas/eventos.js
/* cada función atiende lo suyo y devuelve true si el toque era para ella */
const CLICS_ESPACIO = [clicPasos, clicForma, clicPlanta, clicCloset, clicSueltos, clicModulos, clicMedido];
function clic(ev) {
  if (dePropuestas(ev)) return;
  const b = ev.target.closest('button, a');
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.mv || d.mt || d.mr || d.msu || d.mp || d.mvi || d.mvd) return; // flechas: se manejan con pointerdown (mantener = repetir)
  const r = rutaQ();
  if (clicLista(b, d) || clicAsistente(b, d) || clicCotizacion(b, d, r) || !r.e) return;
  CLICS_ESPACIO.some(f => f(b, d, r));
}
function enviar(ev) {
  ev.preventDefault();
  const f = ev.target;
  if (f.id === 'wz') {
    wzSiguiente();
    return;
  }
  if (f.id === 'cz-med-f') {
    aplicarMedida();
    return;
  }
  if (f.id === 'cz-blf') {
    if (guardarBloque(f) && Date.now() - rechazoEsq > 600) ui.sel = null;
    render();
    return;
  }
  if (f.id === 'cz-edit') {
    const r = rutaQ();
    if (!r.c) return;
    const cl = $('qe-cliente').value.trim();
    if (!cl) {
      estado.ctx.toast('Falta el nombre del cliente');
      return;
    }
    r.c.cliente = cl.slice(0, 80);
    r.c.ubicacion = $('qe-ubi').value.trim().slice(0, 120);
    r.c.telefono = $('qe-tel').value.trim().slice(0, 30);
    r.c.color = $('qe-color').value;
    guardar(r.c);
    ui.editar = false;
    render();
    estado.ctx.retitular();
  }
}
const CAMBIOS_ESPACIO = [cambioEspacio, cambioMedida, cambioSuelto, cambioTV, cambioColores, cambioCocina, cambioCloset, cambioZona];
function cambio(ev) {
  if (dePropuestas(ev)) return;
  const t = ev.target,
    r = rutaQ();
  if (t.closest('#cz-blf')) {
    guardarBloque(t.closest('#cz-blf'));
    redibujar();
    return;
  }
  if (r.e) CAMBIOS_ESPACIO.some(f => f(t, r));
}
let tNotas = null;
function escribir(ev) {
  if (ev.target.id !== 'cz-notas') return;
  const v = ev.target.value;
  clearTimeout(tNotas);
  tNotas = setTimeout(
    () =>
      cambiar(e => {
        e.notas = v.slice(0, 1000);
      }),
    500,
  );
}
document.addEventListener('keydown', ev => {
  // Enter en los campos del frente = guardar
  if (ev.key !== 'Enter') return;
  const t = ev.target;
  if (!t || !/^(qf-l|qf-techo|qf-nombre)$/.test(t.id)) return;
  ev.preventDefault();
  t.blur();
});
