/* Pinta la pantalla que corresponde a la ruta y repinta el frente sin perder el foco. */
import { estado } from './estado.js';
import { paredes, zonasDe } from './geometria.js';
import { root, ui } from './base.js';
import { pintarEstado } from './nube.js';
import { rutaQ } from './rutas.js';
import { vLista } from './lista.js';
import { vWizard } from './asistente.js';
import { vCot } from './cotizacion.js';
import { pasoDe } from './tarjetas.js';
import { vEspacio } from './espacio.js';
import { svgPlanta, vPlanta } from './planta.js';
import { svgFrente, vFrente } from './frente.js';
import { actual } from './edicion.js';
import { montarSvg } from './lienzo.js';
import { montar } from './eventos.js';

/* ─── vistas ─── */
export function render() {
  const el = root();
  if (!el || !estado.ctx) return;
  const ancho = /^q-[^/]+\/./.test(ui.ruta);
  document.body.classList.toggle('cz-ancho', ancho);
  if (ui.ruta === 'cotizar-nueva') el.innerHTML = vWizard();
  else if (ui.ruta === 'cotizar-precios') el.innerHTML = CHPropuestas.vistaPrecios();
  else if (/^[qc]-/.test(ui.ruta)) {
    const { c, e, falta, prop, oper } = rutaQ();
    if (oper) el.innerHTML = CHOperacion.vista(c);
    else if (prop) el.innerHTML = CHPropuestas.vista(c);
    else if (falta || !c)
      el.innerHTML =
        `<div class="empty">Esta cotización ya no existe.</div><button class="btn btn-ghost" type="button"` +
        ` data-ir="${ui.ruta[0] === 'c' ? 'proyectos' : 'cotizar'}">Volver</button>`;
    else el.innerHTML = e ? vEspacio(c, e) : vCot(c);
  } else el.innerHTML = vLista();
  pintarEstado();
  montar();
}
export const sync = () => '<p class="cz-sync"></p>';
/* redibuja solo el dibujo (y lo que depende de él) sin tocar el campo donde se está escribiendo */
export function redibujar() {
  const r = actual(),
    lz = document.querySelector('#t-cotizar .cz-lienzo');
  if (!r || !lz) return;
  const paso = pasoDe(r.e);
  if (paso === 'planta') {
    lz.innerHTML = svgPlanta(r.e);
    const lib = document.querySelector('#t-cotizar .cz-libres'),
      tmp = document.createElement('div');
    tmp.innerHTML = vPlanta(r.e);
    const nl = tmp.querySelector('.cz-libres');
    if (lib && nl) lib.replaceWith(nl);
  } else if (paso === 'frente') {
    const P = paredes(r.e),
      p = P.find(x => x.s.id === ui.pared[r.e.id]);
    if (!p) return;
    lz.innerHTML = svgFrente(r.e, p, zonasDe(r.e, p.s));
    const tmp = document.createElement('div');
    tmp.innerHTML = vFrente(r.e);
    document.querySelectorAll('#t-cotizar .cz-cl[data-v]').forEach(v => {
      const n = tmp.querySelector(`.cz-cl[data-v="${v.dataset.v}"]`);
      if (n) v.replaceWith(n);
    });
    for (const sel of ['.cz-chips', '.cz-sul', '.cz-errs']) {
      // (closet, cocina, TV, sueltos y choques)   // pestañas de paredes y resumen del closet (sin tocar los campos)
      const viejo = document.querySelector('#t-cotizar ' + sel),
        nuevo = tmp.querySelector(sel);
      if (viejo && nuevo) viejo.replaceWith(nuevo);
    }
  }
  montarSvg();
}
