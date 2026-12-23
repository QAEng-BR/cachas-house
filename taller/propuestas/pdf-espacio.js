/* Un espacio en la cotización: imágenes, acabados, qué lleva y dibujo con medidas. Se acomoda al alto que le den, para que la hoja quede llena. */

export const TINTA = [38, 34, 30],
  GRIS = [120, 112, 104],
  CAFE = [150, 98, 58],
  CREMA = [246, 241, 234],
  LINEA = [214, 204, 192];
export const mm = n => Math.round(n).toLocaleString('es-CO');

/* ─── dibujo con medidas ─── */
function pared({ d, F, txt }, { p, k, w }, x, piso) {
  const R = (a, b, c2, d2, est) => d.rect(x + a * k, piso - (b + d2) * k, c2 * k, d2 * k, est);
  d.setLineWidth(0.15);
  d.setDrawColor(...LINEA);
  d.setFillColor(...CREMA);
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
}
/* las paredes en filas, todas a la misma escala: hasta `alto` de altura. Devuelve lo que mide y cómo se pinta */
function medidas(H, ps, nombre, ancho, alto) {
  const util = ancho - 8,
    gap = 10,
    k = Math.min(...ps.map(p => Math.min(alto / p.h, util / p.l))),
    filas = [];
  let usa = Infinity;
  for (const p of ps) {
    const w = p.l * k;
    if (usa + gap + w > util + 0.01) {
      filas.push([]);
      usa = -gap;
    }
    filas[filas.length - 1].push({ p, k, w });
    usa += gap + w;
  }
  const hs = filas.map(f => Math.max(...f.map(q => q.p.h * k)));
  return {
    h: 7 + hs.reduce((a, b) => a + b + 13, 0),
    pinta(x0, y) {
      H.F('bold', 9);
      H.txt(nombre, x0, y + 3);
      y += 7;
      filas.forEach((f, i) => {
        const libre = util - f.reduce((a, q) => a + q.w, 0) - gap * (f.length - 1);
        let xx = x0 + 8 + (ancho > 120 ? libre / 2 : 0);
        for (const q of f) {
          pared(H, q, xx, y + hs[i]);
          xx += q.w + gap;
        }
        y += hs[i] + 13;
      });
    },
  };
}
/* ─── acabados y qué lleva ─── */
function info(H, it, ancho) {
  const { d, F, txt, lineas } = H,
    cols = Math.max(1, Math.floor(ancho / 38)),
    cw = ancho / cols,
    fc = Math.ceil(it.colores.length / cols),
    vin = String(it.vinetas || '')
      .split('\n')
      .map(v => v.trim())
      .filter(Boolean),
    dos = ancho > 120 ? 2 : 1, // a lo ancho de la hoja, la lista va en dos columnas
    vw = ancho / dos;
  F('normal', 8.5);
  const lv = vin.map(v => lineas(v, vw - 6)),
    hs = lv.map(l => l.length * 4.1 + 1.3),
    mitad = Math.ceil(lv.length / dos),
    hv = Math.max(0, ...Array.from({ length: dos }, (_, c) => hs.slice(c * mitad, (c + 1) * mitad).reduce((a, b) => a + b, 0)));
  F('italic', 7.8);
  const ln = it.nota ? lineas(it.nota, ancho) : [];
  return {
    h: (fc ? 6 + fc * 13 + 1 : 0) + (lv.length ? 7.5 + hv : 0) + (ln.length ? ln.length * 3.8 + 1 : 0),
    pinta(x, y) {
      if (fc) {
        F('bold', 9);
        txt('Acabados', x, y + 3);
        y += 6;
        it.colores.forEach((c, i) => {
          const xx = x + (i % cols) * cw,
            yy = y + Math.floor(i / cols) * 13;
          H.muestra(c, xx, yy);
          F('normal', 8.5);
          txt(c, xx + 14, yy + 5);
          F('normal', 7.5, GRIS);
          txt('Melamina RH', xx + 14, yy + 9);
        });
        y += fc * 13 + 1;
      }
      if (lv.length) {
        F('bold', 9);
        txt('Qué lleva', x, y + 3);
        y += 7.5;
        F('normal', 8.5);
        lv.forEach((l, i) => {
          const c = Math.floor(i / mitad),
            yy = y + hs.slice(c * mitad, i).reduce((a, b) => a + b, 0);
          d.setFillColor(...CAFE);
          d.circle(x + c * vw + 0.8, yy - 1.1, 0.6, 'F');
          txt(l, x + c * vw + 3.6, yy);
        });
        y += hv;
      }
      if (ln.length) {
        F('italic', 7.8, GRIS);
        txt(ln, x, y + 1);
      }
    },
  };
}
/* ─── el espacio completo ───
   Se prueban varios tamaños, del más grande al más pequeño, y se queda el primero que cabe en `alto`; lo que sobre se reparte entre sus partes. */
export function espacio(H, it, alto) {
  const { M, AN, F, txt, lineas } = H,
    [a, b] = it.imgs,
    sep = 5,
    nom = 'Medidas (mm)';
  F('normal', 9.5);
  const desc = lineas(it.desc, AN),
    cab = 9 + desc.length * 4.8;
  const arma = (h1, hp, junto) => {
    /** @type {[number, (y: number) => void][]} */
    const partes = [];
    const conDibujo = it.planos.length > 0;
    if (a && b && junto) {
      /* las dos imágenes lado a lado, y debajo la información junto a las medidas */
      const h = Math.min((AN - 8) / (a.w / a.h + b.w / b.h), h1),
        wa = (h * a.w) / a.h,
        wb = (h * b.w) / b.h,
        x = M + (AN - wa - wb - 8) / 2;
      partes.push([h + 5, y => (H.foto(a, x, y, wa, h), H.foto(b, x + wa + 8, y, wb, h))]);
      const wi = conDibujo ? 78 : AN,
        nf = info(H, it, wi),
        md = conDibujo && medidas(H, it.planos, nom, AN - wi - 8, hp);
      partes.push([Math.max(nf.h, md ? md.h : 0), y => (nf.pinta(M, y), md && md.pinta(M + wi + 8, y))]);
    } else {
      if (a) {
        const h = Math.min(h1, (AN * a.h) / a.w),
          w = (h * a.w) / a.h;
        partes.push([h + 5, y => H.foto(a, M + (AN - w) / 2, y, w, h)]);
      }
      if (b) {
        const h = Math.min((100 * b.h) / b.w, 62),
          w = (h * b.w) / b.h,
          nf = info(H, it, AN - 108);
        partes.push([Math.max(h + 5, nf.h), y => (H.foto(b, M + (100 - w) / 2, y, w, h), nf.pinta(M + 108, y))]);
      } else {
        const nf = info(H, it, AN);
        partes.push([nf.h, y => nf.pinta(M, y)]);
      }
      if (conDibujo) {
        const md = medidas(H, it.planos, nom, AN, hp);
        partes.push([md.h, y => md.pinta(M, y)]);
      }
    }
    return { partes, h: cab + partes.reduce((s, p) => s + p[0], 0) + sep * (partes.length - 1) };
  };
  let r = arma(58, 30, false);
  const probar = (junto, h1s, hps) => {
    for (const h1 of h1s)
      for (const hp of hps) {
        r = arma(h1, hp, junto);
        if (r.h <= alto) return true;
      }
    return false;
  };
  const baja = (de, a2, paso) => Array.from({ length: Math.floor((de - a2) / paso) + 1 }, (_, i) => de - i * paso);
  probar(false, baja(105, 58, 3), [46, 40, 34, 30]) || (a && b && probar(true, baja(70, 34, 4), [44, 38, 32, 26, 22]));
  const aire = Math.max(0, Math.min(9, (alto - r.h) / r.partes.length)); // lo que sobra, entre las partes
  return {
    h: r.h,
    pinta(y) {
      F('bold', 16);
      txt(it.nombre, M, y + 5);
      F('normal', 9.5, GRIS);
      txt(desc, M, y + 11);
      y += cab + aire;
      r.partes.forEach(([h, p]) => {
        p(y);
        y += h + sep + aire;
      });
    },
  };
}
