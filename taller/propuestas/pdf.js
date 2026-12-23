/* PDF para el cliente. */
import { ctx, emp } from './precios.js';
import { $, ui } from './base.js';
import { elegida } from './variantes.js';
import { calcular, cfgDe, hayPrecios, mesonesDe, textoDe } from './calculo.js';
import { escena } from './escena.js';
import { CREMA } from './pdf-espacio.js';
import './pdf-cotizacion.js';

/* ─── PDF ─── */
export async function hacerPdf(c) {
  if (ui.trabajando) return false;
  if (!hayPrecios()) return false;
  ui.trabajando = true;
  let ok = true;
  const est = t => {
      const x = $('pz-est');
      if (x) x.textContent = t;
    },
    b = $('pz-pdf');
  if (b) b.disabled = true;
  let msg = '';
  try {
    const r = calcular(c),
      cfg = cfgDe(c),
      items = [];
    let sin3D = false;
    for (const e of c.espacios) {
      const v = elegida(e),
        x = r.porEsp.find(q => q.id === e.id).r,
        imgs = [],
        sc = escena(v.e),
        luz = r.info[e.id].partes.some(p => p.d.herrajes.some(h => /^Cinta LED/.test(h.nombre)));
      est(`Haciendo los renders de ${e.nombre}…`);
      try {
        imgs.push({ ...(await CHTres.foto(sc, { w: 1800, h: 1000, papel: CREMA })), pie: 'Vista general' });
        imgs.push({
          ...(await CHTres.foto(sc, { abierto: true, noche: luz, w: 1400, h: 850, papel: CREMA })),
          pie: luz ? 'Por dentro, con las luces encendidas' : 'Por dentro',
        });
      } catch (err) {
        console.warn('render', err.message);
        sin3D = true;
      }
      items.push({
        nombre: e.nombre,
        ...textoDe(c, e, r.info[e.id]),
        precio: x.precio,
        final: x.final,
        imgs,
        planos: CHPdf.planos(sc),
        colores: [...r.info[e.id].cu.colores].filter(Boolean),
      });
    }
    est('Armando el PDF…');
    const blob = await CHPdf.generar({
      cliente: c.cliente,
      ubicacion: c.ubicacion,
      telefono: c.telefono,
      items,
      precio: r.precio,
      total: r.final,
      anticipo: r.anticipo,
      mesones: mesonesDe(c),
      cfg,
      empresa: emp(),
      ver: CHCompartir.link(c),
    });
    const u = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = u;
    a.download =
      `Cotizacion ${c.cliente}`
        .normalize('NFD')
        .replace(/[^\x20-\x7e]/g, '')
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .trim() + '.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
    msg = 'PDF descargado.' + (sin3D ? ' Este equipo no pudo hacer los renders: lleva solo el dibujo.' : '');
  } catch (e) {
    console.error('PDF', e);
    ok = false;
    msg = 'No se pudo generar el PDF. Intenta otra vez desde Proyectos.';
  }
  ui.trabajando = false;
  est(msg);
  const b2 = $('pz-pdf');
  if (b2) b2.disabled = false;
  ctx.toast(msg);
  return ok;
}
