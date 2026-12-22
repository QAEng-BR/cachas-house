/* Entrada desde la app y rutas (#cotizar, #q-{id}, #q-{id}/{espacio}, #c-{id}). */
import { estado } from './estado.js';
import { ui } from './base.js';
import { leer, mezclar, pintarEstado, subirPronto, tSubir } from './nube.js';
import { render } from './pantalla.js';

/* ─── API para la app (app/sesion.js y app/navegacion.js) ─── */
export function iniciar(c) {
  estado.ctx = c;
  leer();
  estado.online = true;
  estado.reglasOk = true;
  estado.activa = true;
  clearTimeout(tSubir);
  estado.ctx.alSalir(() => {
    estado.activa = false;
    clearTimeout(tSubir);
    estado.cots = {};
  });
  if (window.CHPropuestas) CHPropuestas.iniciar(c);
  if (window.CHOperacion) CHOperacion.iniciar(c);
  if (window.CHCompartir) CHCompartir.iniciar(c);
  if (window.CHRecordatorios) CHRecordatorios.iniciar(c);
  const r = estado.ctx.db.ref('taller-cotizaciones');
  const h = r.on(
    'value',
    s => {
      estado.reglasOk = true;
      mezclar(s.val() || {});
      pintarEstado();
    },
    err => {
      estado.reglasOk = false;
      console.warn('taller-cotizaciones', err && err.code);
      pintarEstado();
    },
  );
  estado.ctx.alSalir(() => r.off('value', h));
  const con = estado.ctx.db.ref('.info/connected');
  const hc = con.on('value', s => {
    estado.online = !!s.val();
    if (estado.online) subirPronto();
    pintarEstado();
  });
  estado.ctx.alSalir(() => con.off('value', hc));
  subirPronto();
}
/* h = hash sin "#": cotizar | cotizar-nueva | q-{id} | q-{id}/{espacio} */
export function mostrar(h) {
  if (h !== ui.ruta) {
    ui.sel = null;
    ui.colocar = null;
    ui.confirm = null;
    ui.editar = false;
    ui.otroTipo = false;
    if (h === 'cotizar-nueva' && !/^cotizar-nueva/.test(ui.ruta)) ui.wz = null;
  }
  ui.ruta = h;
  render();
  return titulo();
}
export function rutaQ() {
  const m = /^[qc]-([^/]+)(?:\/(.+))?$/.exec(ui.ruta);
  if (!m) return {};
  const c = estado.cots[m[1]];
  if (!c || c.borrada) return { falta: true };
  if (ui.ruta[0] === 'c') return { c, oper: true }; // la cotización dentro de Proyectos: costos, despiece y planos (operacion.js)
  if (m[2] === 'propuestas') return { c, prop: true }; // variantes, 3D y presupuesto (propuestas/)
  const e = m[2] ? (c.espacios || []).find(x => x.id === m[2]) : null;
  return { c, e, falta: !!m[2] && !e };
}
export function titulo() {
  if (ui.ruta === 'cotizar-nueva') return 'Nueva cotización';
  if (ui.ruta === 'cotizar-precios') return 'Precios';
  const { c, e } = rutaQ();
  return e ? e.nombre : c ? c.cliente : 'Cotizaciones';
}
