/* Planos de taller: una hoja por módulo con medidas, piezas y herrajes. Salen de la cotización, los ve todo el equipo en el proyecto y no llevan precios. */
import { describe, it, before, after } from './support/prueba.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { entorno, abrir, entrar, texto, espera, db } from './support/helpers.mjs';
import { conProyectos } from './support/seed.mjs';
import { conCotizacion, cotLista } from './support/cotizacion.mjs';

let env;
before(async () => { env = await entorno(); });
after(async () => { await env.cerrar(); });
async function oper() { const r = await abrir(env, '/taller/', { seed: conProyectos() }); await conCotizacion(r.ctx, { cot: { ...cotLista(), estado: 'pendiente', finalizada: 5 } }); await r.page.reload(); await entrar(r.page, 'nicolas'); await r.page.evaluate(() => { location.hash = 'c-cotprueba'; }); await espera(r.page, 300); return r; }

describe('Planos por módulo', () => {
  it('las hojas suman exactamente el despiece de la cotización y las cotas cuadran con cada módulo', async () => {
    const { page, ctx, errores } = await oper();
    const r = await page.evaluate(() => {
      const c = CHCotizar.int.cotAbierta(), d = CHPlanos.datos(c), T = CHPlanos.todas(d), suma = o => { const s = {}; o.forEach(([k, n]) => { s[k] = Math.round(((s[k] || 0) + n) * 100) / 100; }); return s; }, K = p => [p.nombre, p.largo, p.ancho, p.grosor, p.cantos].join('|');
      const hojas = d.espacios.map(e => suma([...e.hojas, ...e.otras].flatMap(h => h.pz.map(p => [[p[0], p[2], p[3], p[4], p[5]].join('|'), p[1]])))), cot = c.espacios.map(e => suma(CHPropuestas.partesDe(CHPropuestas.elegida(e).e).partes.flatMap(p => p.d.piezas.map(x => [K(x), x.cant]))));
      const V = CHPlanos._vistas, mal = []; T.forEach(m => [V.vArmado, V.vFrente, V.vPuertas, V.vLado].forEach(f => { const q = V.encajar(f, [m], 340, 420, 11); if (!q) return; const nums = q.v.L.P.filter(p => p[0] === 't').map(p => p[3]); if (!nums.includes(Math.round(f === V.vArmado ? m.h - m.pl - (m.am === 2 ? 15 : 0) : m.h).toLocaleString('es-CO')) && f !== V.vFrente) mal.push(m.c + ' sin alto en ' + q.v.t); if (q.v.w * q.k > 341 || q.v.h * q.k > 421) mal.push(m.c + ' no cabe'); }));
      return { hojas, cot, mal, n: T.reduce((a, t) => a + t.cs.length, 0), hojasN: T.length, iguales: T.find(t => t.cs.length > 1).cs, cods: T.map(t => t.c).slice(0, 4), txt: JSON.stringify(d), puertas: T.find(t => t.c === 'C1').it.filter(i => i.k === 'puerta').length };
    });
    assert.deepEqual(r.hojas, r.cot, 'mismas piezas, ni una más ni una menos'); assert.deepEqual(r.mal, []); assert.equal(r.n, 25); assert.equal(r.hojasN, 23, 'los iguales van en una sola hoja; dos bajos de la misma medida se separan si uno es la punta y el otro no'); assert.ok(r.iguales.length >= 2); assert.deepEqual(r.cods, ['B1', 'B2', 'B3', 'B4']); assert.equal(r.puertas, 2);
    assert.doesNotMatch(r.txt, /precio|valor|total|300 123/i); assert.ok(r.txt.length < 60000); assert.deepEqual(errores, []); await ctx.close();
  });
  it('el armado nombra las piezas de la caja que salen en la lista, y cada cajón se dibuja con sus medidas', async () => {
    const { page, ctx, errores } = await oper();
    const r = await page.evaluate(() => { const T = CHPlanos.todas(CHPlanos.datos(CHCotizar.int.cotAbierta())), V = CHPlanos._vistas, no = [];
      T.forEach(m => { const nom = V.vArmado(m, 20).L.P.filter(p => p[0] === 't' && p[4].k === 'pieza').map(p => p[3]), pz = m.pz.map(p => p[0]); nom.forEach(n => { if (!pz.includes(n) && !/^Rebaje/.test(n)) no.push(m.c + ' sobra ' + n); }); ['Lateral', 'Piso', 'Techo', 'Gola', 'Amarre trasero', 'Fondo de 15 mm'].forEach(n => { if (pz.includes(n) && !nom.includes(n)) no.push(m.c + ' falta ' + n); }); });
      const c = V.cajonesDe(T.find(m => m.c === 'B1')); return { no, c, notas: T.find(m => m.c === 'B1').no.join(' ') }; });
    assert.deepEqual(r.no, []); assert.deepEqual(r.c.map(c => [c.cual, c.n, c.prof, c.alto, c.frente]), [['cajón', 2, 440, 200, 175], ['cubiertero', 1, 440, 95, 70]]); assert.match(r.notas, /No lleva fondo.*Gola.*riel oculto de 450/); assert.deepEqual(errores, []); await ctx.close();
  });
  it('«Dónde va»: cada hoja muestra el espacio con su mueble en rojo, solo ese, también en cocinas en U y con isla', async () => {
    const { page, ctx, errores } = await oper();
    const r = await page.evaluate(() => { const c0 = CHCotizar.int.cotAbierta(), V = CHPlanos._vistas, mal = []; let n = 0;
      const revisar = c => { const d = CHPlanos.datos(c); CHPlanos.todas(d).forEach((m, i) => { n++; const e = d.espacios[m.ei], q = V.encajar(V.vUbica, [e, new Set(m.cp)], 62, 37, 1), on = q.v.L.P.filter(p => p[2] === 'u-on'), it = e.paredes.flatMap(p => p.mods.filter(x => m.cp.includes('P' + p.n + '-' + x.c)));
        if (it.length !== m.cs.length) mal.push(m.cp + ' marca ' + it.length); const caras = 2 * it.reduce((a, x) => a + 3 + x.it.length, 0); if (on.length !== caras) mal.push(m.cp + ' caras ' + on.length + ' de ' + caras); const u = q.v.L.P.slice(-on.length / 2); if (!u.every(p => p[2] === 'u-on')) mal.push(m.cp + ' queda tapado');
        if (q.v.w * q.k > 62.1 || q.v.h * q.k > 37.1) mal.push(m.cp + ' no cabe'); if (!CHPlanos.hoja(d, i).includes('Dónde va')) mal.push(m.cp + ' sin dibujo'); }); };
      revisar(c0); for (const id of ['c-u', 'c-isla', 'k-walk-u', 't-torres']) { const P = CHPresets.LISTA.find(x => x.id === id), e = { id, nombre: P.n, tipo: P.tipo, color: 'Taupe', techo: 2400, medido: true, notas: '', tramos: [], bloques: [], paredes: {} }; CHPresets.aplicar(e, id, CHCotizar.int.plantilla); revisar({ ...c0, espacios: [e] }); }
      const d = CHPlanos.datos(c0); d.espacios.forEach(e => e.paredes.forEach(p => { delete p.g; })); return { mal, n, viejo: CHPlanos.hoja(d, 0).includes('Dónde va') }; });
    assert.deepEqual(r.mal, []); assert.ok(r.n > 50); assert.equal(r.viejo, false, 'un plano guardado antes se abre igual, sin ese dibujo'); assert.deepEqual(errores, []); await ctx.close();
  });
  it('Excel de cortes: el formato de la empresa de corte, con todas las piezas, y la app lo vuelve a leer igual', async () => {
    const { page, ctx, errores } = await oper(); await page.click('[data-opver=despiece]'); const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-opcortes]')]); assert.equal(dl.suggestedFilename(), 'Cortes Carolina Perez.xlsx');
    const b64 = (await readFile(await dl.path())).toString('base64');
    const r = await page.evaluate(async b => { const lib = await CHXlsxLeer.leer(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer), c = CHCotizar.int.cotAbierta(), m = CHMateriales.interpretar(lib.hojas), S = l => l.filter(x => x.tipo !== 'herraje').reduce((a, x) => a + x.cantidad, 0);
      const A = l => Math.round(l.filter(x => x.tipo !== 'herraje').reduce((a, x) => a + x.cantidad * x.largo * x.ancho, 0) / 1e4); const h = lib.hojas[0].filas.filter(Boolean);
      return { hojas: lib.hojas.map(x => x.nombre), cab: h[0], n: [S(m.items), S(CHOperacion.materiales(c))], area: [A(m.items), A(CHOperacion.materiales(c))], serv: [...new Set(h.map(f => String(f[10] || '').replace(/\d+/g, 'N')))], colores: h.map(f => f[0]).filter(Boolean), avisos: m.avisos, herr: m.items.filter(x => x.tipo === 'herraje').map(x => x.nombre) }; }, b64);
    assert.deepEqual(r.hojas, ['cortes', 'Herrajeria']); assert.deepEqual(r.cab, ['COLOR', 'CANTIDAD', 'LARGO', 'ANCHO', 'DESCRIPCION', 'BETA', 'LARGO', 'LARGO', 'ANCHO', 'ANCHO', 'SERVICIOS ESPECIALES']);
    assert.equal(r.n[0], r.n[1], 'ni una pieza más ni una menos'); assert.equal(r.area[0], r.area[1]); assert.equal(new Set(r.colores).size, r.colores.length, 'el color solo va en la primera fila de cada grupo'); assert.ok(r.colores.some(c => /^FONDO 6 MM/.test(c)));
    for (const s of [/RANURADO DE NMM A NMM DEL BORDE/, /REENGRUESE N PIEZAS/, /CHAFLAN/]) assert.ok(r.serv.some(x => s.test(x)), String(s)); assert.ok(r.herr.some(x => /Riel montaje bajo cierre lento/.test(x))); assert.deepEqual(errores, []); await ctx.close();
  });
  it('se pasa de una hoja a otra, se ve en 3D y se descarga el PDF', async () => {
    const { page, ctx, errores } = await oper(); await page.click('[data-opver=planos]'); await page.click('[data-plano="1"]'); await espera(page, 350);
    assert.match(await texto(page, '#pl-cuerpo'), /B2.*Fregadero.*800 ancho × 800 alto × 580 fondo.*Frente por dentro.*Puertas y frentes.*Corte: lateral con rebaje.*Piezas.*Herrajes/); await page.click('.pl-nav [data-plano="0"]'); assert.match(await texto(page, '.pl-c'), /B1/); assert.ok(await page.isDisabled('.pl-nav [data-plano="-1"]'));
    await page.click('[data-plano3d]'); await page.waitForFunction(() => document.querySelector('.c3-cv'), null, { timeout: 20000 }); await page.click('[data-c3=x]'); await page.click('#s-plano [data-close]'); await espera(page, 350);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click('[data-planospdf]')]); assert.equal(dl.suggestedFilename(), 'Planos Carolina Perez.pdf');
    const f = await readFile(await dl.path()); assert.equal(f.subarray(0, 5).toString(), '%PDF-'); assert.ok((f.toString('latin1').match(/\/Type \/Page\b/g) || []).length >= 29); assert.deepEqual(errores, []); await ctx.close();
  });
  it('el rebaje en L de la gola se ve en el armado, en el corte (75 × 80) y en las notas, solo en los laterales que lo llevan', async () => {
    const { page, ctx, errores } = await oper();
    const r = await page.evaluate(() => { const d = CHPlanos.datos(CHCotizar.int.cotAbierta()), V = CHPlanos._vistas; return CHPlanos.todas(d).filter(m => m.ei === 0 && /B/.test(m.cs[0])).map(m => { const P = V.piezasDe(m).filter(p => p.n === 'Lateral'), t = V.vLado(m, 20).L.P.filter(p => p[0] === 't').map(p => p[3]); return { ri: m.ri, rd: m.rd, cajas: P.map(p => [p.x > 0 ? 'd' : 'i', p.h, p.d]), t: t.includes('75') && t.includes('80'), nom: V.vArmado(m, 20).L.P.some(p => p[3] === 'Rebaje 75 × 80'), nota: m.no.find(n => /^Rebaje/.test(n)) || '' }; }); });
    assert.ok(r.length >= 5); for (const m of r) { assert.ok(m.ri || m.rd); assert.ok(m.t && m.nom); assert.deepEqual(m.cajas, [...(m.ri ? [['i', 705, 580], ['i', 80, 505]] : [['i', 785, 580]]), ...(m.rd ? [['d', 705, 580], ['d', 80, 505]] : [['d', 785, 580]])]); assert.match(m.nota, m.ri && m.rd ? /los dos laterales: 75 mm hacia adentro y 80 mm hacia abajo/ : m.rd ? /lateral derecho.*El otro va completo/ : /lateral izquierdo.*El otro va completo/); }
    assert.ok(r.some(m => m.ri && m.rd) && r.some(m => !m.ri) && r.some(m => !m.rd)); assert.deepEqual(errores, []); await ctx.close();
  });
  it('hoja de la gola: la fila con sus rebajes, qué laterales los llevan, las tiras de la lista y los pasos; también en la pantalla', async () => {
    const { page, ctx, errores } = await oper();
    const r = await page.evaluate(() => { const d = CHPlanos.datos(CHCotizar.int.cotAbierta()), V = CHPlanos._vistas, e = d.espacios[0]; return e.paredes.flatMap(p => V.filasGola(e, p).map(f => { const fr = V.vFrenteGola(f, 20).L.P, lat = fr.filter(q => q[0] === 'r' && q[3] === 15 && q[5] === 'tabla').map(q => q[4]); return { cods: f.mods.map(m => m.c), w: f.w, tiras: f.tiras, lat, gola: fr.filter(q => q[5] === 'on').map(q => q[3]), pasos: V.pasosGola(f), dib: V.vFila(f, 20).L.P.filter(q => q[0] === 't').map(q => q[3]), det: V.vRebaje(8).L.P.filter(q => q[0] === 't').map(q => q[3]) }; })); });
    assert.equal(r.length, 2); for (const f of r) { assert.deepEqual([f.lat[0], f.lat[f.lat.length - 1]], [785, 785], 'puntas completas'); assert.ok(f.lat.slice(1, -1).every(h => h === 705), 'los del medio con rebaje'); assert.deepEqual(f.gola, [f.w - 30]); assert.equal(f.tiras.reduce((a, t) => a + t[1], 0), f.w - 30, 'las tiras suman la gola'); assert.ok(f.dib.includes('Rebaje 75 × 80') && f.dib.includes('Gola corrida')); assert.ok(f.det.includes('75') && f.det.includes('80')); assert.match(f.pasos.join(' '), /B1 el derecho, B2 los dos.*B\d el izquierdo\. Los de las dos puntas van completos/); }
    await page.click('[data-opver=planos]'); assert.match(await texto(page, '.pl-gola'), /Gola corrida · pared 1.*Haz el rebaje en el taller.*queda sin canto/); assert.deepEqual(errores, []); await ctx.close();
  });
  it('PDF: cada módulo queda completo en una sola hoja, aunque tenga muchas piezas, notas largas o muchos iguales', async () => {
    const { page, ctx, errores } = await oper();
    const r = await page.evaluate(async () => { const c0 = CHCotizar.int.cotAbierta(), mal = []; CHTres.foto = async () => { throw new Error('sin 3D'); };
      const espacios = ['c-l-luz', 'k-ventana', 'k-pareja', 't-torres'].map(id => { const P = CHPresets.LISTA.find(x => x.id === id), e = { id, nombre: P.n, tipo: P.tipo, color: 'Taupe', techo: 2400, medido: true, notas: 'Nota larga de la visita que no se puede cortar. '.repeat(8) + 'FINAL', tramos: [], bloques: [], paredes: {}, led: true }; CHPresets.aplicar(e, id, CHCotizar.int.plantilla); return e; });
      const d = CHPlanos.datos({ ...c0, espacios }), k = d.espacios[1], m = k.hojas.find(h => /Cajonera/.test(h.n)); m.no = m.no.concat(Array.from({ length: 14 }, (_, i) => `Nota ${i + 1}: revisar el nivel del piso y la salida de luz antes de fijar.`)); k.hojas.push(...Array.from({ length: 6 }, (_, i) => ({ ...structuredClone(m), c: 'C9' + i })));
      const hacer = CHPdf.documento, H = []; CHPdf.documento = async o => { const doc = await hacer(o), t = doc.text.bind(doc); doc.text = (x, a, b, op) => { const n = doc.getCurrentPageInfo().pageNumber, ls = [].concat(x), alto = (doc.getFontSize() / 2.835) * 1.15; (H[n] ||= []).push(...ls); if (b + (ls.length - 1) * alto > 201.5 || b < 9 || a < 9 || a > 288) mal.push(`${n}: «${ls[0]}» se sale`); if (doc.getFontSize() < 3.4) mal.push(`${n}: «${ls[0]}» letra de ${doc.getFontSize()}`); return t(x, a, b, op); }; return doc; };
      await CHPlanos.pdf(d); CHPdf.documento = hacer; const T = CHPlanos.todas(d), junto = n => H[n].join(' ').replace(/\s+/g, ' '), limpio = t => CHPdf.limpio(t).replace(/\s+/g, ' ');
      let n = 0; d.espacios.forEach((e, ei) => { n++; e.paredes.forEach(p => { n++; if (!junto(n).includes('FINAL')) mal.push(e.n + ': nota de la visita cortada'); CHPlanos._vistas.filasGola(e, p).forEach(f => { n++; for (const t of CHPlanos._vistas.pasosGola(f)) if (!junto(n).includes(limpio(t))) mal.push('gola: falta «' + t + '»'); }); });
        T.filter(h => h.ei === ei).forEach(h => { n++; const t = junto(n); for (const q of [...h.pz.map(p => p[0]), ...h.no, ...h.cs, h.n]) if (!t.includes(limpio(q))) mal.push(`${h.cp[0]}: falta «${q}» en su hoja`); }); if (e.otras.length) n++; });
      return { mal, hojas: H.length - 1, n }; });
    assert.deepEqual(r.mal, []); assert.equal(r.hojas, r.n, 'ni una hoja de más: ningún módulo se parte'); assert.deepEqual(errores, []); await ctx.close();
  });
  it('al empezar el proyecto los ve el constructor; solo un jefe los cambia', async () => {
    const { page, ctx, errores } = await oper(); await page.click('[data-opasar]'); await page.click('[data-opsi]'); await espera(page, 900); const code = await page.evaluate(() => location.hash.slice(3)); const v = await db(page, 'taller/planos/' + code); assert.ok(v.datos.length > 1000);
    assert.match(await texto(page, '#d-planos-hint'), /25 módulos/); await page.click('#d-coti'); await espera(page); await page.click('[data-opver=planos]'); await page.click('[data-opplanos]'); await espera(page, 400); assert.ok((await db(page, 'taller/planos/' + code)).at >= v.at); assert.deepEqual(errores, []); await ctx.close();
    const seed = conProyectos(); const malo = JSON.parse(v.datos); malo.espacios[0].hojas[0].n = malo.espacios[0].n = malo.espacios[0].hojas[0].pz[0][0] = '<b data-xss>x</b>'; seed.taller.planos = { 'KTR-482': { ...v, datos: JSON.stringify(malo) } };
    const t = await abrir(env, '/taller/', { seed }); await entrar(t.page, 'tomas'); await t.page.evaluate(() => { location.hash = 'p-KTR-482'; }); await espera(t.page, 300);
    await t.page.click('.pl-det summary'); await t.page.click('#d-planos [data-plano="0"]'); await espera(t.page, 350); assert.match(await texto(t.page, '.pl-c'), /B1/); assert.equal(await t.page.$('[data-xss]'), null, 'los textos no se vuelven HTML');
    const r = await t.page.evaluate(async () => { try { await firebase.app('taller').database().ref('taller/planos/KTR-482').set({ datos: '{}', at: 1, por: 'x' }); return 'ok'; } catch (e) { window.__mockDB_rechazos.length = 0; return e.code; } }); assert.equal(r, 'PERMISSION_DENIED'); assert.deepEqual(t.errores.filter(e => !/planos/.test(e)), []); await t.ctx.close();
  });
});
