/* Responsive: cada pantalla del sitio y de la app del taller en tamaños reales de iPhone, iPad y Android.
   Falla si algo se sale por los lados (scroll horizontal o elementos cortados).
   Nota: se usa el motor de Chrome con el tamaño, densidad y "user agent" de cada equipo; Safari real (WebKit) no está disponible aquí.
   Con SHOTS=carpeta guarda capturas de cada pantalla para revisarlas a ojo. */
import { describe, it, before, after, paralelo } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import * as playwright from '@playwright/test';
import { entorno, abrir, entrar, espera } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { cotLista } from './support/cotizacion.mjs';

const { devices } = playwright;
const equipo = (n, extra = {}) => { const { defaultBrowserType, ...d } = devices[n]; return { nombre: n, ...d, ...extra }; };
const EQUIPOS = [
  equipo('iPhone SE', { nombre: 'iPhone SE 1ª gen (320 px)' }),
  equipo('iPhone SE', { nombre: 'iPhone SE 2ª/3ª gen · 8 (375 px)', viewport: { width: 375, height: 667 }, screen: { width: 375, height: 667 } }),
  equipo('iPhone 12 Mini'), equipo('iPhone 15'), equipo('iPhone 15 Pro Max'),
  equipo('iPad Mini'), equipo('iPad Pro 11'),
  equipo('Galaxy S9+', { nombre: 'Galaxy S9+ (320 px)' }), equipo('Galaxy S8'), equipo('Pixel 7'),
];
const SHOTS = process.env.SHOTS;

let env;
before(async () => { env = await entorno(); if (SHOTS) await mkdir(SHOTS, { recursive: true }); });
after(async () => { await env.cerrar(); });

/* elementos visibles que se salen por los lados (salvo los que están dentro de una fila con scroll o recortada) */
const desbordes = page => page.evaluate(() => {
  const W = document.documentElement.clientWidth, out = [];
  if (document.documentElement.scrollWidth > W + 1) out.push(`la página mide ${document.documentElement.scrollWidth}px de ancho (pantalla ${W}px)`);
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || (r.right <= W + 1 && r.left >= -1)) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
    let p = el.parentElement, contenido = false;
    while (p && p !== document.documentElement) {
      const s = getComputedStyle(p);
      if (s.opacity === '0') { contenido = true; break; }   // dentro de algo oculto (p. ej. el visor de fotos cerrado)
      if (/(auto|scroll|hidden|clip)/.test(s.overflowX) && p !== document.body) { contenido = true; break; }
      if (s.position === 'fixed' && p.getBoundingClientRect().right > W + 1) { contenido = true; break; }   // hoja cerrada fuera de pantalla
      p = p.parentElement;
    }
    if (contenido) continue;
    const id = el.id ? '#' + el.id : el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : el.tagName.toLowerCase();
    out.push(`${id} (${Math.round(r.left)}→${Math.round(r.right)} de ${W}px)`);
    if (out.length > 6) break;
  }
  return out;
});

const conTodo = () => {
  const s = conProyectos();
  s.taller.inventario = {
    n1: { material: 'Melamina', marca: 'Pelikano', color: 'Nogal Europeo', tipo: 'rh', largo: 2440, ancho: 2150, grosor: 15, cantidad: 3 },
    b1: { material: 'Melamina', marca: 'Primadera', color: 'Blanco', tipo: 'rh', largo: 2440, ancho: 1830, cantidad: 14 },
  };
  s.taller.materiales = { 'KTR-482': { info: { archivo: 'CORTES_prueba_con_nombre_largo.xlsx', por: 'Nicolás Rincón', at: Date.now() }, items: {
    m0: { tipo: 'pieza', nombre: 'Fresno Europeo 15 mm', color: 'Fresno Europeo', largo: 2095, ancho: 497, cantidad: 8, unidad: 'piezas', detalle: 'PUERTAS · laterales con descripción larga para ver cómo baja de línea', cantos: '2·2·2·2', servicio: 'RANURADO DE 6MM A 8MM DE PROFUNDO Y 15MM DEL BORDE', orden: 0, recibido: 6, revisado: true, nota: 'Llegaron 2 rayadas', por: 'Wilmer', at: Date.now() },
    m1: { tipo: 'pieza', nombre: 'Blanco', color: 'Blanco', largo: 600, ancho: 400, cantidad: 9, unidad: 'piezas', orden: 1 },
    m2: { tipo: 'herraje', nombre: 'BONUIT AIR SE NIQ 500-1500KG*MM 600MM', medida: 'HSL302-00', cantidad: 2, unidad: 'unidades', orden: 2 } } } };
  s.taller.inventario.h1 = { material: 'Herrajes|pares', marca: 'Hettich', color: 'Bisagra cierre lento 35 mm con nombre largo', tipo: 'estandar', largo: 1, ancho: 1, cantidad: 2 };
  s.taller.movimientos = { m1: { itemId: 'b1', tipo: 'salida', delta: -3, cantidad: 14, desc: 'Blanco RH · Primadera · 2440 × 1830 mm', nota: 'Para la cocina, con nota larga para ver cómo se acomoda el texto', proyecto: 'KTR-482', authorName: 'Wilmer', createdAt: Date.now() - 3600e3 } };
  s['taller-costos'] = { 'KTR-482': { valor: 18500000, abonos: { a1: { monto: 11100000, fecha: Date.now(), autor: 'Nicolás Rincón', nota: 'Anticipo' } },
    gastos: { g1: { monto: 5850000, cat: 'madera', fecha: Date.now(), nota: '18 láminas Blanco RH y Ámbar RH', autor: 'Nicolás Rincón' } } } };
  s.taller.modulos = { 'term_KTR-482': { t1: { name: 'Tomás y Wilmer', done: true, order: 5, updatedBy: 'Nicolás Rincón', updatedAt: Date.now() } } };
  return s;
};

describe('Responsive en iPhone, iPad y Android', () => {
  paralelo();
  for (const d of EQUIPOS) {
    it(d.nombre + ` · ${d.viewport.width}×${d.viewport.height}`, async () => {
      const { nombre, viewport, ...ctxOpts } = d;
      const problemas = [];
      const slug = nombre.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      const revisar = async (page, vista) => {
        await espera(page, 250);
        for (const p of await desbordes(page)) problemas.push(vista + ': ' + p);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/${slug}__${vista.replace(/[^a-z0-9]+/gi, '-')}.png` });
      };
      // sitio público
      for (const ruta of ['/', '/galeria.html', '/proceso.html', '/seguimiento.html?code=KTR-482', '/constructores.html', '/admin.html']) {
        const { page, ctx } = await abrir(env, ruta, { seed: conProyectos(), viewport, ctxOpts });
        await espera(page, 500);
        await revisar(page, 'sitio ' + ruta);
        if (ruta === '/galeria.html') {   // visor de fotos abierto: la foto y las flechas deben verse completas
          await page.locator('#lb').evaluate(() => {});
          const foto = page.locator('.g-item, [data-lb], .gallery img, figure img, main img').first();
          await foto.click({ force: true }); await espera(page, 600);
          if (await page.$eval('#lb', e => e.classList.contains('on'))) {
            await revisar(page, 'galería visor abierto');
            for (const id of ['#lb-prev', '#lb-next', '#lb-close']) {
              const b = await page.locator(id).boundingBox();
              if (!b || b.x < 0 || b.x + b.width > viewport.width) problemas.push('galería visor: ' + id + ' no se ve');
            }
          } else problemas.push('galería: el visor de fotos no abrió');
        }
        await ctx.close();
      }
      // app del taller (jefe: ve todo)
      const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conTodo(), viewport, ctxOpts });
      await revisar(page, 'taller login');
      await entrar(page, 'nicolas');
      await revisar(page, 'taller proyectos');
      await page.click('[data-code="KTR-482"]'); await revisar(page, 'taller detalle');
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await revisar(page, 'taller detalle abajo');
      await page.click('[data-mfalta="m1"]'); await revisar(page, 'materiales falta'); await page.click('[data-mcancel]');
      await page.click('#mat-vista [data-mv=inventario]'); await revisar(page, 'materiales inventario'); await page.click('#mat-vista [data-mv=recepcion]');
      await page.click('#av-plus'); await revisar(page, 'hoja quien termino'); await page.click('#s-quien [data-close]');
      await page.click('#p-edit'); await revisar(page, 'hoja editar proyecto'); await page.click('#s-proj [data-close]');
      await page.click('.tabbar [data-tab=inventario]'); await page.click('.cg-head:has-text("Nogal")'); await revisar(page, 'inventario');
      await page.click('[data-q=out][data-id=n1]'); await revisar(page, 'hoja sacar tablas'); await page.click('#s-move [data-close]');
      await page.click('#i-add'); await revisar(page, 'hoja nueva tabla');
      await page.fill('#it-color-q', 'blanco'); await page.check('#it-multi'); await revisar(page, 'hoja varias tablas'); await page.click('#s-item [data-close]');
      await page.click('#i-modo [data-m=medida]'); await page.fill('#i-alto', '2222'); await page.fill('#i-ancho', '345'); await revisar(page, 'buscar por medida'); await page.click('#i-modo [data-m=color]');
      await page.click('#i-csv'); await page.click('[data-tg="Madera"]'); await revisar(page, 'hoja descargar inventario'); await page.click('#s-export [data-close]');
      await page.click('#i-view [data-v=otros]'); await revisar(page, 'inventario otros');
      await page.click('#o-add'); await revisar(page, 'hoja nuevo elemento'); await page.click('#s-otro [data-close]');
      await page.click('#i-view [data-v=historial]'); await revisar(page, 'historial');
      await page.click('.tabbar [data-tab=costos]'); await revisar(page, 'costos');
      await page.click('#c-list [data-cost="KTR-482"]'); await revisar(page, 'hoja costos');
      await page.click('#co-gadd'); await revisar(page, 'hoja gasto'); await page.click('#s-gasto [data-close]');
      await page.click('#c-view [data-v=gastos]'); await revisar(page, 'costos gastos');
      // cotizaciones (toma de medidas)
      await page.click('.tabbar [data-tab=cotizar]'); await revisar(page, 'cotizar lista');
      await page.click('#cz-nueva'); await page.fill('#wz-in', 'Cliente con un nombre bastante largo'); await page.press('#wz-in', 'Enter');
      await page.fill('#wz-in', 'Barrio Manga, calle larga de Cartagena'); await page.press('#wz-in', 'Enter');
      await page.click('[data-wt=cocina]'); await page.click('[data-wp=closet]'); await page.click('[data-wp=closet]'); await page.click('[data-wt=tv]'); await revisar(page, 'cotizar espacios');
      await page.click('#wz-sig'); await page.click('[data-wc="Taupe"]'); await page.click('[data-vercolor]'); await revisar(page, 'cotizar color');
      await page.click('#wz-sig'); await page.click('#wz-sig'); await revisar(page, 'cotización');
      await page.click('.cz-espr:has-text("Cocina")'); await revisar(page, 'cotizar forma');
      await page.click('[data-forma=u]'); await revisar(page, 'cotizar planta');
      await page.click('[data-card=elementos]'); await revisar(page, 'cotizar elementos fijos'); await page.click('[data-add=nevera]'); const pared = await page.locator('.cz-hit').first().boundingBox();
      await page.mouse.click(pared.x + pared.width / 2, pared.y + pared.height / 2); await revisar(page, 'cotizar elemento fijo');
      await page.click('[data-paso=frente]'); await revisar(page, 'cotizar frente');
      for (const k of ['bajos', 'altos', 'colores', 'sueltos', 'resumen']) { await page.click(`[data-card=${k}]`); await revisar(page, 'cotizar cocina: ' + k); }
      await page.check('[data-cotas]'); await revisar(page, 'cotizar cocina con medidas'); await page.uncheck('[data-cotas]');
      await page.click('.cz-back'); await page.click('.cz-espr:has-text("Closet principal")'); await page.click('[data-forma=recto]');
      for (const k of ['cuerpos', 'dentro', 'colores']) { await page.click(`[data-card=${k}]`); await revisar(page, 'cotizar closet: ' + k); }
      await page.click('.cz-back'); await page.click('.cz-espr:has-text("Mueble de TV")'); await page.click('[data-forma=recto]');
      await page.click('[data-card=rec]'); await page.check('[data-tvrec]'); await revisar(page, 'cotizar mueble de TV');
      await page.click('[data-card=vert]'); await page.selectOption('[data-tvsel="vLado"]', 'ambos'); await revisar(page, 'cotizar TV vertical'); await page.click('[data-card=sueltos]'); await page.click('[data-suadd]'); await revisar(page, 'cotizar sueltos');
      await page.click('[data-sucat=vertical]'); await revisar(page, 'cotizar módulo suelto');
      await page.click('.tabbar [data-tab=cotizar]'); await page.click('[data-delcot]'); await revisar(page, 'cotizar borrar');
      // diseños listos, propuestas, presupuesto y precios
      await page.evaluate(c => { CHCotizar.int.guardar(c); location.hash = 'q-cotprueba/propuestas'; }, cotLista()); await page.waitForTimeout(250); await revisar(page, 'propuestas');
      await page.evaluate(() => { location.hash = 'cotizar-precios'; }); await page.waitForTimeout(150); await page.fill('[data-pprecio=mel-color]', '100.000'); await page.click('#pz-fprecios [type=submit]'); await page.waitForTimeout(150); await revisar(page, 'lista de precios');
      await page.evaluate(() => { location.hash = 'c-cotprueba'; }); await page.waitForTimeout(250); await revisar(page, 'cotización en Proyectos'); await page.click('[data-opver=costos]'); await page.click('[data-pdet=eco]'); await page.click('[data-ptex=eco]'); await revisar(page, 'costos');
      await page.click('[data-opver=despiece]'); await revisar(page, 'despiece'); await page.click('[data-opver=planos]'); await revisar(page, 'planos'); await page.click('[data-plano="0"]'); await page.waitForTimeout(350); await revisar(page, 'plano de un módulo'); await page.click('#s-plano [data-close]'); await page.waitForTimeout(350); await page.click('[data-opver=resumen]');
      await page.click('[data-p3d=etv]'); await page.waitForFunction(() => CHPropuestas.visor(), null, { timeout: 30000 }); await revisar(page, 'visor 3D'); await page.click('[data-c3=x]');
      assert.deepEqual(errores, []);
      await ctx.close();
      if (problemas.length) console.log('\n[responsive] ' + nombre + ':\n  ' + problemas.join('\n  '));
      assert.deepEqual(problemas, [], 'se sale de la pantalla');
    });
  }
});
