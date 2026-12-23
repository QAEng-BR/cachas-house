/* Cotizaciones · toma de medidas (solo jefes): 5 preguntas, espacios (cocina, closets de varios cuartos, TV),
   forma → planta (paredes con medida, elementos fijos, espacio libre) → frente, y funcionamiento sin internet
   (se guarda en el equipo y se sube a Firebase al volver la señal). */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { entorno, abrir as abrirApp, entrar, texto, espera, db, dbSet } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';

const abrir = (e, ruta, o = {}) => abrirApp(e, ruta, { todo: true, ...o });   // «Ver todo junto»: las tarjetas se prueban aparte
let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });

/* despiece de la pared abierta (se ve en Proyectos, no en Cotizar) */
const despiece = page => page.evaluate(() => { const Q = CHCotizar.int, [, , eid] = /^#q-([^/]+)\/(.+)$/.exec(location.hash), e = Q.cotAbierta().espacios.find(x => x.id === eid), p = Q.paredes(e).find(x => x.s.id === Q.ui.pared[e.id]) || Q.paredes(e)[0], d = document.createElement('div'); d.innerHTML = Q.despiecePared(e, p); return d.textContent.replace(/\s+/g, ' ').trim(); });
const nube = async page => (await db(page, 'taller-cotizaciones')) || {};
const datos = async (page, id) => JSON.parse((await nube(page))[id].datos);
const idActual = page => page.evaluate(() => /^#q-([^/]+)/.exec(location.hash)[1]);

/* responde las 5 preguntas: cocina + 2 closets + mueble de TV */
async function nueva(page, { cliente = 'Carolina Pérez', ubicacion = 'Serena del Mar, Cartagena', color = 'Taupe', tel = '300 123 4567' } = {}) {
  await page.click('.tabbar [data-tab=cotizar]'); await espera(page);
  await page.click('#cz-nueva'); await espera(page);
  await page.fill('#wz-in', cliente); await page.press('#wz-in', 'Enter'); await espera(page, 100);
  await page.fill('#wz-in', ubicacion); await page.press('#wz-in', 'Enter'); await espera(page, 100);
  await page.click('[data-wt=cocina]'); await page.click('[data-wp=closet]'); await page.click('[data-wp=closet]'); await page.click('[data-wt=tv]');
  await page.click('#wz-sig'); await espera(page, 100);
  if (color) await page.click(`[data-wc="${color}"]`);
  await page.click('#wz-sig'); await espera(page, 100);
  await page.fill('#wz-in', tel); await page.click('#wz-sig'); await espera(page, 300);
}

describe('Cotizaciones · acceso', () => {
  it('solo los jefes ven la pestaña Cotizar', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'tomas');
    assert.equal(await page.isVisible('#tab-cotizar'), false);
    await page.evaluate(() => { location.hash = 'cotizar'; }); await espera(page);
    assert.equal(await page.isVisible('#t-cotizar'), false, 'un constructor no entra por el enlace');
    assert.deepEqual(errores, []);
    await ctx.close();
  });
});

describe('Cotizaciones · 5 preguntas y espacios', () => {
  it('crea la cotización con cliente, ubicación, espacios, color y teléfono, y la sube a Firebase', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    assert.ok(await page.isVisible('#tab-cotizar'));
    await page.click('.tabbar [data-tab=cotizar]'); await espera(page);
    await page.click('#cz-nueva');
    assert.match(await texto(page, '.wz-n'), /Pregunta 1 de 5/);
    await page.click('#wz-sig');
    assert.match(await texto(page, '#wz-err'), /nombre del cliente/, 'el nombre es obligatorio');
    await page.click('[data-ir=cotizar]'); await espera(page);
    await nueva(page);
    assert.match(await page.evaluate(() => location.hash), /^#q-c/);
    assert.equal(await texto(page, '#top-title'), 'Carolina Pérez');
    const filas = await page.$$eval('.cz-espr b', els => els.map(e => e.textContent));
    assert.deepEqual(filas, ['Cocina', 'Closet principal', 'Closet cuarto 2', 'Mueble de TV']);
    assert.match(await texto(page, '.cz-datos'), /Taupe/);
    assert.equal(await page.getAttribute('.cz-chip.wa', 'href'), 'https://wa.me/573001234567');
    await espera(page, 800);
    const id = await idActual(page), d = await datos(page, id);
    assert.equal(d.cliente, 'Carolina Pérez'); assert.equal(d.ubicacion, 'Serena del Mar, Cartagena'); assert.equal(d.color, 'Taupe');
    assert.equal(d.espacios.length, 4);
    assert.equal((await nube(page))[id].por, 'Nicolás Rincón');
    assert.match(await texto(page, '.cz-sync'), /sincronizado/);
    // otro jefe la ve en la lista
    await page.click('.tabbar [data-tab=cotizar]'); await espera(page);
    assert.match(await texto(page, '#cz-lista'), /Carolina Pérez.*Serena del Mar.*Cocina · 2 closets · Mueble de TV.*0 de 4 medidos/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('agrega un closet de otro cuarto y quita un espacio', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'ale'); await nueva(page);
    await page.click('#cz-addesp'); await page.click('[data-addesp=closet]'); await espera(page);
    assert.equal(await texto(page, '#top-title'), 'Closet cuarto 3');
    await page.click('#cz-delesp'); await page.click('#cz-delesp'); await espera(page);
    assert.equal(await page.$$eval('.cz-espr', e => e.length), 4);
    assert.deepEqual(errores, []);
    await ctx.close();
  });
});

describe('Cotizaciones · planta y frente', () => {
  it('cocina en L: medidas con Enter, nevera en la pared, espacio libre y frente', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    const id = await idActual(page);
    await page.click('.cz-espr:has-text("Cocina")'); await espera(page);
    assert.match(await texto(page, '#t-cotizar'), /Diseño listo.*O escoge la forma y ármalo/);
    await page.click('[data-forma=l]'); await espera(page);
    // primera pared seleccionada, se escribe y Enter pasa a la siguiente
    assert.match(await texto(page, '.cz-ptit'), /Pared 1/);
    await page.fill('#cz-l', '3200'); await page.press('#cz-l', 'Enter'); await espera(page, 150);
    assert.match(await texto(page, '.cz-ptit'), /Pared 2/);
    await page.fill('#cz-l', '2,45'); await page.press('#cz-l', 'Enter'); await espera(page, 150);   // 2,45 m = 2450 mm
    assert.match(await texto(page, '#cz-panel'), /Todas las paredes tienen medida/);
    assert.match(await texto(page, '.cz-libres'), /P1 3\.200 mm · libre: 3\.200 mm.*P2 2\.450 mm/);
    // nevera en la pared 1
    await page.click('[data-add=nevera]');
    const hit = page.locator('.cz-hit').first(); const bx = await hit.boundingBox();
    await page.mouse.click(bx.x + bx.width * 0.85, bx.y + bx.height / 2); await espera(page, 150);
    assert.match(await texto(page, '.cz-ptit'), /Nevera.*pared 1/);
    await page.fill('[data-k=d]', '1450'); await page.fill('[data-k=w]', '750'); await page.click('#cz-blf [type=submit]'); await espera(page, 150);   // en la esquina no puede ir la nevera
    assert.match(await texto(page, '.cz-libres'), /P1 3\.200 mm · libre: 1\.450 \+ 1\.000 mm/);
    // frente de la pared 1: zonas y alto del techo
    await page.click('[data-paso=frente]'); await espera(page, 150);
    assert.ok(await page.isVisible('#cz-svgf'));
    const fr = await texto(page, '#cz-svgf');
    for (const t of [/B1/, /A1/, /Nevera/, /3\.200 mm/, /techo 2\.400/]) assert.match(fr, t);
    await page.fill('#qf-techo', '2600'); await page.press('#qf-techo', 'Enter'); await espera(page, 150);
    assert.match(await texto(page, '#cz-svgf'), /techo 2\.600/);
    await page.uncheck('[data-zona=altos]'); await espera(page, 100);
    assert.equal(await page.$$eval('.cz-cl [data-ka]', e => e.length), 0, 'sin alacenas en esta pared');
    await page.click('#cz-medido'); await espera(page, 900);
    assert.match(await texto(page, '.cz-espr:has-text("Cocina")'), /Medido ✓/);
    const e = (await datos(page, id)).espacios[0];
    assert.equal(e.forma, 'l'); assert.equal(e.medido, true); assert.equal(e.techo, 2600);
    assert.deepEqual(e.tramos[0].segs.map(s => [s.l, s.ok]), [[3200, true], [2450, true]]);
    assert.equal(e.bloques[0].t, 'nevera'); assert.equal(e.bloques[0].w, 750); assert.equal(e.bloques[0].d, 1450);
    assert.equal(Object.values(e.paredes)[0].altos, false);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('no deja marcar medido si faltan medidas, y se puede dibujar una pared con el dedo', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    await page.click('.cz-espr:has-text("Cocina")'); await page.click('[data-forma=libre]'); await espera(page);
    assert.equal(await page.$$eval('.cz-hit', e => e.length), 0);
    const svg = await page.locator('#cz-svg').boundingBox();
    await page.mouse.move(svg.x + svg.width * 0.25, svg.y + svg.height * 0.4); await page.mouse.down();
    await page.mouse.move(svg.x + svg.width * 0.55, svg.y + svg.height * 0.42, { steps: 5 });
    await page.mouse.move(svg.x + svg.width * 0.75, svg.y + svg.height * 0.41, { steps: 5 }); await page.mouse.up(); await espera(page, 150);
    assert.equal(await page.$$eval('.cz-hit', e => e.length), 1, 'una pared dibujada');
    assert.match(await texto(page, '.cz-ptit'), /Pared 1.*hacia la derecha/);
    // la flecha agrega la siguiente pared hacia abajo
    await page.click('[data-paso=planta]');
    await page.click('#cz-medido'); await espera(page, 150);
    assert.match(await texto(page, '#toast'), /Falta 1 medida/);
    await page.fill('#cz-l', '2800'); await page.press('#cz-l', 'Enter'); await espera(page, 150);
    await page.click('[data-modo=tocar]');
    await page.locator('[data-arrow$=":90"]').dispatchEvent('pointerdown'); await espera(page, 150);
    assert.match(await texto(page, '.cz-ptit'), /Pared 2.*hacia abajo/);
    await page.fill('#cz-l', '1900'); await page.press('#cz-l', 'Enter'); await espera(page, 150);
    assert.match(await texto(page, '.cz-libres'), /P1 2\.800 mm.*P2 1\.900 mm/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('closet de una pared: va directo al frente y muestra los cuerpos con entrepaños, cajones y tubos', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    const id = await idActual(page);
    await page.click('.cz-espr:has-text("Closet principal")'); await page.click('[data-forma=recto]'); await espera(page);
    assert.ok(await page.isVisible('#cz-svgf'), 'abre el frente');
    await page.fill('#qf-l', '3200'); await page.press('#qf-l', 'Enter'); await espera(page, 150);
    // 3200 − 2 rellenos de 40 = 3120 → 4 cuerpos de 780 (máximo 1000 por cuerpo, puertas de 500 máximo)
    assert.equal(await page.$$eval('#cz-svgf .cz-cuerpo', e => e.length), 4);
    assert.match(await texto(page, '.cz-cl[data-v=dentro]'), /C1 · 780 mm · 2 puertas.*C4 · 780 mm/);
    assert.match(await texto(page, '.cz-clres'), /4 cuerpos de 1\.900 mm \+ 4 maleteros de 380 mm · 16 puertas · 4 cajones/);
    assert.equal(await page.$$eval('#cz-svgf .cz-caj', e => e.length), 4, 'siempre una cajonera de 4 cajones');
    assert.ok(await page.$$eval('#cz-svgf .cz-ent', e => e.length) > 0, 'entrepaños');
    assert.ok(await page.$$eval('#cz-svgf .cz-tubo', e => e.length) > 0, 'tubos');
    // menos cuerpos y otra distribución
    await page.click('[data-cln="-1"]'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svgf .cz-cuerpo', e => e.length), 3);
    await page.selectOption('[data-cdist="0"]', 'doble'); await espera(page, 100);
    assert.equal(await page.$eval('[data-cdist="0"]', e => e.value), 'doble');
    // con puertas y despiece
    await page.check('[data-clp]'); await espera(page, 100);
    assert.ok(await page.$$eval('#cz-svgf .cz-pta', e => e.length) >= 6);
    const desp = await despiece(page);
    for (const t of [/Lateral/, /Entrepaño/, /Frente de cajón/, /Puerta/, /Fondo.*ranurado/, /Riel oculto 450 mm/, /Bisagra cazoleta 35 mm cierre lento/, /Tubo colgador ovalado/]) assert.match(desp, t);
    await espera(page, 800);
    const e = (await datos(page, id)).espacios.find(x => x.tipo === 'closet');
    const cl = Object.values(e.paredes)[0].cl;
    assert.equal(cl.n, 3); assert.equal(cl.dist[0], 'doble'); assert.equal(e.cerrado, true, 'ver con puertas queda para todo el espacio');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('flechas para mover la nevera por la pared y subir una ventana en el frente', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    await page.click('.cz-espr:has-text("Cocina")'); await page.click('[data-forma=lineal]'); await espera(page);
    await page.fill('#cz-l', '3600'); await page.press('#cz-l', 'Enter'); await espera(page, 100);
    await page.click('[data-add=nevera]'); const bx = await page.locator('.cz-hit').first().boundingBox();
    await page.mouse.click(bx.x + 20, bx.y + bx.height / 2); await espera(page, 100);
    assert.equal(await page.inputValue('[data-k=d]'), '0');
    assert.ok(await page.isDisabled('[data-mv=up]'), 'en una pared horizontal no se mueve hacia arriba');
    await page.click('[data-mv=right]'); await page.click('[data-mv=right]'); await page.click('[data-mv=left]'); await espera(page, 100);
    assert.equal(await page.inputValue('[data-k=d]'), '50');
    await page.click('#cz-blf [type=submit]');
    await page.click('[data-add=ventana]'); const bx2 = await page.locator('.cz-hit').first().boundingBox();   // la página pudo correrse
    await page.mouse.click(bx2.x + bx2.width * 0.6, bx2.y + bx2.height / 2); await espera(page, 100);
    await page.click('#cz-blf [type=submit]');
    await page.click('[data-paso=frente]'); await espera(page, 100);
    await page.click('#cz-svgf .cz-bl.ventana'); await espera(page, 100);
    assert.equal(await page.inputValue('[data-k=piso]'), '1000');
    await page.click('[data-mv=up]'); await page.click('[data-mv=up]'); await espera(page, 100);
    assert.equal(await page.inputValue('[data-k=piso]'), '1100');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('cocina: frente con módulos (cajones bajo la estufa, fregadero con platero, sobre la nevera) y se cambian', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    const id = await idActual(page);
    await page.click('.cz-espr:has-text("Cocina")'); await page.click('[data-forma=lineal]'); await espera(page);
    await page.fill('#cz-l', '4200'); await page.press('#cz-l', 'Enter'); await espera(page, 100);
    const pon = async (t, f) => { await page.click(`[data-add=${t}]`); const b = await page.locator('.cz-hit').first().boundingBox(); await page.mouse.click(b.x + b.width * f, b.y + b.height / 2); await page.click('#cz-blf [type=submit]'); await espera(page, 80); };
    await pon('nevera', 0.06); await pon('estufa', 0.45); await pon('lavaplatos', 0.8);
    await page.click('[data-paso=frente]'); await espera(page, 150);
    const vals = await page.$$eval('.cz-cl select', els => els.map(e => e.value));
    for (const v of ['cajones2', 'fregadero', 'platero', 'campana', 'sobre-nevera']) assert.ok(vals.includes(v), 'falta ' + v);
    assert.ok(await page.$$eval('#cz-svgf .cz-esc', e => e.length) > 0, 'se ve el escurridor del platero');
    assert.ok(await page.$$eval('#cz-svgf .cz-caj', e => e.length) >= 2, 'cajones');
    assert.equal(await page.$$eval('#cz-svgf .cz-bl.linea', e => e.length), 2, 'estufa y lavaplatos: solo una línea sobre el mesón');
    const kb = await page.$eval('[data-kb]', e => e.dataset.kb), ka = await page.$$eval('[data-ka]', els => els.find(e => e.value === 'puertas').dataset.ka);
    await page.selectOption(`[data-kb="${kb}"]`, 'cajones3'); await espera(page, 100);
    await page.selectOption(`[data-ka="${ka}"]`, 'vitrina'); await espera(page, 100);
    assert.equal(await page.$eval(`[data-kb="${kb}"]`, e => e.value), 'cajones3');
    assert.ok(await page.$$eval('#cz-svgf .cz-vid', e => e.length) > 0, 'vitrina de vidrio');
    const desp = await despiece(page);
    for (const t of [/Escurridor de platos/, /Organizador cubiertero/, /Riel oculto 450 mm/, /Amarre/, /Tabla de nevera, piso a techo/, /Puerta de vidrio con marco de aluminio/]) assert.match(desp, t);
    await espera(page, 800);
    const pared = Object.values((await datos(page, id)).espacios.find(x => x.tipo === 'cocina').paredes)[0];
    assert.equal(pared.mod.b[kb], 'cajones3'); assert.equal(pared.mod.a[ka], 'vitrina');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('cocina: con una ventana encima del lavaplatos no se pone platero; en L la esquina lleva magic corner', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    await page.click('.cz-espr:has-text("Cocina")'); await page.click('[data-forma=l]'); await espera(page);
    await page.fill('#cz-l', '3600'); await page.press('#cz-l', 'Enter'); await page.fill('#cz-l', '2400'); await page.press('#cz-l', 'Enter'); await espera(page, 100);
    for (const t of ['lavaplatos', 'ventana']) { await page.click(`[data-add=${t}]`); const b = await page.locator('.cz-hit').first().boundingBox(); await page.mouse.click(b.x + b.width * 0.5, b.y + b.height / 2); await page.click('#cz-blf [type=submit]'); await espera(page, 80); }
    await page.click('[data-paso=frente]'); await espera(page, 150);
    const vals = await page.$$eval('.cz-cl select', els => els.map(e => e.value));
    assert.ok(!vals.includes('platero'), 'la ventana ocupa el lugar del platero');
    assert.ok(vals.includes('esquinero'), 'esquinero al final de la pared 1');
    await page.click('[data-pared]:nth-child(2)'); await espera(page, 100);
    assert.match(await texto(page, '#cz-svgf'), /esquinero/, 'la pared 2 arranca después de la esquina');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('closet con puertas corredizas: hojas en el dibujo y en el despiece', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    await page.click('.cz-espr:has-text("Closet principal")'); await page.click('[data-forma=recto]'); await espera(page);
    await page.fill('#qf-l', '3000'); await page.press('#qf-l', 'Enter'); await espera(page, 100);
    await page.selectOption('[data-clt]', 'corredizas'); await espera(page, 100);
    assert.match(await texto(page, '.cz-clres'), /3 hojas corredizas/);
    await page.selectOption('[data-cdist="2"]', 'zapatero'); await espera(page, 100);
    assert.ok(await page.$$eval('#cz-svgf .cz-zap', e => e.length) >= 3, 'zapatero');
    const desp = await despiece(page);
    for (const t of [/Hoja corrediza/, /Riel corredizo inferior con rodamiento/, /Entrepaño zapatero/]) assert.match(desp, t);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('mueble de TV: 3 módulos (dos con puertas y uno vacío), se sube con las flechas, TV y recubrimiento con listones', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    const id = await idActual(page);
    await page.click('.cz-espr:has-text("Mueble de TV")'); await page.click('[data-forma=recto]'); await espera(page);
    await page.fill('#qf-l', '3200'); await page.press('#qf-l', 'Enter'); await espera(page, 100);
    assert.deepEqual(await page.$$eval('[data-tvdist]', els => els.map(e => e.value)), ['puertas', 'vacio', 'puertas']);
    assert.equal(await page.inputValue('[data-tvk="piso"]'), '350', 'flotante: normalmente de 35 a 40 cm del piso');
    await page.click('[data-mt=up]'); await page.click('[data-mt=up]'); await page.click('[data-mt=down]'); await espera(page, 100);
    assert.equal(await page.inputValue('[data-tvk="piso"]'), '400', 'flechas: arriba y abajo en la pared');
    await page.fill('[data-tvk="pulg"]', '65'); await page.press('[data-tvk="pulg"]', 'Tab'); await espera(page, 100);
    assert.match(await texto(page, '#cz-svgf'), /TV 65"/);
    // tabla detrás del TV: 20 cm más grande por cada lado; la medida del TV se puede cambiar
    assert.equal(await page.inputValue('[data-tvk="tvW"]'), '1439', '65" → 1439 mm de ancho');
    await page.fill('[data-tvk="tvW"]', '1500'); await page.press('[data-tvk="tvW"]', 'Tab');
    await page.fill('[data-tvk="tvH"]', '850'); await page.press('[data-tvk="tvH"]', 'Tab'); await espera(page, 100);
    assert.deepEqual(await page.$eval('#cz-svgf .cz-tabla', e => [+e.getAttribute('width'), +e.getAttribute('height')]), [1900, 1250]);
    assert.match(await texto(page, '#cz-svgf'), /TV 1\.500 × 850/);
    await page.check('[data-tvrec]'); await espera(page, 100);
    await page.fill('[data-tvk="recAncho"]', '2000'); await page.press('[data-tvk="recAncho"]', 'Tab');
    await page.fill('[data-tvk="lisAncho"]', '40'); await page.press('[data-tvk="lisAncho"]', 'Tab');
    await page.fill('[data-tvk="lisSep"]', '12'); await page.press('[data-tvk="lisSep"]', 'Tab'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svgf .cz-lis', e => e.length), 38, '(2000 + 12) / (40 + 12) = 38 listones');
    await page.click('[data-tvn="1"]'); await espera(page, 100);
    assert.equal(await page.$$eval('[data-tvdist]', e => e.length), 4);
    const desp = await despiece(page);
    for (const t of [/Listón de recubrimiento/, /separación 12 mm/, /Tablero de fondo del recubrimiento/, /Listón de anclaje con chaflán/, /Soporte para mueble flotante/, /Tabla detrás del TV.*20 cm más grande/]) assert.match(desp, t);
    await espera(page, 800);
    const tv = Object.values((await datos(page, id)).espacios.find(x => x.tipo === 'tv').paredes)[0].tv;
    assert.equal(tv.piso, 400); assert.deepEqual([tv.tvW, tv.tvH], [1500, 850]); assert.equal(tv.pulg, 65); assert.equal(tv.rec, true); assert.equal(tv.lisSep, 12); assert.equal(tv.n, 4);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('con puertas cerradas se ven del color de madera elegido; bajos (B) y alacenas (A) con colores distintos', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page, { color: 'Nogal Europeo' });
    await page.click('.cz-espr:has-text("Cocina")'); await page.click('[data-forma=l]'); await espera(page);
    await page.fill('#cz-l', '3600'); await page.press('#cz-l', 'Enter'); await page.fill('#cz-l', '2400'); await page.press('#cz-l', 'Enter'); await espera(page, 100);
    await page.click('[data-paso=frente]'); await espera(page, 150);
    assert.equal(await page.$$eval('#cz-svgf .cz-pta.mad', e => e.length), 0, 'abierto: puertas sin madera');
    await page.check('[data-kp]'); await espera(page, 100);
    assert.ok(await page.$$eval('#cz-svgf .cz-pta.mad', e => e.length) > 0, 'cerrado: puertas con la madera');
    assert.equal(await page.$eval('#cz-madera image', e => e.getAttribute('href')), 'img/colores.jpg');
    assert.equal(await page.$$eval('#cz-svgf .cz-ent', e => e.length), 0, 'cerrado: no se ven los entrepaños');
    assert.ok(await page.$$eval('.cz-clr.kb', e => e.length) > 0 && await page.$$eval('.cz-clr.ka', e => e.length) > 0);
    assert.ok(await page.$$eval('#cz-svgf .cz-cnum.ka', e => e.length) > 0 && await page.$$eval('#cz-svgf .cz-cnum.kb', e => e.length) > 0);
    // esquina: esquinero abajo y alacena esquinera arriba en la pared 1; la pared 2 arranca con su lado
    const vals = await page.$$eval('.cz-cl select', els => els.map(e => e.value));
    assert.ok(vals.includes('esquinero') && vals.includes('esquinera'));
    await page.click('[data-pared]:nth-child(2)'); await espera(page, 100);
    assert.ok(await page.$$eval('#cz-svgf .cz-pta.mad', e => e.length) > 0, 'cerrado en todas las paredes del espacio');
    assert.match(await texto(page, '#cz-svgf'), /esquinero.*esquinera|esquinera.*esquinero/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('se borra una cotización desde la lista (con confirmación)', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page, { cliente: 'Para borrar' });
    const id = await idActual(page); await espera(page, 800);
    await page.click('.tabbar [data-tab=cotizar]'); await espera(page, 100);
    await page.click(`[data-delcot="${id}"]`); await espera(page, 100);
    assert.match(await texto(page, '.cz-delc'), /Borrar la cotización de Para borrar/);
    await page.click('[data-delno]'); await espera(page, 100);
    assert.match(await texto(page, '#cz-lista'), /Para borrar/, 'No: sigue ahí');
    await page.click(`[data-delcot="${id}"]`); await page.click(`[data-delsi="${id}"]`); await espera(page, 900);
    assert.doesNotMatch(await texto(page, '#cz-lista'), /Para borrar/);
    assert.equal((await nube(page))[id], undefined, 'también se borra en Firebase');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('mueble de TV: el recubrimiento se corre con las flechas y se agrega un mueble vertical', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    const id = await idActual(page);
    await page.click('.cz-espr:has-text("Mueble de TV")'); await page.click('[data-forma=recto]'); await espera(page);
    await page.fill('#qf-l', '3600'); await page.press('#qf-l', 'Enter'); await espera(page, 100);
    await page.check('[data-tvrec]'); await espera(page, 100);
    assert.equal(await page.inputValue('[data-tvk="recX"]'), '600', 'centrado con el mueble');
    await page.click('[data-mr=left]'); await page.click('[data-mr=left]'); await page.click('[data-mr=right]'); await espera(page, 100);
    assert.equal(await page.inputValue('[data-tvk="recX"]'), '550');
    await page.selectOption('[data-tvsel="vLado"]', 'der'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svgf [data-vert]', e => e.length), 1, 'vertical a la derecha');
    await page.selectOption('[data-tvsel="vTipo"]', 'vitrina'); await espera(page, 100);
    assert.ok(await page.$$eval('#cz-svgf [data-vert] .cz-vid', e => e.length) > 0, 'vitrina de vidrio');
    assert.match(await despiece(page), /Puerta de vidrio con marco de aluminio/);
    await espera(page, 800);
    const tv = Object.values((await datos(page, id)).espacios.find(x => x.tipo === 'tv').paredes)[0].tv;
    assert.equal(tv.recX, 550); assert.equal(tv.vLado, 'der'); assert.equal(tv.vTipo, 'vitrina');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('módulos sueltos: se agregan en cualquier pared, se mueven con las flechas, se cambian y se quitan', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    const id = await idActual(page);
    await page.click('.cz-espr:has-text("Cocina")'); await page.click('[data-forma=lineal]'); await espera(page);
    await page.fill('#cz-l', '3000'); await page.press('#cz-l', 'Enter'); await espera(page, 100);
    await page.click('[data-paso=frente]'); await espera(page, 150);
    await page.click('[data-suadd]'); await page.click('[data-sucat=alto]'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svgf [data-suelto]', e => e.length), 1);
    assert.equal(await page.inputValue('[data-suk="piso"]'), '1520');
    await page.click('[data-msu=up]'); await page.click('[data-msu=left]'); await espera(page, 100);
    assert.equal(await page.inputValue('[data-suk="piso"]'), '1570');
    assert.equal(await page.inputValue('[data-suk="x"]'), '1150');
    await page.selectOption('[data-sutipo]', 'abatible'); await espera(page, 100);
    await page.fill('[data-suk="w"]', '900'); await page.press('[data-suk="w"]', 'Tab'); await espera(page, 100);
    await page.click('[data-sulisto]'); await page.click('[data-suadd]'); await page.click('[data-sucat=closet]'); await espera(page, 100);
    assert.match(await texto(page, '.cz-sul'), /S1 Alacena · Abatible con pistón · 900 × 700.*S2 Cuerpo de closet/);
    assert.match(await despiece(page), /Pistón para puerta abatible/);
    await espera(page, 800);
    let su = Object.values((await datos(page, id)).espacios.find(x => x.tipo === 'cocina').paredes)[0].sueltos;
    assert.equal(su.length, 2); assert.deepEqual([su[0].cat, su[0].tipo, su[0].w, su[0].piso], ['alto', 'abatible', 900, 1570]);
    await page.click('[data-suq]'); await espera(page, 900);
    su = Object.values((await datos(page, id)).espacios.find(x => x.tipo === 'cocina').paredes)[0].sueltos;
    assert.equal(su.length, 1, 'quitar');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('color: muestra grande al elegirlo y "Ver más detalle" con fotos del catálogo de Madecentro', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.click('.tabbar [data-tab=cotizar]'); await page.click('#cz-nueva');
    await page.fill('#wz-in', 'X'); await page.press('#wz-in', 'Enter'); await page.fill('#wz-in', 'Y'); await page.press('#wz-in', 'Enter');
    await page.click('[data-wt=cocina]'); await page.click('#wz-sig'); await espera(page, 100);
    assert.equal(await page.$$eval('.cz-colsel', e => e.length), 0);
    await page.click('[data-wc="Cartagena"]'); await espera(page, 100);
    assert.match(await texto(page, '.cz-colsel'), /Cartagena.*Ver más detalle/);
    assert.equal(await page.$$eval('.cz-colfotos', e => e.length), 0, 'el detalle solo si se pide');
    await page.click('[data-vercolor]'); await espera(page, 100);
    const srcs = await page.$$eval('.cz-colfotos img', els => els.map(e => e.getAttribute('src')));
    assert.equal(srcs.length, 2);
    assert.ok(srcs.every(u => u.startsWith('https://cdn.shopify.com/')), 'fotos del catálogo');
    assert.equal(await page.getAttribute('.cz-colfotos a', 'href'), 'https://madecentro.com/products/tablero-aglomerado-melamina-cartagena-rh-marca-pelikano');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('choques: un mueble encima de otro se pone en rojo con error y no deja marcar medido hasta moverlo', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    await page.click('.cz-espr:has-text("Mueble de TV")'); await page.click('[data-forma=recto]'); await espera(page);
    await page.fill('#qf-l', '3600'); await page.press('#qf-l', 'Enter'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svgf .cz-choque', e => e.length), 0, 'sin choques al empezar');
    // vertical a la izquierda: se mueve con sus flechas; al meterlo sobre el mueble queda en rojo
    await page.selectOption('[data-tvsel="vLado"]', 'izq'); await espera(page, 100);
    assert.match(await texto(page, '.cz-blh:has([data-mvi])'), /600 desde la izquierda · sobre el mueble/, 'las torres descansan sobre el mueble horizontal');
    assert.equal(await page.$$eval('#cz-svgf .cz-choque', e => e.length), 0);
    for (let i = 0; i < 2; i++) await page.click('[data-mvi=down]');
    await espera(page, 100);
    assert.match(await texto(page, '.cz-blh:has([data-mvi])'), /650 del piso/);
    assert.ok(await page.$$eval('#cz-svgf .cz-choque', e => e.length) > 0, 'en rojo');
    assert.match(await texto(page, '.cz-error'), /(vertical izquierdo|mueble de TV) se cruza con (el mueble de TV|el vertical izquierdo)/i);
    await page.click('#cz-medido'); await espera(page, 150);
    assert.match(await texto(page, '#toast'), /se cruzan.*corrígelo antes de seguir/);
    await page.click('.cz-back'); await espera(page, 100);
    assert.match(await texto(page, '.cz-espr:has-text("Mueble de TV")'), /Muebles cruzados/);
    await page.click('.cz-espr:has-text("Mueble de TV")'); await page.click('[data-paso=frente]'); await espera(page, 100);
    for (let i = 0; i < 2; i++) await page.click('[data-mvi=up]');
    await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svgf .cz-choque', e => e.length), 0, 'se quita el rojo al moverlo');
    assert.equal(await page.$$eval('.cz-error', e => e.length), 0);
    // el TV también se mueve con flechas
    const antes = await page.$eval('#cz-svgf .cz-tvp', e => +e.getAttribute('y'));
    await page.click('[data-mp=up]'); await espera(page, 100);
    assert.equal(await page.$eval('#cz-svgf .cz-tvp', e => +e.getAttribute('y')), antes - 50);
    await page.click('#cz-medido'); await espera(page, 300);
    assert.match(await texto(page, '.cz-espr:has-text("Mueble de TV")'), /Medido ✓/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('el color de la madera no muestra cuántas tablas hay en el inventario', async () => {
    const s = conProyectos(); s.taller.inventario = { t1: { material: 'Melamina', marca: 'Pelikano', color: 'Taupe', tipo: 'rh', largo: 2440, ancho: 2150, cantidad: 6 } };
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: s });
    await entrar(page, 'nicolas');
    await page.click('.tabbar [data-tab=cotizar]'); await page.click('#cz-nueva');
    await page.fill('#wz-in', 'X'); await page.press('#wz-in', 'Enter'); await page.fill('#wz-in', 'Y'); await page.press('#wz-in', 'Enter');
    await page.click('[data-wt=cocina]'); await page.click('#wz-sig'); await espera(page, 100);
    assert.match(await texto(page, '[data-wc="Taupe"]'), /^Taupe ?Pelikano$/);
    assert.doesNotMatch(await texto(page, '.wz-colores'), /en taller/);
    assert.match(await page.getAttribute('[data-wc="Taupe"] .cz-mu', 'style'), /background-position/, 'muestra del catálogo');
    assert.deepEqual(errores, []);
    await ctx.close();
  });
});

describe('Biblioteca de módulos (reglas de Nicolás)', () => {
  it('cuerpo de closet de 1000 × 1900: despiece con puertas, bisagras, cajones, entrepaños y patas', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await page.waitForFunction(() => window.CHBiblio);
    const d = await page.evaluate(() => CHBiblio.MODULOS.closet.despiece({ w: 1000, h: 1900, dist: 'cajonera' }));
    const p = n => d.piezas.find(x => x.nombre === n), h = n => d.herrajes.find(x => x.nombre.startsWith(n));
    assert.deepEqual([p('Lateral').cant, p('Lateral').largo, p('Lateral').ancho, p('Lateral').cantos], [2, 1870, 600, '1·1·1·1']);   // piso debajo, techo encima, canto delgado por los 4 lados
    assert.deepEqual([p('Piso').largo, p('Techo').largo], [1000, 1000]);
    assert.deepEqual([p('Fondo').grosor, p('Fondo').largo, p('Fondo').ancho], [6, 1884, 984]);   // 6 mm en ranura de 8, con 1 mm de juego por lado
    assert.deepEqual([p('Puerta').cant, p('Puerta').largo, p('Puerta').ancho, p('Puerta').cantos], [2, 1897, 497, '2·2·2·2']);   // luz 3 mm, 4 lados canto grueso
    assert.equal(h('Bisagra').cant, 8, 'puertas de más de 1600 mm: 4 bisagras');
    assert.equal(h('Riel oculto 450').cant, 4);
    assert.equal(p('Frente de cajón').cant, 4);
    assert.equal(p('Entrepaño (RG)'), undefined); assert.equal(p('Entrepaño').grosor, 15, 'entrepaño sencillo de 15 aunque pase de 800 mm');
    assert.equal(h('Pata niveladora').cant, 6, 'más de 800 mm: 6 patas');
    const cocina = await page.evaluate(() => CHBiblio.despieceCocina(CHBiblio.distribuirCocina(2400, 2400, [], {}, {}), 2400));
    for (const x of d.herrajes.concat(cocina.herrajes)) assert.doesNotMatch(x.nombre, /minifix|tornillo/i, 'no se cuentan minifix, tornillos ni tapatornillos');
    assert.deepEqual(await page.evaluate(() => CHBiblio.R.porProyecto.map(x => [x.nombre, x.cant])), [['Pegante', 1]], 'un pegante por proyecto');
    const lay = await page.evaluate(() => CHBiblio.distribuirCloset(2000, 2400, [[0, 2000]]));
    assert.deepEqual(lay.cuerpos.map(c => [c.w, c.nd]), [[960, 2], [960, 2]]);
    assert.equal(lay.cuerpos.filter(c => c.dist === 'cajonera').length, 1);
    assert.deepEqual(errores, []);
    await ctx.close();
  });
});

describe('Biblioteca · campana, closet y TV', () => {
  it('campana empotrada: sin piso, entrepaño para la campana; closet con cajones y entrepaños a elección; TV con tabla y torres sobre el mueble', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await page.waitForFunction(() => window.CHBiblio);
    const r = await page.evaluate(() => {
      const B = CHBiblio, c = B.moduloCocina('campana', 'alto', 700, 880, { campana: { w: 700, h: 90 } });
      const lay = B.distribuirCocina(3000, 2400, [{ t: 'estufa', d: 1000, w: 600 }], { campana: { w: 800, h: 100 } }, {});
      const pl = B.planCloset('entrepanos', 1870, { cajones: 4, entrepanos: 99 }), pl0 = B.planCloset('entrepanos', 1870, { entrepanos: 99 }), pl5 = B.planCloset('cajonera', 1870, { cajones: 9 });
      const ys = p => p.it.filter(x => x.k === 'entrepano').map(x => x.y);
      const tv = B.distribuirTV(3600, 2400, { vLado: 'ambos' });
      return { piezas: c.piezas.map(x => x.nombre), herr: c.herrajes.map(x => x.nombre), it: c.it.map(x => x.k), campA: lay.altos.find(m => m.tipo === 'campana').w,
        pl: [pl.nCaj, pl.nEnt, pl.maxEnt], ys: ys(pl), ys0: ys(pl0), pl5: [pl5.nCaj, pl5.hf], tv: [tv.piso, tv.tabla.w - tv.tv.w, tv.tabla.h - tv.tv.h, tv.verts.map(v => [v.apoyo, v.piso])],
        top: tv.piso + tv.alto, vert: B.moduloVertical('mixto', 400, 1600, 350, 'mueble').piezas.some(x => x.nombre === 'Zócalo') };
    });
    assert.ok(!r.piezas.includes('Piso'), 'la campana no lleva piso');
    assert.ok(r.piezas.includes('Entrepaño soporte de campana (RG)') && r.piezas.includes('Techo'));
    assert.match(r.herr.join(), /Campana empotrada 70 × 9 cm/);
    assert.ok(r.it.includes('campanaEmp'));
    assert.equal(r.campA, 800, 'campana de 80 cm');
    assert.equal(r.pl[0], 4, 'máximo 4 cajones');
    assert.equal(r.pl[1], r.pl[2], 'entrepaños hasta que no caben');
    for (const y of [r.ys, r.ys0]) for (let i = 1; i < y.length; i++) assert.ok(y[i] - y[i - 1] >= 300, 'mínimo 30 cm libres');
    assert.equal(r.ys0.length, 5, '1870 mm: 5 entrepaños como máximo');
    assert.ok(r.pl5[0] <= 4 && r.pl5[0] * r.pl5[1] <= 900 && r.pl5[1] - 40 >= 80, 'grupo de cajones ≤ 90 cm, cada uno con 8 cm útiles');
    assert.equal(r.tv[0], 350); assert.equal(r.tv[1], 400); assert.equal(r.tv[2], 400);
    assert.deepEqual(r.tv[3], [['mueble', r.top], ['mueble', r.top]], 'las torres descansan sobre el mueble horizontal');
    assert.equal(r.vert, false, 'sobre el mueble no lleva zócalo');
    assert.deepEqual(errores, []);
    await ctx.close();
  });
});

describe('Cotizaciones · campana, closet, choques de elementos y tocar para ir a los controles', () => {
  it('closet: se escogen cajones y entrepaños por cuerpo', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    const id = await idActual(page);
    await page.click('.cz-espr:has-text("Closet principal")'); await page.click('[data-forma=recto]'); await espera(page);
    await page.fill('#qf-l', '2000'); await page.press('#qf-l', 'Enter'); await espera(page, 150);
    await page.selectOption('[data-cdist="0"]', 'entrepanos'); await page.selectOption('[data-cdist="1"]', 'entrepanos'); await espera(page, 100);
    const cajSvg = () => page.$$eval('#cz-svgf .cz-caj', e => e.length);
    assert.equal(await cajSvg(), 0);
    await page.click('[data-ccj="0"][data-cd="1"]'); await page.click('[data-ccj="0"][data-cd="1"]'); await espera(page, 100);
    assert.equal(await cajSvg(), 2, '2 cajones en C1');
    for (let i = 0; i < 2; i++) await page.click('[data-ccj="0"][data-cd="1"]');
    await espera(page, 100);
    assert.ok(await page.isDisabled('[data-ccj="0"][data-cd="1"]'), 'máximo 4 cajones');
    const ent = () => page.$eval('[data-cen="1"][data-cd="1"]', b => +b.previousElementSibling.textContent);
    while (!(await page.isDisabled('[data-cen="1"][data-cd="1"]'))) { await page.click('[data-cen="1"][data-cd="1"]'); await espera(page, 60); }
    assert.equal(await ent(), 5, 'hasta que no caben (30 cm libres)');
    await page.click('[data-cen="1"][data-cd="-1"]'); await espera(page, 100);
    assert.equal(await ent(), 4, 'se quita un entrepaño');
    assert.match(await despiece(page), /Por proyecto: 1 pegante/);
    assert.doesNotMatch(await despiece(page), /Minifix/);
    await espera(page, 800);
    const cl = Object.values((await datos(page, id)).espacios.find(x => x.tipo === 'closet').paredes)[0].cl;
    assert.equal(cl.cj[0], 4); assert.equal(cl.en[1], 4);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('cocina: campana empotrada de 60/70/80, medidas entre elementos cercanos y la nevera no se puede montar sobre el lavaplatos', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    const id = await idActual(page);
    await page.click('.cz-espr:has-text("Cocina")'); await page.click('[data-forma=lineal]'); await espera(page);
    await page.fill('#cz-l', '4200'); await page.press('#cz-l', 'Enter'); await espera(page, 100);
    const pon = async (t, f, d) => { await page.click(`[data-add=${t}]`); const b = await page.locator('.cz-hit').first().boundingBox(); await page.mouse.click(b.x + b.width * f, b.y + b.height / 2); await espera(page, 60); if (d != null) await page.fill('#cz-blf [data-k=d]', String(d)); await page.click('#cz-blf [type=submit]'); await espera(page, 80); };
    await pon('nevera', 0.06, 0); await pon('lavaplatos', 0.3, 900); await pon('estufa', 0.7, 2600);
    assert.deepEqual(await page.$$eval('#cz-svg .cz-libt.corto', e => e.map(x => x.textContent)), ['200'], 'en la planta se ve el espacio corto entre la nevera y el lavaplatos');
    await page.click('[data-paso=frente]'); await espera(page, 150);
    assert.deepEqual(await page.$$eval('#cz-svgf .cz-dist text', e => e.map(x => x.textContent)), ['200', '900'], 'medidas entre nevera, lavaplatos y estufa');
    await page.click('#cz-svgf .cz-bl.lavaplatos'); await espera(page, 100);
    assert.match(await texto(page, '.cz-bdist'), /200 mm hasta nevera/);
    await page.click('#cz-blf [type=submit]'); await espera(page, 100);
    // campana empotrada
    await page.selectOption('[data-kcamp="w"]', '800'); await espera(page, 100);
    assert.ok(await page.$$eval('#cz-svgf .cz-campe', e => e.length) === 1);
    assert.match(await texto(page, '#cz-svgf'), /campana 80 cm/);
    // el lavaplatos encima de la nevera: error y no deja seguir
    await page.click('[data-paso=planta]'); await espera(page, 100);
    await page.click('#cz-svg .cz-bl.lavaplatos'); await espera(page, 100);
    await page.fill('#cz-blf [data-k=d]', '300'); await page.click('#cz-blf [type=submit]'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svg .cz-bl.cruce', e => e.length), 2, 'en rojo en la planta');
    assert.match(await texto(page, '.cz-libres .cz-error'), /(La nevera se cruza con el lavaplatos|El lavaplatos se cruza con la nevera)/);
    await page.click('#cz-medido'); await espera(page, 150);
    assert.match(await texto(page, '#toast'), /se cruzan/);
    await page.click('[data-paso=frente]'); await espera(page, 150);
    assert.ok(await page.$$eval('#cz-svgf .cz-choque', e => e.length) >= 2, 'en rojo en el frente');
    await espera(page, 800);
    const pared = Object.values((await datos(page, id)).espacios.find(x => x.tipo === 'cocina').paredes)[0];
    assert.deepEqual(pared.mod.campana, { w: 800, h: 100 });
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('mueble de TV: al tocar un módulo, el vertical o el TV lleva a sus controles', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    await page.click('.cz-espr:has-text("Mueble de TV")'); await page.click('[data-forma=recto]'); await espera(page);
    await page.fill('#qf-l', '3600'); await page.press('#qf-l', 'Enter'); await espera(page, 100);
    await page.selectOption('[data-tvsel="vLado"]', 'der'); await espera(page, 100);
    const flash = sel => page.$eval(sel, e => e.classList.contains('cz-flash'));
    await page.click('#cz-svgf [data-vert="der"]'); await espera(page, 100);
    assert.ok(await flash('[data-foco="v:der"]'), 'vertical');
    await page.click('#cz-svgf .cz-tvt'); await espera(page, 100);
    assert.ok(await flash('[data-foco="tv"]'), 'TV');
    await page.click('#cz-svgf [data-tvm="1"]'); await espera(page, 100);
    assert.ok(await flash('label:has([data-tvdist="1"])'), 'módulo M2');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.tvdist), '1');
    assert.deepEqual(errores, []);
    await ctx.close();
  });
});

describe('Cotizaciones · dos colores, ventanas, walking closet y LED', () => {
  it('cocina: color de arriba distinto, ventana entre bajos y alacenas, nicho con LED sin puerta de madera y medidas al mover', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    const id = await idActual(page);
    await page.click('.cz-espr:has-text("Cocina")'); await page.click('[data-forma=lineal]'); await espera(page);
    await page.fill('#cz-l', '4200'); await page.press('#cz-l', 'Enter'); await espera(page, 100);
    const pon = async (t, d, alto) => { await page.click(`[data-add=${t}]`); const b = await page.locator('.cz-hit').first().boundingBox(); await page.mouse.click(b.x + b.width * 0.5, b.y + b.height / 2); await espera(page, 60);
      if (alto) assert.equal(await page.inputValue('#cz-blf [data-k=alto]'), alto, 'en cocina la ventana va entre los bajos y las alacenas');
      await page.fill('#cz-blf [data-k=d]', String(d)); await page.click('#cz-blf [type=submit]'); await espera(page, 80); };
    await pon('nevera', 0); await pon('lavaplatos', 900); await pon('estufa', 2600); await pon('ventana', 850, '1000');
    // al mover un elemento se ve el espacio que queda a cada lado (planta y frente)
    await page.click('#cz-svg .cz-bl.lavaplatos'); await espera(page, 100);
    assert.deepEqual(await page.$$eval('#cz-svg .cz-dist.on text', e => e.map(x => x.textContent)), ['200', '900']);
    await page.click('[data-mv=right]'); await espera(page, 100);
    assert.deepEqual(await page.$$eval('#cz-svg .cz-dist.on text', e => e.map(x => x.textContent)), ['250', '850']);
    assert.match(await texto(page, '.cz-bdist'), /250 mm hasta nevera.*850 mm hasta estufa/);
    await page.click('#cz-blf [type=submit]'); await espera(page, 80);
    await page.click('[data-paso=frente]'); await espera(page, 150);
    await page.click('#cz-svgf .cz-bl.lavaplatos'); await espera(page, 100);
    assert.deepEqual(await page.$$eval('#cz-svgf .cz-dist.on text', e => e.map(x => x.textContent)), ['250', '850']);
    await page.click('#cz-blf [type=submit]'); await espera(page, 100);
    // alacena corta encima de la ventana
    assert.match(await texto(page, '.cz-tar'), /sobre la ventana/);
    // dos colores: arriba Nogal Europeo
    await page.selectOption('[data-color2]', 'Nogal Europeo'); await espera(page, 100);
    await page.check('[data-kp]'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svgf pattern', e => e.map(x => x.id).join()), 'cz-madera,cz-madera2');
    assert.ok(await page.$$eval('#cz-svgf .ka .mad2', e => e.length) > 0, 'alacenas con el color de arriba');
    assert.equal(await page.$$eval('#cz-svgf .kb .mad2', e => e.length), 0, 'bajos con el de abajo');
    // nicho abierto: se ve el hueco con LED en los laterales, sin puerta de madera
    const ka = await page.$$eval('[data-ka]', els => els.find(e => e.value === 'puertas').dataset.ka);
    await page.selectOption(`[data-ka="${ka}"]`, 'nicho'); await espera(page, 100);
    assert.equal(await page.$$eval(`#cz-svgf [data-mod="${ka}"] .cz-pta`, e => e.length), 0, 'sin puerta');
    assert.equal(await page.$$eval(`#cz-svgf [data-mod="${ka}"] .cz-led rect`, e => e.length), 2, 'LED en los dos laterales');
    assert.equal(await page.$$eval(`#cz-svgf [data-mod="${ka}"] .cz-hueco`, e => e.length), 1);
    // un módulo con su propio color: se toca en el dibujo y se escoge
    const kb = await page.$eval('[data-kb]', x => x.dataset.kb);
    await page.click(`#cz-svgf [data-mod="${kb}"]`); await espera(page, 100);
    await page.check(`[data-sec=bajos] [data-marc="${kb}"]`); await page.selectOption('[data-sec=bajos] [data-mcolor]', 'Cartagena'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svgf #cz-mc-8', e => e.length), 1);
    assert.ok(await page.$$eval(`#cz-svgf [data-mod="${kb}"] .mc8`, e => e.length) > 0, 'el módulo se ve en Cartagena');
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/cocina-2colores.png', fullPage: true });
    const desp = await despiece(page);
    assert.match(await despiece(page), /Taupe · bajos.*Nogal Europeo · alacenas/);
    assert.match(await despiece(page), /Cinta LED en los 2 laterales/);
    assert.ok(desp.length > 0);
    await espera(page, 800);
    const e = (await datos(page, id)).espacios.find(x => x.tipo === 'cocina');
    assert.equal(e.color2, 'Nogal Europeo');
    assert.equal(Object.values(e.paredes)[0].mod.col[kb], 'Cartagena');
    assert.match(await despiece(page), /Cartagena · bajos/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('closet: walking closet sin puertas y mueble de cajones debajo de la ventana', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    const id = await idActual(page);
    await page.click('.cz-espr:has-text("Closet principal")'); await page.click('[data-forma=recto]'); await espera(page);
    await page.fill('#qf-l', '3600'); await page.press('#qf-l', 'Enter'); await espera(page, 150);
    await page.click('[data-paso=planta]'); await espera(page, 100);
    await page.click('[data-add=ventana]'); const b = await page.locator('.cz-hit').first().boundingBox(); await page.mouse.click(b.x + b.width * 0.5, b.y + b.height / 2); await espera(page, 60);
    await page.click('#cz-blf [type=submit]'); await page.click('[data-paso=frente]'); await espera(page, 150);
    await page.selectOption('[data-clbv]', 'cajones2'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svgf [data-bv] .cz-caj', e => e.length), 2, 'cajones debajo de la ventana');
    await page.selectOption('[data-clt]', 'walkin'); await espera(page, 100);
    await page.check('[data-clp]'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svgf .cz-cuerpo .cz-pta, #cz-svgf .cz-cuerpo .cz-ptal', e => e.length), 0, 'walking closet sin puertas');
    assert.ok(await page.$$eval('#cz-svgf .cz-cuerpo .cz-ent', e => e.length) > 0, 'se ve el interior');
    assert.match(await texto(page, '.cz-clres'), /walking closet, sin puertas · 1 mueble bajo ventana/);
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/walkin.png', fullPage: true });
    const desp = await despiece(page);
    assert.match(desp, /Techo.*debajo de la ventana/);
    assert.doesNotMatch(desp, /Bisagra|Puerta/);
    await espera(page, 800);
    const cl = Object.values((await datos(page, id)).espacios.find(x => x.tipo === 'closet').paredes)[0].cl;
    assert.equal(cl.tipoP, 'walkin'); assert.deepEqual(Object.values(cl.bv), ['cajones2']);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('cocina en L: en la esquina no se puede poner nada (solo esquinero mágico)', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page);
    await page.click('.cz-espr:has-text("Cocina")'); await page.click('[data-forma=l]'); await espera(page);
    await page.fill('#cz-l', '3600'); await page.press('#cz-l', 'Enter'); await page.fill('#cz-l', '2400'); await page.press('#cz-l', 'Enter'); await espera(page, 100);
    assert.equal(await page.$$eval('#cz-svg .cz-esqz', e => e.length), 2, 'la esquina se marca en las dos paredes');
    // la estufa tocada en la esquina se corre al lado
    await page.click('[data-add=estufa]'); let b = await page.locator('.cz-hit').first().boundingBox(); await page.mouse.click(b.x + b.width * 0.85, b.y + b.height / 2); await espera(page, 100);
    assert.match(await texto(page, '#toast'), /lo puse al lado/);
    assert.equal(await page.inputValue('#cz-blf [data-k=d]'), '2000', '3600 − 1000 de esquinero − 600 de estufa');
    await page.fill('#cz-blf [data-k=d]', '500'); await page.click('#cz-blf [type=submit]'); await espera(page, 100);
    // el lavaplatos escrito dentro de la esquina no se acepta
    await page.click('[data-add=lavaplatos]'); b = await page.locator('.cz-hit').first().boundingBox(); await page.mouse.click(b.x + b.width * 0.5, b.y + b.height / 2); await espera(page, 60);
    const d0 = await page.inputValue('#cz-blf [data-k=d]');
    await page.fill('#cz-blf [data-k=d]', '3000'); await page.click('#cz-blf [type=submit]'); await espera(page, 100);
    assert.match(await texto(page, '#toast'), /En la esquina solo va el esquinero mágico/);
    assert.equal(await page.inputValue('#cz-blf [data-k=d]'), d0, 'se queda donde estaba');
    // con las flechas tampoco entra
    await page.fill('#cz-blf [data-k=d]', '1800'); await page.click('#cz-blf [type=submit]'); await espera(page, 100);
    await page.click('#cz-svg .cz-bl.lavaplatos'); await espera(page, 100);
    await page.click('[data-mv=right]'); await espera(page, 100);
    assert.equal(await page.inputValue('#cz-blf [data-k=d]'), '1800');
    assert.equal(await page.$$eval('.cz-libres .cz-error', e => e.length), 0);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('biblioteca: LED en nichos y vitrinas; despiece del TV por color', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await page.waitForFunction(() => window.CHBiblio);
    const r = await page.evaluate(() => {
      const B = CHBiblio, led = d => (d.herrajes.find(h => /Cinta LED/.test(h.nombre)) || {}).cant || 0;
      const tv = B.distribuirTV(3600, 2400, { vLado: 'ambos', rec: true }), ab = B.despieceTV(tv, 'abajo'), ar = B.despieceTV(tv, 'arriba');
      return { vit: led(B.moduloVertical('vitrina', 400, 1600, 350)), nicho: led(B.moduloCocina('nicho', 'alto', 600, 880)), vacio: led(B.moduloTV('vacio', 600, 400, 400)), puertas: led(B.moduloCocina('puertas', 'alto', 600, 880)),
        ab: ab.piezas.map(p => p.nombre), ar: ar.piezas.map(p => p.nombre) };
    });
    assert.equal(r.vit, 3.2, '2 laterales × 1,6 m'); assert.equal(r.nicho, 1.76); assert.equal(r.vacio, 0.8); assert.equal(r.puertas, 0, 'con puertas no lleva');
    assert.ok(r.ab.includes('Listón de anclaje con chaflán (CF)') && !r.ab.includes('Tabla detrás del TV'));
    assert.ok(r.ar.includes('Tabla detrás del TV') && r.ar.includes('Listón de recubrimiento') && !r.ar.includes('Listón de anclaje con chaflán (CF)'));
    assert.deepEqual(errores, []);
    await ctx.close();
  });
});

describe('Cotizaciones · sin internet', () => {
  it('sin señal guarda en el equipo; al volver la señal se sube', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.evaluate(() => window.__mockDB.conectado(false)); await espera(page, 100);
    await nueva(page, { cliente: 'Cliente sin señal' });
    const id = await idActual(page);
    await espera(page, 800);
    assert.match(await texto(page, '.cz-sync'), /Sin internet/);
    assert.equal((await nube(page))[id], undefined, 'todavía no sube');
    assert.ok(await page.evaluate(i => JSON.parse(localStorage.getItem('ch-cotizaciones-v1'))[i].pend, id), 'guardada en el equipo');
    await page.evaluate(() => window.__mockDB.conectado(true)); await espera(page, 900);
    assert.equal((await nube(page))[id].cliente, 'Cliente sin señal');
    assert.match(await texto(page, '.cz-sync'), /sincronizado/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('lo creado sin señal sigue ahí después de cerrar y abrir la app', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    await page.evaluate(() => window.__mockDB.conectado(false));
    await nueva(page, { cliente: 'Visita en obra' }); await espera(page, 300);
    await page.reload(); await entrar(page, 'nicolas');   // al abrir de nuevo hay señal
    await page.click('.tabbar [data-tab=cotizar]'); await espera(page, 900);
    assert.match(await texto(page, '#cz-lista'), /Visita en obra/);
    const id = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('ch-cotizaciones-v1')))[0]);
    assert.equal((await nube(page))[id].cliente, 'Visita en obra', 'se subió al volver');
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('toma los cambios hechos en otro equipo y los borrados', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas'); await nueva(page, { cliente: 'Andrés Gómez' });
    const id = await idActual(page); await espera(page, 800);
    const d = await datos(page, id); d.cliente = 'Andrés Gómez (casa 2)'; d.actualizado = Date.now() + 1000;
    await dbSet(page, 'taller-cotizaciones/' + id, { datos: JSON.stringify(d), cliente: d.cliente, ubicacion: d.ubicacion, estado: 'medicion', actualizado: d.actualizado, por: 'Ale' });
    await espera(page, 300);
    assert.equal(await texto(page, '.cz-dh b'), 'Andrés Gómez (casa 2)');
    await dbSet(page, 'taller-cotizaciones/' + id, null); await espera(page, 300);
    assert.match(await texto(page, '#t-cotizar'), /ya no existe/);
    assert.deepEqual(errores, []);
    await ctx.close();
  });

  it('un jefe entra sin internet con el perfil guardado en el equipo', async () => {
    const { page, ctx, errores } = await abrir(env, '/taller/', { seed: conProyectos() });
    await entrar(page, 'nicolas');
    /* la app se abre sin internet con la sesión de Firebase todavía abierta: el perfil sigue en el equipo (al salir con el botón sí se borra) */
    const perfil = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('ch-perfil-')));
    assert.equal(perfil.length, 1); await page.click('#btn-logout'); await espera(page, 200);
    await page.evaluate(p => { p.forEach(([k, v]) => localStorage.setItem(k, v)); window.__mockDB.sinRed(true); }, perfil);
    await entrar(page, 'nicolas');
    assert.ok(await page.isVisible('#tab-cotizar'));
    await page.evaluate(() => { window.__mockDB.sinRed(false); });
    assert.deepEqual(errores, []);
    await ctx.close();
  });
});
