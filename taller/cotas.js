/* Medidas de un frente como en un plano de arquitectura (Cachas Taller). No dibuja muebles: recibe un marco de la escena
   (CHPropuestas.escena(e).marcos[i], en mm, x desde el inicio de la pared, y desde el piso) y arma las cotas:
     fuera del dibujo → abajo: ancho de cada mueble y largo de la pared · arriba: anchos de lo que va alto · izquierda: niveles y techo
     dentro de cada mueble → alto de cajones y espacio libre entre entrepaños
   CHCotas.de(marco, techo, { cerrado }) → { x: [{ lado, nivel, p: [...] }], y: [{ nivel, p }], dentro: [{ x, p: [[y0, y1, 'cajon'|'libre']] }], notas: [{ x, y, t }] }
   CHCotas.svg(cotas, { Y, u, H }) → texto SVG · CHCotas.margen(u) → espacio que ocupa cada lado */
(function () {
  const G = 15,
    fmt = n => Math.round(n).toLocaleString('es-CO');
  const unicos = (l, tol = 18) => {
    const o = [...l].sort((a, b) => a - b),
      r = [];
    o.forEach(v => {
      if (!r.length || v - r[r.length - 1] > tol) r.push(v);
    });
    return r;
  };
  const FRENTE =
    /^(puerta|vidrio|gola|led|oculto|pasacables|cubiertero|escurridor|campanaEmp|campana|magic|canasta|basura|zapato|pantalon)$/;

  function de(p, H, o = {}) {
    const mods = p.mods.filter(m => m.w >= 60),
      tv = (p.extras || []).filter(x => x.k === 'tv'),
      tabla = (p.extras || []).filter(x => x.color && x.h > 300 && x.w > 300);
    const bajo = mods.filter(m => m.y < 900),
      alto = mods.filter(m => m.y >= 900),
      nev = (p.bloques || []).filter(b => b.t === 'nevera');
    const bordes = l => l.flatMap(m => [m.x, m.x + m.w]);
    const c = { x: [], y: [], dentro: [], notas: [], l: p.l, h: H };
    const abajo = unicos([0, p.l, ...bordes(bajo), ...nev.flatMap(b => [b.d, b.d + b.w])]);
    if (abajo.length > 2) c.x.push({ lado: 'abajo', nivel: 1, p: abajo });
    c.x.push({ lado: 'abajo', nivel: abajo.length > 2 ? 2 : 1, p: [0, p.l] });
    const arriba = unicos([0, p.l, ...bordes(alto.length ? alto : tabla.concat(tv))]);
    if (arriba.length > 2 && String(arriba) !== String(abajo)) c.x.push({ lado: 'arriba', nivel: 1, p: arriba });
    /* niveles: piso, zócalo, tope de cada mueble, mesón, TV y techo */
    const meson = (p.extras || []).filter(x => x.mat === 'meson').map(x => x.y + x.h - 10);
    const niv = unicos(
      [
        0,
        H,
        ...mods.flatMap(m => (m.y > 1 ? [m.y, m.y + m.h] : [m.y + m.h])),
        ...meson.slice(0, 1),
        ...tv.concat(tabla).flatMap(x => [x.y, x.y + x.h]),
      ].filter(v => v <= H + 1),
    );
    if (niv.length > 2) c.y.push({ nivel: 1, p: niv });
    c.y.push({ nivel: niv.length > 2 ? 2 : 1, p: [0, H] });
    for (const m of mods) {
      if (m.solido || (o.cerrado && m.it.some(i => i.k === 'puerta'))) continue;
      const it = m.it.filter(i => !FRENTE.test(i.k)),
        cortes = [];
      it.forEach(i => {
        const y = m.y + (i.y || 0);
        if (i.k === 'cajon') cortes.push([y, y + i.h, 'cajon']);
        else if (i.k === 'tubo') cortes.push([y, y, 'tubo']);
        else if (i.h && /horno|micro/.test(i.k)) cortes.push([y, y + i.h, 'equipo']);
        else cortes.push([y, y + G, 'ent']);
      });
      if (!cortes.length) {
        if (!m.it.some(i => i.h > 200 && i.k !== 'puerta' && i.k !== 'vidrio'))
          c.dentro.push({ x: m.x, w: m.w, p: [[m.y + G, m.y + m.h - G, 'libre']] });
        continue;
      }
      cortes.sort((a, b) => a[0] - b[0]);
      const ps = [];
      let y = m.y + G;
      for (const [a, b, k] of cortes) {
        if (a - y > 45) ps.push([y, a, 'libre']);
        if (k === 'cajon' || k === 'equipo') ps.push([a, b, k]);
        y = Math.max(y, b);
      }
      if (m.y + m.h - G - y > 45) ps.push([y, m.y + m.h - G, 'libre']);
      c.dentro.push({ x: m.x, w: m.w, p: ps });
    }
    for (const b of p.bloques || []) {
      if (/^(ventana|puerta)$/.test(b.t))
        c.notas.push({
          x: b.d + b.w / 2,
          y: (b.piso || 0) + (b.alto || 2100) / 2,
          t: `${fmt(b.w)} × ${fmt(b.alto || 2100)}` + (b.piso ? ` a ${fmt(b.piso)}` : ''),
        });
      if (b.t === 'nevera') c.notas.push({ x: b.d + b.w / 2, y: (b.alto || 1800) / 2, t: `alto ${fmt(b.alto || 1800)}` });
    }
    tv.forEach(t => c.notas.push({ x: t.x + t.w / 2, y: t.y + t.h * 0.3, t: `${fmt(t.w)} × ${fmt(t.h)}`, claro: true }));
    const f = {};
    mods.forEach(m => {
      if (!m.solido) f[m.f] = 1;
    });
    c.fondos = Object.keys(f)
      .map(Number)
      .sort((a, b) => b - a);
    return c;
  }

  const margen = u => ({ izq: u * 11, der: u * 3, arriba: u * 6, abajo: u * 13 });
  function svg(c, { Y, u, H }) {
    const s = [],
      raya = u * 0.14,
      tic = u * 0.55,
      F = u * 1.45,
      L = c.l;
    const li = (a, b, d, e, k = 'ct-l') => s.push(`<line class="${k}" x1="${a}" y1="${b}" x2="${d}" y2="${e}" stroke-width="${raya}"/>`);
    const tx = (x, y, t, o = {}) =>
      s.push(
        `<text class="ct-t ${o.k || ''}" x="${x}" y="${y}"` +
          ` font-size="${o.f || F}"${o.giro ? ` transform="rotate(-90 ${x} ${y})"` : ''}>${t}</text>`,
      );
    const barra = (x, y) => li(x - tic, y + tic, x + tic, y - tic, 'ct-b');
    for (const q of c.x) {
      const ab = q.lado === 'abajo',
        y = ab ? H + u * (1.5 + q.nivel * 3.6) : -u * 3;
      let alt = false;
      li(q.p[0], y, q.p[q.p.length - 1], y);
      q.p.forEach(x => {
        barra(x, y);
        li(x, ab ? H + u * 0.8 : -u * 0.6, x, y + (ab ? tic : -tic), 'ct-x');
      });
      for (let i = 1; i < q.p.length; i++) {
        const w = q.p[i] - q.p[i - 1],
          est = w < F * 2.4;
        alt = est && !alt;
        tx((q.p[i] + q.p[i - 1]) / 2, y + (alt ? F * 1.05 : -F * 0.75), fmt(w), { f: est ? F * 0.8 : F });
      }
    }
    for (const q of c.y) {
      const x = -u * (1 + q.nivel * 3.6);
      let alt = false;
      li(x, Y(q.p[0]), x, Y(q.p[q.p.length - 1]));
      q.p.forEach(v => {
        barra(x, Y(v));
        li(-u * 0.6, Y(v), x - tic, Y(v), 'ct-x');
      });
      for (let i = 1; i < q.p.length; i++) {
        const h = q.p[i] - q.p[i - 1],
          est = h < F * 2.4;
        alt = est && !alt;
        tx(x + (alt ? F * 0.95 : -F * 0.75), Y((q.p[i] + q.p[i - 1]) / 2), fmt(h), { giro: true, f: est ? F * 0.8 : F });
      }
    }
    for (const d of c.dentro) {
      const x = d.x + d.w * (d.w > 420 ? 0.27 : 0.22);
      for (const [a, b, k] of d.p) {
        const y0 = Y(a),
          y1 = Y(b);
        li(x, y0, x, y1, 'ct-d');
        li(x - tic, y0, x + tic, y0, 'ct-d');
        li(x - tic, y1, x + tic, y1, 'ct-d');
        tx(x, (y0 + y1) / 2, fmt(b - a), { k: k === 'cajon' ? 'caj' : 'lib', f: Math.min(F * 0.95, Math.max(F * 0.7, (b - a) * 0.8)) });
      }
    }
    c.notas.forEach(n => tx(n.x, Y(n.y) + F * 1.5, n.t, { k: n.claro ? 'claro' : '', f: F * 0.9 }));
    if (c.fondos.length)
      s.push(
        `<text class="ct-t nota" x="0" y="${H + u * 11.6}" font-size="${F}">` +
          `Fondo${c.fondos.length > 1 ? 's' : ''}: ${c.fondos.map(fmt).join(' · ')} · medidas en mm</text>`,
      );
    return `<g class="ct" pointer-events="none">${s.join('')}</g>`;
  }
  window.CHCotas = { de, svg, margen };
})();
