/* Maderas, metales, vidrio y luz. */
import { SPRITE, T } from './cargar.js';

/* ─── materiales ─── */
let sprite = null;
export const cargarSprite = () =>
  sprite ||
  (sprite = new Promise(ok => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = SPRITE;
  }));
const LISTA = () => window.CHCatalogo.MUESTRAS;
export function matsDe(color, cache) {
  const key = color || '__sin';
  if (cache[key]) return cache[key];
  const base = { roughness: 0.62, metalness: 0.02 };
  const m = new T.MeshStandardMaterial({ ...base, color: color ? 0xffffff : 0xcdbfae });
  if (color) {
    const i = LISTA().indexOf(color),
      tex = c => {
        const t = new T.CanvasTexture(c);
        t.colorSpace = T.SRGBColorSpace;
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.anisotropy = 4;
        m.map = t;
        m.needsUpdate = true;
        if (cache.pedir) cache.pedir();
      };
    if (i >= 0 && cache.img) {
      // recorte del catálogo que ya trae la app (funciona sin internet)
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(cache.img, (i % 6) * 64 + 1, Math.floor(i / 6) * 64 + 1, 62, 62, 0, 0, 256, 256);
      tex(c);
    }
    const cat = window.CHCatalogo && window.CHCatalogo.de(color);
    if (cat && cat.textura && cache.remoto !== false) {
      // con internet: la foto del catálogo, más nítida
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 512;
        try {
          c.getContext('2d').drawImage(im, 0, 0, 512, 512);
          c.getContext('2d').getImageData(0, 0, 1, 1);
          tex(c);
        } catch (e) {
          /* sin permiso: queda el recorte */
        }
      };
      im.src = cat.textura + (cat.textura.includes('?') ? '&' : '?') + 'width=512';
    }
  }
  return (cache[key] = m);
}
export function fijos(cache) {
  if (cache.f) return cache.f;
  const M = (color, r = 0.6, me = 0, extra = {}) => new T.MeshStandardMaterial({ color, roughness: r, metalness: me, ...extra });
  return (cache.f = {
    pared: M(0xffffff, 0.95),
    piso: M(0xcbb89d, 0.8),
    zoc: M(0x3c3630, 0.8),
    meson: M(0xe9e5df, 0.25),
    acero: M(0xc9ccce, 0.42, 0.25),
    parrilla: M(0x3b3e41, 0.5, 0.3),
    negro: M(0x161616, 0.25, 0.2),
    oscuro: M(0x2a2622, 0.6),
    vidrio: M(0x9fb8bd, 0.08, 0, { transparent: true, opacity: 0.28, side: T.DoubleSide }),
    marco: M(0x1c1b1a, 0.4, 0.5),
    ventana: M(0xcfe8f5, 0.1, 0, { emissive: 0x9fd0ee, emissiveIntensity: 0.55 }),
    puertaMuro: M(0xa9764a, 0.6),
    cajon: M(0xe8dfd2, 0.7),
    led: new T.MeshBasicMaterial({ color: 0xffdf9e }),
    ledOff: M(0xd9d5cc, 0.6),
    tubo: M(0x55585b, 0.35, 0.3),
  });
}
