/* Propuestas de una cotización (Cachas Taller): 3 variantes 2D por espacio, vista 3D, presupuesto y PDF.
   Usa las funciones de cotizar.js (CHCotizar.int), los precios y el cálculo de presupuesto.js, el visor de tres.js y cotizacion-pdf.js.
   Rutas: #q-{id}/propuestas (variantes, 3D, presupuesto) y #cotizar-precios (lista de precios del taller).
   En la cotización se guarda: espacio.var ('A' | 'B' | 'C') y presu = { util, imprev, herr, descuento, acarreo, dias: {idEspacio: {carpintero, ayudante}}, textos: {idEspacio: {desc, vinetas, nota}} }.
   Los precios viven en Firebase (taller-precios, solo jefes) y una copia en el equipo para trabajar sin internet; nunca en el código. */
(function () {
  const I = () => window.CHCotizar.int, P = () => window.CHPresu, B = () => window.CHBiblio;
  const LSP = 'ch-precios-v1', $ = id => document.getElementById(id);
  const copia = o => JSON.parse(JSON.stringify(o));
  let ctx = null, precios = {}, empresa = {}, pend = false, actualizado = 0, permiso = true;
  const ui = { detalle: {}, textos: {}, trabajando: false };
  /* datos públicos (los mismos del sitio); el resto (dirección, correo…) lo escribe el jefe en Precios */
  const EMP = { nombre: CH.MARCA.nombre, telefono: CH.MARCA.telefono, email: '', web: CH.MARCA.web, direccion: '',
    observaciones: 'Todos los materiales son resistentes a la humedad (RH), durables y de fácil mantenimiento.\nBisagras y cajones con cierre lento.\nEl precio no incluye mesón en piedra ni salpicadero: se cotizan aparte.\nGarantía y mantenimiento de 1 año. T&C',
    nota: 'Las imágenes son una aproximación gráfica del diseño. Cuando confirmes el proyecto ajustamos contigo los detalles finales y, con tu aprobación, pasamos a corte y fabricación.',
    lema: CH.MARCA.lema };
  const emp = () => { const o = { ...EMP }; Object.entries(empresa).forEach(([k, v]) => { if (v != null) o[k] = v; }); return o; };

  /* ─── precios: equipo + Firebase ─── */
  function iniciar(c) {
    ctx = c; permiso = true;
    try { const l = JSON.parse(localStorage.getItem(LSP) || 'null'); if (l) { precios = l.precios || {}; empresa = l.empresa || {}; pend = !!l.pend; actualizado = l.actualizado || 0; } } catch (e) { /* copia dañada */ }
    const r = ctx.db.ref('taller-precios');
    const h = r.on('value', s => {
      const v = s.val(); if (!v || (pend && actualizado >= (v.actualizado || 0))) return;
      try { const d = JSON.parse(v.datos); precios = d.precios || {}; empresa = d.empresa || {}; actualizado = v.actualizado || 0; pend = false; aLS(); refrescar(); } catch (e) { /* dañado */ }
    }, err => { permiso = false; console.warn('taller-precios', err && err.code); });
    ctx.alSalir(() => r.off('value', h));
    const con = ctx.db.ref('.info/connected'), hc = con.on('value', s => { if (s.val() && pend) subir(); });
    ctx.alSalir(() => con.off('value', hc));
  }
  const aLS = () => { try { localStorage.setItem(LSP, JSON.stringify({ precios, empresa, pend, actualizado })); } catch (e) { /* sin espacio */ } };
  async function subir() {
    const at = actualizado;
    try { await ctx.db.ref('taller-precios').set({ datos: JSON.stringify({ precios, empresa }), actualizado: at, por: String(ctx.quien() || '').slice(0, 60) }); if (at === actualizado) { pend = false; aLS(); } permiso = true; return true; }
    catch (e) { permiso = false; console.warn('taller-precios', e.code || e.message); return false; }
  }
  function guardarPrecios() { actualizado = Date.now(); pend = true; aLS(); return subir(); }
  const refrescar = () => { const a = document.activeElement; if (I().root() && I().root().querySelector('.pz') && !(a && I().root().contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) I().render(); };

  /* ─── variantes: A es la que armó el jefe; B y C cambian los módulos, nunca las medidas ni lo que está fijo ─── */
  function conPared(e, fn) { const c = copia(e); I().paredes(c).forEach(p => { const z = copia(I().zonasDe(c, p.s)); fn(z, p, c); c.paredes[p.s.id] = z; }); return c; }
  function variantes(e) {
    const v = [{ k: 'A', n: 'La que armaste', e }], add = (n, c) => { if (!I().choquesEsp(c).length && JSON.stringify(c.paredes) !== JSON.stringify(conPared(e, () => {}).paredes)) v.push({ k: 'ABC'[v.length], n, e: c }); };
    if (e.tipo === 'cocina') {
      add('Más cajones', conPared(e, (z, p, c) => CHPresets.reglasCocina(c, p, z, ['cajones'])));
      add('Vitrinas con luz', conPared(e, (z, p, c) => CHPresets.reglasCocina(c, p, z, ['vitrinas'])));
    } else if (e.tipo === 'closet') {
      add('Más cajones y entrepaños', conPared(e, (z, p, c) => { z.cl = { ...(z.cl || {}), dist: I().closetDe(c, p, z).cuerpos.map((q, i) => (i % 2 ? q.dist : 'cajonera-ent')), cj: null, en: null }; }));
      const t = I().paredes(e).map(p => (I().zonasDe(e, p.s).cl || {}).tipoP).find(Boolean) || 'batientes';
      add(t === 'corredizas' ? 'Walking closet (sin puertas)' : 'Puertas corredizas', conPared(e, z => { z.cl = { ...(z.cl || {}), tipoP: t === 'corredizas' ? 'walkin' : 'corredizas' }; }));
    } else if (e.tipo === 'tv') {
      const n0 = v.length;
      for (const lado of ['ambos', 'der', 'izq']) if (v.length === n0) add(lado === 'ambos' ? 'Con dos torres de vitrina' : 'Con torre de vitrina', conPared(e, z => { z.tv = { ...(z.tv || {}), vLado: lado, vTipo: 'vitrina', vX: null, vP: null, vPiso: null }; }));
      const tiene = I().paredes(e).some(p => (I().zonasDe(e, p.s).tv || {}).rec);
      add(tiene ? 'Sin listones' : 'Con listones en la pared', conPared(e, z => { z.tv = { ...(z.tv || {}), rec: !tiene }; }));
    }
    return v;
  }
  const elegida = e => { const v = variantes(e); return v.find(x => x.k === e.var) || v[0]; };

  /* luz de ambiente: Nicolás la incluye siempre (68); bajo las alacenas en cocina y arriba dentro de cada cuerpo en closet. Se quita con espacio.led = false */
  function ledDe(e, p, z) {
    if (e.led === false) return [];
    if (e.tipo === 'cocina' && z.altos) { const lay = I().cocinaDe(e, p, z); return lay.altos.filter(m => !/^(campana|sobre-nevera|ninguna)$/.test(m.tipo) && !m.y0).map(m => ({ x: m.x, w: m.w, h: 6, y: lay.alac0 - 7, z: B().R.alacena.fondo - 70, m: m.w })); }
    if (e.tipo === 'closet' && z.closet) { const lay = I().closetDe(e, p, z), G = B().R.grosor; return lay.cuerpos.flatMap(c => [c.x + G, c.x + c.w - G - 6].map((x, i) => ({ x, w: 6, y: lay.Z + G + 20, h: lay.alto - 2 * G - 40, z: lay.fondo - 60, m: lay.alto - 2 * G, luz: i ? 0 : c.w / 2 - G }))); }   // en los dos laterales, de arriba a abajo
    return [];
  }
  /* ─── despiece de todo el espacio, junto por color ─── */
  function partesDe(e) {
    const Q = I(), por = new Map(); let nMod = 0;
    const H = e.techo || Q.ALTOS.techo, base = Q.colorEsp(e), arriba = Q.color2Esp(e) || base;
    const add = (color, d) => { if (!por.has(color)) por.set(color, []); por.get(color).push(d); };
    const cu = { bajos: 0, altos: 0, torres: 0, cuerpos: 0, maleteros: 0, tv: 0, verts: 0, sueltos: 0, tipoP: '', islas: 0, colores: new Set(), rec: false, tabla: false, flotante: false };
    for (const p of Q.paredes(e)) {
      const z = Q.zonasDe(e, p.s);
      if (e.tipo === 'cocina' && (z.bajos || z.altos)) {
        const lay = Q.cocinaDe(e, p, z), col = (z.mod || {}).col || {};
        const sub = (color, x) => { cu.colores.add(color); add(color, B().despieceCocina({ ...lay, bajos: [], altos: [], rellenos: [], ...x }, H)); };
        for (const m of lay.bajos) { sub(col[m.key] || base, { bajos: [m] }); if (m.tipo !== '_nevera') { nMod++; if (/^torre/.test(m.tipo)) cu.torres++; else cu.bajos++; } }
        for (const m of lay.altos) if (m.tipo !== 'ninguna') { sub(col[m.key] || arriba, { altos: [m] }); nMod++; cu.altos++; }
        for (const r of lay.rellenos) sub(r.zona === 'alto' ? arriba : base, { rellenos: [r] });
      }
      if (z.closet) {
        const lay = Q.closetDe(e, p, z), tp = (z.cl || {}).tipoP, bvs = Q.bajosVentana(e, p, z);
        if (lay.cuerpos.length) { cu.colores.add(base); add(base, Q.despieceDe(lay, tp, 'abajo', bvs)); if (lay.maletero) { cu.colores.add(arriba); add(arriba, Q.despieceDe(lay, tp, 'arriba')); cu.maleteros += lay.cuerpos.length; } }
        nMod += lay.cuerpos.length * (lay.maletero ? 1.5 : 1) + bvs.length; cu.cuerpos += lay.cuerpos.length; cu.tipoP = tp || cu.tipoP;
      }
      if (e.tipo === 'tv' && z.mueble) {
        const lay = Q.tvDe(e, p, z); cu.colores.add(base); add(base, B().despieceTV(lay, 'abajo'));
        if (lay.verts.length || lay.tabla || lay.rec) { cu.colores.add(arriba); add(arriba, B().despieceTV(lay, 'arriba')); }
        nMod += lay.mods.length + lay.verts.length + (lay.rec ? 2 : 0) + (lay.tabla ? 0.5 : 0); cu.tv += lay.mods.length; cu.verts += lay.verts.length; cu.rec = cu.rec || !!lay.rec; cu.tabla = cu.tabla || !!lay.tabla; cu.flotante = cu.flotante || lay.flotante;
      }
      const ml = ledDe(e, p, z).reduce((a, l) => a + l.m, 0) / 1000;
      if (ml) add(base, { piezas: [], herrajes: [{ nombre: e.tipo === 'cocina' ? 'Cinta LED bajo las alacenas (m)' : 'Cinta LED en los laterales del closet (m)', cant: Math.round(ml * 100) / 100, unidad: 'm' }] });
      for (const m of z.sueltos || []) { const c = m.color || (/^(alto|maletero)$/.test(m.cat) ? arriba : base); cu.colores.add(c); add(c, B().moduloSuelto(m)); nMod++; cu.sueltos++; }
    }
    return { partes: [...por].map(([color, ds]) => ({ color, d: B().juntar(ds) })), nMod, cu };
  }

  /* ─── presupuesto de la cotización con las variantes elegidas ─── */
  const cfgDe = c => { const o = { ...P().CFG }, s = c.presu || {}; ['util', 'imprev', 'herr', 'descuento'].forEach(k => { if (s[k] != null && s[k] !== '') o[k] = +s[k]; }); if (s.acarreo === false) o.acarreo = false; return o; };
  function calcular(c, otra) {   // otra = { id, e }: mismo cálculo con otra variante en un espacio
    const dias = (c.presu || {}).dias || {}, info = {};
    const lista = (c.espacios || []).map(e => { const v = otra && otra.id === e.id ? otra.e : elegida(e).e, x = partesDe(v); info[e.id] = x; return { id: e.id, partes: x.partes, nMod: x.nMod, dias: dias[e.id] }; });
    return { ...P().cotizacion(lista, precios, cfgDe(c)), info };
  }
  const hayPrecios = () => Object.keys(precios).length > 0;

  /* ─── textos para el cliente ─── */
  function textoAuto(c, e, x) {
    const cu = x.cu, cols = [...cu.colores].filter(Boolean), pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
    const q = {}; x.partes.forEach(p => p.d.herrajes.forEach(h => { const k = h.nombre.replace(/\s*\(.*/, ''); q[k] = (q[k] || 0) + h.cant; }));
    const hay = re => Object.keys(q).some(k => re.test(k)), suma = re => Object.entries(q).filter(([k]) => re.test(k)).reduce((a, b) => a + b[1], 0);
    const forma = { l: ' en L', u: ' en U', paralela: ' paralela', isla: ' con isla' }[e.forma] || '';
    const que = e.tipo === 'cocina' ? 'cocina integral' + forma : e.tipo === 'closet' ? (cu.tipoP === 'walkin' ? 'walking closet' : 'closet') + (e.forma === 'recto' ? '' : forma) : e.tipo === 'tv' ? 'mueble de TV' + (cu.flotante ? ' flotante' : '') : e.nombre.toLowerCase();
    const v = [];
    if (cu.bajos || cu.altos) v.push([cu.bajos && pl(cu.bajos, 'mueble bajo', 'muebles bajos'), cu.altos && pl(cu.altos, 'alacena', 'alacenas') + ' hasta el techo', cu.torres && pl(cu.torres, 'torre', 'torres')].filter(Boolean).join(', '));
    if (cu.cuerpos) v.push(pl(cu.cuerpos, 'cuerpo', 'cuerpos') + (cu.maleteros ? ' con maletero superior' : '') + ({ corredizas: ', puertas corredizas', walkin: ', abierto, sin puertas' }[cu.tipoP] || ', puertas batientes'));
    if (cu.tv) v.push(pl(cu.tv, 'módulo', 'módulos') + ' en el mueble horizontal' + (cu.verts ? ` y ${pl(cu.verts, 'torre', 'torres')}` : ''));
    if (cu.tabla) v.push('Panel detrás del televisor'); if (cu.rec) v.push('Pared recubierta con listones');
    const cj = suma(/^Riel oculto/); if (cj) v.push(pl(cj, 'cajón', 'cajones') + ' con riel oculto de cierre lento');
    if (hay(/^Bisagra/)) v.push('Puertas con bisagras de cierre lento'); if (hay(/^Puerta de vidrio/)) v.push('Vitrinas de vidrio con marco de aluminio negro');
    if (hay(/^Cinta LED bajo/)) v.push('Luz LED cálida bajo las alacenas'); if (hay(/^Cinta LED en los laterales del closet/)) v.push('Luz LED cálida en los laterales del closet'); if (hay(/^Cinta LED en los 2/)) v.push('Luz LED cálida en nichos y vitrinas'); if (hay(/^Esquinero magic/)) v.push('Herraje mágico para aprovechar la esquina'); if (hay(/^Escurridor/)) v.push('Platero con escurridor'); if (hay(/^Canasta/)) v.push('Despensero con canasta extraíble');
    return { desc: `Fabricación e instalación de ${que} en melamina RH${cols.length ? ' color ' + cols.join(' y ') : ''}.`, vinetas: v.join('\n'), nota: e.tipo === 'cocina' ? 'No incluye mesón, salpicadero ni electrodomésticos.' : '' };
  }
  const textoDe = (c, e, x) => ({ ...textoAuto(c, e, x), ...(((c.presu || {}).textos || {})[e.id] || {}) });

  /* ─── escena para el 3D ─── */
  function escena(e) {
    const Q = I(), RB = B().R, G = RB.grosor, Z = RB.bajo.zocalo, H = e.techo || Q.ALTOS.techo, base = Q.colorEsp(e), arriba = Q.color2Esp(e) || base;
    const marcos = Q.paredes(e).map(p => {
      const z = Q.zonasDe(e, p.s), mods = [], extras = []; let correderas = null, meson = 920;
      if (e.tipo === 'cocina' && (z.bajos || z.altos)) {
        const lay = Q.cocinaDe(e, p, z), col = (z.mod || {}).col || {}; meson = lay.meson;
        for (const m of lay.bajos) {
          if (m.tipo === '_nevera') { for (const x of [m.x, m.x + m.w - G]) mods.push({ x, w: G, y: 0, h: H, f: 600, color: col[m.key] || base, solido: true, it: [] }); continue; }
          const torre = /^torre/.test(m.tipo), h = torre ? H - lay.Z : RB.bajo.alto;
          mods.push({ x: m.x, w: m.w, y: lay.Z, h, f: RB.bajo.fondo, color: col[m.key] || base, zoc: true, techo: torre, it: B().moduloCocina(m.tipo, 'bajo', m.w, h).it });
          if (!torre) extras.push({ x: m.x, w: m.w, y: lay.top0, h: lay.meson - lay.top0 + 10, d: 610, mat: 'meson' });
        }
        for (const m of lay.altos) { if (m.tipo === 'ninguna') continue; const h = m.h || lay.alac1 - lay.alac0, en = m.fijo === 'nevera' ? G + 1 : 0, w = m.w - 2 * en, d = B().moduloCocina(m.tipo, 'alto', w, h, { campana: lay.campana }); mods.push({ x: m.x + en, w, y: m.y0 || lay.alac0, h, f: d.f || RB.alacena.fondo, color: col[m.key] || arriba, piso: m.tipo !== 'campana', it: d.it }); }
        for (const r of lay.rellenos) if (r.zona !== 'alto' || z.altos) mods.push({ x: r.x, w: r.w, y: r.zona === 'alto' ? lay.alac0 : lay.Z, h: r.zona === 'alto' ? lay.alac1 - lay.alac0 : RB.bajo.alto, f: r.zona === 'alto' ? RB.alacena.fondo : RB.bajo.fondo, color: r.zona === 'alto' ? arriba : base, solido: true, it: [] });
      }
      if (z.closet) {
        const lay = Q.closetDe(e, p, z), tp = (z.cl || {}).tipoP, conP = tp !== 'corredizas' && tp !== 'walkin';
        const hojas = (n, w, h) => Array.from({ length: n }, (_, i) => ({ k: 'puerta', y: 0, h, x: i * w / n, w: w / n }));
        for (const c of lay.cuerpos) {
          const it = B().interior(c.dist, lay.alto - 2 * G, c.opt).map(d => ({ ...d, y: d.y + G, ...(d.k === 'cajon' ? { dentro: true } : {}) }));
          mods.push({ x: c.x, w: c.w, y: lay.Z, h: lay.alto, f: lay.fondo, color: base, zoc: true, it: it.concat(conP ? hojas(c.nd, c.w, lay.alto) : []) });
          if (lay.maletero) mods.push({ x: c.x, w: c.w, y: lay.top, h: lay.maletero, f: lay.fondo, color: arriba, it: tp === 'walkin' ? [] : hojas(c.nd, c.w, lay.maletero) });
        }
        if (tp === 'corredizas' && lay.cuerpos.length) { const a = lay.cuerpos[0].x, u = lay.cuerpos[lay.cuerpos.length - 1], W = u.x + u.w - a, k = B().corredizas(W, lay.alto); correderas = { x: a, w: W, y: lay.Z, h: lay.alto, n: k.n, hw: k.hw, z: lay.fondo, color: base }; }
        for (const v of Q.bajosVentana(e, p, z)) mods.push({ x: v.x, w: v.w, y: Z, h: v.h, f: lay.fondo, color: base, zoc: true, it: B().moduloBajoVentana(v.tipo, v.w, v.h, lay.fondo).it });
      }
      if (e.tipo === 'tv' && z.mueble) {
        const lay = Q.tvDe(e, p, z), y0 = lay.flotante ? lay.piso : Z; let zt = 0;
        for (const m of lay.mods) mods.push({ x: m.x, w: m.w, y: y0, h: lay.alto, f: lay.fondo, color: base, zoc: !lay.flotante, it: B().moduloTV(m.tipo, m.w, lay.alto, lay.fondo).it });
        for (const v of lay.verts) mods.push({ x: v.x, w: v.w, y: v.piso, h: v.h, f: v.f, color: arriba, zoc: v.apoyo === 'piso', it: B().moduloVertical(v.tipo, v.w, v.h, v.f, v.apoyo).it });
        if (lay.rec) { const r = lay.rec; if (r.fondo) extras.push({ x: r.x, w: r.w, y: r.y, h: r.h, d: 6, mat: 'oscuro' }); for (let k = 0; k < r.n; k++) extras.push({ x: r.x0 + k * (r.la + r.sep), w: r.la, y: r.y, h: r.h, z: 6, d: 15, color: arriba }); zt = 21; }
        if (lay.tabla) { extras.push({ ...lay.tabla, z: zt, d: 18, color: arriba }); zt += 18; }
        extras.push({ k: 'tv', ...lay.tv, z: zt + 6, d: 40, mat: 'negro', luz: true });
      }
      for (const m of z.sueltos || []) { const d = B().moduloSuelto(m), S = B().SUELTOS[m.cat], pisa = m.piso === Z && /^(bajo|torre|closet|vertical)$/.test(m.cat);
        mods.push({ x: m.x, w: m.w, y: m.piso, h: m.h, f: S.fijoF ? S.f : m.f || S.f, color: m.color || (/^(alto|maletero)$/.test(m.cat) ? arriba : base), zoc: pisa, it: d.it.map(i => (m.cat === 'closet' && i.k === 'cajon' ? { ...i, dentro: true } : i)) }); }
      ledDe(e, p, z).forEach(l => extras.push({ k: 'led', ...l, d: 12 }));
      return { ax: p.a.x, ay: p.a.y, dx: p.dx, dy: p.dy, nx: p.nx, ny: p.ny, l: p.s.l, isla: !!p.t.isla, mods, extras, correderas, bloques: e.bloques.filter(b => b.p === p.s.id).map(b => ({ t: b.t, d: b.d, w: b.w, piso: b.piso, alto: b.alto, my: meson })) };
    });
    return { techo: H, marcos };
  }

  /* ─── dibujo pequeño de una variante (cada uno con sus propias texturas) ─── */
  let nMini = 0;
  const aislar = (s, id) => s.replace(/<style>.*?<\/style>/g, '').replace(/<pattern id="/g, '<pattern id="' + id)
    .replace(/class="([^"]*?) (mad2|mad|mc(\d+))(?: ([^"]*))?"/g, (_, a, k, n, z) => `class="${a} ${z || ''}" style="fill:url(#${id}${k === 'mad' ? 'cz-madera' : k === 'mad2' ? 'cz-madera2' : 'cz-mc-' + n})"`);
  function mini(e, p) {
    const Q = I(), v = copia(e), id = 'm' + (++nMini) + '-'; v.cerrado = true;
    const guarda = { sel: Q.ui.sel, cuerpo: Q.ui.cuerpo, mod: Q.ui.mod, suelto: Q.ui.suelto, cotas: Q.ui.cotas }; Object.assign(Q.ui, { sel: null, cuerpo: null, mod: null, suelto: null, cotas: false });
    if (e.tipo === 'closet') { const z = copia(Q.zonasDe(v, p.s)); if ((z.cl || {}).tipoP !== 'corredizas') { z.cl = { ...(z.cl || {}), tipoP: 'walkin' }; v.paredes[p.s.id] = z; } }   // en la miniatura se ve cómo va por dentro
    let s; try { s = Q.svgFrente(v, p, Q.zonasDe(v, p.s)); } finally { Object.assign(Q.ui, guarda); }
    return aislar(s, id).replace('id="cz-svgf" class="cz-svg cz-fr"', 'class="pz-mini"');
  }

  /* ─── vista: variantes, 3D y presupuesto ─── */
  function vista(c) {
    const { esc, choquesEsp } = I(), es = c.espacios || [];
    const atras = `<div class="cz-ehead"><button class="cz-back" type="button" data-ir="q-${esc(c.id)}">← ${esc(c.cliente)}</button><p class="cz-sync"></p></div>`;
    if (!es.length || es.some(e => !e.medido || choquesEsp(e).length)) return `${atras}<div class="empty">Primero termina de medir todos los espacios.</div>`;
    if (ui.lista === c.id) return `<div class="pz">${atras}<div class="pz-fin" role="status"><b>¡Listo, ${esc(String(c.cliente).split(' ')[0])}!</b><p>Tu diseño quedó guardado. Más tarde te enviamos el presupuesto.</p>
      <div class="pz-acc">${es.map(e => `<button class="btn btn-ghost btn-sm" type="button" data-p3d="${esc(e.id)}">${esc(e.nombre)} en 3D</button>`).join('')}</div></div>
      <p class="muted pz-est" id="pz-est" role="status">${esc(ui.msg || '')}</p><button class="btn" type="button" data-ir="cotizar">Volver a las cotizaciones</button><div class="pz-links"><button class="cz-link" type="button" data-pseguir>Seguir cambiando el diseño</button><button class="cz-link" type="button" data-ir="c-${esc(c.id)}">${ctx.hay('proyectos') ? 'Abrir en Proyectos' : 'Abrir presupuesto'} (con costos)</button></div></div>`;
    /* esta pantalla la ve el cliente en la visita: aquí nunca van precios, costos ni despiece (están en Proyectos) */
    return `<div class="pz">${atras}
      ${es.map(e => vEsp(c, e)).join('')}
      <button class="btn" type="button" id="pz-fin" ${ui.trabajando ? 'disabled' : ''}>Cotización finalizada</button>
      <p class="muted pz-est" id="pz-est" role="status">Guarda el diseño. El presupuesto se envía más tarde.</p></div>`;
  }
  function vEsp(c, e) {
    const { esc, paredes, zonasDe } = I(), vs = variantes(e), sel = elegida(e).k, P1 = paredes(e);
    const conMuebles = P1.filter(p => { const z = zonasDe(e, p.s); return z.bajos || z.altos || z.closet || z.mueble || (z.sueltos || []).length; }), p = (conMuebles.length ? conMuebles : P1).slice().sort((a, b) => b.s.l - a.s.l)[0];
    return `<section class="pz-esp"><div class="h-sec"><h2>${esc(e.nombre)}</h2><span>${vs.length > 1 ? 'escoge una propuesta' : 'una propuesta'}</span></div>
      <div class="pz-vars" role="radiogroup" aria-label="Propuestas de ${esc(e.nombre)}">${vs.map(v => `<button type="button" role="radio" aria-checked="${v.k === sel}" class="pz-var ${v.k === sel ? 'on' : ''}" data-pvar="${v.k}" data-pe="${esc(e.id)}"><span class="pz-dib">${mini(v.e, p)}</span><span class="pz-vn"><b>${v.k}</b> ${esc(v.n)}</span></button>`).join('')}</div>
      <div class="pz-acc"><button class="btn btn-dark btn-sm" type="button" data-p3d="${esc(e.id)}">Ver la ${sel} en 3D</button>${sel !== 'A' ? `<button class="btn btn-ghost btn-sm" type="button" data-pusar="${esc(e.id)}">Cambiar la ${sel} a mano</button>` : ''}${/^(cocina|closet)$/.test(e.tipo) ? `<label class="cz-sw pz-led"><input type="checkbox" data-pled="${esc(e.id)}" ${e.led === false ? '' : 'checked'}><span>${e.tipo === 'cocina' ? 'Luz bajo las alacenas' : 'Luz en los laterales'}</span></label>` : ''}</div></section>`;
  }
  const unidades = l => (l.cant === 1 || /^(m|m²|und)$/.test(l.unidad) ? l.unidad : l.unidad === 'par' ? 'pares' : l.unidad.replace(/^(\S+)/, '$1s'));
  function vPresu(c, r, ok) {
    const { esc, fmt } = I(), cop = P().cop, cfg = cfgDe(c), s = c.presu || {}, es = c.espacios;
    const num = (k, t, v, u) => `<label>${t}<span class="cz-numl"><input class="cz-num" data-pcfg="${k}" inputmode="decimal" value="${v}"><span>${u}</span></span></label>`;
    const nombreE = id => es.find(e => e.id === id).nombre;
    const cant = n => String(Math.round(n * 100) / 100).replace('.', ',');
    return `${!ok ? `<div class="pz-aviso"><b>Falta la lista de precios.</b> Cárgala una vez desde Costos.xlsx y los totales salen solos.<button class="btn btn-sm" type="button" data-ir="cotizar-precios">Cargar precios</button></div>` : ''}<section class="pz-presu"><div class="h-sec"><h2>Presupuesto</h2><button class="cz-link" type="button" data-ir="cotizar-precios">Lista de precios</button></div>
      ${ok && r.faltan.length ? `<div class="pz-aviso warn"><b>Sin precio:</b> ${r.faltan.map(esc).join(', ')}. Cuentan en $0 hasta que los escribas en la lista de precios.</div>` : ''}
      ${r.porEsp.map(({ id, r: x }) => {
        const e = es.find(q => q.id === id), t = textoDe(c, e, r.info[id]), ab = ui.detalle[id], tx = ui.textos[id];
        return `<div class="pz-fila"><div class="pz-fh"><b>${esc(e.nombre)}</b><span class="pz-tot">${ok ? cop(x.final) : '—'}</span></div>
          <p class="muted">${cant(x.laminas)} láminas · ${fmt(Math.round(r.info[id].nMod))} módulos${x.led ? ` · ${cant(x.led)} m de LED` : ''} · costo ${ok ? cop(x.sub) : '—'}</p>
          <div class="cz-grid2"><label>Días de carpintero<span class="cz-numl"><input class="cz-num" data-pdia="carpintero" data-pe="${esc(id)}" inputmode="decimal" value="${String(x.dias.carpintero).replace('.', ',')}"><span>días</span></span></label>
            <label>Días de ayudante<span class="cz-numl"><input class="cz-num" data-pdia="ayudante" data-pe="${esc(id)}" inputmode="decimal" value="${String(x.dias.ayudante).replace('.', ',')}"><span>días</span></span></label></div>
          <div class="pz-links"><button type="button" class="cz-link" data-pdet="${esc(id)}">${ab ? 'Ocultar costos' : 'Ver costos'}</button><button type="button" class="cz-link" data-ptex="${esc(id)}">${tx ? 'Ocultar textos' : 'Textos del PDF'}</button></div>
          ${ab ? `<div class="cz-desp"><table><thead><tr><th>Partida</th><th>Subtotal</th></tr></thead><tbody>${P().CATS.map(([k, n]) => { const L = x.lineas.filter(l => l.cat === k); return L.length ? `<tr class="pz-cat"><td>${n}</td><td>${cop(L.reduce((a, l) => a + l.sub, 0))}</td></tr>` + L.map(l => `<tr class="${l.precio == null ? 'pz-falta' : ''}"><td>${esc(l.nombre)}<small>${cant(l.cant)} ${unidades(l)} × ${l.precio == null ? 'sin precio' : cop(l.precio)}</small></td><td>${cop(l.sub)}</td></tr>`).join('') : ''; }).join('')}
            <tr class="pz-cat"><td>Costo</td><td>${cop(x.sub)}</td></tr><tr><td>Imprevistos ${cfg.imprev} %</td><td>${cop(x.imp)}</td></tr><tr><td>Herramientas ${cfg.herr} %</td><td>${cop(x.her)}</td></tr><tr><td>Ganancia ${cfg.util} % del precio</td><td>${cop(x.total - x.sub - x.imp - x.her)}</td></tr></tbody></table></div>` : ''}
          ${tx ? `<div class="pz-tex"><label>Descripción<textarea rows="2" maxlength="400" data-ptx="desc" data-pe="${esc(id)}">${esc(t.desc)}</textarea></label><label>Qué lleva (una línea por punto)<textarea rows="5" maxlength="900" data-ptx="vinetas" data-pe="${esc(id)}">${esc(t.vinetas)}</textarea></label><label>Nota<textarea rows="2" maxlength="300" data-ptx="nota" data-pe="${esc(id)}">${esc(t.nota)}</textarea></label><button type="button" class="cz-link" data-ptauto="${esc(id)}">Volver al texto automático</button></div>` : ''}</div>`; }).join('')}
      <div class="pz-cfg"><div class="cz-grid2">${num('util', 'Ganancia', cfg.util, '%')}${num('imprev', 'Imprevistos', cfg.imprev, '%')}${num('herr', 'Herramientas', cfg.herr, '%')}${num('descuento', 'Descuento al cliente', cfg.descuento, '%')}</div>
        <label class="cz-sw"><input type="checkbox" data-pacarreo ${s.acarreo === false ? '' : 'checked'}><span>Cobrar acarreo</span></label></div>
      <div class="pz-total"><span>Total${cfg.descuento ? ` <s>${cop(r.precio)}</s>` : ''}</span><b>${ok ? cop(r.final) : '—'}</b><small>Anticipo ${cfg.anticipo} %: ${ok ? cop(r.anticipo) : '—'} · válida ${cfg.validez} días</small></div></section>`;
  }

  /* ─── lista de precios ─── */
  function vistaPrecios() {
    const { esc } = I(), E = emp();
    const c = (k, t, area) => `<label>${t}${area ? `<textarea rows="${area}" maxlength="900" data-pemp="${k}">${esc(E[k])}</textarea>` : `<input data-pemp="${k}" maxlength="120" value="${esc(E[k])}">`}</label>`;
    return `<div class="pz"><div class="cz-ehead"><button class="cz-back" type="button" id="pz-volver">← Volver</button></div>
      <div class="pz-aviso"><b>Costos.xlsx</b> Se leen los precios de la hoja "Base de datos precios". El archivo no se guarda ni sale de este equipo: solo quedan los precios, que ven únicamente los jefes.
        <label class="btn btn-sm pz-file">Cargar desde Excel<input type="file" id="pz-xlsx" accept=".xlsx"></label></div>
      ${permiso ? '' : '<div class="pz-aviso warn">Los precios quedaron en este equipo. Para compartirlos falta publicar las reglas nuevas de Firebase.</div>'}
      <form id="pz-fprecios">${P().CATS.map(([k, n]) => `<h3 class="cz-h3">${n}</h3><div class="pz-precios">${P().PARTIDAS.filter(p => p[2] === k).map(p => `<label class="${precios[p[0]] == null ? 'pz-falta' : ''}"><span>${esc(p[1].trim())} <small>por ${p[3]}</small></span><input class="cz-num" inputmode="numeric" data-pprecio="${p[0]}" value="${precios[p[0]] == null ? '' : precios[p[0]].toLocaleString('es-CO')}" placeholder="sin precio" aria-label="${esc(p[1])}"></label>`).join('')}</div>`).join('')}
        <h3 class="cz-h3">Datos de la empresa para el PDF</h3><div class="pz-emp">${c('direccion', 'Dirección')}${c('telefono', 'Teléfono')}${c('email', 'Correo')}${c('web', 'Página web')}${c('observaciones', 'Observaciones (una línea por punto)', 5)}${c('nota', 'Nota de las imágenes', 3)}${c('lema', 'Frase final')}</div>
        <button class="btn" type="submit">Guardar precios</button></form></div>`;
  }
  const aNum = t => { const s = String(t).trim().replace(/[$\s]/g, ''); if (!s) return null; const n = Number(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.')); return n >= 0 && isFinite(n) ? n : NaN; };

  /* ─── visor 3D ─── */
  let visor = null;
  async function abrir3D(c, e, suelta) {   // suelta = lo que se está dibujando, sin mirar la propuesta elegida
    const { esc } = I(), v = suelta ? { k: '', e } : elegida(e), d = document.createElement('div');
    cerrar3D();
    d.className = 'c3'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', '3D de ' + e.nombre);
    const n = I().paredes(v.e).length;
    d.innerHTML = `<div class="c3-top"><b>${esc(e.nombre)}${v.k ? ` · propuesta ${v.k}` : ''}</b><button type="button" class="c3-x" data-c3="x" aria-label="Cerrar 3D">✕</button></div><div class="c3-lz"><p class="c3-msg" role="status">Armando el 3D…</p></div>
      <div class="c3-bar"><button type="button" data-c3="abrir" aria-pressed="false">Abrir puertas</button><button type="button" data-c3="luces" aria-pressed="true">Luces</button><button type="button" data-c3="noche" aria-pressed="false">Noche</button><button type="button" data-c3="medidas" aria-pressed="false">Medidas</button>${Array.from({ length: n }, (_, i) => `<button type="button" data-c3f="${i}">P${i + 1}</button>`).join('')}<button type="button" data-c3="foto">Guardar foto</button></div>
      <p class="c3-hint">Toca una puerta o un cajón para abrirlo. Arrastra para girar, dos dedos para acercar.</p>`;
    document.body.appendChild(d); document.body.classList.add('c3-on');
    const volver = document.activeElement, bt = k => d.querySelector(`[data-c3="${k}"]`), marca = (k, si) => bt(k).setAttribute('aria-pressed', String(si));
    const tecla = ev => { if (ev.key === 'Escape') cerrar3D(); };
    visor = { d, ctl: null, tecla, volver, sal: () => { if (visor) cerrar3D(); } }; const yo = visor;
    document.addEventListener('keydown', tecla); window.addEventListener('hashchange', visor.sal);
    const et = () => { const a = yo.ctl.algunoAbierto(); bt('abrir').textContent = a ? 'Cerrar puertas' : 'Abrir puertas'; marca('abrir', a); };
    d.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return; if (b.dataset.c3 === 'x') { cerrar3D(); return; }
      const t = yo.ctl; if (!t) return; const est = t.estado();
      if (b.dataset.c3f) t.frente(+b.dataset.c3f);
      else if (b.dataset.c3 === 'abrir') { t.abrir(!t.algunoAbierto()); et(); }
      else if (b.dataset.c3 === 'luces') { t.luces(!est.luces); marca('luces', !est.luces); }
      else if (b.dataset.c3 === 'noche') { t.noche(!est.noche); marca('noche', !est.noche); b.textContent = est.noche ? 'Noche' : 'Día'; }
      else if (b.dataset.c3 === 'medidas') { t.medidas(!est.medidas); marca('medidas', !est.medidas); }
      else if (b.dataset.c3 === 'foto') { const a = document.createElement('a'); a.href = t.foto(); a.download = `${c.cliente} - ${e.nombre} 3D.jpg`; a.click(); }
    });
    bt('x').focus();
    try { const ctl = await CHTres.montar(d.querySelector('.c3-lz'), escena(v.e), { alTocar: () => et() }); if (visor !== yo) { ctl.cerrar(); return; } yo.ctl = ctl; }
    catch (x) { console.warn('3D', x.message); const m = d.querySelector('.c3-lz'); m.innerHTML = '<p class="c3-msg" role="alert">No se pudo abrir el 3D en este equipo. Prueba en otro navegador.</p>'; }
  }
  function cerrar3D() {
    if (!visor) return; const v = visor; visor = null; if (v.ctl) v.ctl.cerrar(); v.d.remove(); document.body.classList.remove('c3-on');
    document.removeEventListener('keydown', v.tecla); window.removeEventListener('hashchange', v.sal); if (v.volver && v.volver.isConnected) v.volver.focus();
  }

  /* ─── PDF ─── */
  async function hacerPdf(c) {
    if (ui.trabajando) return false; if (!hayPrecios()) return false;
    ui.trabajando = true; let ok = true;
    const est = t => { const x = $('pz-est'); if (x) x.textContent = t; }, b = $('pz-pdf'); if (b) b.disabled = true;
    let msg = '';
    try {
      const r = calcular(c), cfg = cfgDe(c), items = []; let sin3D = false;
      for (const e of c.espacios) {
        const v = elegida(e), x = r.porEsp.find(q => q.id === e.id).r, imgs = [], sc = escena(v.e), luz = r.info[e.id].partes.some(p => p.d.herrajes.some(h => /^Cinta LED/.test(h.nombre)));
        est(`Haciendo los renders de ${e.nombre}…`);
        try {
          imgs.push({ ...(await CHTres.foto(sc, { w: 1800, h: 920 })), pie: 'Vista general' });
          imgs.push({ ...(await CHTres.foto(sc, { abierto: true, noche: luz, w: 1300, h: 800 })), pie: luz ? 'Por dentro, con las luces encendidas' : 'Por dentro' });
        } catch (err) { console.warn('render', err.message); sin3D = true; }
        items.push({ nombre: e.nombre, ...textoDe(c, e, r.info[e.id]), precio: x.precio, final: x.final, imgs, planos: CHPdf.planos(sc), colores: [...r.info[e.id].cu.colores].filter(Boolean) });
      }
      est('Armando el PDF…');
      const blob = await CHPdf.generar({ cliente: c.cliente, ubicacion: c.ubicacion, telefono: c.telefono, items, precio: r.precio, total: r.final, anticipo: r.anticipo, cfg, empresa: emp(), ver: CHCompartir.link(c) });
      const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = `Cotizacion ${c.cliente}`.normalize('NFD').replace(/[^\x20-\x7e]/g, '').replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      msg = 'PDF descargado.' + (sin3D ? ' Este equipo no pudo hacer los renders: lleva solo el dibujo.' : '');
    } catch (e) { console.error('PDF', e); ok = false; msg = 'No se pudo generar el PDF. Intenta otra vez desde Proyectos.'; }
    ui.trabajando = false; est(msg); const b2 = $('pz-pdf'); if (b2) b2.disabled = false; ctx.toast(msg); return ok;
  }
  /* «Cotización finalizada»: queda en Proyectos como «cotización creada» (con costos, despiece y planos, solo jefes) y baja el PDF.
     Volver a finalizar actualiza la misma. No muestra ningún valor: el cliente puede estar viendo la pantalla. */
  const conTiempo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('sin respuesta')), ms))]);
  async function finalizar(c) {
    if (ui.trabajando) return;
    if (c.estado !== 'aceptada') c.estado = 'pendiente';
    c.finalizada = Date.now(); I().guardar(c);
    ui.lista = c.id; ui.msg = ''; I().render(); window.scrollTo(0, 0);
    try { await conTiempo(CHCompartir.crear(c), 8000); } catch (e) { console.warn('link 3D', e.code || e.message); }   // sin internet se crea después, desde Proyectos
    if (hayPrecios()) await hacerPdf(c);
    else { ui.msg = `Quedó en ${ctx.hay('proyectos') ? 'Proyectos' : 'Cotizaciones'}. El PDF se descarga desde allá.`; const x = $('pz-est'); if (x) x.textContent = ui.msg; }
  }

  /* ─── eventos (solo dentro de .pz) ─── */
  const cambiar = fn => { const c = I().cotAbierta(); if (!c) return; c.presu = { ...(c.presu || {}) }; fn(c, c.presu); I().guardar(c); };
  function clic(ev) {
    const b = ev.target.closest && ev.target.closest('.pz button'); if (!b || b.disabled) return;
    const d = b.dataset, c = I().cotAbierta(), e = c && (c.espacios || []).find(x => x.id === (d.pe || d.p3d || d.pusar || d.pdet || d.ptex || d.ptauto));
    if (b.id === 'pz-volver') { history.length > 1 ? history.back() : (location.hash = 'cotizar'); return; }
    if (b.id === 'pz-pdf') { hacerPdf(c); return; }
    if (b.id === 'pz-fin') { finalizar(c); return; }
    if (d.pseguir !== undefined) { ui.lista = null; I().render(); return; }
    if (!e) return;
    if (d.pvar) { cambiar(() => { e.var = d.pvar; }); I().render(); const n = I().root().querySelector(`[data-pvar="${d.pvar}"][data-pe="${e.id}"]`); if (n) n.focus({ preventScroll: true }); }
    else if (d.p3d) abrir3D(c, e);
    else if (d.pusar) { const v = elegida(e); cambiar(() => { e.paredes = copia(v.e.paredes); e.var = 'A'; }); I().ui.paso[e.id] = 'frente'; I().ui.pared[e.id] = null; ui.lista = null; location.hash = `q-${c.id}/${e.id}`; }
    else if (d.pdet) { ui.detalle[e.id] = !ui.detalle[e.id]; I().render(); }
    else if (d.ptex) { ui.textos[e.id] = !ui.textos[e.id]; I().render(); }
    else if (d.ptauto) { cambiar((k, s) => { s.textos = { ...(s.textos || {}) }; delete s.textos[e.id]; }); I().render(); }
  }
  async function cambio(ev) {
    const t = ev.target; if (!t.closest || !t.closest('.pz')) return;
    const d = t.dataset;
    if (t.id === 'pz-xlsx') {
      const f = t.files[0]; if (!f) return;
      try { const r = P().desdeExcel(await CHXlsxLeer.leer(await f.arrayBuffer())); precios = { ...precios, ...r.precios }; const si = await guardarPrecios(); I().render(); ctx.toast(`${r.encontrados.length} precios cargados${si ? '' : ' en este equipo'}`); }
      catch (e) { ctx.toast(e.message || 'No se pudo leer el Excel'); t.value = ''; }
      return;
    }
    if (d.pcfg) { const v = I().num(t.value); if (!(v >= 0 && v <= 90)) { ctx.toast('Escribe un porcentaje entre 0 y 90'); I().render(); return; } cambiar((c, s) => { s[d.pcfg] = v; }); I().render(); }
    else if (d.pled) { cambiar(c => { c.espacios.find(e => e.id === d.pled).led = t.checked; }); I().render(); }
    else if (d.pacarreo !== undefined) { cambiar((c, s) => { s.acarreo = t.checked; }); I().render(); }
    else if (d.pdia) { const v = t.value.trim() ? aNum(t.value) : null; if (Number.isNaN(v) || v > 365) { ctx.toast('Días no válidos'); I().render(); return; } cambiar((c, s) => { s.dias = { ...(s.dias || {}) }; s.dias[d.pe] = { ...(s.dias[d.pe] || {}), [d.pdia]: v }; }); I().render(); }
    else if (d.ptx) cambiar((c, s) => { s.textos = { ...(s.textos || {}) }; s.textos[d.pe] = { ...(s.textos[d.pe] || {}), [d.ptx]: t.value }; });
  }
  async function enviar(ev) {
    if (ev.target.id !== 'pz-fprecios') return; ev.preventDefault();
    const f = ev.target, nuevo = {}; let mal = null;
    f.querySelectorAll('[data-pprecio]').forEach(i => { const v = aNum(i.value); if (Number.isNaN(v)) mal = mal || i; else if (v != null) nuevo[i.dataset.pprecio] = v; });
    if (mal) { ctx.toast('Revisa el precio: solo números'); mal.focus(); return; }
    precios = nuevo; empresa = {}; f.querySelectorAll('[data-pemp]').forEach(i => { empresa[i.dataset.pemp] = i.value.trim(); });
    if (document.activeElement) document.activeElement.blur();
    const si = await guardarPrecios(); I().render(); ctx.toast(si ? 'Precios guardados' : 'Precios guardados en este equipo');
  }
  window.addEventListener('hashchange', () => { ui.lista = null; });
  document.addEventListener('click', clic); document.addEventListener('change', cambio); document.addEventListener('submit', enviar);

  /* frente con todas las medidas, para el taller */
  function plano(e, p) {
    const Q = I(), v = copia(e), id = 'pl' + (++nMini) + '-'; v.cerrado = false;
    const g = { ...Q.ui }; Object.assign(Q.ui, { sel: null, cuerpo: null, mod: null, suelto: null, cotas: true });
    let s; try { s = Q.svgFrente(v, p, Q.zonasDe(v, p.s)); } finally { ['sel', 'cuerpo', 'mod', 'suelto', 'cotas'].forEach(k => { Q.ui[k] = g[k]; }); }
    return aislar(s, id).replace('id="cz-svgf" ', '');
  }
  window.CHPropuestas = { iniciar, vista, vPresu, plano, empresa: emp, hacerPdf, hayPrecios, trabajando: () => ui.trabajando, vistaPrecios, abrir3D, variantes, partesDe, calcular, escena, elegida, textoAuto, mini, visor: () => visor && visor.ctl };
})();
