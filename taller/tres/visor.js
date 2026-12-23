/* Visor con giro, zoom, puertas y luces; y fotos para el PDF. */
import { S, T, cargar, hayWebGL } from './cargar.js';
import { cargarSprite } from './materiales.js';
import { construir, poner } from './construir.js';

function camara(E, asp) {
  const cam = new T.PerspectiveCamera(34, asp, 0.05, 80),
    giro = E.grupos.length > 1 && !E.grupos.some(g => g.p.isla) ? 0.12 : 0.5,
    k = { cam, dist: 3, th: Math.atan2(E.fr.x, E.fr.z) + giro, ph: 1.38, tgt: new T.Vector3(E.c.x, E.t.y * 0.46, E.c.z) };
  /* se acerca hasta que el espacio llena la imagen */
  const lo = E.c.clone().sub(E.t.clone().multiplyScalar(0.5)),
    hi = E.c.clone().add(E.t.clone().multiplyScalar(0.5)),
    v = new T.Vector3();
  k.llenar = () => {
    for (let d = 2; d < 20; d += 0.1) {
      k.dist = d;
      ubicar(k);
      cam.updateMatrixWorld();
      let ok = true;
      for (let i = 0; i < 8 && ok; i++) {
        v.set(i & 1 ? lo.x : hi.x, i & 2 ? lo.y : hi.y, i & 4 ? lo.z : hi.z).applyMatrix4(cam.matrixWorldInverse);
        if (v.z > -0.3) ok = false;
        else {
          v.applyMatrix4(cam.projectionMatrix);
          if (Math.abs(v.x) > 0.94 || Math.abs(v.y) > 0.94) ok = false;
        }
      }
      if (ok) break;
    }
    return k.dist;
  };
  k.llenar();
  return k;
}
function ubicar(k) {
  const s = Math.sin(k.ph) * k.dist;
  k.cam.position.set(k.tgt.x + s * Math.sin(k.th), k.tgt.y + Math.cos(k.ph) * k.dist, k.tgt.z + s * Math.cos(k.th));
  k.cam.lookAt(k.tgt);
}
function verParedes(E, cam) {
  for (const g of E.grupos) {
    const v = cam.position.clone().sub(g.en);
    g.gr.visible = g.p.isla || v.dot(g.frente) > -0.05;
  }
} // una pared vista por detrás no tapa el espacio
const nuevoRender = (w, h, pr, alpha = false) => {
  const r = new T.WebGLRenderer({ antialias: true, alpha, preserveDrawingBuffer: true, powerPreference: 'default' });
  r.setPixelRatio(pr);
  r.setSize(w, h, false);
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFSoftShadowMap;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  return r;
};
/* ─── visor interactivo ─── */
export async function montar(el, esc, opt = {}) {
  if (!hayWebGL()) throw new Error('Este equipo no puede mostrar el 3D.');
  await cargar();
  const img = await cargarSprite();
  let pend = false,
    vivo = true;
  const pedir = () => {
    if (!pend && vivo) {
      pend = true;
      requestAnimationFrame(cuadro);
    }
  };
  let listo = false;
  const E = construir(esc, img, pedir),
    R = nuevoRender(10, 10, Math.min(2, window.devicePixelRatio || 1)),
    cv = R.domElement;
  cv.className = 'c3-cv';
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', 'Vista 3D del espacio');
  el.innerHTML = '';
  el.appendChild(cv);
  const K = camara(E, (el.clientWidth || 320) / (el.clientHeight || 300));
  const medir = () => {
    const w = el.clientWidth || 320,
      h = el.clientHeight || 300,
      antes = K.cam.aspect;
    R.setSize(w, h, false);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    K.cam.aspect = w / h;
    K.cam.updateProjectionMatrix();
    if (Math.abs(antes / K.cam.aspect - 1) > 0.05) reencuadrar(antes);
    pedir();
  };
  /* al girar el celular se conserva el acercamiento que había escogido la persona */
  const reencuadrar = antes => {
    const d = K.dist,
      a = K.cam.aspect,
      fit = x => {
        K.cam.aspect = x;
        K.cam.updateProjectionMatrix();
        return K.llenar();
      },
      f0 = fit(antes),
      f1 = fit(a);
    K.dist = Math.min(20, Math.max(0.8, (d * f1) / f0));
  };
  function cuadro() {
    pend = false;
    if (!vivo || !listo) return;
    let sigue = false;
    for (const m of E.movs) {
      const d = m.t - m.a;
      if (Math.abs(d) > 0.002) {
        m.a += d * 0.2;
        sigue = true;
      } else m.a = m.t;
      poner(m);
    }
    if (opt.girando && opt.girando()) {
      K.th += 0.004;
      sigue = true;
    }
    ubicar(K);
    verParedes(E, K.cam);
    R.render(E.sc, K.cam);
    if (sigue) pedir();
  }
  listo = true;
  const ro = window.ResizeObserver ? new ResizeObserver(medir) : null;
  if (ro) ro.observe(el);
  medir();
  /* girar, acercar y mover con los dedos o el mouse; un toque abre o cierra */
  const pts = new Map();
  let movido = 0,
    pin = null;
  const punto = ev => {
    const b = cv.getBoundingClientRect();
    return { x: ev.clientX - b.left, y: ev.clientY - b.top, w: b.width, h: b.height };
  };
  cv.addEventListener('pointerdown', ev => {
    cv.setPointerCapture(ev.pointerId);
    pts.set(ev.pointerId, punto(ev));
    movido = 0;
    pin = null;
  });
  cv.addEventListener('pointermove', ev => {
    if (!pts.has(ev.pointerId)) return;
    const a = pts.get(ev.pointerId),
      b = punto(ev),
      dx = b.x - a.x,
      dy = b.y - a.y;
    pts.set(ev.pointerId, b);
    movido += Math.abs(dx) + Math.abs(dy);
    if (pts.size === 1) {
      K.th -= dx * 0.006;
      K.ph = Math.min(1.52, Math.max(0.25, K.ph - dy * 0.005));
    } else if (pts.size === 2) {
      const [p, q] = [...pts.values()],
        d = Math.hypot(p.x - q.x, p.y - q.y),
        mx = (p.x + q.x) / 2,
        my = (p.y + q.y) / 2;
      if (pin) {
        K.dist = Math.min(20, Math.max(0.8, (K.dist * pin.d) / d));
        const f = K.dist * 0.0016;
        K.tgt.x -= (mx - pin.x) * f * Math.cos(K.th);
        K.tgt.z += (mx - pin.x) * f * Math.sin(K.th);
        K.tgt.y = Math.min(2.6, Math.max(0.2, K.tgt.y + (my - pin.y) * f));
      }
      pin = { d, x: mx, y: my };
    }
    pedir();
  });
  const soltar = ev => {
    const p = pts.get(ev.pointerId);
    pts.delete(ev.pointerId);
    pin = null;
    if (!p || movido > 8 || ev.type !== 'pointerup') return;
    const rc = new T.Raycaster();
    rc.setFromCamera(new T.Vector2((p.x / p.w) * 2 - 1, -(p.y / p.h) * 2 + 1), K.cam);
    const h = rc.intersectObjects(E.sc.children, true).find(x => {
      let o = x.object;
      while (o) {
        if (!o.visible) return false;
        o = o.parent;
      }
      return !x.object.userData.muro;
    });
    if (h && h.object.userData.mov) {
      const m = h.object.userData.mov;
      m.t = m.t ? 0 : 1;
      pedir();
      if (opt.alTocar) opt.alTocar(m);
    }
  };
  cv.addEventListener('pointerup', soltar);
  cv.addEventListener('pointercancel', soltar);
  cv.addEventListener(
    'wheel',
    ev => {
      ev.preventDefault();
      K.dist = Math.min(20, Math.max(0.8, K.dist * (1 + Math.sign(ev.deltaY) * 0.08)));
      pedir();
    },
    { passive: false },
  );
  const ctl = {
    abrir(si) {
      E.movs.forEach(m => {
        m.t = si && !m.solo ? 1 : 0;
      });
      pedir();
    },
    algunoAbierto: () => E.movs.some(m => m.t),
    luces(si) {
      E.est.luces = si;
      E.luz();
      pedir();
    },
    noche(si) {
      E.est.noche = si;
      E.luz();
      pedir();
    },
    medidas(si) {
      E.medidas(si);
      pedir();
    },
    frente(i) {
      const g = E.grupos[i];
      if (g) {
        K.th = Math.atan2(g.p.nx, g.p.ny);
        K.ph = 1.4;
        const c = g.gr.localToWorld(new T.Vector3((g.p.l / 2) * S, 0, 0));
        K.tgt.set(c.x, 1.15, c.z);
        K.dist = Math.max(g.p.l * S, 2.4) / (2 * Math.tan((17 * Math.PI) / 180)) / Math.min(1, K.cam.aspect) + 0.9;
        pedir();
      }
    },
    pedir,
    puertas: E.movs.length,
    luz: E.puntos.length,
    estado: () => ({
      abiertos: E.movs.filter(m => m.t).length,
      luces: E.est.luces,
      noche: E.est.noche,
      medidas: E.est.medidas,
      puntos: E.puntos.length,
    }),
    foto: () => {
      cuadro();
      return cv.toDataURL('image/jpeg', 0.9);
    },
    cerrar() {
      vivo = false;
      if (ro) ro.disconnect();
      R.dispose();
      E.sc.traverse(o => {
        if (o.geometry) o.geometry.dispose();
      });
      el.innerHTML = '';
    },
  };
  pedir();
  return ctl;
}
/* el render sin fondo, puesto sobre el color de la hoja y recortado a lo que se ve */
function sinFondo(cv, color) {
  const w = cv.width,
    h = cv.height,
    k = document.createElement('canvas'),
    c = k.getContext('2d', { willReadFrequently: true });
  k.width = w;
  k.height = h;
  c.drawImage(cv, 0, 0);
  const a = c.getImageData(0, 0, w, h).data;
  let x0 = w,
    y0 = h,
    x1 = 0,
    y1 = 0;
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2)
      if (a[(y * w + x) * 4 + 3] > 10) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  if (x1 <= x0 || y1 <= y0) [x0, y0, x1, y1] = [0, 0, w, h];
  const m = 8;
  [x0, y0, x1, y1] = [Math.max(0, x0 - m), Math.max(0, y0 - m), Math.min(w, x1 + m), Math.min(h, y1 + m)];
  const s = document.createElement('canvas'),
    q = s.getContext('2d');
  s.width = x1 - x0;
  s.height = y1 - y0;
  q.fillStyle = `rgb(${color.join(',')})`;
  q.fillRect(0, 0, s.width, s.height);
  q.drawImage(cv, -x0, -y0);
  return { data: s.toDataURL('image/jpeg', 0.92), w: s.width, h: s.height };
}
/* imagen para el PDF: puertas cerradas o abiertas, de día o de noche; o.papel = color de la hoja: sale sin fondo y recortada */
export async function foto(esc, o = {}) {
  if (!hayWebGL()) throw new Error('Este equipo no puede generar el render 3D.');
  await cargar();
  const img = await cargarSprite();
  const w = o.w || 1400,
    h = o.h || 900,
    E = construir(esc, img, () => {}),
    R = nuevoRender(w, h, 1, !!o.papel),
    K = camara(E, w / h);
  if (o.papel) {
    E.sc.background = null;
    E.sc.traverse(q => {
      if (q.userData.muro) q.visible = false;
    });
  }
  E.movs.forEach(m => {
    m.a = m.t = o.abierto && !m.solo && (m.tipo !== 'cajon' || !m.dentro) ? 1 : 0;
    if (o.abierto && m.tipo === 'cajon') m.a = m.dentro ? 0.35 : 0.55;
    poner(m);
  });
  E.est.noche = !!o.noche;
  E.est.luces = true;
  E.luz();
  ubicar(K);
  verParedes(E, K.cam);
  await new Promise(ok => setTimeout(ok, o.espera != null ? o.espera : 900)); // deja llegar las fotos del catálogo si hay internet
  R.render(E.sc, K.cam);
  const d = o.papel ? sinFondo(R.domElement, o.papel) : { data: R.domElement.toDataURL('image/jpeg', 0.88), w, h };
  R.dispose();
  R.forceContextLoss && R.forceContextLoss();
  return d;
}
