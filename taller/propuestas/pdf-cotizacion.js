/* PDF de la cotización para el cliente: encabezado café, un bloque por espacio (pdf-espacio.js), presupuesto de inversión, observaciones y aceptación.
   Las hojas quedan llenas: cada espacio va completo en una hoja, y crece o se encoge para compartirla con el siguiente.
   No lleva costos, ganancia ni precios de materiales. */
import { CAFE, CREMA, GRIS, LINEA, TINTA, espacio } from './pdf-espacio.js';

const W = 210,
  ALTO = 297,
  M = 15,
  X2 = W - M,
  AN = X2 - M,
  ARRIBA = 16,
  PIE = ALTO - 15,
  SEP = 9; // entre dos espacios de la misma hoja
const cop = n => '$' + Math.round(n || 0).toLocaleString('es-CO');

function encabezado(H, D, logo) {
  const { d, F, txt, lineas } = H,
    e = D.empresa,
    hb = 38;
  const tonos = [
    [62, 54, 47],
    [104, 78, 58],
    [150, 98, 58],
  ];
  for (let i = 0; i < 140; i++) {
    const t = (i / 139) * 2,
      k = Math.min(1, Math.floor(t)),
      c = tonos[k].map((v, j) => Math.round(v + (tonos[k + 1][j] - v) * (t - k)));
    d.setFillColor(...c);
    d.rect((W * i) / 140, 0, W / 140 + 0.4, hb, 'F');
  }
  if (logo) d.addImage(logo, 'PNG', M, 10, 43, (43 * logo.naturalHeight) / logo.naturalWidth);
  else {
    F('bold', 17, [255, 255, 255]);
    txt(lineas(e.nombre, 90).slice(0, 2), M, 19);
  }
  F('bold', 22, [255, 255, 255]);
  txt('Cotización', X2, 18, { align: 'right' });
  F('normal', 9, [255, 255, 255]);
  txt(new Date().toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }), X2, 25, { align: 'right' });
  txt(`Válida por ${D.cfg.validez} días`, X2, 30, { align: 'right' });
  const y = 47;
  const col = (x, tit, ls) => {
    F('normal', 8, GRIS);
    txt(tit, x, y);
    F('bold', 11);
    const n = lineas(ls[0], 82);
    txt(n, x, y + 5.5);
    F('normal', 8.5);
    let yy = y + 5.5 + n.length * 4.8;
    ls.slice(1)
      .filter(Boolean)
      .forEach(l => {
        const q = lineas(l, 82);
        txt(q, x, yy);
        yy += q.length * 4.3;
      });
    return yy;
  };
  return (
    Math.max(
      col(M, 'Cotización para', [D.cliente, D.ubicacion, D.telefono]),
      col(110, 'Preparada por', [e.nombre, e.direccion, e.telefono, e.email, e.web]),
    ) + 3
  );
}

/* ─── presupuesto, observaciones y aceptación: lista de [alto, pinta(y)] ─── */
function cierre(H, D) {
  const { d, F, txt, lineas } = H,
    e = D.empresa,
    out = [],
    hay = D.cfg.descuento > 0;
  const raya = (y, c, w) => {
    d.setDrawColor(...c);
    d.setLineWidth(w);
    d.line(M, y, X2, y);
  };
  F('normal', 8.5);
  const filas = D.items.map(i => ({ i, l: lineas(i.desc, 118) })),
    altoF = f => 9 + f.l.length * 4.2 + 3;
  out.push([
    9 + altoF(filas[0]),
    y => {
      F('bold', 16);
      txt('Presupuesto de inversión', M, y + 5);
      raya(y + 9, TINTA, 0.4);
      fila(filas[0], y + 9);
    },
  ]);
  filas.slice(1).forEach(f =>
    out.push([
      altoF(f),
      y => {
        raya(y, LINEA, 0.2);
        fila(f, y);
      },
      'pegada',
    ]),
  );
  function fila({ i, l }, y) {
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
  }
  out.push([
    hay ? 28 : 23,
    y => {
      d.setFillColor(...CAFE);
      d.rect(M, y, AN, 17, 'F');
      F('bold', 11, [255, 255, 255]);
      txt('Total de inversión', M + 6, y + 10.6);
      F('bold', 17, [255, 255, 255]);
      txt(cop(D.total), X2 - 6, y + 11.4, { align: 'right' });
      F('normal', 9);
      txt(`Anticipo para iniciar (${D.cfg.anticipo} %): ${cop(D.anticipo)}`, M, y + 22);
      txt(`Saldo: ${cop(D.total - D.anticipo)}`, X2, y + 22, { align: 'right' });
      if (!hay) return;
      F('normal', 8.5, GRIS);
      txt(`Incluye descuento del ${String(D.cfg.descuento).replace('.', ',')} %. Ahorras ${cop(D.precio - D.total)}.`, M, y + 27);
    },
    'pegada',
  ]);
  const ms = D.mesones || [];
  if (ms.length)
    out.push([
      10 + ms.length * 6,
      y => {
        F('bold', 10);
        txt(`Mesón en piedra: escoge una opción (${String(ms[0].metros).replace('.', ',')} metros aprox.)`, M, y + 3);
        y += 8.5;
        ms.forEach(o => {
          F('normal', 8.5);
          txt(o.nombre, M, y);
          txt(`${cop(o.precio)} por metro`, M + 88, y);
          F('bold', 8.5);
          txt(cop(o.total), X2, y, { align: 'right' });
          raya(y + 2, LINEA, 0.2);
          y += 6;
        });
        F('italic', 7.8, GRIS);
        txt('No está incluido en el total. Valor aproximado, sujeto a confirmación con el proveedor.', M, y + 0.5);
      },
    ]);
  F('normal', 8.5);
  const obs = String(e.observaciones || '')
    .split('\n')
    .map(o => o.trim())
    .filter(Boolean)
    .map(o => lineas(o, AN - 5));
  if (obs.length)
    out.push([
      6 + obs.reduce((a, l) => a + l.length * 4.2 + 1, 0),
      y => {
        F('bold', 10);
        txt('Observaciones', M, y + 3);
        y += 8.5;
        F('normal', 8.5);
        obs.forEach(l => {
          d.setFillColor(...CAFE);
          d.circle(M + 0.9, y - 1.1, 0.6, 'F');
          txt(l, M + 4, y);
          y += l.length * 4.2 + 1;
        });
      },
    ]);
  if (e.nota) {
    F('italic', 8);
    const l = lineas(e.nota, AN);
    out.push([
      l.length * 4,
      y => {
        F('italic', 8, GRIS);
        txt(l, M, y + 2.5);
      },
    ]);
  }
  out.push([
    34,
    y => {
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
    },
  ]);
  return out;
}

export async function generar(D) {
  const { documento, limpio, imagen } = window.CHPdf,
    d = await documento(),
    e = D.empresa;
  const F = (est, t, col) => {
    d.setFont('Poppins', est);
    d.setFontSize(t);
    d.setTextColor(...(col || TINTA));
  };
  const lineas = (t, w) => d.splitTextToSize(limpio(t), w),
    txt = (t, x, y, o) => d.text(typeof t === 'string' ? limpio(t) : t, x, y, o),
    logo = CH.MARCA.logo ? (await imagen(CH.MARCA.logo)) || (await imagen('logo-light.png')) : null,
    sprite = await imagen('img/colores.jpg');
  const foto = (im, x, y, w, h) => {
    d.addImage(im.data, 'JPEG', x, y, w, h, undefined, 'FAST');
    F('normal', 7.5, GRIS);
    txt(im.pie, x + w / 2, y + h + 3.6, { align: 'center' });
  };
  const muestra = (c, x, y) => {
    const i = window.CHCatalogo.MUESTRAS.indexOf(c);
    if (i >= 0 && sprite) {
      const k = document.createElement('canvas');
      k.width = k.height = 120;
      k.getContext('2d').drawImage(sprite, (i % 6) * 64 + 1, Math.floor(i / 6) * 64 + 1, 62, 62, 0, 0, 120, 120);
      d.addImage(k.toDataURL('image/jpeg', 0.9), 'JPEG', x, y, 11, 11);
    }
    d.setDrawColor(...LINEA);
    d.setLineWidth(0.2);
    d.rect(x, y, 11, 11, 'S');
  };
  const H = { d, F, txt, lineas, foto, muestra, M, AN };
  d.setProperties({
    title: limpio(`Cotización ${D.cliente}`),
    author: limpio(e.nombre),
    subject: limpio(D.items.map(i => i.nombre).join(', ')),
  });
  const papel = () => {
    d.setFillColor(...CREMA);
    d.rect(0, 0, W, ALTO, 'F');
  };
  papel();
  let y = encabezado(H, D, logo);
  const pagina = () => {
    d.addPage();
    papel();
    y = ARRIBA;
  };

  /* espacios: los que quepan juntos en cada hoja, y lo que sobre se reparte entre ellos */
  const chico = D.items.map(it => espacio(H, it, 0).h);
  for (let i = 0; i < D.items.length;) {
    let n = 1,
      usa = chico[i];
    while (i + n < D.items.length && usa + SEP + chico[i + n] <= PIE - y) usa += SEP + chico[i + n++];
    if (usa > PIE - y && y > ARRIBA) {
      pagina(); // solo si ni el más pequeño cabe debajo del encabezado
      continue;
    }
    const mas = Math.max(0, PIE - y - usa) / n;
    for (let k = 0; k < n; k++) {
      const alto = chico[i + k] + mas;
      if (k) {
        d.setDrawColor(...LINEA);
        d.setLineWidth(0.3);
        d.line(M, y - SEP / 2, X2, y - SEP / 2);
      }
      const b = espacio(H, D.items[i + k], alto);
      b.pinta(y);
      if (D.ver && D.items[i + k].imgs[0]) {
        const t = 'Verlo en 3D en tu celular';
        F('bold', 8.5, CAFE);
        d.textWithLink(t, X2 - d.getTextWidth(t), y + 5, { url: D.ver });
      }
      y += alto + SEP;
    }
    i += n;
    if (i < D.items.length) pagina();
  }

  /* presupuesto y firma: todo seguido */
  const B = cierre(H, D),
    entre = B.map((b, i) => (!i || b[2] ? 0 : 7)),
    total = B.reduce((a, b, i) => a + b[0] + entre[i], 0);
  if (total > PIE - y) pagina();
  const sueltos = entre.filter(Boolean).length,
    aire = total <= PIE - y ? Math.min(3, (PIE - y - total) / Math.max(1, sueltos)) : 0;
  B.forEach(([h, pinta], i) => {
    y += entre[i] + (entre[i] ? Math.max(0, aire) : 0);
    if (y + h > PIE) pagina();
    pinta(y);
    y += h;
  });

  const n = d.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    d.setPage(i);
    F('normal', 7.5, GRIS);
    txt(`${e.nombre} · Cotización para ${D.cliente}`, M, ALTO - 8);
    txt(`${i} de ${n}`, X2, ALTO - 8, { align: 'right' });
    if (i === n && e.lema) {
      F('italic', 8.5, CAFE);
      txt(e.lema, W / 2, ALTO - 12, { align: 'center' });
    }
  }
  return d.output('blob');
}
window.CHPdf.generar = generar;
