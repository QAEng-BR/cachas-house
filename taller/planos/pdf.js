/* Los planos en PDF. */
import { herrajes, piezas, todas } from './datos.js';
import { vFrente, vLado, vPared, vPuertas } from './dibujos.js';
import { cajonesDe, vArmado, vCajon } from './armado.js';
import { ubicable, vUbica } from './ubicacion.js';
import { codigos, encajar, escenaEspacio, herr } from './hojas.js';
import { corto, fmt } from './base.js';

/* ─── PDF ─── hoja A4 acostada con cajetín, como las láminas de LayOut */
const EST = {
  'u-pared': [[205, 200, 194], 0.08, [250, 249, 247]],
  'u-mod': [[150, 145, 140], 0.09, [255, 255, 255]],
  'u-tv': [[150, 145, 140], 0.09, [225, 223, 220]],
  'u-on': [[160, 28, 20], 0.16, [240, 128, 116]],
  top: [[90, 70, 50], 0.14, [247, 238, 225]],
  der: [[90, 70, 50], 0.14, [205, 181, 148]],
  fre: [[90, 70, 50], 0.14, [233, 216, 191]],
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
    if (e.paredes.length && e.paredes[0].g) hojas.push({ tipo: 'vista', e });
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
    F('bold', cod.length > 12 ? 7 : cod.length > 4 ? 11 : 20);
    if (cod.length > 16) cod = cod.split(' · ')[0] + ' +' + (cod.split(' · ').length - 1);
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
      if (p[0] === 'p') {
        const s = EST[p[2]],
          q = p[1].map(([x, y]) => [X(x), Y(y)]);
        doc.setDrawColor(...s[0]);
        doc.setLineWidth(s[1]);
        doc.setFillColor(...s[2]);
        doc.setLineJoin('round');
        doc.lines(
          q.slice(1).map((a, i) => [a[0] - q[i][0], a[1] - q[i][1]]),
          q[0][0],
          q[0][1],
          [1, 1],
          'FD',
          true,
        );
      } else if (p[0] === 'r') {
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
          c = o.k === 'cota' ? [31, 78, 121] : o.k === 'cod' ? [138, 60, 10] : o.k === 'pieza' ? [38, 34, 30] : [120, 112, 104];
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
      const det = p[6] ? doc.splitTextToSize(limpio(corto(p[6])), ancho - 60) : [];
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
        if (y + l.length * 3.2 > tope) {
          y = seguir();
          F('normal', 7.2);
        }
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
    if (q.tipo === 'vista') {
      cajetin('3D', q.e.n, 'Vista principal');
      try {
        const im = await window.CHTres.foto(escenaEspacio(q.e), { w: 1500, h: 900, espera: 30 }),
          bw = W - 2 * M - 6,
          bh = H - 2 * M - PIE - 6,
          k = Math.min(bw / im.w, bh / im.h);
        doc.addImage(im.data, 'JPEG', M + 3 + (bw - im.w * k) / 2, M + 3 + (bh - im.h * k) / 2, im.w * k, im.h * k, undefined, 'FAST');
      } catch (e) {
        F('normal', 9, [110, 104, 98]);
        tx('Este equipo no pudo hacer el 3D.', W / 2, H / 2, { align: 'center' });
      }
      continue;
    }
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
      xT = 201,
      aT = W - M - xT - 4,
      iguales = m.cs.length > 1 ? ` · SON ${m.cs.length} MÓDULOS IGUALES` : '',
      sub = `${q.e.n} · pared ${m.ps.join(' y ')} · ${m.co || 'color por definir'}`,
      pag = () => cajetin(codigos(m), m.n, sub);
    pag();
    doc.setDrawColor(190, 180, 168);
    doc.setLineWidth(0.2);
    doc.line(xT - 3, M, xT - 3, H - M - PIE);
    /* arriba el armado con los nombres y, al lado, dónde va y sus cajones; abajo frente, puertas y corte */
    const aw = xT - 3 - M,
      ah = 104,
      bh = H - 2 * M - PIE - ah,
      cj = cajonesDe(m).slice(0, 3),
      donde = ubicable(d, m),
      uh = donde ? (cj.length > 1 ? 38 : 46) : 0,
      cw = donde || cj.length ? 66 : 0;
    F('bold', 8.5);
    tx(`Armado, sin puertas · ${fmt(m.w)} × ${fmt(m.h)} × ${fmt(m.f)} mm${iguales}`, M + 4, M + 5.5);
    pintar(encajar(vArmado, [m], aw - cw - 8, ah - 12, 2.7), M + 4, M + 8, aw - cw - 8, ah - 12);
    if (donde) {
      F('bold', 7.6);
      tx('Dónde va', xT - 3 - cw, M + 5.5);
      pintar(encajar(vUbica, [q.e, new Set(m.cp)], cw - 4, uh - 9, 1), xT - 3 - cw, M + 7, cw - 4, uh - 9);
    }
    cj.forEach((c, i) => {
      const h = (ah - 6 - uh) / cj.length,
        alto = Math.min(h, 60) - 7,
        v = encajar(vCajon, [c], cw - 4, alto, 2.1),
        y = M + 5 + uh + i * h;
      F('bold', 7.4);
      tx(v.v.t, xT - 3 - cw, y + 1);
      pintar(v, xT - 3 - cw, y + 2, cw - 4, alto);
    });
    doc.setDrawColor(228, 221, 212);
    doc.line(M, M + ah, xT - 3, M + ah);
    const vs = [vFrente, vPuertas, vLado].map(f => encajar(f, [m], aw / 3 - 5, bh - 11, 2.1)).filter(Boolean),
      bw = aw / vs.length;
    vs.forEach((v, i) => {
      F('bold', 7.6);
      tx(v.v.t, M + i * bw + 4, M + ah + 5);
      pintar(v, M + i * bw + 2.5, M + ah + 7, bw - 5, bh - 11);
    });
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
