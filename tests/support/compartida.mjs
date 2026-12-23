/* Una sola base para muchos navegadores: así se prueba el trabajo de varias personas a la vez.
   Hace de servidor de Firebase: aplica las reglas reales, ordena las escrituras, repite las transacciones que chocan y avisa a todos, con la
   demora de una red de celular. Lo que no imita: los límites del plan (100 conexiones, 10 GB al mes) ni la velocidad del servicio real. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { RAIZ } from './server.mjs';
import { abrir } from './helpers.mjs';

const partes = p => String(p || '').split('/').filter(Boolean), copia = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
/* texto con las claves en orden, para comparar dos copias */
export const igualA = v => JSON.stringify(v ?? null, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const espera = ms => new Promise(r => setTimeout(r, ms));

export function compartida(seed, { demora = [20, 120] } = {}) {
  const caja = { window: {} }; vm.createContext(caja); vm.runInContext(fs.readFileSync(path.join(RAIZ, 'tests', 'support', 'reglas.js'), 'utf8'), caja);
  const R = caja.window.__CH_REGLAS__, REGLAS = JSON.parse(fs.readFileSync(path.join(RAIZ, 'firebase', 'database.rules.json'), 'utf8')).rules;
  let datos = copia(seed); delete datos.__auth;
  const clientes = new Set(), cuenta = { escrituras: 0, rechazos: [], reintentos: 0, avisos: 0, bytes: 0, tiempos: [] };
  const lat = () => espera(demora[0] + Math.random() * (demora[1] - demora[0]));
  const ver = p => partes(p).reduce((o, k) => (o == null ? undefined : o[k]), datos);
  const resolver = v => { if (!v || typeof v !== 'object') return v; if (v['.sv'] === 'timestamp') return Date.now(); const o = Array.isArray(v) ? [] : {}; for (const k in v) { const r = resolver(v[k]); if (r !== null && r !== undefined) o[k] = r; } return o; };
  /* cambia solo las ramas tocadas: con miles de datos no se puede copiar todo en cada escritura */
  const poner = (base, ks, v) => { if (!ks.length) return v; const o = base && typeof base === 'object' ? { ...base } : {}, h = poner(o[ks[0]], ks.slice(1), v); if (h === null || h === undefined || (typeof h === 'object' && !Object.keys(h).length)) delete o[ks[0]]; else o[ks[0]] = h; return o; };
  function escribir(cambios, auth) {
    const c = Object.fromEntries(Object.entries(cambios).map(([p, v]) => [p, resolver(v)])); let nuevo = datos;
    for (const p in c) nuevo = poner(nuevo, partes(p), c[p]);
    for (const p in c) { const r = R.puedeEscribir(REGLAS, auth, datos, nuevo, p); if (r !== true) { cuenta.rechazos.push(r); return { mal: r }; } }
    datos = nuevo; cuenta.escrituras++; const txt = JSON.stringify(c);
    for (const k of clientes) { cuenta.avisos++; cuenta.bytes += txt.length; k.cola = k.cola.then(() => espera(demora[0] / 2 + Math.random() * demora[1] / 2)).then(() => k.page.evaluate(x => window.__mockDB.remoto(x), c)).catch(() => {}); }
    return { ok: true };
  }
  async function pedir(op) {
    const t0 = Date.now(); await lat();
    if (op.tipo === 'todo') return copia(datos);
    if (op.tipo === 'cas') { const cur = ver(op.path); if (igualA(cur) !== igualA(op.antes)) { cuenta.reintentos++; return { choca: true, cur: copia(cur) }; } }
    const r = escribir(op.cambios, op.auth); cuenta.tiempos.push(Date.now() - t0); return r;
  }
  return {
    cuenta, ver: p => copia(ver(p)), todo: () => copia(datos),
    /* abre la app de una persona conectada a esta base */
    async entra(env, ruta = '/taller/', opt = {}) {
      const k = { cola: Promise.resolve() }, x = await abrir(env, 'about:blank', { ...opt, seed: { __auth: seed.__auth }, antes: async ctx => { await ctx.exposeBinding('__base', (_, op) => pedir(op)); await ctx.addInitScript(() => { window.__CH_COMPARTIDA__ = true; }); } });
      k.page = x.page; clientes.add(k); await x.page.goto(env.srv.url + ruta); x.sale = async () => { clientes.delete(k); await k.cola; await x.ctx.close(); }; return x;
    },
    /* espera a que todos hayan recibido todo */
    async quieta() { for (let i = 0; i < 40; i++) { const n = cuenta.escrituras; await Promise.all([...clientes].map(k => k.cola)); await espera(150); if (n === cuenta.escrituras) return; } },
  };
}
