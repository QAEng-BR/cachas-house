/* De las medidas al 3D: qué cajas van en cada pared. */
import * as Cotizar from '../cotizar/publico.js';
import { B } from './base.js';
import { ledDe } from './variantes.js';

/* ─── escena para el 3D ─── */
export function escena(e) {
  const Q = Cotizar,
    RB = B().R,
    G = RB.grosor,
    Z = RB.bajo.zocalo,
    H = e.techo || Q.ALTOS.techo,
    base = Q.colorEsp(e),
    arriba = Q.color2Esp(e) || base;
  const marcos = Q.paredes(e).map(p => {
    const z = Q.zonasDe(e, p.s),
      mods = [],
      extras = [];
    let correderas = null,
      meson = 920;
    if (e.tipo === 'cocina' && (z.bajos || z.altos)) {
      const lay = Q.cocinaDe(e, p, z),
        col = (z.mod || {}).col || {};
      meson = lay.meson;
      for (const m of lay.bajos) {
        if (m.tipo === '_nevera') {
          for (const x of [m.x, m.x + m.w - G]) mods.push({ x, w: G, y: 0, h: H, f: 600, color: col[m.key] || base, solido: true, it: [] });
          continue;
        }
        const torre = /^torre/.test(m.tipo),
          h = torre ? H - lay.Z : RB.bajo.alto;
        mods.push({
          k: m.key,
          x: m.x,
          w: m.w,
          y: lay.Z,
          h,
          f: RB.bajo.fondo,
          color: col[m.key] || base,
          zoc: true,
          techo: torre,
          sinFondo: !torre,
          gola: m.gola,
          it: B().moduloCocina(m.tipo, 'bajo', m.w, h).it,
        });
        if (!torre) extras.push({ x: m.x, w: m.w, y: lay.top0, h: lay.meson - lay.top0 + 10, d: 610, mat: 'meson' });
      }
      for (const m of lay.altos) {
        if (m.tipo === 'ninguna') continue;
        const h = m.h || lay.alac1 - lay.alac0,
          en = m.fijo === 'nevera' ? G + 1 : 0,
          w = m.w - 2 * en,
          d = B().moduloCocina(m.tipo, 'alto', w, h, { campana: lay.campana, sinPanel: !!m.y0 });
        mods.push({
          k: m.key,
          x: m.x + en,
          w,
          y: m.y0 || lay.alac0,
          h,
          f: d.f || RB.alacena.fondo,
          color: col[m.key] || arriba,
          piso: m.tipo !== 'campana',
          it: d.it,
        });
      }
      for (const r of lay.rellenos)
        if (r.zona !== 'alto' || z.altos)
          mods.push({
            x: r.x,
            w: r.w,
            y: r.zona === 'alto' ? lay.alac0 : lay.Z,
            h: r.zona === 'alto' ? lay.alac1 - lay.alac0 : RB.bajo.alto,
            f: r.zona === 'alto' ? RB.alacena.fondo : RB.bajo.fondo,
            color: r.zona === 'alto' ? arriba : base,
            solido: true,
            it: [],
          });
    }
    if (z.closet) {
      const lay = Q.closetDe(e, p, z),
        tp = (z.cl || {}).tipoP,
        conP = tp !== 'corredizas' && tp !== 'walkin';
      const hojas = (n, w, h) => Array.from({ length: n }, (_, i) => ({ k: 'puerta', y: 0, h, x: (i * w) / n, w: w / n }));
      for (const c of lay.cuerpos) {
        const cC = Q.colorDe(e, p, 'c' + c.i, base),
          cM = Q.colorDe(e, p, 'm' + c.i, arriba);
        const it = B()
          .interior(c.dist, lay.alto - 2 * G, c.opt)
          .map(d => ({ ...d, y: d.y + G, ...(d.k === 'cajon' ? { dentro: true } : {}) }));
        mods.push({
          k: 'c' + c.i,
          x: c.x,
          w: c.w,
          y: lay.Z,
          h: lay.alto,
          f: lay.fondo,
          color: cC,
          zoc: true,
          it: it.concat(conP ? hojas(c.nd, c.w, lay.alto) : []),
        });
        if (lay.maletero)
          mods.push({
            k: 'm' + c.i,
            x: c.x,
            w: c.w,
            y: lay.top,
            h: lay.maletero,
            f: lay.fondo,
            color: cM,
            it: tp === 'walkin' ? [] : hojas(c.nd, c.w, lay.maletero),
          });
      }
      if (tp === 'corredizas' && lay.cuerpos.length) {
        const a = lay.cuerpos[0].x,
          u = lay.cuerpos[lay.cuerpos.length - 1],
          W = u.x + u.w - a,
          k = B().corredizas(W, lay.alto);
        correderas = { x: a, w: W, y: lay.Z, h: lay.alto, n: k.n, hw: k.hw, z: lay.fondo, color: Q.colorDe(e, p, 'pc', base) };
      }
      Q.bajosVentana(e, p, z).forEach((v, i) =>
        mods.push({
          k: 'bv' + i,
          x: v.x,
          w: v.w,
          y: Z,
          h: v.h,
          f: lay.fondo,
          color: Q.colorDe(e, p, 'bv' + i, base),
          zoc: true,
          it: B().moduloBajoVentana(v.tipo, v.w, v.h, lay.fondo).it,
        }),
      );
    }
    if (e.tipo === 'tv' && z.mueble) {
      const lay = Q.tvDe(e, p, z),
        y0 = lay.flotante ? lay.piso : Z;
      let zt = 0;
      for (const m of lay.mods)
        mods.push({
          k: 'm' + m.i,
          x: m.x,
          w: m.w,
          y: y0,
          h: lay.alto,
          f: lay.fondo,
          color: Q.colorDe(e, p, 'm' + m.i, base),
          zoc: !lay.flotante,
          it: B().moduloTV(m.tipo, m.w, lay.alto, lay.fondo).it,
        });
      for (const v of lay.verts)
        mods.push({
          k: 'v' + v.lado,
          x: v.x,
          w: v.w,
          y: v.piso,
          h: v.h,
          f: v.f,
          color: Q.colorDe(e, p, 'v' + v.lado, arriba),
          zoc: v.apoyo === 'piso',
          it: B().moduloVertical(v.tipo, v.w, v.h, v.f, v.apoyo).it,
        });
      if (lay.rec) {
        const r = lay.rec;
        if (r.fondo) extras.push({ x: r.x, w: r.w, y: r.y, h: r.h, d: 6, mat: 'oscuro' });
        for (let k = 0; k < r.n; k++)
          extras.push({ x: r.x0 + k * (r.la + r.sep), w: r.la, y: r.y, h: r.h, z: 6, d: 15, color: Q.colorDe(e, p, 'rec', arriba) });
        zt = 21;
      }
      if (lay.tabla) {
        extras.push({ ...lay.tabla, z: zt, d: 18, color: Q.colorDe(e, p, 'tabla', arriba) });
        zt += 18;
      }
      extras.push({ k: 'tv', ...lay.tv, z: zt + 6, d: 40, mat: 'negro', luz: true });
    }
    for (const [si, m] of (z.sueltos || []).entries()) {
      const d = B().moduloSuelto(m),
        S = B().SUELTOS[m.cat],
        pisa = m.piso === Z && /^(bajo|torre|closet|vertical)$/.test(m.cat);
      mods.push({
        k: 's' + (si + 1),
        x: m.x,
        w: m.w,
        y: m.piso,
        h: m.h,
        f: S.fijoF ? S.f : m.f || S.f,
        color: m.color || (/^(alto|maletero)$/.test(m.cat) ? arriba : base),
        zoc: pisa,
        it: d.it.map(i => (m.cat === 'closet' && i.k === 'cajon' ? { ...i, dentro: true } : i)),
      });
    }
    ledDe(e, p, z).forEach(l => extras.push({ k: 'led', ...l, d: 12 }));
    return {
      ax: p.a.x,
      ay: p.a.y,
      dx: p.dx,
      dy: p.dy,
      nx: p.nx,
      ny: p.ny,
      l: p.s.l,
      isla: !!p.t.isla,
      mods,
      extras,
      correderas,
      bloques: e.bloques.filter(b => b.p === p.s.id).map(b => ({ t: b.t, d: b.d, w: b.w, piso: b.piso, alto: b.alto, my: meson })),
    };
  });
  return { techo: H, marcos };
}
