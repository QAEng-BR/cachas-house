/* Arma toda la escena: pisos, paredes y muebles. */
import { estado } from './estado.js';
import { S, T } from './cargar.js';
import { fijos } from './materiales.js';
import { modulo, pon } from './modulos.js';
import { bloque, correderas, extra } from './extras.js';
import { cotas } from './cotas.js';

/* ─── escena completa ─── */
export function construir(esc, img, pedir) {
  estado.LIN = estado.LIN || new T.LineBasicMaterial({ color: 0x1a1512, transparent: true, opacity: 0.45 });
  estado.azar = 7;
  const cache = { img, pedir },
    F = fijos(cache),
    sc = new T.Scene(),
    movs = [],
    luces = [],
    /** @type {any[]} */
    grupos = [];
  sc.background = new T.Color(0xffffff); // fondo todo blanco: el piso solo recibe la sombra
  const H = esc.techo || 2400,
    caja3 = new T.Box3();
  for (const p of esc.marcos) {
    const derecho = Math.abs(p.nx - -p.dy) < 0.5 && Math.abs(p.ny - p.dx) < 0.5; // sentido de la pared: si va al revés se parte del otro extremo
    const X = derecho ? [p.dx, p.dy] : [-p.dx, -p.dy],
      o = derecho ? [p.ax, p.ay] : [p.ax + p.dx * p.l, p.ay + p.dy * p.l],
      esp = !derecho;
    const gr = new T.Group();
    gr.matrixAutoUpdate = false;
    gr.matrix
      .makeBasis(new T.Vector3(X[0], 0, X[1]), new T.Vector3(0, 1, 0), new T.Vector3(p.nx, 0, p.ny))
      .setPosition(o[0] * S, 0, o[1] * S);
    const flip = (x, w) => (esp ? p.l - x - w : x);
    if (!p.isla) {
      const muro = pon(gr, p.l + 200, H, 100, -100, 0, -100, F.pared);
      muro.castShadow = false;
      muro.userData.muro = true;
    } // la isla no tiene pared
    for (const m of p.mods) modulo(gr, { ...m, x: flip(m.x, m.w) }, esp, F, cache, movs, luces);
    if (p.correderas) correderas(gr, p.correderas, esp, p.l, cache, movs);
    for (const x of p.extras || []) extra(gr, { ...x, x: flip(x.x, x.w) }, F, cache, luces);
    for (const b of p.bloques || []) bloque(gr, { ...b, d: flip(b.d, b.w), techo: H }, F, p.l);
    sc.add(gr);
    gr.updateMatrixWorld(true);
    grupos.push({ gr, p, flip, frente: new T.Vector3(p.nx, 0, p.ny), en: new T.Vector3(p.ax * S, 0, p.ay * S) });
    caja3.expandByObject(gr);
  }
  const c = caja3.getCenter(new T.Vector3()),
    t = caja3.getSize(new T.Vector3());
  const piso = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ color: 0x000000, opacity: 0.16 }));
  piso.rotation.x = -Math.PI / 2;
  piso.position.set(c.x, 0, c.z);
  piso.receiveShadow = true;
  sc.add(piso);
  const hemi = new T.HemisphereLight(0xffffff, 0xd6c7b2, 1.15),
    sol = new T.DirectionalLight(0xfff4e2, 1.9),
    amb = new T.AmbientLight(0xffffff, 0.35);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1536, 1536);
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  const r = Math.max(t.x, t.z, 3);
  Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 6 });
  sc.add(hemi, sol, sol.target, amb);
  const MAXL = 10,
    lz = luces.length <= MAXL ? luces : Array.from({ length: MAXL }, (_, i) => luces[Math.floor((i * luces.length) / MAXL)]); // más luces harían lento el celular
  const puntos = lz.map(l => {
    const q = new T.PointLight(0xffd59a, 0, Math.max(1.6, l.r * 3 * S), 1.6);
    q.position.set(l.x * S, l.y * S, l.z * S);
    l.g.add(q);
    return q;
  });
  /* luz del sol: desde el frente del espacio */
  const fr = new T.Vector3();
  grupos.forEach(g => fr.add(g.frente));
  if (fr.length() < 0.2) fr.copy(grupos[0] ? grupos[0].frente : new T.Vector3(0, 0, 1));
  fr.normalize();
  sol.position.copy(c).add(new T.Vector3(fr.x * r + 1, r * 1.3, fr.z * r + 1));
  sol.target.position.copy(c);
  const conM = grupos.filter(q => q.p.mods.some(m => m.w >= 60));
  grupos.forEach(q => {
    q.cotas = cotas(q.gr, q.p, q.flip, q === conM[0], q === conM[conM.length - 1] || q.p.isla);
    if (q.cotas) q.cotas.updateMatrixWorld(true);
  }); // después de medir la caja: no alejan la cámara
  const est = { noche: false, luces: true, medidas: false };
  const luz = () => {
    const n = est.noche;
    hemi.intensity = n ? 0.42 : 1.15;
    sol.intensity = n ? 0.35 : 1.9;
    amb.intensity = n ? 0.22 : 0.35;
    puntos.forEach(q => {
      q.intensity = est.luces ? (n ? 0.9 : 0.35) : 0;
    });
    sc.traverse(o => {
      if (o.userData.led) o.material = est.luces ? F.led : F.ledOff;
    });
    F.ventana.emissiveIntensity = n ? 0.05 : 0.55;
  };
  luz();
  const medidas = si => {
    est.medidas = si;
    grupos.forEach(q => {
      if (q.cotas) q.cotas.visible = si;
    });
  };
  return { sc, movs, grupos, c, t, fr, r, luz, est, puntos, medidas };
}
export const poner = m => {
  if (m.eje === 'x0') m.obj.position.x = m.x0 + m.a * m.max;
  else if (m.eje === 'z') m.obj.position.z = m.a * m.max;
  else m.obj.rotation[m.eje] = m.a * m.max;
};
