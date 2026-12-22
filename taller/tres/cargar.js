/* Carga three.js solo cuando se va a ver un 3D. */

export const G = 15,
  S = 0.001; // grosor visible de tablero; todo se dibuja en metros
const BASE = new URL('../', import.meta.url).href,
  SPRITE = BASE + 'img/colores.jpg'; // también se usa desde ver/ (link del cliente)
let T = null,
  cargando = null;
function script(src) {
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => no(new Error('No se pudo cargar ' + src));
    document.head.appendChild(s);
  });
}
export function cargar() {
  if (window.THREE) {
    T = window.THREE;
    return Promise.resolve();
  }
  cargando =
    cargando ||
    script(BASE + 'vendor/three.min.js').then(
      () => {
        T = window.THREE;
      },
      e => {
        cargando = null;
        throw e;
      },
    );
  return cargando;
}
export const hayWebGL = () => {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
};
export { SPRITE, T };
