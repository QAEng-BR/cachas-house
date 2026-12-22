/* Correderas, herrajes, poceta, estufa y electrodomésticos. */
import { S, T } from './cargar.js';
import { matsDe } from './materiales.js';
import { filo, pon } from './modulos.js';

/* closet con puertas corredizas: hojas que se corren una detrás de otra */
export function correderas(gr, c, esp, l, cache, movs) {
  const mat = matsDe(c.color, cache),
    x0 = esp ? l - c.x - c.w : c.x;
  for (let k = 0; k < c.n; k++) {
    const h = pon(gr, c.hw - 4, c.h - 6, 18, x0 + k * (c.hw - 30), c.y + 3, c.z + (k % 2 ? 4 : 26), mat),
      hx = h.position.x;
    filo(h);
    const lado = k === c.n - 1 ? -1 : 1,
      mov = { tipo: 'corrediza', obj: h, eje: 'x0', x0: hx, max: lado * (c.hw - 60) * S, t: 0, a: 0, solo: k % 2 };
    h.userData.mov = mov;
    movs.push(mov);
  }
}
export function extra(gr, x, F, cache, luces) {
  if (x.k === 'led') {
    const l = pon(gr, x.w, x.h, x.d, x.x, x.y, x.z, F.led),
      v = x.h > x.w;
    l.castShadow = false;
    l.userData.led = true;
    if (!v || x.luz)
      luces.push(
        v
          ? { g: gr, x: x.x + x.luz, y: x.y + x.h * 0.6, z: x.lz || x.z, r: 900 }
          : { g: gr, x: x.x + x.w / 2, y: x.y - 120, z: x.z + 40, r: 900 },
      );
    return l;
  }
  const mat = x.color ? matsDe(x.color, cache) : F[x.mat] || F.meson;
  const m = pon(gr, x.w, x.h, x.d, x.x, x.y, x.z || 0, mat);
  if (x.k === 'tv') {
    m.material = F.negro;
    if (x.luz) luces.push({ g: gr, x: x.x + x.w / 2, y: x.y, z: 60, r: x.w });
  }
  return m;
}
/* dibujos planos (hechos con canvas, sin fotos): la poceta del lavaplatos y la cubierta de la estufa */
function dibujoPoceta(g, W, H) {
  const caja2 = (x, y, w, h, r) => {
    g.beginPath();
    g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
  };
  g.fillStyle = '#d4d7d9';
  g.fillRect(0, 0, W, H);
  caja2(W * 0.04, H * 0.17, W * 0.92, H * 0.76, 34);
  const f = g.createLinearGradient(0, H * 0.17, 0, H * 0.93);
  f.addColorStop(0, '#4e5356');
  f.addColorStop(0.35, '#8b9194');
  f.addColorStop(1, '#b4b9bb');
  g.fillStyle = f;
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = '#f3f5f6';
  g.stroke();
  g.beginPath();
  g.arc(W / 2, H * 0.56, 30, 0, 7);
  g.fillStyle = '#2f3335';
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = '#dfe3e5';
  g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(255,255,255,.35)';
  for (const k of [
    [0.1, 0.28],
    [0.9, 0.28],
    [0.1, 0.84],
    [0.9, 0.84],
  ]) {
    g.beginPath();
    g.moveTo(W / 2, H * 0.56);
    g.lineTo(W * k[0], H * k[1]);
    g.stroke();
  }
}
function dibujoEstufa(g, W, H) {
  g.fillStyle = '#17181a';
  g.fillRect(0, 0, W, H);
  g.lineWidth = 6;
  g.strokeStyle = '#8e9396';
  g.strokeRect(5, 5, W - 10, H - 10);
  for (const [a, c, r] of [
    [0.27, 0.3, 62],
    [0.73, 0.3, 50],
    [0.27, 0.72, 50],
    [0.73, 0.72, 62],
  ]) {
    /** @type {[number, string, number][]} aro: tamaño, color y grueso */
    const aros = [
      [1.25, '#6d7276', 5],
      [0.8, '#d9dcdd', 7],
      [0.42, '#c0472b', 12],
    ];
    for (const [k, col, lw] of aros) {
      g.beginPath();
      g.arc(W * a, H * c, r * k, 0, 7);
      g.lineWidth = lw;
      g.strokeStyle = col;
      g.stroke();
    }
  }
  g.fillStyle = '#d9dcdd';
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(W * (0.38 + i * 0.08), H * 0.94, 9, 0, 7);
    g.fill();
  }
}
const laminas = {};
function lamina(gr, dib, w, d, x, y, z) {
  let c = laminas[dib.name];
  if (!c) {
    c = laminas[dib.name] = document.createElement('canvas');
    c.width = 640;
    c.height = 420;
    dib(c.getContext('2d'), 640, 420);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new T.Mesh(new T.PlaneGeometry(w * S, d * S), new T.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.05 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x + w / 2) * S, y * S, (z + d / 2) * S);
  m.receiveShadow = true;
  gr.add(m);
  return m;
}
export function bloque(gr, b, F, l) {
  const x0 = Math.max(0, b.d),
    w = Math.min(b.w, l - x0);
  if (b.t === 'nevera') {
    pon(gr, w - 10, b.alto || 1800, 660, x0 + 5, 0, 10, F.acero);
    pon(gr, w - 10, 8, 4, x0 + 5, (b.alto || 1800) * 0.62, 670, F.oscuro);
    pon(gr, 16, 500, 24, x0 + 40, (b.alto || 1800) * 0.7, 670, F.oscuro);
  } else if (b.t === 'estufa') {
    // cubierta de vidrio con sus quemadores dibujados y parrillas en relieve
    const y = (b.my || 920) + 10,
      an = Math.min(w, 760),
      xe = x0 + (w - an) / 2;
    pon(gr, an, 14, 510, xe, y, 55, F.negro);
    lamina(gr, dibujoEstufa, an, 510, xe, y + 15, 55);
    for (const [a, c] of [
      [0.27, 0.3],
      [0.73, 0.3],
      [0.27, 0.72],
      [0.73, 0.72],
    ]) {
      const q = new T.Mesh(new T.TorusGeometry(0.082, 0.008, 8, 28), F.parrilla);
      q.rotation.x = Math.PI / 2;
      q.position.set((xe + an * a) * S, (y + 30) * S, (55 + 510 * c) * S);
      gr.add(q);
      pon(gr, 190, 9, 12, xe + an * a - 95, y + 26, 55 + 510 * c - 6, F.parrilla);
    }
  } else if (b.t === 'lavaplatos') {
    // poceta de acero vista desde arriba y grifo alto
    const y = (b.my || 920) + 10,
      an = Math.min(w - 40, 760),
      xe = x0 + (w - an) / 2;
    pon(gr, an, 7, 470, xe, y, 75, F.acero);
    lamina(gr, dibujoPoceta, an, 470, xe, y + 8, 75);
    pon(gr, 30, 300, 30, x0 + w / 2 - 15, y, 82, F.acero);
    const a = new T.Mesh(new T.TorusGeometry(0.075, 0.013, 10, 20, Math.PI), F.acero);
    a.rotation.y = -Math.PI / 2;
    a.position.set((x0 + w / 2) * S, (y + 300) * S, 172 * S);
    gr.add(a);
    pon(gr, 26, 60, 26, x0 + w / 2 - 13, y + 242, 234, F.acero);
  } else if (b.t === 'ventana') {
    pon(gr, w, b.alto || 1000, 20, x0, b.piso || 1000, -12, F.ventana);
    for (const [bw, bh, bx, by] of [
      [w + 60, 40, x0 - 30, (b.piso || 1000) - 40],
      [w + 60, 40, x0 - 30, (b.piso || 1000) + (b.alto || 1000)],
      [40, (b.alto || 1000) + 80, x0 - 40, (b.piso || 1000) - 40],
      [40, (b.alto || 1000) + 80, x0 + w, (b.piso || 1000) - 40],
      [16, b.alto || 1000, x0 + w / 2 - 8, b.piso || 1000],
    ])
      pon(gr, bw, bh, 34, bx, by, -8, F.marco);
  } else if (b.t === 'puerta') {
    pon(gr, w, b.alto || 2100, 30, x0, 0, -6, F.puertaMuro);
    pon(gr, 20, 120, 20, x0 + w - 70, 950, 24, F.acero);
  } else if (b.t === 'columna') pon(gr, w, b.techo || 2400, 300, x0, 0, 0, F.pared);
}
