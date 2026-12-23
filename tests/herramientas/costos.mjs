/* costos.md → taller/propuestas/precios-base.js (los precios con los que arranca la app) y la copia pública costos.md de la raíz del repo.
   Uso, desde tests/: node herramientas/costos.mjs ruta/al/costos.md
   Lo privado (mano de obra y costos fijos) se deja por fuera de los dos: son públicos. */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const PRIVADAS = ['carpintero', 'ayudante', 'fijos', 'admin', 'vid-mo'];
/* lee las tablas: [{ clave, precio (número o null), origen }] y la fecha */
export function leer(md) {
  const filas = [], malas = [];
  for (const l of md.split('\n')) {
    const c = l.trim().startsWith('|') ? l.trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim()) : null;
    if (!c || c.length < 5 || c[0] === 'Clave' || /^:?-+:?$/.test(c[0])) continue;
    const t = c[2].replace(/[$\s]/g, ''), precio = t === '' ? null : /^\d{1,3}(\.\d{3})+$/.test(t) ? +t.replace(/\./g, '') : /^\d+$/.test(t) ? +t : NaN;
    if (!/^[a-z0-9-]+$/.test(c[0]) || Number.isNaN(precio)) malas.push(l.trim()); else filas.push({ clave: c[0], precio, origen: c[4] });
  }
  const rep = filas.map(f => f.clave).filter((k, i, a) => a.indexOf(k) !== i);
  if (malas.length || rep.length || !filas.length) throw new Error('costos.md tiene errores: ' + [...malas.map(m => 'no se entiende «' + m + '»'), ...rep.map(k => 'clave repetida ' + k), ...(filas.length ? [] : ['no hay precios'])].join('; '));
  return { fecha: (/Actualizado:\s*(\d{4}-\d{2}-\d{2})/.exec(md) || [])[1] || new Date().toISOString().slice(0, 10), filas };
}
/* el mismo costos.md sin lo privado: es el que va en el repo */
export function publico(md) {
  return md.replace(/\n## Privado[\s\S]*?(?=\n## |$)/, '').split('\n').filter(l => !PRIVADAS.includes(l.split('|')[1]?.trim())).join('\n')
    .replace(/ No lo pongas en el repositorio:[^\n]*/, ' La mano de obra y los costos fijos no van aquí: viven solo en la app.').trimEnd() + '\n';
}
export function codigo({ fecha, filas }) {
  const q = k => (/^[a-z]\w*$/.test(k) ? k : `'${k}'`), pub = filas.filter(f => f.precio != null && !PRIVADAS.includes(f.clave)), ref = f => /^Por confirmar/.test(f.origen);
  return `/* Precios de proveedor con los que arranca Cachas House. Lo escribe tests/herramientas/costos.mjs a partir de costos.md: no lo cambies a mano.
   Este archivo es PÚBLICO (Brahian lo autorizó el 2026-12-22: son precios de proveedor). La mano de obra y los costos fijos NO van aquí: viven
   solo en Firebase (taller-precios, solo jefes). Lo que el jefe cambie en la app manda sobre estos. */
export const FECHA = '${fecha}';
export const PRIVADAS = ${JSON.stringify(PRIVADAS).replace(/"/g, "'").replace(/,/g, ', ')};
/* con factura de Madecentro: lo que se paga de verdad, con descuento e IVA */
export const FACTURA = [
${pub.filter(f => /^Factura/.test(f.origen)).map(f => `  '${f.clave}',\n`).join('')}];
export const BASE = {
${pub.filter(f => !ref(f)).map(f => `  ${q(f.clave)}: ${f.precio},\n`).join('')}};
/* precio de internet, por confirmar con el proveedor */
export const REF = {
${pub.filter(ref).map(f => `  ${q(f.clave)}: [${f.precio}, '${f.origen.replace(/^Por confirmar:?\s*/, '').replace(/'/g, '’')}'],\n`).join('')}};
`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const md = await readFile(process.argv[2], 'utf8'), d = leer(md), a = fileURLToPath(new URL('../../taller/propuestas/precios-base.js', import.meta.url));
  const antes = await import(a).then(m => ({ ...m.BASE, ...Object.fromEntries(Object.entries(m.REF).map(([k, v]) => [k, v[0]])) })).catch(() => ({}));
  await writeFile(a, codigo(d)); await writeFile(new URL('../../costos.md', import.meta.url), publico(md));
  const cambios = d.filas.filter(f => !PRIVADAS.includes(f.clave) && (antes[f.clave] ?? null) !== f.precio);
  console.log(cambios.length ? cambios.map(f => `${f.clave}: ${antes[f.clave] ?? 'sin precio'} → ${f.precio ?? 'sin precio'}`).join('\n') : 'Sin cambios de precio.');
}
