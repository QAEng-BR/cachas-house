/* PDF de la cotización para el cliente (Cachas Taller). Sigue el formato del Cotizador de Cachas House: encabezado café, datos de la empresa y del
   cliente, propuesta visual, presupuesto de inversión, observaciones y frase final; más los renders del 3D, los acabados, el dibujo con medidas y la aceptación.
   No lleva costos, ganancia ni precios de materiales. jsPDF y Poppins (vendor/) se cargan solo al generar.
   CHPdf.planos(escena) → frentes para dibujar · CHPdf.generar(datos) → Blob */
(function () {
  const cargados = {};
  const script = src =>
    cargados[src] ||
    (cargados[src] = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = () => {
        delete cargados[src];
        no(new Error('No se pudo cargar ' + src));
      };
      document.head.appendChild(s);
    }));
  const TINTA = [38, 34, 30],
    GRIS = [120, 112, 104],
    CAFE = [150, 98, 58],
    CREMA = [246, 241, 234],
    LINEA = [214, 204, 192];
  const W = 210,
    H = 297,
    M = 15,
    X2 = W - M,
    AN = X2 - M,
    PIE = H - 16;
  const cop = n => '$' + Math.round(n || 0).toLocaleString('es-CO'),
    mm = n => Math.round(n).toLocaleString('es-CO');
  const imagen = src =>
    new Promise(ok => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ok(null);
      i.src = src;
    });

  function planos(esc) {
    return esc.marcos
      .map((p, i) => ({
        n: i + 1,
        l: p.l,
        h: esc.techo,
        mods: p.mods,
        extras: p.extras.filter(x => x.mat !== 'oscuro' && x.k !== 'led'),
        bloques: p.bloques.filter(b => /^(nevera|ventana|puerta|columna)$/.test(b.t)),
        correderas: p.correderas,
      }))
      .filter(p => p.mods.length);
  }

  /* documento con la letra de la empresa (lo usan la cotización y los planos del taller) */
  async function documento(o = {}) {
    await Promise.all([script('vendor/jspdf.umd.min.js'), script('vendor/poppins.js')]);
    const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true, ...o });
    for (const [k, est] of [
      ['r', 'normal'],
      ['b', 'bold'],
      ['i', 'italic'],
    ]) {
      d.addFileToVFS(`Poppins-${k}.ttf`, window.CHPoppins[k]);
      d.addFont(`Poppins-${k}.ttf`, 'Poppins', est);
    }
    return d;
  }
  const limpio = t =>
    String(t == null ? '' : t)
      .normalize('NFC')
      .replace(/[^\u0020-\u007E\u00A0-\u00FF\u2013\u2014\u2018-\u201D\u2022\u2026\u20AC\n]/g, ''); // letras que trae la fuente recortada
  async function generar(D) {
    const d = await documento();
    const F = (est, t, col) => {
      d.setFont('Poppins', est);
      d.setFontSize(t);
      d.setTextColor(...(col || TINTA));
    };
    const lineas = (t, w) => d.splitTextToSize(limpio(t), w),
      txt = (t, x, y, o) => d.text(typeof t === 'string' ? limpio(t) : t, x, y, o);
    const e = D.empresa,
      logo2 = CH.MARCA.logo ? (await imagen(CH.MARCA.logo)) || (await imagen('logo-light.png')) : null,
      sprite = await imagen('img/colores.jpg');
    const hoy = new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
    d.setProperties({
      title: limpio(`Cotización ${D.cliente}`),
      author: limpio(e.nombre),
      subject: limpio(D.items.map(i => i.nombre).join(', ')),
    });
    const papel = () => {
      d.setFillColor(...CREMA);
      d.rect(0, 0, W, H, 'F');
    };
    let y = 0;
    const pagina = () => {
      d.addPage();
      papel();
      y = 20;
    };
    const cabe = h => {
      if (y + h > PIE) pagina();
    };

    /* 1 · encabezado */
    papel();
    const tonos = [
        [62, 54, 47],
        [104, 78, 58],
        [150, 98, 58],
      ],
      hb = 42;
    for (let i = 0; i < 140; i++) {
      const t = (i / 139) * 2,
        k = Math.min(1, Math.floor(t)),
        c = tonos[k].map((v, j) => Math.round(v + (tonos[k + 1][j] - v) * (t - k)));
      d.setFillColor(...c);
      d.rect((W * i) / 140, 0, W / 140 + 0.4, hb, 'F');
    }
    if (logo2) d.addImage(logo2, 'PNG', M, 12, 43, (43 * logo2.naturalHeight) / logo2.naturalWidth);
    else {
      F('bold', 17, [255, 255, 255]);
      txt(lineas(e.nombre, 90).slice(0, 2), M, 21);
    }
    F('bold', 22, [255, 255, 255]);
    txt('Cotización', X2, 20, { align: 'right' });
    F('normal', 9, [255, 255, 255]);
    txt(hoy, X2, 27, { align: 'right' });
    txt(`Válida por ${D.cfg.validez} días`, X2, 32, { align: 'right' });
    y = 53;
    const col = (x, tit, ls) => {
      F('normal', 8, GRIS);
      txt(tit, x, y);
      F('bold', 11);
      const n = lineas(ls[0], 82);
      txt(n, x, y + 6);
      F('normal', 8.5);
      let yy = y + 6 + n.length * 4.8;
      ls.slice(1)
        .filter(Boolean)
        .forEach(l => {
          const q = lineas(l, 82);
          txt(q, x, yy);
          yy += q.length * 4.3;
        });
      return yy;
    };
    y =
      Math.max(
        col(M, 'Cotización para', [D.cliente, D.ubicacion, D.telefono]),
        col(110, 'Preparada por', [e.nombre, e.direccion, e.telefono, e.email, e.web]),
      ) + 7;

    /* 2 · un espacio: texto, renders, acabados y dibujo con medidas */
    const foto = (im, x, yy, w) => {
      const h = (w * im.h) / im.w;
      d.addImage(im.data, 'JPEG', x, yy, w, h, undefined, 'FAST');
      F('normal', 7.5, GRIS);
      txt(im.pie, x, yy + h + 4);
      return h;
    };
    const muestra = (c, x, yy) => {
      const i = window.CHCatalogo.MUESTRAS.indexOf(c);
      if (i >= 0 && sprite) {
        const k = document.createElement('canvas');
        k.width = k.height = 120;
        k.getContext('2d').drawImage(sprite, (i % 6) * 64 + 1, Math.floor(i / 6) * 64 + 1, 62, 62, 0, 0, 120, 120);
        d.addImage(k.toDataURL('image/jpeg', 0.9), 'JPEG', x, yy, 11, 11);
      }
      d.setDrawColor(...LINEA);
      d.setLineWidth(0.2);
      d.rect(x, yy, 11, 11, 'S');
    };
    for (const it of D.items) {
      F('normal', 9.5);
      const desc = lineas(it.desc, AN),
        alto1 = it.imgs[0] ? (AN * it.imgs[0].h) / it.imgs[0].w + 8 : 0;
      if (it !== D.items[0]) y += 3;
      cabe(10 + desc.length * 4.8 + alto1);
      F('bold', 16);
      txt(it.nombre, M, y + 5);
      y += 11.5;
      F('normal', 9.5, GRIS);
      txt(desc, M, y);
      y += desc.length * 4.8 + 1;
      if (it.imgs[0]) y += foto(it.imgs[0], M, y, AN) + 9;
      if (D.ver && it.imgs[0]) {
        F('bold', 8.5, CAFE);
        d.textWithLink('Verlo en 3D en tu celular', X2 - d.getTextWidth('Verlo en 3D en tu celular'), y - 5, { url: D.ver });
      }
      /* segunda imagen a la izquierda; acabados y qué lleva a la derecha */
      const im = it.imgs[1],
        wi = im ? 104 : 0,
        xr = im ? M + wi + 7 : M,
        wr = X2 - xr,
        vin = String(it.vinetas || '')
          .split('\n')
          .map(v => v.trim())
          .filter(Boolean);
      F('normal', 8.5);
      const lv = vin.map(v => lineas(v, wr - 4)),
        hv = lv.reduce((a, l) => a + l.length * 4.1 + 1.3, 0) + 6,
        hc = it.colores.length * 13 + (it.colores.length ? 7 : 0),
        ln = it.nota ? lineas(it.nota, wr) : [];
      const hd = hc + hv + ln.length * 3.8 + 2,
        hi = im ? (wi * im.h) / im.w + 5 : 0;
      cabe(Math.max(hd, hi));
      const y0 = y;
      if (im) foto(im, M, y, wi);
      if (it.colores.length) {
        F('bold', 9);
        txt('Acabados', xr, y + 3);
        y += 6;
        it.colores.forEach(c => {
          muestra(c, xr, y);
          F('normal', 8.5);
          txt(c, xr + 14, y + 5);
          F('normal', 7.5, GRIS);
          txt('Melamina RH', xr + 14, y + 9);
          y += 13;
        });
        y += 1;
      }
      if (lv.length) {
        F('bold', 9);
        txt('Qué lleva', xr, y + 3);
        y += 7.5;
        F('normal', 8.5);
        lv.forEach(l => {
          d.setFillColor(...CAFE);
          d.circle(xr + 0.8, y - 1.1, 0.6, 'F');
          txt(l, xr + 3.6, y);
          y += l.length * 4.1 + 1.3;
        });
      }
      if (ln.length) {
        F('italic', 7.8, GRIS);
        txt(ln, xr, y + 1);
        y += ln.length * 3.8 + 1;
      }
      y = Math.max(y, y0 + hi) + 7;
      if (it.planos.length) dibujos(it.planos, it.nombre);
    }
    function dibujos(ps, nombre) {
      const alto = 40,
        gap = 10;
      let fila = [],
        ancho = 0;
      const filas = [];
      for (const p of ps) {
        let k = alto / p.h;
        if (p.l * k > AN - 8) k = (AN - 8) / p.l;
        const w = p.l * k;
        if (fila.length && ancho + gap + w > AN - 8) {
          filas.push(fila);
          fila = [];
          ancho = 0;
        }
        fila.push({ p, k, w });
        ancho += (fila.length > 1 ? gap : 0) + w;
      }
      if (fila.length) filas.push(fila);
      filas.forEach((f, i) => {
        const h = Math.max(...f.map(q => q.p.h * q.k));
        cabe(h + 16 + (i ? 0 : 7));
        if (!i) {
          F('bold', 9);
          txt(`${nombre}: medidas (mm)`, M, y + 3);
          y += 7;
        }
        let x = M + 8;
        const piso = y + h;
        for (const { p, k, w } of f) {
          const R = (a, b, c2, d2, est) => d.rect(x + a * k, piso - (b + d2) * k, c2 * k, d2 * k, est);
          d.setLineWidth(0.15);
          d.setDrawColor(...LINEA);
          d.setFillColor(255, 255, 255);
          R(0, 0, p.l, p.h, 'FD');
          d.setDrawColor(150, 140, 130);
          d.setFillColor(232, 238, 242);
          p.bloques.forEach(b => R(b.d, b.piso || 0, b.w, b.alto || p.h, 'FD'));
          p.extras.forEach(z => {
            const tv = z.k === 'tv';
            d.setFillColor(...(tv ? [50, 46, 43] : [224, 213, 199]));
            R(z.x, z.y, z.w, z.h, tv ? 'F' : 'FD');
          });
          d.setDrawColor(...TINTA);
          d.setLineWidth(0.2);
          p.mods.forEach(m => {
            d.setFillColor(238, 228, 215);
            d.setLineWidth(0.25);
            R(m.x, m.y, m.w, m.h, 'FD');
            d.setLineWidth(0.1);
            m.it.forEach(t => {
              if (/^(puerta|cajon)$/.test(t.k)) R(m.x + (t.x || 0), m.y + t.y, t.w || m.w, t.h, 'S');
              else if (t.k === 'vidrio') {
                d.setFillColor(212, 228, 234);
                R(m.x + t.x, m.y + t.y, t.w, t.h, 'FD');
              } else if (/^ent/.test(t.k) && !m.it.some(q => q.k === 'puerta' && t.y >= q.y && t.y <= q.y + q.h))
                d.line(x + m.x * k, piso - (m.y + t.y) * k, x + (m.x + m.w) * k, piso - (m.y + t.y) * k);
            });
          });
          if (p.correderas)
            for (let n = 0; n < p.correderas.n; n++)
              R(p.correderas.x + n * (p.correderas.hw - 30), p.correderas.y, p.correderas.hw, p.correderas.h, 'S');
          /* cotas: ancho de cada módulo que llega abajo, largo total y alto */
          const base = p.mods.filter(m => m.w >= 100 && m.y < 700).sort((a, b) => a.x - b.x);
          F('normal', 5.6, GRIS);
          d.setDrawColor(...GRIS);
          d.setLineWidth(0.12);
          base.forEach(m => {
            const a = x + m.x * k,
              b = x + (m.x + m.w) * k;
            d.line(a, piso + 2.4, b, piso + 2.4);
            d.line(a, piso + 1.6, a, piso + 3.2);
            d.line(b, piso + 1.6, b, piso + 3.2);
            if (b - a > 5) txt(mm(m.w), (a + b) / 2, piso + 5, { align: 'center' });
          });
          F('normal', 6.8);
          txt(`Pared ${p.n}: ${mm(p.l)}`, x + w / 2, piso + 9, { align: 'center' });
          F('normal', 5.6, GRIS);
          txt(mm(p.h), x - 1.4, piso - (p.h * k) / 2, { align: 'center', angle: 90 });
          x += w + gap;
        }
        y = piso + 14;
      });
    }

    /* 3 · presupuesto */
    const filasP = D.items.map(i => {
        F('normal', 8.5);
        return { i, l: lineas(i.desc, 118) };
      }),
      hay = D.cfg.descuento > 0;
    cabe(20 + filasP[0].l.length * 4.2 + 44);
    y += 4;
    F('bold', 16);
    txt('Presupuesto de inversión', M, y + 4);
    y += 10;
    d.setDrawColor(...TINTA);
    d.setLineWidth(0.4);
    d.line(M, y, X2, y);
    filasP.forEach(({ i, l }, n) => {
      const h = 9 + l.length * 4.2 + 3;
      cabe(h + (n === filasP.length - 1 ? 42 : 0));
      if (n) {
        d.setDrawColor(...LINEA);
        d.setLineWidth(0.2);
        d.line(M, y, X2, y);
      }
      F('bold', 10);
      txt(i.nombre, M, y + 6.5);
      if (hay) {
        F('normal', 8, GRIS);
        const t = cop(i.precio);
        txt(t, X2, y + 11.5, { align: 'right' });
        const w = d.getTextWidth(t);
        d.setDrawColor(...GRIS);
        d.setLineWidth(0.2);
        d.line(X2 - w, y + 10.5, X2, y + 10.5);
      }
      F('bold', 10.5);
      txt(cop(i.final), X2, y + 6.5, { align: 'right' });
      F('normal', 8.5, GRIS);
      txt(l, M, y + 11.5);
      y += h;
    });
    cabe(40);
    d.setFillColor(...CAFE);
    d.rect(M, y, AN, 17, 'F');
    F('bold', 11, [255, 255, 255]);
    txt('Total de inversión', M + 6, y + 10.6);
    F('bold', 17, [255, 255, 255]);
    txt(cop(D.total), X2 - 6, y + 11.4, { align: 'right' });
    y += 23;
    F('normal', 9);
    txt(`Anticipo para iniciar (${D.cfg.anticipo} %): ${cop(D.anticipo)}`, M, y);
    txt(`Saldo: ${cop(D.total - D.anticipo)}`, X2, y, { align: 'right' });
    if (hay) {
      y += 5;
      F('normal', 8.5, GRIS);
      txt(`Incluye descuento del ${String(D.cfg.descuento).replace('.', ',')} %. Ahorras ${cop(D.precio - D.total)}.`, M, y);
    }
    y += 10;
    const ms = D.mesones || [];
    if (ms.length) {
      const m = String(ms[0].metros).replace('.', ',');
      cabe(16 + ms.length * 6);
      F('bold', 10);
      txt(`Mesón en piedra: escoge una opción (${m} metros aprox.)`, M, y + 3);
      y += 8.5;
      ms.forEach(o => {
        F('normal', 8.5);
        txt(o.nombre, M, y);
        txt(`${cop(o.precio)} por metro`, M + 88, y);
        F('bold', 8.5);
        txt(cop(o.total), X2, y, { align: 'right' });
        d.setDrawColor(...LINEA);
        d.setLineWidth(0.2);
        d.line(M, y + 2, X2, y + 2);
        y += 6;
      });
      F('italic', 7.8, GRIS);
      txt('No está incluido en el total. Valor aproximado, sujeto a confirmación con el proveedor.', M, y + 0.5);
      y += 8;
    }

    /* 4 · observaciones, nota y aceptación */
    const obs = String(e.observaciones || '')
      .split('\n')
      .map(o => o.trim())
      .filter(Boolean);
    if (obs.length) {
      F('normal', 8.5);
      const lo = obs.map(o => lineas(o, AN - 5));
      cabe(10 + lo.reduce((a, l) => a + l.length * 4.2 + 1, 0));
      F('bold', 10);
      txt('Observaciones', M, y + 3);
      y += 8.5;
      F('normal', 8.5);
      lo.forEach(l => {
        d.setFillColor(...CAFE);
        d.circle(M + 0.9, y - 1.1, 0.6, 'F');
        txt(l, M + 4, y);
        y += l.length * 4.2 + 1;
      });
      y += 3;
    }
    if (e.nota) {
      F('italic', 8, GRIS);
      const l = lineas(e.nota, AN);
      cabe(l.length * 4 + 4);
      txt(l, M, y + 2);
      y += l.length * 4 + 6;
    }
    cabe(46);
    d.setDrawColor(...LINEA);
    d.setLineWidth(0.4);
    d.rect(M, y, AN, 34, 'S');
    F('bold', 10);
    txt('Pendiente por aceptación', M + 6, y + 8);
    F('normal', 8, GRIS);
    txt('Con tu firma apruebas el diseño, los acabados y el valor de esta cotización.', M + 6, y + 13);
    d.setDrawColor(...GRIS);
    d.setLineWidth(0.2);
    /** @type {[number, number, string][]} */
    const firmas = [
      [M + 6, 78, 'Firma y nombre'],
      [M + 90, 40, 'Documento'],
      [M + 136, 38, 'Fecha'],
    ];
    firmas.forEach(([x, w, t]) => {
      d.line(x, y + 26, x + w, y + 26);
      F('normal', 7.5, GRIS);
      txt(t, x, y + 30);
    });
    y += 42;
    const n = d.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      d.setPage(i);
      F('normal', 7.5, GRIS);
      txt(`${e.nombre} · Cotización para ${D.cliente}`, M, H - 8);
      txt(`${i} de ${n}`, X2, H - 8, { align: 'right' });
      if (i === n && e.lema) {
        F('italic', 8.5, CAFE);
        txt(e.lema, W / 2, H - 13.5, { align: 'center' });
      }
    }
    return d.output('blob');
  }
  window.CHPdf = { planos, generar, documento, limpio };
})();
