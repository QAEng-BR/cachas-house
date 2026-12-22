/* Guardar: primero en el equipo (localStorage) y luego en Firebase (taller-cotizaciones/{id}) cuando hay señal.
   Si dos equipos cambian la misma, queda la más reciente. */
import { estado } from './estado.js';
import { LS } from './datos.js';
import { root } from './base.js';
import { render } from './pantalla.js';

/* ─── guardar en el equipo y subir a Firebase ─── */
export function leer() {
  try {
    estado.cots = JSON.parse(localStorage.getItem(CH.enEquipo(LS)) || '{}') || {};
  } catch (e) {
    estado.cots = {};
  }
}
function escribirLS() {
  try {
    localStorage.setItem(CH.enEquipo(LS), JSON.stringify(estado.cots));
  } catch (e) {
    estado.ctx.toast('No queda espacio en este equipo para guardar.');
  }
}
/** Guarda en el equipo y lo sube cuando hay señal. @param {Cotizacion} c @param {{ quieta?: boolean }} [opciones] */
export function guardar(c, { quieta } = {}) {
  // quieta = no cuenta como cambio para los recordatorios
  c.actualizado = Date.now();
  if (!quieta) c.movido = c.actualizado;
  else if (!c.movido) c.movido = (c.rec || {}).base || c.creado || c.actualizado;
  c.por = estado.ctx.quien();
  c.pend = true;
  estado.cots[c.id] = c;
  escribirLS();
  subirPronto();
  pintarEstado();
  if (estado.ctx.alCambiar) estado.ctx.alCambiar();
}
let tSubir = null,
  subiendo = false; // activa: hay un jefe adentro; al salir no se sube nada más (el siguiente puede ser de otro taller)
export function subirPronto() {
  clearTimeout(tSubir);
  tSubir = setTimeout(subir, 500);
}
const paraNube = c => {
  const { pend, sub, ...d } = c;
  return {
    datos: JSON.stringify(d),
    cliente: String(c.cliente || '').slice(0, 80),
    ubicacion: String(c.ubicacion || '').slice(0, 120),
    estado: c.estado || 'medicion',
    actualizado: c.actualizado,
    por: String(c.por || '').slice(0, 60),
  };
};
async function subir() {
  if (!estado.online || subiendo || !estado.activa) return;
  subiendo = true;
  try {
    for (const c of Object.values(estado.cots).filter(x => x.pend)) {
      if (!estado.activa) break;
      const ref = estado.ctx.db.ref('taller-cotizaciones/' + c.id),
        at = c.actualizado;
      try {
        if (c.borrada) await ref.remove();
        else await ref.set(paraNube(c));
        estado.reglasOk = true;
        const cur = estado.cots[c.id];
        if (cur && cur.actualizado === at) {
          if (cur.borrada) delete estado.cots[c.id];
          else {
            cur.pend = false;
            cur.sub = true;
          }
          escribirLS();
        }
      } catch (e) {
        if (/permission/i.test(String(e.code || e.message))) estado.reglasOk = false;
        console.warn('cotizaciones', e.code || e.message);
        break;
      }
    }
  } finally {
    subiendo = false;
    pintarEstado();
  }
}
export function mezclar(rem) {
  let cambio = false;
  for (const [id, r] of Object.entries(rem)) {
    const l = estado.cots[id];
    if (!r || (l && (l.pend || (l.actualizado || 0) >= (r.actualizado || 0)))) continue;
    try {
      const d = JSON.parse(r.datos);
      if (!d || d.id !== id) continue;
      d.pend = false;
      d.sub = true;
      estado.cots[id] = d;
      cambio = true;
    } catch (e) {
      /* dañada: se ignora */
    }
  }
  for (const [id, l] of Object.entries(estado.cots))
    if (!rem[id] && l.sub && !l.pend) {
      delete estado.cots[id];
      cambio = true;
    } // la borraron en otro equipo
  if (cambio) {
    escribirLS();
    if (!editando()) render();
    if (estado.ctx.alCambiar) estado.ctx.alCambiar();
  }
}
const editando = () => {
  const a = document.activeElement;
  return !!a && root() && root().contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
};
function estadoTxt() {
  const pend = Object.values(estado.cots).filter(c => c.pend).length;
  if (!estado.online) return ['off', 'Sin internet · todo queda guardado en este equipo y se sube al volver la señal'];
  if (pend && !estado.reglasOk) return ['warn', 'Guardado en este equipo · falta permiso en Firebase para subirlo'];
  if (pend) return ['wait', 'Subiendo…'];
  return ['ok', 'Todo sincronizado ✓'];
}
export function pintarEstado() {
  const [k, t] = estadoTxt();
  document.querySelectorAll('.cz-sync').forEach(el => {
    el.className = 'cz-sync ' + k;
    el.textContent = t;
  });
}
export { tSubir };
