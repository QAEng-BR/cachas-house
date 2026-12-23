/* Toques, cambios y envíos de Propuestas. */
import * as Cotizar from '../cotizar/publico.js';
import { estado } from './estado.js';
import { ctx, deBase, guardarPrecios, ponerPropios, porConfirmar, usarFacturas } from './precios.js';
import { $, P, copia, ui } from './base.js';
import { elegida } from './variantes.js';
import { hayPrecios } from './calculo.js';
import { aNum, bajarPrecios, decir } from './vista-precios.js';
import { abrir3D } from './visor.js';
import { hacerPdf } from './pdf.js';

/* «Cotización finalizada»: queda en Proyectos como «cotización creada» (con costos, despiece y planos, solo jefes) y baja el PDF.
   Volver a finalizar actualiza la misma. No muestra ningún valor: el cliente puede estar viendo la pantalla. */
const conTiempo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('sin respuesta')), ms))]);
async function finalizar(c) {
  if (ui.trabajando) return;
  if (c.estado !== 'aceptada') c.estado = 'pendiente';
  c.finalizada = Date.now();
  Cotizar.guardar(c);
  ui.lista = c.id;
  ui.msg = '';
  Cotizar.render();
  window.scrollTo(0, 0);
  try {
    await conTiempo(CHCompartir.crear(c), 8000);
  } catch (e) {
    console.warn('link 3D', e.code || e.message);
  } // sin internet se crea después, desde Proyectos
  if (hayPrecios()) await hacerPdf(c);
  else {
    ui.msg = `Quedó en ${ctx.hay('proyectos') ? 'Proyectos' : 'Cotizaciones'}. El PDF se descarga desde allá.`;
    const x = $('pz-est');
    if (x) x.textContent = ui.msg;
  }
}
/* ─── eventos (solo dentro de .pz) ─── */
const cambiar = fn => {
  const c = Cotizar.cotAbierta();
  if (!c) return;
  c.presu = { ...(c.presu || {}) };
  fn(c, c.presu);
  Cotizar.guardar(c);
};
function clic(ev) {
  const b = ev.target.closest && ev.target.closest('.pz button');
  if (!b || b.disabled) return;
  const d = b.dataset,
    c = Cotizar.cotAbierta(),
    e = c && (c.espacios || []).find(x => x.id === (d.pe || d.p3d || d.pusar || d.pdet || d.ptex || d.ptauto));
  if (b.id === 'pz-volver') {
    history.length > 1 ? history.back() : (location.hash = 'cotizar');
    return;
  }
  if (b.id === 'pz-fact') {
    usarFacturas();
    guardarPrecios().then(si =>
      decir(si ? 'Listo: ya se cotiza con los precios de las facturas.' : 'Precios de las facturas en este equipo; falta subirlos.', !si),
    );
    return;
  }
  if (b.id === 'pz-bajar') {
    bajarPrecios();
    return;
  }
  if (b.id === 'pz-pdf') {
    hacerPdf(c);
    return;
  }
  if (b.id === 'pz-fin') {
    finalizar(c);
    return;
  }
  if (d.pseguir !== undefined) {
    ui.lista = null;
    Cotizar.render();
    return;
  }
  if (!e) return;
  if (d.pvar) {
    cambiar(() => {
      e.var = d.pvar;
    });
    Cotizar.render();
    const n = Cotizar.root().querySelector(`[data-pvar="${d.pvar}"][data-pe="${e.id}"]`);
    if (n) n.focus({ preventScroll: true });
  } else if (d.p3d) abrir3D(c, e);
  else if (d.pusar) {
    const v = elegida(e);
    cambiar(() => {
      e.paredes = copia(v.e.paredes);
      e.var = 'A';
    });
    Cotizar.ui.paso[e.id] = 'frente';
    Cotizar.ui.pared[e.id] = null;
    ui.lista = null;
    location.hash = `q-${c.id}/${e.id}`;
  } else if (d.pdet) {
    ui.detalle[e.id] = !ui.detalle[e.id];
    Cotizar.render();
  } else if (d.ptex) {
    ui.textos[e.id] = !ui.textos[e.id];
    Cotizar.render();
  } else if (d.ptauto) {
    cambiar((k, s) => {
      s.textos = { ...(s.textos || {}) };
      delete s.textos[e.id];
    });
    Cotizar.render();
  }
}
/* un precio de referencia que nadie cambió no se guarda como propio: así sigue marcado «por confirmar» */
const soloCambios = p =>
  Object.fromEntries(Object.entries(p).filter(([k, v]) => (v == null ? deBase(k) != null : v !== deBase(k) || !porConfirmar(k))));
async function cambio(ev) {
  const t = ev.target;
  if (!t.closest || !t.closest('.pz')) return;
  const d = t.dataset;
  if (t.id === 'pz-xlsx') {
    const f = t.files[0];
    if (!f) return;
    try {
      const r = P().desdeExcel(await CHXlsxLeer.leer(await f.arrayBuffer()));
      ponerPropios({ ...estado.propios, ...soloCambios(r.precios) });
      const si = await guardarPrecios();
      Cotizar.render();
      const t = `${r.encontrados.length} precios cargados${si ? '' : ' en este equipo'}`;
      decir(si ? `${t}. Ya se usan en todas las cotizaciones.` : `${t}, pero no se pudieron subir a Firebase.`, !si);
      ctx.toast(t);
    } catch (e) {
      decir(e.message || 'No se pudo leer el Excel', true);
      ctx.toast(e.message || 'No se pudo leer el Excel');
      t.value = '';
    }
    return;
  }
  if (d.pcfg) {
    const v = Cotizar.num(t.value);
    if (!(v >= 0 && v <= 90)) {
      ctx.toast('Escribe un porcentaje entre 0 y 90');
      Cotizar.render();
      return;
    }
    cambiar((c, s) => {
      s[d.pcfg] = v;
    });
    Cotizar.render();
  } else if (d.pled) {
    cambiar(c => {
      c.espacios.find(e => e.id === d.pled).led = t.checked;
    });
    Cotizar.render();
  } else if (d.pinox !== undefined) {
    cambiar((c, s) => {
      s.inox = t.checked;
    });
    Cotizar.render();
  } else if (d.pmeson !== undefined) {
    const v = t.value.trim() ? aNum(t.value) : null; // vacío = volver a los metros de los planos
    if (Number.isNaN(v) || v > 50) {
      ctx.toast('Metros no válidos');
      return;
    }
    cambiar((c, s) => {
      s.meson = v;
    });
    Cotizar.render();
  } else if (d.pacarreo !== undefined) {
    cambiar((c, s) => {
      s.acarreo = t.checked;
    });
    Cotizar.render();
  } else if (d.pdia) {
    const v = t.value.trim() ? aNum(t.value) : null;
    if (Number.isNaN(v) || v > 365) {
      ctx.toast('Días no válidos');
      Cotizar.render();
      return;
    }
    cambiar((c, s) => {
      s.dias = { ...(s.dias || {}) };
      s.dias[d.pe] = { ...(s.dias[d.pe] || {}), [d.pdia]: v };
    });
    Cotizar.render();
  } else if (d.ptx)
    cambiar((c, s) => {
      s.textos = { ...(s.textos || {}) };
      s.textos[d.pe] = { ...(s.textos[d.pe] || {}), [d.ptx]: t.value };
    });
}
async function enviar(ev) {
  if (ev.target.id !== 'pz-fprecios') return;
  ev.preventDefault();
  const f = ev.target,
    nuevo = {};
  /** @type {any} */
  let mal = null;
  f.querySelectorAll('[data-pprecio]').forEach(i => {
    const v = aNum(i.value);
    if (Number.isNaN(v)) mal = mal || i;
    else nuevo[i.dataset.pprecio] = v;
  });
  if (mal) {
    ctx.toast('Revisa el precio: solo números');
    mal.focus();
    return;
  }
  ponerPropios(soloCambios(nuevo));
  estado.empresa = {};
  f.querySelectorAll('[data-pemp]').forEach(i => {
    estado.empresa[i.dataset.pemp] = i.value.trim();
  });
  if (document.activeElement) document.activeElement.blur();
  const si = await guardarPrecios();
  Cotizar.render();
  ctx.toast(si ? 'Precios guardados' : 'Precios guardados en este equipo');
}
window.addEventListener('hashchange', () => {
  ui.aviso = null;
  ui.lista = null;
});
document.addEventListener('click', clic);
document.addEventListener('change', cambio);
document.addEventListener('submit', enviar);
