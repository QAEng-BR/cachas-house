/* Link del 3D para el cliente (Cachas Taller, jefes). No se comparten fotos ni videos: solo las medidas del diseño (unos 7 KB por cotización)
   en Firebase, y el celular del cliente dibuja el 3D al abrir cachashouse.com/ver/#clave. No ocupa espacio en el equipo.
   taller-ver/{clave} = { datos: JSON { v, hola, wa, espacios: [{ n, e: escena }] }, creado, vence }
   Se lee solo con la clave (22 letras al azar, nadie puede listar las demás) y deja de abrir al vencer. No lleva precios, teléfono del cliente ni dirección.
   En la cotización queda c.ver = { t: clave, vence }.
   API: CHCompartir.crear(c) → link · link(c) → '' si no hay o venció · quitar(c) · mensaje(c) */
import * as Cotizar from './cotizar/publico.js';

const DIAS = 90,
  L = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
let ctx = null;
const clave = () => {
  const b = crypto.getRandomValues(new Uint8Array(22));
  return [...b].map(x => L[x % L.length]).join('');
};
const base = () => new URL('../ver/', location.href.split('#')[0]).href;
const link = c => (c && c.ver && c.ver.vence > Date.now() ? base() + '#' + (CH.taller ? CH.taller + '~' : '') + c.ver.t : '');
/* medidas enteras: el texto queda corto */
const corto = o => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
async function crear(c) {
  const Q = window.CHPropuestas,
    t = (c.ver && c.ver.t) || clave(),
    vence = Date.now() + DIAS * 864e5;
  const datos = JSON.stringify({
    v: 1,
    marca: CH.MARCA.nombre,
    hola: String(c.cliente || '')
      .trim()
      .split(/\s+/)[0]
      .slice(0, 30),
    wa: String(Q.empresa().telefono || '')
      .replace(/\D/g, '')
      .slice(0, 15),
    espacios: (c.espacios || []).map(e => ({ n: String(e.nombre).slice(0, 60), e: corto(Q.escena(Q.elegida(e).e)) })),
  });
  await ctx.db.ref('taller-ver/' + t).set({ datos, creado: Date.now(), vence });
  c.ver = { t, vence };
  Cotizar.guardar(c);
  return link(c);
}
async function quitar(c) {
  if (!c.ver) return;
  const t = c.ver.t;
  await ctx.db.ref('taller-ver/' + t).remove();
  c.ver = null;
  Cotizar.guardar(c);
}
const mensaje = c =>
  `Hola ${
    String(c.cliente || '')
      .trim()
      .split(/\s+/)[0]
  }, te escribimos de ${CH.MARCA.nombre}. ` +
  `Aquí puedes ver tu diseño en 3D: ${link(c)}\n\nGíralo con el dedo y toca las puertas para abrirlas.`;
window.CHCompartir = {
  iniciar: c => {
    ctx = c;
  },
  crear,
  quitar,
  link,
  mensaje,
  DIAS,
};
