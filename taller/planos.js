/* Planos de taller, módulo por módulo (Cachas Taller). Reemplazan las láminas que se acotaban en LayOut: de cada mueble sale una hoja con
   el frente por dentro, puertas y frentes, corte lateral, 3D, sus piezas con medida y cantos, y sus herrajes. Todo sale de la misma cotización.
   No llevan precios: los ve todo el equipo dentro del proyecto (taller/planos/{código} = { datos, at, por }).
   API: CHPlanos.datos(c) → objeto para guardar · lista(d) y hoja(d, i) → html · pdf(d) → Blob · escena(h) → 3D de un módulo
   Los dibujos se arman una sola vez como trazos en milímetros (y hacia arriba) y se pintan en SVG (pantalla) o en jsPDF. */
(function () {
  const G = 15, FONDO = 6, BORDE = 15, esc = s => CH.esc(s == null ? '' : s), fmt = n => Math.round(n).toLocaleString('es-CO');
  const r1 = n => Math.round(n * 10) / 10;
  const NOM_IT = { horno: 'horno', micro: 'microondas', canasta: 'canasta extraíble', basura: 'basurero', magic: 'magic corner', escurridor: 'escurridor', pantalon: 'pantalonero', campanaEmp: 'campana', oculto: 'esquina' };

  /* ─── datos ─── */
  const limpiarIt = it => it.map(i => { const o = { k: i.k, y: r1(i.y || 0) }; ['h', 'x', 'w'].forEach(q => { if (i[q] != null) o[q] = r1(i[q]); }); if (i.dentro) o.dentro = 1; if (i.abatible) o.abatible = 1; return o; });
  const piezas = d => d.piezas.map(p => [p.nombre, p.cant, p.largo, p.ancho, p.grosor, p.cantos, p.detalle || '']);
  const herrajes = d => d.herrajes.map(h => [h.nombre, Math.round(h.cant * 100) / 100, h.unidad]);
  function datos(c) {
    const I = window.CHCotizar.int, Q = window.CHPropuestas, R = window.CHBiblio.R;
    return { v: 1, cliente: String(c.cliente || ''), lugar: String(c.ubicacion || ''), fecha: Date.now(), espacios: (c.espacios || []).map(e0 => {
      const e = Q.elegida(e0).e, sc = Q.escena(e), hojas = [], otras = [], paredes = [];
      I.paredes(e).forEach((p, i) => {
        const mc = sc.marcos[i], cods = {};
        for (const x of I.partesPared(e, p)) {
          const k = x.k || (x.grupo === 'sueltos' ? 's' + x.cod.slice(1) : ''), m = k && mc.mods.find(q => q.k === k);
          if (!m) { otras.push({ p: p.n, n: x.nombre, co: x.color, pz: piezas(x.d), hj: herrajes(x.d) }); continue; }
          cods[k] = x.cod;
          const notas = [], alto = x.grupo === 'alacenas' || (m.y > 300 && !m.zoc);
          notas.push(m.zoc ? `Va sobre zócalo de ${fmt(m.y)} mm.` : m.y > 0 ? `Se instala a ${fmt(m.y)} mm del piso.` : 'Va directo al piso.');
          if (m.it.some(q => q.k === 'led') || (x.grupo === 'cuerpos' && e.led !== false)) notas.push(`Luz: ranura de ${R.led.ranura[0]} × ${R.led.ranura[1]} mm en la cara interna de los dos laterales, de arriba a abajo. El cable va por una ranura detrás del fondo.`);
          else if (x.grupo === 'alacenas' && e.led !== false && !/campana|nevera/i.test(x.nombre) && m.y < 1700) notas.push(`Luz: ranura de ${R.led.ranura[0]} × ${R.led.ranura[1]} mm por debajo del piso, a la mitad del fondo (${fmt(m.f / 2)} mm). El cable va por una ranura detrás del fondo.`);
          if (x.d.piezas.some(q => q.nombre === 'Fondo')) notas.push(`Fondo de ${FONDO} mm en ranura de 8 mm, a ${BORDE} mm del borde de atrás.`);
          hojas.push({ p: p.n, c: x.cod, n: x.nombre, co: x.color, w: r1(m.w), h: r1(m.h), f: r1(m.f), y: r1(m.y), am: x.d.piezas.some(q => q.nombre === 'Amarre') ? 1 : 0, sp: m.piso === false ? 1 : 0, sf: x.d.piezas.some(q => q.nombre === 'Fondo') ? 0 : 1, zo: m.zoc ? 1 : 0, it: limpiarIt(m.it), pz: piezas(x.d), hj: herrajes(x.d), no: notas });
        }
        if (mc.mods.length) paredes.push({ n: p.n, l: p.s.l, mods: mc.mods.map(m => ({ x: r1(m.x), w: r1(m.w), y: r1(m.y), h: r1(m.h), f: m.f, s: m.solido ? 1 : 0, c: cods[m.k] || '', it: limpiarIt(m.it.filter(q => /^(puerta|vidrio|cajon)$/.test(q.k))) })), meson: (mc.extras.find(x => x.mat === 'meson') || {}).y ? mc.extras.filter(x => x.mat === 'meson').map(x => ({ x: x.x, w: x.w, y: x.y, h: x.h, mat: 'meson' })) : [], tv: mc.extras.filter(x => x.k === 'tv' || (x.color && x.h > 300 && x.w > 300)).map(x => ({ k: x.k, x: x.x, y: x.y, w: x.w, h: x.h, color: x.color })), bl: mc.bloques.map(b => ({ t: b.t, d: b.d, w: b.w, piso: b.piso, alto: b.alto })) });
      });
      return { n: String(e.nombre), H: sc.techo, paredes, hojas, otras, nota: String(e.notas || '').slice(0, 1000) };
    }) };
  }
  const todas = d => d.espacios.flatMap((e, ei) => e.hojas.map(h => ({ ...h, e: e.n, ei })));

  /* ─── trazos ─── x a la derecha, y hacia arriba, en mm; u = alto de la letra en mm del dibujo */
  function lienzo(u) {
    const P = []; const o = { P, u,
      r: (x, y, w, h, c = 'caja') => P.push(['r', x, y, w, h, c]), l: (a, b, d, e, c = 'fino') => P.push(['l', a, b, d, e, c]),
      t: (x, y, t, k = {}) => P.push(['t', x, y, String(t), k]) };
    const barra = (x, y) => o.l(x - u * 0.35, y - u * 0.35, x + u * 0.35, y + u * 0.35, 'cota');
    /* cadenas de cotas: ps = puntos, a = a qué altura (o a qué lado) va la línea */
    o.cotaX = (ps, y, desde, sup) => { let alt = 0; o.l(ps[0], y, ps[ps.length - 1], y, 'cota'); ps.forEach(x => { barra(x, y); o.l(x, desde, x, y + (sup ? 1 : -1) * u * 0.4, 'guia'); });
      for (let i = 1; i < ps.length; i++) { const w = ps[i] - ps[i - 1], t = fmt(w), est = w < u * (t.length * 0.62 + 0.4); alt = est ? 1 - alt : 0; o.t((ps[i] + ps[i - 1]) / 2, y + (alt ? -u * 0.85 : u * 0.7), t, { s: est ? 0.78 : 1, k: 'cota' }); } };
    o.cotaY = (ps, x, desde, der) => { let alt = 0; o.l(x, ps[0], x, ps[ps.length - 1], 'cota'); ps.forEach(y => { barra(x, y); o.l(desde, y, x + (der ? 1 : -1) * u * 0.4, y, 'guia'); });
      for (let i = 1; i < ps.length; i++) { const h = ps[i] - ps[i - 1], t = fmt(h), est = h < u * (t.length * 0.62 + 0.4); alt = est ? 1 - alt : 0; o.t(x + (alt ? u * 0.85 : -u * 0.7), (ps[i] + ps[i - 1]) / 2, t, { s: est ? 0.78 : 1, k: 'cota', giro: 1 }); } };
    return o;
  }
  const cerca = (l, tol = 3) => { const s = [...l].sort((a, b) => a - b), o = []; s.forEach(v => { if (!o.length || v - o[o.length - 1] > tol) o.push(v); }); return o; };

  /* frente por dentro, sin puertas */
  function vFrente(m, u) {
    const L = lienzo(u), W = m.w, H = m.h, wi = W - 2 * G, y0 = m.sp ? 0 : G;
    L.r(0, m.sp ? 0 : G, G, H - G - (m.sp ? 0 : G) + (m.am ? G : 0), 'tabla'); L.r(W - G, m.sp ? 0 : G, G, H - G - (m.sp ? 0 : G) + (m.am ? G : 0), 'tabla');
    if (!m.sp) L.r(0, 0, W, G, 'tabla');
    if (m.am) L.r(G, H - G, wi, G, 'tabla'); else L.r(0, H - G, W, G, 'tabla');
    const cortes = [y0, H - G], etiq = [];
    for (const i of m.it) {
      if (/^(ent|entrepano|entfijo)$/.test(i.k)) { L.r(G, i.y, wi, G, 'tabla'); cortes.push(i.y, i.y + G); etiq.push(i.y); }
      else if (i.k === 'cajon') { L.r(i.dentro ? G + 2 : 2, i.y + 1.5, (i.dentro ? wi : W) - 4, i.h - 3, 'frente'); cortes.push(Math.max(y0, i.y), Math.min(H - G, i.y + i.h)); L.t(W / 2, i.y + i.h / 2, 'cajón', { s: 0.85, k: 'gris' }); }
      else if (i.k === 'tubo') { L.r(G + 12, i.y - 12, wi - 24, 24, 'metal'); cortes.push(i.y); }
      else if (i.k === 'zapato') L.r(G, i.y, wi, G, 'tabla');
      else if (i.k === 'led') { L.r(G, i.y + 10, 8, i.h - 20, 'luz'); L.r(W - G - 8, i.y + 10, 8, i.h - 20, 'luz'); }
      else if (i.k === 'escurridor') { L.l(G, i.y, W - G, i.y, 'metal'); cortes.push(i.y); }
      else if (i.k === 'pasacables') L.t(W / 2, i.y, 'pasacables', { s: 0.8, k: 'gris' });
      else if (NOM_IT[i.k] && i.h) { const x = /^(oculto|magic)$/.test(i.k) ? i.x : i.k === 'campanaEmp' ? (W - i.w) / 2 : G + 8, w = /^(oculto|magic)$/.test(i.k) ? Math.min(i.w, W - G - i.x) : i.k === 'campanaEmp' ? i.w : wi - 16; L.r(x, Math.max(y0, i.y) + 6, w, Math.min(i.h, H - G - Math.max(y0, i.y)) - 12, 'equipo'); L.t(x + w / 2, i.y + i.h * (i.k === 'magic' ? 0.4 : 0.6), NOM_IT[i.k], { s: 0.85, k: 'gris' }); if (/horno|micro/.test(i.k)) cortes.push(i.y, i.y + i.h); }
    }
    L.cotaX([0, G, W - G, W], -u * 1.6, 0); L.cotaX([0, W], -u * 3.8, -u * 1.6);
    L.cotaY([0, H], -u * 1.8, 0); L.cotaY(cerca([0, H, ...cortes]), W + u * 1.8, W, true);
    etiq.forEach(y => L.t(W * 0.5, y + G + u * 0.65, 'a ' + fmt(y), { s: 0.8, k: 'cota' }));   // para marcar los laterales: del borde de abajo al entrepaño
    return { t: 'Frente por dentro', L, x: -u * 3, y: -u * 5, w: W + u * 6.2, h: H + u * 5.8, mw: W, mh: H, ex: 6.2, ey: 5.8 };
  }
  /* puertas y frentes de cajón, con su medida real */
  function vPuertas(m, u) {
    const fr = m.it.filter(i => /^(puerta|vidrio)$/.test(i.k) || (i.k === 'cajon' && !i.dentro)); if (!fr.length) return null;
    const L = lienzo(u), W = m.w, H = m.h, n = m.it.filter(i => i.k === 'puerta' || i.k === 'vidrio').length; L.r(0, 0, W, H, 'fondo');
    for (const i of fr) {
      const x = (i.x || 0) + 1.5, w = (i.w || W) - 3, y = i.y + 1.5, h = i.h - 3; L.r(x, y, w, h, i.k === 'vidrio' ? 'vidrio' : 'frente');
      if (i.k !== 'cajon') { const izq = i.abatible ? null : n === 1 || x + w / 2 < W / 2; if (i.abatible) { L.l(x, y, x + w / 2, y + h, 'guion'); L.l(x + w, y, x + w / 2, y + h, 'guion'); } else { const bx = izq ? x : x + w, px = izq ? x + w : x; L.l(px, y + h, bx, y + h / 2, 'guion'); L.l(px, y, bx, y + h / 2, 'guion'); } }
      const t = `${fmt(w)} × ${fmt(h)}`, g = w < u * (t.length * 0.55) && h > w; L.t(x + w / 2, y + h / 2, t, { k: 'cota', giro: g ? 1 : 0, s: (g ? h : w) < u * t.length * 0.55 ? 0.72 : 0.95 });
    }
    L.cotaX([0, W], -u * 1.6, 0); L.cotaY([0, H], -u * 1.8, 0);
    return { t: 'Puertas y frentes (ancho × alto)', L, x: -u * 3, y: -u * 2.6, w: W + u * 3.6, h: H + u * 3.4, mw: W, mh: H, ex: 3.6, ey: 3.4 };
  }
  /* corte lateral: atrás a la izquierda, frente a la derecha */
  function vLado(m, u) {
    const L = lienzo(u), F = m.f, H = m.h, hay = m.it.some(i => /^(puerta|vidrio)$/.test(i.k)), xa = m.sf ? 0 : BORDE + FONDO, riel = [350, 400, 450].filter(l => l <= F - 30).pop() || 350;
    L.r(0, m.sp ? 0 : G, F, H - G - (m.sp ? 0 : G) + (m.am ? G : 0), 'fondo'); if (!m.sp) L.r(0, 0, F, G, 'tabla');
    if (m.am) { L.r(xa, H - G, 100, G, 'tabla'); L.r(F - 100, H - G, 100, G, 'tabla'); } else L.r(0, H - G, F, G, 'tabla');
    if (!m.sf) L.r(BORDE, m.sp ? 100 : G - 8, FONDO, H - G - (m.sp ? 100 : G) + 16 - (m.am ? 8 : 0), 'fondo6');
    for (const i of m.it) {
      if (/^(ent|entrepano|entfijo)$/.test(i.k)) L.r(xa, i.y, F - xa - 10, G, 'tabla');
      else if (i.k === 'cajon') { const xf = i.dentro ? F - 28 : F; L.r(xf - riel, i.y + 20, riel, i.h - 40, 'equipo'); L.r(xf, i.y + 1.5, G, i.h - 3, 'frente'); }
      else if (i.k === 'tubo') L.r(F / 2 - 15, i.y - 12, 30, 24, 'metal');
      else if (/^(puerta|vidrio)$/.test(i.k)) L.r(F, i.y + 1.5, G, i.h - 3, i.k === 'vidrio' ? 'vidrio' : 'frente');
    }
    if (m.it.some(i => i.k === 'led')) L.r(F - 60, G + 10, 12, H - 2 * G - 20, 'luz');
    L.cotaX(m.sf ? [0, F] : [0, BORDE, xa, F], -u * 1.6, 0); if (!m.sf) L.cotaX([0, F], -u * 3.8, -u * 1.6); L.cotaY([0, H], F + (hay || m.it.some(i => i.k === 'cajon') ? G : 0) + u * 1.8, F, true);
    L.t(0, H + u * 0.9, 'atrás', { s: 0.8, k: 'gris', a: 'i' }); L.t(F, H + u * 0.9, 'frente', { s: 0.8, k: 'gris', a: 'f' });
    return { t: 'Corte lateral', L, x: -u * 0.8, y: -u * (m.sf ? 2.6 : 5), w: F + G + u * 3.8, h: H + u * (m.sf ? 4.4 : 6.8), mw: F + G, mh: H, ex: 3.8, ey: m.sf ? 4.4 : 6.8 };
  }
  /* una pared completa con el código de cada módulo: dice dónde va cada hoja */
  function vPared(p, H, u) {
    const L = lienzo(u), c = window.CHCotas.de({ l: p.l, mods: p.mods.map(m => ({ ...m, solido: !!m.s, it: [] })), extras: p.meson.concat(p.tv), bloques: p.bl }, H, { cerrado: true });
    L.r(0, 0, p.l, H, 'fondo'); p.bl.filter(b => /^(nevera|ventana|puerta|columna)$/.test(b.t)).forEach(b => { L.r(b.d, b.piso || 0, b.w, b.alto || H, 'vidrio'); L.t(b.d + b.w / 2, (b.piso || 0) + (b.alto || H) / 2, b.t, { s: 0.85, k: 'gris' }); });
    p.tv.forEach(x => L.r(x.x, x.y, x.w, x.h, x.k === 'tv' ? 'negro' : 'tabla')); p.meson.forEach(x => L.r(x.x, x.y, x.w, x.h, 'metal'));
    p.mods.forEach(m => { L.r(m.x, m.y, m.w, m.h, m.s ? 'tabla' : 'caja'); m.it.forEach(i => L.r(m.x + (i.x || 0) + 2, m.y + i.y + 2, (i.w || m.w) - 4, i.h - 4, i.k === 'vidrio' ? 'vidrio' : 'frente')); });
    p.mods.forEach(m => { if (m.c) L.t(m.x + m.w / 2, m.y + m.h / 2, m.c, { s: 1.35, k: 'cod' }); });
    for (const q of c.x) q.lado === 'abajo' ? L.cotaX(q.p, -u * (q.nivel * 2.2 - 0.6), 0) : L.cotaX(q.p, H + u * 1.4, H, true);
    for (const q of c.y) L.cotaY(q.p, -u * (q.nivel * 2.2 - 0.4), 0);
    return { t: `Pared ${p.n}`, L, x: -u * 5, y: -u * 5, w: p.l + u * 6, h: H + u * 8, mw: p.l, mh: H, ex: 6, ey: 8 };
  }
  const VISTAS = [vFrente, vPuertas, vLado];
  /* escala para que quepa en ancho × alto con la letra de ese tamaño (mismas unidades: px o mm de papel) */
  function encajar(fn, args, ancho, alto, letra) { const v0 = fn(...args, 1); if (!v0) return null; const k = Math.max(0.0001, Math.min((ancho - v0.ex * letra) / v0.mw, (alto - v0.ey * letra) / v0.mh)); return { v: fn(...args, letra / k), k }; }

  /* ─── SVG ─── */
  function aSvg(q, clase = '') {
    const { v, k } = q, Y = y => -(y), n = x => Math.round(x * 10) / 10, u = v.L.u;
    const g = v.L.P.map(p => p[0] === 'r' ? `<rect class="pl-${p[5]}" x="${n(p[1])}" y="${n(Y(p[2] + p[4]))}" width="${n(Math.max(0, p[3]))}" height="${n(Math.max(0, p[4]))}"/>`
      : p[0] === 'l' ? `<line class="pl-${p[5]}" x1="${n(p[1])}" y1="${n(Y(p[2]))}" x2="${n(p[3])}" y2="${n(Y(p[4]))}"/>`
      : `<text class="pl-t ${p[4].k || ''}" x="${n(p[1])}" y="${n(Y(p[2]))}" font-size="${n(u * (p[4].s || 1))}"${p[4].a ? ` style="text-anchor:${p[4].a === 'i' ? 'start' : 'end'}"` : ''}${p[4].giro ? ` transform="rotate(-90 ${n(p[1])} ${n(Y(p[2]))})"` : ''}>${esc(p[3])}</text>`).join('');
    return `<svg class="pl-svg ${clase}" viewBox="${n(v.x)} ${n(-(v.y + v.h))} ${n(v.w)} ${n(v.h)}" width="${Math.round(v.w * k)}" height="${Math.round(v.h * k)}" role="img" aria-label="${esc(v.t)}"><g stroke-width="${n(u * 0.08)}">${g}</g></svg>`;
  }

  /* ─── pantalla ─── */
  const cantTxt = h => (h[2] === 'm' ? String(h[1]).replace('.', ',') + ' m' : h[1] + (h[2] === 'pares' ? (h[1] === 1 ? ' par' : ' pares') : ''));
  const herr = h => cantTxt(h) + ' · ' + h[0].replace(/ \((par|m)\)$/, '');
  const tabla = (pz, hj) => `<div class="cz-desp"><table><thead><tr><th>Pieza</th><th>Cant.</th><th>Largo × ancho</th><th>Gr.</th><th>Cantos</th></tr></thead><tbody>${pz.map(p => `<tr><td>${esc(p[0])}${p[6] ? `<small>${esc(p[6])}</small>` : ''}</td><td>${p[1]}</td><td>${fmt(p[2])} × ${fmt(p[3])}</td><td>${p[4]}</td><td>${esc(p[5])}</td></tr>`).join('')}</tbody></table></div>${hj.length ? `<p class="pl-hj"><b>Herrajes</b><br>${hj.map(h => esc(herr(h))).join('<br>')}</p>` : ''}`;
  function lista(d) {
    let i = 0; act = d;
    return d.espacios.map(e => `<div class="pl-esp"><h3>${esc(e.n)}</h3><div class="pl-lista">${e.hojas.map(h => `<button type="button" class="pl-it" data-plano="${i++}"><b>${esc(h.c)}</b><span>${esc(h.n)}<small>${e.paredes.length > 1 ? 'P' + h.p + ' · ' : ''}${fmt(h.w)} × ${fmt(h.h)} × ${fmt(h.f)}</small></span></button>`).join('')}</div>
      ${e.paredes.map(p => `<figure class="pl-pared">${aSvg(encajar(vPared, [p, e.H], Math.max(640, p.l / 6), 460, 11))}<figcaption>Pared ${p.n} · ${fmt(p.l)} mm</figcaption></figure>`).join('')}</div>`).join('');
  }
  function hoja(d, i, ancho = 340) {
    const T = todas(d), m = T[i]; if (!m) return '';
    return `<div class="pl-h"><b class="pl-c">${esc(m.c)}</b><div><h2>${esc(m.n)}</h2><p>${esc(m.e)} · pared ${m.p} · ${esc(m.co || 'color por definir')}</p><p class="pl-med">${fmt(m.w)} ancho × ${fmt(m.h)} alto × ${fmt(m.f)} fondo</p></div></div>
      <div class="pl-vistas">${VISTAS.map(f => encajar(f, [m], Math.min(ancho, 460), 420, 11.5)).filter(Boolean).map(q => `<figure><figcaption>${esc(q.v.t)}</figcaption>${aSvg(q)}</figure>`).join('')}</div>
      <button type="button" class="btn btn-dark btn-sm" data-plano3d="${i}">Ver ${esc(m.c)} en 3D</button>
      <h3 class="pl-tt">Piezas</h3>${tabla(m.pz, m.hj)}<ul class="pl-notas">${m.no.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
      <div class="pl-nav"><button type="button" class="btn btn-ghost btn-sm" data-plano="${i - 1}" ${i ? '' : 'disabled'}>← ${i ? esc(T[i - 1].c) : 'Anterior'}</button><span>${i + 1} de ${T.length}</span><button type="button" class="btn btn-ghost btn-sm" data-plano="${i + 1}" ${T[i + 1] ? '' : 'disabled'}>${T[i + 1] ? esc(T[i + 1].c) : 'Siguiente'} →</button></div>`;
  }
  const escena = (m, sinPuertas) => ({ techo: m.y + m.h, marcos: [{ ax: 0, ay: 0, dx: 1, dy: 0, nx: 0, ny: 1, l: m.w, isla: true, mods: [{ x: 0, w: m.w, y: m.zo ? m.y : 0, h: m.h, f: m.f, color: m.co, zoc: !!m.zo, piso: !m.sp, techo: !m.am, it: sinPuertas ? m.it.filter(i => !/^(puerta|vidrio)$/.test(i.k)) : m.it }], extras: [], correderas: null, bloques: [] }] });

  /* ─── PDF ─── hoja A4 acostada con cajetín, como las láminas de LayOut */
  const EST = { tabla: [[90, 70, 50], 0.18, [236, 222, 203]], frente: [[120, 90, 60], 0.18, [250, 244, 235]], caja: [[60, 54, 48], 0.25, [255, 255, 255]], fondo: [[60, 54, 48], 0.25, [252, 251, 249]], fondo6: [[90, 70, 50], 0.12, [214, 196, 172]], vidrio: [[90, 130, 150], 0.15, [228, 240, 245]], equipo: [[130, 130, 130], 0.12, [240, 240, 240]], metal: [[110, 115, 120], 0.12, [205, 210, 214]], luz: [[200, 150, 20], 0.05, [255, 214, 90]], negro: [[30, 30, 30], 0.1, [60, 60, 60]], cota: [[31, 78, 121], 0.13], guia: [[150, 175, 200], 0.08], guion: [[160, 140, 120], 0.1], fino: [[80, 80, 80], 0.1] };
  async function pdf(d, avisar = () => {}) {
    const doc = await window.CHPdf.documento({ orientation: 'landscape' }), W = 297, H = 210, M = 9, PIE = 17, limpio = window.CHPdf.limpio;
    const F = (est, t, c = [38, 34, 30]) => { doc.setFont('Poppins', est); doc.setFontSize(t); doc.setTextColor(...c); }, tx = (t, x, y, o) => doc.text(Array.isArray(t) ? t : limpio(t), x, y, o);
    const T = todas(d), hojas = []; d.espacios.forEach((e, ei) => { e.paredes.forEach(p => hojas.push({ tipo: 'pared', e, p })); T.filter(h => h.ei === ei).forEach(h => hojas.push({ tipo: 'mod', e, h })); if (e.otras.length) hojas.push({ tipo: 'otras', e }); });
    const cajetin = (cod, tit, sub) => {
      doc.setDrawColor(60, 54, 48); doc.setLineWidth(0.35); doc.rect(M, M, W - 2 * M, H - 2 * M); doc.line(M, H - M - PIE, W - M, H - M - PIE); [M + 30, 128, 204, 252].forEach(x => doc.line(x, H - M - PIE, x, H - M));
      F('bold', cod.length > 4 ? 13 : 20); tx(cod, M + 15, H - M - PIE / 2 + 2.6, { align: 'center' }); F('bold', 10); tx(doc.splitTextToSize(limpio(tit), 60)[0], M + 33, H - M - 10); F('normal', 7.5, [110, 104, 98]); tx(sub, M + 33, H - M - 4.8);
      F('bold', 8.5); tx(doc.splitTextToSize(limpio(d.cliente), 72)[0], 131, H - M - 10.5); F('normal', 7.5, [110, 104, 98]); tx(doc.splitTextToSize(limpio(d.lugar), 72)[0] || '', 131, H - M - 5);
      F('normal', 7.5, [110, 104, 98]); tx('Medidas en milímetros', 207, H - M - 10.5); tx(new Date(d.fecha).toLocaleDateString('es-CO'), 207, H - M - 5); F('bold', 9); tx(window.CH.MARCA.nombre, 255, H - M - 10.5);
    };
    const pintar = (q, bx, by, bw, bh) => {   // centra el dibujo en su recuadro (by = arriba)
      const { v, k } = q, ox = bx + (bw - v.w * k) / 2 - v.x * k, oy = by + (bh + v.h * k) / 2 + v.y * k, X = x => ox + x * k, Y = y => oy - y * k;
      for (const p of v.L.P) {
        if (p[0] === 'r') { const s = EST[p[5]]; doc.setDrawColor(...s[0]); doc.setLineWidth(s[1]); doc.setFillColor(...s[2]); if (p[3] > 0 && p[4] > 0) doc.rect(X(p[1]), Y(p[2] + p[4]), p[3] * k, p[4] * k, 'FD'); }
        else if (p[0] === 'l') { const s = EST[p[5]] || EST.fino; doc.setDrawColor(...s[0]); doc.setLineWidth(s[1]); if (p[5] === 'guion') doc.setLineDashPattern([1, 0.8], 0); doc.line(X(p[1]), Y(p[2]), X(p[3]), Y(p[4])); if (p[5] === 'guion') doc.setLineDashPattern([], 0); }
        else { const o = p[4], t = v.L.u * k * (o.s || 1) * 2.835, c = o.k === 'cota' ? [31, 78, 121] : o.k === 'cod' ? [138, 60, 10] : [120, 112, 104]; F(o.k === 'gris' ? 'normal' : 'bold', t, c); const w = doc.getTextWidth(limpio(p[3])), hh = t / 2.835 * 0.36; if (o.giro) tx(p[3], X(p[1]) + hh, Y(p[2]) + w / 2, { angle: 90 }); else tx(p[3], X(p[1]) - (o.a === 'i' ? 0 : o.a === 'f' ? w : w / 2), Y(p[2]) + hh); }
      }
    };
    const tablaPdf = (pz, hj, notas, x, y0, ancho, seguir) => {
      let y = y0; const col = [x, x + ancho - 57, x + ancho - 46, x + ancho - 21, x + ancho - 13.5], tope = H - M - PIE - 4;
      const cab = () => { F('bold', 7.2, [110, 104, 98]); ['Pieza', 'Cant.', 'Largo × ancho', 'Gr.', 'Cantos'].forEach((t, i) => tx(t, col[i], y)); y += 1.4; doc.setDrawColor(190, 180, 168); doc.setLineWidth(0.2); doc.line(x, y, x + ancho, y); y += 3.6; };
      const cabe = h => { if (y + h > tope) { y = seguir(); cab(); } };
      F('bold', 10); tx('Piezas', x, y); y += 5; cab();
      for (const p of pz) { F('normal', 6.2); const det = p[6] ? doc.splitTextToSize(limpio(p[6]), ancho - 60) : []; F('bold', 7.6); const nom = doc.splitTextToSize(limpio(p[0]), ancho - 60), h = nom.length * 3.3 + det.length * 2.6 + 1.6; cabe(h); tx(nom, x, y); F('normal', 7.6); tx(String(p[1]), col[1] + 6, y, { align: 'right' }); tx(`${fmt(p[2])} × ${fmt(p[3])}`, col[2], y); tx(String(p[4]), col[3], y); tx(p[5], col[4], y); if (det.length) { F('normal', 6.2, [120, 112, 104]); tx(det, x, y + nom.length * 3.3 - 0.4); } y += h; doc.setDrawColor(228, 221, 212); doc.setLineWidth(0.1); doc.line(x, y - 2.4, x + ancho, y - 2.4); }
      const bloque = (tit, ls) => { if (!ls.length) return; y += 2.5; if (y + 9 > tope) y = seguir(); F('bold', 8.6); tx(tit, x, y); y += 4.2; ls.forEach(t => { F('normal', 7.2); const l = doc.splitTextToSize(limpio(t), ancho - 3); if (y + l.length * 3.2 > tope) y = seguir(); doc.setFillColor(150, 98, 58); doc.circle(x + 0.7, y - 0.9, 0.5, 'F'); tx(l, x + 2.6, y); y += l.length * 3.2 + 0.9; }); };
      bloque('Herrajes', hj.map(herr)); bloque('Para armar', notas); return y;
    };
    let primera = true, k = 0;
    for (const q of hojas) {
      avisar(`Haciendo los planos… ${++k} de ${hojas.length}`); if (!primera) doc.addPage('a4', 'landscape'); primera = false;
      if (q.tipo === 'pared') { cajetin('P' + q.p.n, q.e.n, `Pared ${q.p.n}: dónde va cada módulo`); pintar(encajar(vPared, [q.p, q.e.H], W - 2 * M - 8, H - 2 * M - PIE - 8, 2.9), M + 4, M + 4, W - 2 * M - 8, H - 2 * M - PIE - 8); if (q.e.nota) { F('normal', 7.5, [110, 104, 98]); tx(doc.splitTextToSize(limpio('Notas de la visita: ' + q.e.nota), W - 2 * M - 10)[0], M + 4, H - M - PIE - 2.5); } continue; }
      if (q.tipo === 'otras') { const otra = () => { doc.addPage('a4', 'landscape'); cajetin('+', q.e.n, 'Piezas que no van en un módulo'); return M + 9; }; cajetin('+', q.e.n, 'Piezas que no van en un módulo'); let y = M + 9; const J = window.CHBiblio.juntar(q.e.otras.map(o => ({ piezas: o.pz.map(p => ({ nombre: p[0], cant: p[1], largo: p[2], ancho: p[3], grosor: p[4], cantos: p[5], detalle: [p[6], `pared ${o.p}`, o.co].filter(Boolean).join(' · ') })), herrajes: o.hj.map(h => ({ nombre: h[0], cant: h[1], unidad: h[2] })) }))); tablaPdf(piezas(J), herrajes(J), [], M + 5, y, W - 2 * M - 10, otra); continue; }
      const m = q.h, xT = 187, aT = W - M - xT - 4, sub = `${q.e.n} · pared ${m.p} · ${m.co || 'color por definir'} · ${fmt(m.w)} × ${fmt(m.h)} × ${fmt(m.f)}`, pag = () => cajetin(m.c, m.n, sub); pag();
      doc.setDrawColor(190, 180, 168); doc.setLineWidth(0.2); doc.line(xT - 3, M, xT - 3, H - M - PIE);
      const bw = (xT - 3 - M) / 2, bh = (H - 2 * M - PIE) / 2, cajas = [[M, M], [M + bw, M], [M, M + bh], [M + bw, M + bh]], vs = [vFrente, vPuertas, vLado].map(f => encajar(f, [m], bw - 8, bh - 13, 2.5));
      const orden = [vs[0], vs[1], vs[2]]; orden.forEach((v, i) => { const [x, y] = cajas[i]; if (!v) return; F('bold', 8); tx(v.v.t, x + 4, y + 5.5); pintar(v, x + 4, y + 8, bw - 8, bh - 13); });
      const z = vs[1] ? cajas[3] : cajas[1];
      try { const im = await window.CHTres.foto(escena(m, true), { w: 760, h: 640, abierto: true, espera: 30 }); const a = Math.min(bw - 8, (bh - 13) * im.w / im.h); F('bold', 8); tx('En 3D (sin puertas)', z[0] + 4, z[1] + 5.5); doc.addImage(im.data, 'JPEG', z[0] + (bw - a) / 2, z[1] + 8, a, a * im.h / im.w, undefined, 'FAST'); } catch (e) { /* equipo sin 3D: quedan las otras vistas */ }
      tablaPdf(m.pz, m.hj, m.no, xT, M + 6, aT, () => { doc.addPage('a4', 'landscape'); pag(); return M + 7; });
    }
    const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); F('normal', 7.5, [110, 104, 98]); tx(`Hoja ${i} de ${n}`, 255, H - M - 5); }
    return doc.output('blob');
  }
  /* toques en la lista, en una hoja o en «Descargar planos» (sirve igual en el proyecto y en la cotización) */
  let act = null, app = null, ocupado = false;
  document.addEventListener('click', async ev => {
    const b = ev.target.closest && ev.target.closest('[data-plano], [data-plano3d], [data-planospdf]'); if (!b || b.disabled || !act || !app) return; const d = act;
    if (b.dataset.plano !== undefined) { app.abrir(hoja(d, +b.dataset.plano, Math.min(document.documentElement.clientWidth - 40, 460))); return; }
    if (b.dataset.plano3d !== undefined) { const m = todas(d)[+b.dataset.plano3d]; window.CHPropuestas.visor3D({ titulo: `${m.c} · ${m.n}`, escena: escena(m), paredes: 0, archivo: `${d.cliente} - ${m.c} 3D` }); return; }
    if (ocupado) return; ocupado = true; b.disabled = true; const est = t => { const x = document.querySelector('.pl-est'); if (x) x.textContent = t; };
    try {
      const u = URL.createObjectURL(await pdf(d, est)), a = document.createElement('a'); a.href = u; a.download = `Planos ${d.cliente}`.normalize('NFD').replace(/[^\x20-\x7e]/g, '').replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      est('Planos descargados.'); app.toast('Planos descargados');
    } catch (e) { console.error('planos', e); est('No se pudieron generar. Intenta otra vez.'); app.toast('No se pudieron generar los planos'); }
    ocupado = false; b.disabled = false;
  });
  window.CHPlanos = { iniciar: o => { app = o; }, datos, todas, lista, hoja, escena, pdf, _vistas: { vFrente, vPuertas, vLado, vPared, encajar } };
})();
