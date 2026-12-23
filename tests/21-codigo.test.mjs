/* Que el código siga siendo fácil de leer y de cambiar: archivos y renglones cortos, partes que solo se hablan por lo público,
   todo guardado para usar sin internet y tipos sin errores. */
import { describe, it } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { codigo, leer as leerCostos, PRIVADAS, publico } from './herramientas/costos.mjs';

const RAIZ = fileURLToPath(new URL('../taller/', import.meta.url));
const archivos = async () => (await readdir(RAIZ, { recursive: true })).map(f => f.split(path.sep).join('/')).filter(f => f.endsWith('.js') && !f.startsWith('vendor/'));
const leer = f => readFile(RAIZ + f, 'utf8');
const sinComentarios = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('Código del taller', () => {
  it('ningún archivo pasa de 500 renglones ni un renglón de 200 letras', async () => {
    const mal = [];
    for (const f of await archivos()) { const L = (await leer(f)).split('\n'); if (L.length > 500) mal.push(`${f}: ${L.length} renglones`); L.forEach((l, i) => { if (l.length > 200) mal.push(`${f}:${i + 1}: ${l.length} letras`); }); }
    assert.deepEqual(mal, []);
  });
  it('nadie usa lo interno de Cotizar: solo cotizar/publico.js', async () => {
    const mal = [];
    for (const f of await archivos()) {
      const t = sinComentarios(await leer(f)); if (/CHCotizar/.test(t) && f !== 'cotizar/indice.js') mal.push(f + ' usa window.CHCotizar');
      if (!f.startsWith('cotizar/')) for (const m of t.matchAll(/from '([^']*cotizar\/[^']*)'/g)) if (!m[1].endsWith('/publico.js')) mal.push(f + ' importa ' + m[1]);
    }
    assert.deepEqual(mal, []);
  });
  it('ningún módulo queda suelto: todos llegan desde inicio.js (o de una página)', async () => {
    const vistos = new Set(), faltan = ['inicio.js'];
    while (faltan.length) { const f = faltan.pop(); if (vistos.has(f)) continue; vistos.add(f); for (const m of (await leer(f)).matchAll(/(?:from|import) '(\.[^']+)'/g)) faltan.push(path.posix.join(path.posix.dirname(f), m[1])); }
    assert.deepEqual((await archivos()).filter(f => f.includes('/') && !vistos.has(f)), []);
  });
  it('sin internet están todos los archivos: la lista del service worker no se queda atrás', async () => {
    const t = await leer('sw.js'), SHELL = new Function(t.slice(t.indexOf('const SHELL'), t.indexOf('const STATIC_HOSTS')) + 'return SHELL;')();
    const hay = (await archivos()).filter(f => f !== 'sw.js').map(f => './' + f).sort(); assert.deepEqual(SHELL.filter(f => f.endsWith('.js') && !f.startsWith('./vendor/')).sort(), hay); assert.equal(new Set(SHELL).size, SHELL.length);
    for (const f of SHELL.filter(x => x !== './')) await readFile(RAIZ + f);
  });
  it('costos.md del repo es público: sin mano de obra ni costos fijos, y con los mismos precios que trae la app', async () => {
    const md = await readFile(new URL('../costos.md', import.meta.url), 'utf8'), d = leerCostos(md);
    assert.deepEqual(d.filas.filter(f => PRIVADAS.includes(f.clave)), []); assert.doesNotMatch(md, /Carpintero|Ayudante|administrativos|costo fijos/i);
    assert.equal(codigo(d), await leer('propuestas/precios-base.js')); assert.equal(publico(md), md);
    const priv = md + '\n## Privado: mano de obra y costos fijos\n\n| Clave | Producto | Precio | Unidad | Origen |\n|---|---|---:|---|---|\n| carpintero | Carpintero | 1.000 | día | Privado |\n'; assert.equal(publico(priv), md);
  });
  it('los tipos no tienen errores (npm run tipos)', async () => {
    const [cod, sale] = await new Promise(ok => execFile(process.execPath, [fileURLToPath(new URL('./node_modules/typescript/bin/tsc', import.meta.url)), '-p', fileURLToPath(new URL('./tsconfig.json', import.meta.url))], { maxBuffer: 1e7 }, (e, out) => ok([e ? e.code : 0, out])));
    assert.equal(cod, 0, sale.slice(0, 3000));
  });
});
