/* Un módulo: caja, puertas, cajones, entrepaños y luces. */
import { estado } from './estado.js';
import { G, S, T } from './cargar.js';
import { matsDe } from './materiales.js';

/* caja con la veta a tamaño real (una foto ≈ 90 cm) */

const al = () => (estado.azar = (estado.azar * 16807) % 2147483647) / 2147483647; // cada pieza toma otra parte de la tabla: la veta no se repite
function caja(w, h, d, mat) {
  const g = new T.BoxGeometry(w * S, h * S, d * S),
    uv = g.attributes.uv,
    K = 900;
  const cara = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  const u0 = al(),
    v0 = al();
  for (let f = 0; f < 6; f++)
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, u0 + (uv.getX(k) * cara[f][0]) / K, v0 + (uv.getY(k) * cara[f][1]) / K);
    }
  const m = new T.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const filo = m => {
  m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry), estado.LIN));
  return m;
}; // línea fina en el borde de puertas y cajones
export function pon(grupo, w, h, d, x, y, z, mat) {
  const m = caja(w, h, d, mat);
  m.position.set((x + w / 2) * S, (y + h / 2) * S, (z + d / 2) * S);
  grupo.add(m);
  return m;
}
/* ─── un módulo: caja, entrepaños, frentes que se abren ─── */
export function modulo(gr, m, esp, F, cache, movs, luces) {
  const W = m.w,
    H = m.h,
    D = m.f,
    g = new T.Group();
  g.position.set(m.x * S, m.y * S, 0);
  gr.add(g);
  const mat = matsDe(m.color, cache);
  if (m.solido) {
    pon(g, W, H, D, 0, 0, 0, mat);
    return;
  }
  /* fila de bajos: los laterales del medio llevan rebaje y la gola pasa de largo */
  const gl = m.gola,
    ri = gl && (esp ? gl.d : gl.i),
    rd = gl && (esp ? gl.i : gl.d);
  const lateral = (x, reb) => {
    pon(g, G, H - (reb ? 80 : 0), D, x, 0, 0, mat);
    if (reb) pon(g, G, 80, D - 75, x, H - 80, 0, mat);
  };
  lateral(0, ri);
  lateral(W - G, rd);
  if (m.piso !== false) pon(g, W - 2 * G, G, D, G, 0, 0, mat);
  if (m.techo !== false) pon(g, W - 2 * G, G, D, G, H - G, 0, mat);
  if (m.sinFondo)
    for (const y of [G, H - 100]) pon(g, W - 2 * G, 100, G, G, y, 0, mat); // bajos de cocina: 2 amarres atrás en vez de fondo
  else pon(g, W - 2 * G, H, 6, G, 0, 8, mat);
  if (m.zoc) pon(g, W, m.y, 18, 0, -m.y, D - 60, F.zoc);
  const espejo = it => (esp && it.w != null ? { ...it, x: W - (it.x || 0) - it.w } : it);
  const puertas = m.it.filter(i => i.k === 'puerta' || i.k === 'vidrio').length;
  for (const raw of m.it) {
    const it = espejo(raw),
      y = it.y || 0;
    if (it.k === 'ent' || it.k === 'entrepano' || it.k === 'entfijo') pon(g, W - 2 * G, G, D - 40, G, y, 14, mat);
    else if (it.k === 'tubo') {
      const c = new T.Mesh(new T.CylinderGeometry(0.0125, 0.0125, (W - 2 * G - 20) * S, 12), F.tubo);
      c.rotation.z = Math.PI / 2;
      c.position.set((W / 2) * S, y * S, (D / 2) * S);
      g.add(c);
    } else if (it.k === 'zapato') {
      const z = pon(g, W - 2 * G, G, D - 60, G, y, 20, mat);
      z.rotation.x = -0.28;
    } else if (it.k === 'pantalon') {
      for (let x = 60; x < W - 60; x += 70) pon(g, 12, 6, D - 120, x, y + it.h - 60, 60, F.acero);
    } else if (it.k === 'horno' || it.k === 'micro') {
      pon(g, W - 2 * G - 20, it.h - 20, D - 60, G + 10, y + 10, 40, F.negro);
      pon(g, W - 2 * G - 120, 14, 24, G + 60, y + it.h - 70, D - 18, F.acero);
    } else if (it.k === 'campanaEmp') pon(g, it.w, it.h, D - 60, (W - it.w) / 2, y, 30, F.acero);
    else if (it.k === 'gola') {
      const alta = gl && y + it.h > H - 5,
        a = alta && ri ? 0 : G,
        b = alta && rd ? 0 : G;
      pon(g, W - a - b, G, 70, a, y - 30, D - 70, mat);
      pon(g, W - a - b, 70, G, a, y - 30, D - 70, mat);
    } else if (it.k === 'escurridor') pon(g, W - 2 * G - 40, 60, D - 80, G + 20, y, 30, F.acero);
    else if (it.k === 'canasta')
      for (let k = 0; k < 3; k++) pon(g, W - 2 * G - 40, 90, D - 90, G + 20, y + 60 + (k * (it.h - 160)) / 3, 30, F.acero);
    else if (it.k === 'oculto') pon(g, it.w || W, it.h, 18, it.x || 0, y, D - 18, mat);
    else if (it.k === 'led') {
      for (const x of [G + 2, W - G - 8]) {
        const l = pon(g, 6, it.h - 60, 6, x, y + 30, D - 60, F.led);
        l.castShadow = false;
        l.userData.led = true;
      }
      luces.push({ g, x: W / 2, y: y + it.h / 2, z: D * 0.6, r: Math.max(it.h, W) });
    }
  }
  /* frentes: puertas con bisagra, abatibles hacia arriba, cajones que salen */
  for (const raw of m.it) {
    const it = espejo(raw),
      y = it.y || 0;
    if (it.k === 'puerta' || it.k === 'vidrio') {
      const w = (it.w || W) - 3,
        h = it.h - 3,
        x0 = (it.x || 0) + 1.5,
        pv = new T.Group(),
        abat = raw.abatible || (m.abatible && puertas === 1);
      const izq = puertas === 1 ? true : x0 + w / 2 < W / 2;
      const pane = new T.Group();
      if (it.k === 'vidrio') {
        const v = caja(w - 40, h - 40, 5, F.vidrio);
        v.castShadow = false;
        pane.add(v);
        for (const [bw, bh, bx, by] of [
          [w, 20, 0, h / 2 - 10],
          [w, 20, 0, -h / 2 + 10],
          [20, h, -w / 2 + 10, 0],
          [20, h, w / 2 - 10, 0],
        ]) {
          const b = caja(bw, bh, 18, F.marco);
          b.position.set(bx * S, by * S, 0);
          pane.add(b);
        }
      } else pane.add(filo(caja(w, h, 18, mat)));
      if (abat) {
        pv.position.set((x0 + w / 2) * S, (y + h) * S, (D + 9) * S);
        pane.position.set(0, (-h / 2) * S, 0);
      } else {
        pv.position.set((izq ? x0 : x0 + w) * S, (y + 1.5 + h / 2) * S, (D + 9) * S);
        pane.position.set((izq ? w / 2 : -w / 2) * S, 0, 0);
      }
      pv.add(pane);
      g.add(pv);
      const mov = {
        tipo: abat ? 'abatible' : 'puerta',
        obj: pv,
        eje: abat ? 'x' : 'y',
        max: abat ? -1.35 : (izq ? -1 : 1) * (Math.PI / 2), // a 90°: más abiertas se atraviesan con las de al lado
        t: 0,
        a: 0,
      };
      pv.traverse(o => {
        o.userData.mov = mov;
      });
      movs.push(mov);
    } else if (it.k === 'cajon') {
      const dentro = it.dentro,
        w = (dentro ? W - 2 * G : W) - 3,
        h = it.h - 3,
        x0 = (dentro ? G : 0) + 1.5,
        dz = dentro ? D - 28 : D,
        cj = new T.Group();
      const fr = filo(caja(w, h, 18, mat));
      fr.position.set((x0 + w / 2) * S, (y + h / 2) * S, (dz + 9) * S);
      cj.add(fr);
      const prof = Math.min(450, D - 60);
      const b = caja(w - 50, Math.max(40, h - 60), prof, F.cajon);
      b.position.set((x0 + w / 2) * S, (y + h / 2 - 10) * S, (dz - prof / 2) * S);
      cj.add(b);
      if (!m.it.some(i => i.k === 'gola')) {
        const linea = caja(w * 0.4, 8, 4, F.oscuro);
        linea.position.set((x0 + w / 2) * S, (y + h - 30) * S, (dz + 19) * S);
        cj.add(linea);
      } // con gola no lleva tirador
      g.add(cj);
      const mov = { tipo: 'cajon', obj: cj, eje: 'z', max: prof * 0.7 * S, t: 0, a: 0, dentro };
      cj.traverse(o => {
        o.userData.mov = mov;
      });
      movs.push(mov);
    }
  }
}
