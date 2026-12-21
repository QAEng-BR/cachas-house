/* Vuelve a hacer las fotos de los diseños listos (taller/img/presets/*.jpg) con el mismo 3D de la app.  Uso: node herramientas/presets.mjs [id …] */
import { writeFile } from 'node:fs/promises';
import { entorno, abrir, entrar } from '../support/helpers.mjs';
import { conProyectos } from '../support/seed.mjs';
import { conCotizacion } from '../support/cotizacion.mjs';
const COLOR = { 'c-lineal': ['Taupe', 'Duna'], 'c-torre': ['Rovere', 'Nácar'], 'c-l': ['Nogal Europeo', 'Capri'], 'c-l-luz': ['Taupe', 'Avellana'], 'c-u': ['Cartagena', 'Nácar'], 'c-isla': ['Avellana', 'Capri'],
  'k-pareja': ['Rovere'], 'k-corredizas': ['Avellana'], 'k-ventana': ['Cartagena'], 'k-walk-l': ['Rovere'], 'k-walk-u': ['Avellana'], 't-flotante': ['Cartagena'], 't-torres': ['Taupe', 'Avellana'], 't-listones': ['Capri', 'Avellana'], 't-piso': ['Rovere'] };
const env = await entorno(), { page, ctx } = await abrir(env, '/taller/', { seed: conProyectos(), viewport: { width: 1280, height: 860 } });
await conCotizacion(ctx); await page.reload(); await entrar(page, 'nicolas'); await page.evaluate(() => { location.hash = 'q-cotprueba'; }); await page.waitForTimeout(300);
for (const id of await page.evaluate(() => CHPresets.LISTA.map(p => p.id))) {
  if (process.argv.length > 2 && !process.argv.includes(id)) continue;
  const d = await page.evaluate(async ([i, c]) => {
    const P = CHPresets.de(i), e = { id: 'x', nombre: 'x', tipo: P.tipo, color: c[0], color2: c[1] || '', tramos: [], bloques: [], paredes: {} };
    CHPresets.aplicar(e, i, CHCotizar.int.plantilla);
    return (await CHTres.foto(CHPropuestas.escena(e), { w: 960, h: 640, espera: 50, abierto: i === 'k-pareja' || i === 'k-ventana', noche: false })).data;
  }, [id, COLOR[id]]);
  const j = await page.evaluate(async s => { const im = new Image(); im.src = s; await im.decode(); const c = document.createElement('canvas'); c.width = 480; c.height = 320; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 480, 320); return c.toDataURL('image/jpeg', 0.82); }, d);
  await writeFile(new URL(`../../taller/img/presets/${id}.jpg`, import.meta.url), Buffer.from(j.split(',')[1], 'base64')); console.log(id, Math.round(j.length * 0.75 / 1024) + ' KB');
}
await ctx.close().catch(() => {}); await env.cerrar();
