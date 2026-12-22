/* Medidas dibujadas dentro del 3D. */
import { S, T } from './cargar.js';

/* medidas generales sobre el 3D: ancho y alto de los muebles de cada pared y su fondo (el detalle va en el plano 2D) */
function rotulo(t) {
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = 256;
  c.height = 80;
  g.font = '700 44px Poppins, sans-serif';
  const w = Math.min(250, g.measureText(t).width + 34);
  g.fillStyle = '#1F4E79';
  g.beginPath();
  g.roundRect ? g.roundRect((256 - w) / 2, 8, w, 64, 14) : g.rect((256 - w) / 2, 8, w, 64);
  g.fill();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, 128, 42);
  const m = new T.CanvasTexture(c);
  m.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map: m, depthTest: false, toneMapped: false, sizeAttenuation: false }));
  s.scale.set(0.105, 0.0328, 1);
  s.renderOrder = 9;
  return s;
}
const NO = () => {}; // las medidas no estorban al tocar una puerta
export function cotas(gr, p, flip, primero, ultimo) {
  const ms = p.mods.filter(m => m.w >= 60);
  if (!ms.length) return null;
  const g = new T.Group(),
    mat = new T.LineBasicMaterial({ color: 0x1f4e79, depthTest: false }),
    cm = v => (Math.round(v) / 10).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' cm';
  const x0 = Math.min(...ms.map(m => flip(m.x, m.w))),
    x1 = Math.max(...ms.map(m => flip(m.x, m.w) + m.w)),
    y0 = Math.min(...ms.map(m => (m.zoc ? 0 : m.y))),
    y1 = Math.max(...ms.map(m => m.y + m.h)),
    f = Math.max(...ms.map(m => m.f));
  const V = (x, y, z) => new T.Vector3(x * S, y * S, z * S);
  const linea = (a, b, t, tic) => {
    const pts = [a, b];
    for (const q of [a, b]) pts.push(q.clone().add(tic), q.clone().sub(tic));
    const l = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), mat);
    l.renderOrder = 8;
    l.raycast = NO;
    g.add(l);
    const s = rotulo(t);
    s.raycast = NO;
    s.position.copy(a).add(b).multiplyScalar(0.5);
    g.add(s);
  };
  linea(V(x0, 20, f + 160), V(x1, 20, f + 160), cm(x1 - x0), V(0, 0, 50));
  if (primero) linea(V(x0 - 70, y0, f), V(x0 - 70, y1, f), cm(y1 - y0), V(50, 0, 0));
  if (ultimo) linea(V(x1 + 70, 20, 0), V(x1 + 70, 20, f), cm(f), V(50, 0, 0));
  g.visible = false;
  gr.add(g);
  return g;
}
