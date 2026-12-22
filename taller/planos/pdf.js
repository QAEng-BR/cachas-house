/* Los planos en PDF. */
import { herrajes, piezas, todas } from './datos.js';
import { vFrente, vLado, vPared, vPuertas } from './dibujos.js';
import { encajar, escena, herr } from './hojas.js';
import { fmt } from './base.js';

/* ─── PDF ─── hoja A4 acostada con cajetín, como las láminas de LayOut */
const EST = {
  tabla: [[90, 70, 50], 0.18, [236, 222, 203]],
  frente: [[120, 90, 60], 0.18, [250, 244, 235]],
  caja: [[60, 54, 48], 0.25, [255, 255, 255]],
  fondo: [[60, 54, 48], 0.25, [252, 251, 249]],
  fondo6: [[90, 70, 50], 0.12, [214, 196, 172]],
  vidrio: [[90, 130, 150], 0.15, [228, 240, 245]],
  equipo: [[130, 130, 130], 0.12, [240, 240, 240]],
  metal: [[110, 115, 120], 0.12, [205, 210, 214]],
  luz: [[200, 150, 20], 0.05, [255, 214, 90]],
  negro: [[30, 30, 30], 0.1, [60, 60, 60]],
  cota: [[31, 78, 121], 0.13],
  guia: [[150, 175, 200], 0.08],
  guion: [[160, 140, 120], 0.1],
  fino: [[80, 80, 80], 0.1],
};
/** @param {(texto: string) => void} [avisar] */
export async function pdf(d, avisar = () => {}) {
  const doc = await window.CHPdf.documento({ orientation: 'landscape' }),
    W = 297,
    H = 210,
    M = 9,
    PIE = 17,
    limpio = window.CHPdf.limpio;
  const F = (est, t, c = [38, 34, 30]) => {
      doc.setFont('Poppins', est);
      doc.setFontSize(t);
      doc.setTextColor(...c);
    },
    tx = (t, x, y, o) => doc.text(Array.isArray(t) ? t : limpio(t), x, y, o);
  const T = todas(d),
    hojas = [];
  d.espacios.forEach((e, ei) => {
    e.paredes.forEach(p => hojas.push({ tipo: 'pared', e, p }));
    T.filter(h => h.ei === ei).forEach(h => hojas.push({ tipo: 'mod', e, h }));
    if (e.otras.length) hojas.push({ tipo: 'otras', e });
  });
  const cajetin = (cod, tit, sub) => {
    doc.setDrawColor(60, 54, 48);
    doc.setLineWidth(0.35);
    doc.rect(M, M, W - 2 * M, H - 2 * M);
    doc.line(M, H - M - PIE, W - M, H - M - PIE);
    [M + 30, 128, 204, 252].forEach(x => doc.line(x, H - M - PIE, x, H - M));
    F('bold', cod.length > 4 ? 13 : 20);
    tx(cod, M + 15, H - M - PIE / 2 + 2.6, { align: 'center' });
    F('bold', 10);
    tx(doc.splitTextToSize(limpio(tit), 60)[0], M + 33, H - M - 10);
    F('normal', 7.5, [110, 104, 98]);
    tx(sub, M + 33, H - M - 4.8);
    F('bold', 8.5);
    tx(doc.splitTextToSize(limpio(d.cliente), 72)[0], 131, H - M - 10.5);
    F('normal', 7.5, [110, 104, 98]);
    tx(doc.splitTextToSize(limpio(d.lugar), 72)[0] || '', 131, H - M - 5);
    F('normal', 7.5, [110, 104, 98]);
    tx('Medidas en milímetros', 207, H - M - 10.5);
    tx(new Date(d.fecha).toLocaleDateString('es-CO'), 207, H - M - 5);
    F('bold', 9);
    tx(window.CH.MARCA.nombre, 255, H - M - 10.5);
  };
  const pintar = (q, bx, by, bw, bh) => {
    // centra el dibujo en su recuadro (by = arriba)
    const { v, k } = q,
      ox = bx + (bw - v.w * k) / 2 - v.x * k,
      oy = by + (bh + v.h * k) / 2 + v.y * k,
      X = x => ox + x * k,
      Y = y => oy - y * k;
    for (const p of v.L.P) {
      if (p[0] === 'r') {
        const s = EST[p[5]];
        doc.setDrawColor(...s[0]);
        doc.setLineWidth(s[1]);
        doc.setFillColor(...s[2]);
        if (p[3] > 0 && p[4] > 0) doc.rect(X(p[1]), Y(p[2] + p[4]), p[3] * k, p[4] * k, 'FD');
      } else if (p[0] === 'l') {
        const s = EST[p[5]] || EST.fino;
        doc.setDrawColor(...s[0]);
        doc.setLineWidth(s[1]);
        if (p[5] === 'guion') doc.setLineDashPattern([1, 0.8], 0);
        doc.line(X(p[1]), Y(p[2]), X(p[3]), Y(p[4]));
        if (p[5] === 'guion') doc.setLineDashPattern([], 0);
      } else {
        const o = p[4],
          t = v.L.u * k * (o.s || 1) * 2.835,
          c = o.k === 'cota' ? [31, 78, 121] : o.k === 'cod' ? [138, 60, 10] : [120, 112, 104];
        F(o.k === 'gris' ? 'normal' : 'bold', t, c);
        const w = doc.getTextWidth(limpio(p[3])),
          hh = (t / 2.835) * 0.36;
        if (o.giro) tx(p[3], X(p[1]) + hh, Y(p[2]) + w / 2, { angle: 90 });
        else tx(p[3], X(p[1]) - (o.a === 'i' ? 0 : o.a === 'f' ? w : w / 2), Y(p[2]) + hh);
      }
    }
  };
  const tablaPdf = (pz, hj, notas, x, y0, ancho, seguir) => {
    let y = y0;
    const col = [x, x + ancho - 57, x + ancho - 46, x + ancho - 21, x + ancho - 13.5],
      tope = H - M - PIE - 4;
    const cab = () => {
      F('bold', 7.2, [110, 104, 98]);
      ['Pieza', 'Cant.', 'Largo × ancho', 'Gr.', 'Cantos'].forEach((t, i) => tx(t, col[i], y));
      y += 1.4;
      doc.setDrawColor(190, 180, 168);
      doc.setLineWidth(0.2);
      doc.line(x, y, x + ancho, y);
      y += 3.6;
    };
    const cabe = h => {
      if (y + h > tope) {
        y = seguir();
        cab();
      }
    };
    F('bold', 10);
    tx('Piezas', x, y);
    y += 5;
    cab();
    for (const p of pz) {
      F('normal', 6.2);
      const det = p[6] ? doc.splitTextToSize(limpio(p[6]), ancho - 60) : [];
      F('bold', 7.6);
      const nom = doc.splitTextToSize(limpio(p[0]), ancho - 60),
        h = nom.length * 3.3 + det.length * 2.6 + 1.6;
      cabe(h);
      tx(nom, x, y);
      F('normal', 7.6);
      tx(String(p[1]), col[1] + 6, y, { align: 'right' });
      tx(`${fmt(p[2])} × ${fmt(p[3])}`, col[2], y);
      tx(String(p[4]), col[3], y);
      tx(p[5], col[4], y);
      if (det.length) {
        F('normal', 6.2, [120, 112, 104]);
        tx(det, x, y + nom.length * 3.3 - 0.4);
      }
      y += h;
      doc.setDrawColor(228, 221, 212);
      doc.setLineWidth(0.1);
      doc.line(x, y - 2.4, x + ancho, y - 2.4);
    }
    const bloque = (tit, ls) => {
      if (!ls.length) return;
      y += 2.5;
      if (y + 9 > tope) y = seguir();
      F('bold', 8.6);
      tx(tit, x, y);
      y += 4.2;
      ls.forEach(t => {
        F('normal', 7.2);
        const l = doc.splitTextToSize(limpio(t), ancho - 3);
        if (y + l.length * 3.2 > tope) y = seguir();
        doc.setFillColor(150, 98, 58);
        doc.circle(x + 0.7, y - 0.9, 0.5, 'F');
        tx(l, x + 2.6, y);
        y += l.length * 3.2 + 0.9;
      });
    };
    bloque('Herrajes', hj.map(herr));
    bloque('Para armar', notas);
    return y;
  };
  let primera = true,
    k = 0;
  for (const q of hojas) {
    avisar(`Haciendo los planos… ${++k} de ${hojas.length}`);
    if (!primera) doc.addPage('a4', 'landscape');
    primera = false;
    if (q.tipo === 'pared') {
      cajetin('P' + q.p.n, q.e.n, `Pared ${q.p.n}: dónde va cada módulo`);
      pintar(encajar(vPared, [q.p, q.e.H], W - 2 * M - 8, H - 2 * M - PIE - 8, 2.9), M + 4, M + 4, W - 2 * M - 8, H - 2 * M - PIE - 8);
      if (q.e.nota) {
        F('normal', 7.5, [110, 104, 98]);
        tx(doc.splitTextToSize(limpio('Notas de la visita: ' + q.e.nota), W - 2 * M - 10)[0], M + 4, H - M - PIE - 2.5);
      }
      continue;
    }
    if (q.tipo === 'otras') {
      const otra = () => {
        doc.addPage('a4', 'landscape');
        cajetin('+', q.e.n, 'Piezas que no van en un módulo');
        return M + 9;
      };
      cajetin('+', q.e.n, 'Piezas que no van en un módulo');
      let y = M + 9;
      const J = window.CHBiblio.juntar(
        q.e.otras.map(o => ({
          piezas: o.pz.map(p => ({
            nombre: p[0],
            cant: p[1],
            largo: p[2],
            ancho: p[3],
            grosor: p[4],
            cantos: p[5],
            detalle: [p[6], `pared ${o.p}`, o.co].filter(Boolean).join(' · '),
          })),
          herrajes: o.hj.map(h => ({ nombre: h[0], cant: h[1], unidad: h[2] })),
        })),
      );
      tablaPdf(piezas(J), herrajes(J), [], M + 5, y, W - 2 * M - 10, otra);
      continue;
    }
    const m = q.h,
      xT = 187,
      aT = W - M - xT - 4,
      sub = `${q.e.n} · pared ${m.p} · ${m.co || 'color por definir'} · ${fmt(m.w)} × ${fmt(m.h)} × ${fmt(m.f)}`,
      pag = () => cajetin(m.c, m.n, sub);
    pag();
    doc.setDrawColor(190, 180, 168);
    doc.setLineWidth(0.2);
    doc.line(xT - 3, M, xT - 3, H - M - PIE);
    const bw = (xT - 3 - M) / 2,
      bh = (H - 2 * M - PIE) / 2,
      cajas = [
        [M, M],
        [M + bw, M],
        [M, M + bh],
        [M + bw, M + bh],
      ],
      vs = [vFrente, vPuertas, vLado].map(f => encajar(f, [m], bw - 8, bh - 13, 2.5));
    const orden = [vs[0], vs[1], vs[2]];
    orden.forEach((v, i) => {
      const [x, y] = cajas[i];
      if (!v) return;
      F('bold', 8);
      tx(v.v.t, x + 4, y + 5.5);
      pintar(v, x + 4, y + 8, bw - 8, bh - 13);
    });
    const z = vs[1] ? cajas[3] : cajas[1];
    try {
      const im = await window.CHTres.foto(escena(m, true), { w: 760, h: 640, abierto: true, espera: 30 });
      const a = Math.min(bw - 8, ((bh - 13) * im.w) / im.h);
      F('bold', 8);
      tx('En 3D (sin puertas)', z[0] + 4, z[1] + 5.5);
      doc.addImage(im.data, 'JPEG', z[0] + (bw - a) / 2, z[1] + 8, a, (a * im.h) / im.w, undefined, 'FAST');
    } catch (e) {
      /* equipo sin 3D: quedan las otras vistas */
    }
    tablaPdf(m.pz, m.hj, m.no, xT, M + 6, aT, () => {
      doc.addPage('a4', 'landscape');
      pag();
      return M + 7;
    });
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    F('normal', 7.5, [110, 104, 98]);
    tx(`Hoja ${i} de ${n}`, 255, H - M - 5);
  }
  return doc.output('blob');
}
