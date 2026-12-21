/* Vista 3D de un espacio cotizado (Cachas Taller). Usa three.js (vendor/three.min.js), que se carga solo al abrir el 3D.
   La escena la arma cotizar.js (escena3D): marcos = paredes con sus módulos en milímetros
     { techo, marcos: [{ ax, ay, dx, dy, nx, ny, l, mods: [{ x, w, y, h, f, color, zoc, it: [...] }], extras: [...], bloques: [...] }] }
   Los it son los de la biblioteca: puerta, vidrio, cajon, ent, tubo, horno, micro, campanaEmp, led, canasta, oculto…
   Tocar una puerta o un cajón los abre y los cierra; luces LED encendidas o apagadas, de día o de noche.
   API: CHTres.montar(div, escena) → control · CHTres.foto(escena, { abierto, noche, w, h }) → imagen JPEG (para el PDF). */
(function () {
  const G = 15, S = 0.001;                         // grosor visible de tablero; todo se dibuja en metros
  const SPRITE = 'img/colores.jpg';
  let T = null, cargando = null;
  function script(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); }); }
  function cargar() {
    if (window.THREE) { T = window.THREE; return Promise.resolve(); }
    cargando = cargando || script('vendor/three.min.js').then(() => { T = window.THREE; }, e => { cargando = null; throw e; });
    return cargando;
  }
  const hayWebGL = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };

  /* ─── materiales ─── */
  let sprite = null;
  const cargarSprite = () => sprite || (sprite = new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = SPRITE; }));
  const LISTA = () => window.CHCotizar.MUESTRAS;
  function matsDe(color, cache) {
    const key = color || '__sin';
    if (cache[key]) return cache[key];
    const base = { roughness: 0.62, metalness: 0.02 };
    const m = new T.MeshStandardMaterial({ ...base, color: color ? 0xffffff : 0xcdbfae });
    if (color) {
      const i = LISTA().indexOf(color), tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; m.map = t; m.needsUpdate = true; if (cache.pedir) cache.pedir(); };
      if (i >= 0 && cache.img) {   // recorte del catálogo que ya trae la app (funciona sin internet)
        const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
        g.drawImage(cache.img, (i % 6) * 64 + 1, Math.floor(i / 6) * 64 + 1, 62, 62, 0, 0, 256, 256); tex(c);
      }
      const cat = window.CHCatalogo && window.CHCatalogo.de(color);
      if (cat && cat.textura && cache.remoto !== false) {   // con internet: la foto del catálogo, más nítida
        const im = new Image(); im.crossOrigin = 'anonymous';
        im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 512; try { c.getContext('2d').drawImage(im, 0, 0, 512, 512); c.getContext('2d').getImageData(0, 0, 1, 1); tex(c); } catch (e) { /* sin permiso: queda el recorte */ } };
        im.src = cat.textura + (cat.textura.includes('?') ? '&' : '?') + 'width=512';
      }
    }
    return (cache[key] = m);
  }
  function fijos(cache) {
    if (cache.f) return cache.f;
    const M = (color, r = 0.6, me = 0, extra = {}) => new T.MeshStandardMaterial({ color, roughness: r, metalness: me, ...extra });
    return (cache.f = { pared: M(0xf3efe8, 0.95), piso: M(0xcbb89d, 0.8), zoc: M(0x3c3630, 0.8), meson: M(0xe9e5df, 0.25), acero: M(0xc9ccce, 0.42, 0.25), negro: M(0x161616, 0.25, 0.2), oscuro: M(0x2a2622, 0.6),
      vidrio: M(0x9fb8bd, 0.08, 0, { transparent: true, opacity: 0.28, side: T.DoubleSide }), marco: M(0x1c1b1a, 0.4, 0.5), ventana: M(0xcfe8f5, 0.1, 0, { emissive: 0x9fd0ee, emissiveIntensity: 0.55 }),
      puertaMuro: M(0xa9764a, 0.6), cajon: M(0xe8dfd2, 0.7), led: new T.MeshBasicMaterial({ color: 0xffdf9e }), ledOff: M(0xd9d5cc, 0.6), tubo: M(0x55585b, 0.35, 0.3) });
  }
  /* caja con la veta a tamaño real (una foto ≈ 90 cm) */
  let azar = 7; const al = () => (azar = (azar * 16807) % 2147483647) / 2147483647;   // cada pieza toma otra parte de la tabla: la veta no se repite
  function caja(w, h, d, mat) {
    const g = new T.BoxGeometry(w * S, h * S, d * S), uv = g.attributes.uv, K = 900;
    const cara = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    const u0 = al(), v0 = al();
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, u0 + uv.getX(k) * cara[f][0] / K, v0 + uv.getY(k) * cara[f][1] / K); }
    const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
  const filo = m => { m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry), LIN)); return m; };   // línea fina en el borde de puertas y cajones
  let LIN = null;
  function pon(grupo, w, h, d, x, y, z, mat) { const m = caja(w, h, d, mat); m.position.set((x + w / 2) * S, (y + h / 2) * S, (z + d / 2) * S); grupo.add(m); return m; }

  /* ─── un módulo: caja, entrepaños, frentes que se abren ─── */
  function modulo(gr, m, esp, F, cache, movs, luces) {
    const W = m.w, H = m.h, D = m.f, g = new T.Group(); g.position.set(m.x * S, m.y * S, 0); gr.add(g);
    const mat = matsDe(m.color, cache);
    if (m.solido) { pon(g, W, H, D, 0, 0, 0, mat); return; }
    pon(g, G, H, D, 0, 0, 0, mat); pon(g, G, H, D, W - G, 0, 0, mat); if (m.piso !== false) pon(g, W - 2 * G, G, D, G, 0, 0, mat);
    if (m.techo !== false) pon(g, W - 2 * G, G, D, G, H - G, 0, mat);
    pon(g, W - 2 * G, H, 6, G, 0, 8, mat);
    if (m.zoc) pon(g, W, m.y, 18, 0, -m.y, D - 60, F.zoc);
    const espejo = it => (esp && it.w != null ? { ...it, x: W - (it.x || 0) - it.w } : it);
    const puertas = m.it.filter(i => i.k === 'puerta' || i.k === 'vidrio').length;
    for (const raw of m.it) {
      const it = espejo(raw), y = it.y || 0;
      if (it.k === 'ent' || it.k === 'entrepano' || it.k === 'entfijo') pon(g, W - 2 * G, G, D - 40, G, y, 14, mat);
      else if (it.k === 'tubo') { const c = new T.Mesh(new T.CylinderGeometry(0.0125, 0.0125, (W - 2 * G - 20) * S, 12), F.tubo); c.rotation.z = Math.PI / 2; c.position.set(W / 2 * S, y * S, D / 2 * S); g.add(c); }
      else if (it.k === 'zapato') { const z = pon(g, W - 2 * G, G, D - 60, G, y, 20, mat); z.rotation.x = -0.28; }
      else if (it.k === 'pantalon') { for (let x = 60; x < W - 60; x += 70) pon(g, 12, 6, D - 120, x, y + it.h - 60, 60, F.acero); }
      else if (it.k === 'horno' || it.k === 'micro') { pon(g, W - 2 * G - 20, it.h - 20, D - 60, G + 10, y + 10, 40, F.negro); pon(g, W - 2 * G - 120, 14, 24, G + 60, y + it.h - 70, D - 18, F.acero); }
      else if (it.k === 'campanaEmp') pon(g, it.w, it.h, D - 60, (W - it.w) / 2, y, 30, F.acero);
      else if (it.k === 'escurridor') pon(g, W - 2 * G - 40, 60, D - 80, G + 20, y, 30, F.acero);
      else if (it.k === 'canasta') for (let k = 0; k < 3; k++) pon(g, W - 2 * G - 40, 90, D - 90, G + 20, y + 60 + k * (it.h - 160) / 3, 30, F.acero);
      else if (it.k === 'oculto') pon(g, it.w || W, it.h, 18, it.x || 0, y, D - 18, mat);
      else if (it.k === 'led') {
        for (const x of [G + 2, W - G - 8]) { const l = pon(g, 6, it.h - 60, 6, x, y + 30, D - 60, F.led); l.castShadow = false; l.userData.led = true; }
        luces.push({ g, x: W / 2, y: y + it.h / 2, z: D * 0.6, r: Math.max(it.h, W) });
      }
    }
    /* frentes: puertas con bisagra, abatibles hacia arriba, cajones que salen */
    for (const raw of m.it) {
      const it = espejo(raw), y = it.y || 0;
      if (it.k === 'puerta' || it.k === 'vidrio') {
        const w = (it.w || W) - 3, h = it.h - 3, x0 = (it.x || 0) + 1.5, pv = new T.Group(), abat = raw.abatible || (m.abatible && puertas === 1);
        const izq = puertas === 1 ? true : x0 + w / 2 < W / 2;
        const pane = new T.Group();
        if (it.k === 'vidrio') {
          const v = caja(w - 40, h - 40, 5, F.vidrio); v.castShadow = false; pane.add(v);
          for (const [bw, bh, bx, by] of [[w, 20, 0, h / 2 - 10], [w, 20, 0, -h / 2 + 10], [20, h, -w / 2 + 10, 0], [20, h, w / 2 - 10, 0]]) { const b = caja(bw, bh, 18, F.marco); b.position.set(bx * S, by * S, 0); pane.add(b); }
        } else pane.add(filo(caja(w, h, 18, mat)));
        if (abat) { pv.position.set((x0 + w / 2) * S, (y + h) * S, (D + 9) * S); pane.position.set(0, -h / 2 * S, 0); }
        else { pv.position.set((izq ? x0 : x0 + w) * S, (y + 1.5 + h / 2) * S, (D + 9) * S); pane.position.set((izq ? w / 2 : -w / 2) * S, 0, 0); }
        pv.add(pane); g.add(pv);
        const mov = { tipo: abat ? 'abatible' : 'puerta', obj: pv, eje: abat ? 'x' : 'y', max: abat ? -1.35 : (izq ? -1 : 1) * 1.75, t: 0, a: 0 };
        pv.traverse(o => { o.userData.mov = mov; }); movs.push(mov);
      } else if (it.k === 'cajon') {
        const dentro = it.dentro, w = (dentro ? W - 2 * G : W) - 3, h = it.h - 3, x0 = (dentro ? G : 0) + 1.5, dz = dentro ? D - 28 : D, cj = new T.Group();
        const fr = filo(caja(w, h, 18, mat)); fr.position.set((x0 + w / 2) * S, (y + h / 2) * S, (dz + 9) * S); cj.add(fr);
        const prof = Math.min(450, D - 60); const b = caja(w - 50, Math.max(40, h - 60), prof, F.cajon); b.position.set((x0 + w / 2) * S, (y + h / 2 - 10) * S, (dz - prof / 2) * S); cj.add(b);
        const linea = caja(w * 0.4, 8, 4, F.oscuro); linea.position.set((x0 + w / 2) * S, (y + h - 30) * S, (dz + 19) * S); cj.add(linea);
        g.add(cj);
        const mov = { tipo: 'cajon', obj: cj, eje: 'z', max: prof * 0.7 * S, t: 0, a: 0, dentro }; cj.traverse(o => { o.userData.mov = mov; }); movs.push(mov);
      }
    }
  }
  /* closet con puertas corredizas: hojas que se corren una detrás de otra */
  function correderas(gr, c, esp, l, cache, movs) {
    const mat = matsDe(c.color, cache), x0 = esp ? l - c.x - c.w : c.x;
    for (let k = 0; k < c.n; k++) {
      const h = pon(gr, c.hw - 4, c.h - 6, 18, x0 + k * (c.hw - 30), c.y + 3, c.z + (k % 2 ? 4 : 26), mat), hx = h.position.x; filo(h);
      const lado = k === c.n - 1 ? -1 : 1, mov = { tipo: 'corrediza', obj: h, eje: 'x0', x0: hx, max: lado * (c.hw - 60) * S, t: 0, a: 0, solo: k % 2 };
      h.userData.mov = mov; movs.push(mov);
    }
  }
  function extra(gr, x, F, cache, luces) {
    if (x.k === 'led') { const l = pon(gr, x.w, x.h, x.d, x.x, x.y, x.z, F.led); l.castShadow = false; l.userData.led = true; luces.push({ g: gr, x: x.x + x.w / 2, y: x.y - 120, z: x.z + 40, r: 900 }); return l; }
    const mat = x.color ? matsDe(x.color, cache) : F[x.mat] || F.meson;
    const m = pon(gr, x.w, x.h, x.d, x.x, x.y, x.z || 0, mat);
    if (x.k === 'tv') { m.material = F.negro; if (x.luz) luces.push({ g: gr, x: x.x + x.w / 2, y: x.y, z: 60, r: x.w }); }
    return m;
  }
  function bloque(gr, b, F, l) {
    const x0 = Math.max(0, b.d), w = Math.min(b.w, l - x0);
    if (b.t === 'nevera') { pon(gr, w - 10, b.alto || 1800, 660, x0 + 5, 0, 10, F.acero); pon(gr, w - 10, 8, 4, x0 + 5, (b.alto || 1800) * 0.62, 670, F.oscuro); pon(gr, 16, 500, 24, x0 + 40, (b.alto || 1800) * 0.7, 670, F.oscuro); }
    else if (b.t === 'estufa') { pon(gr, w, 8, 500, x0, b.my || 920, 60, F.negro); for (const [a, c] of [[0.27, 0.3], [0.73, 0.3], [0.27, 0.72], [0.73, 0.72]]) { const q = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.004, 24), F.acero); q.position.set((x0 + w * a) * S, ((b.my || 920) + 10) * S, (60 + 500 * c) * S); gr.add(q); } }
    else if (b.t === 'lavaplatos') { pon(gr, w * 0.7, 6, 400, x0 + w * 0.15, (b.my || 920) + 1, 110, F.acero); pon(gr, w * 0.62, 4, 340, x0 + w * 0.19, (b.my || 920) + 6, 140, F.oscuro); pon(gr, 24, 260, 24, x0 + w / 2 - 12, b.my || 920, 70, F.acero); pon(gr, 20, 18, 160, x0 + w / 2 - 10, (b.my || 920) + 250, 80, F.acero); }
    else if (b.t === 'ventana') { pon(gr, w, b.alto || 1000, 20, x0, b.piso || 1000, -12, F.ventana); for (const [bw, bh, bx, by] of [[w + 60, 40, x0 - 30, (b.piso || 1000) - 40], [w + 60, 40, x0 - 30, (b.piso || 1000) + (b.alto || 1000)], [40, (b.alto || 1000) + 80, x0 - 40, (b.piso || 1000) - 40], [40, (b.alto || 1000) + 80, x0 + w, (b.piso || 1000) - 40], [16, b.alto || 1000, x0 + w / 2 - 8, b.piso || 1000]]) pon(gr, bw, bh, 34, bx, by, -8, F.marco); }
    else if (b.t === 'puerta') { pon(gr, w, b.alto || 2100, 30, x0, 0, -6, F.puertaMuro); pon(gr, 20, 120, 20, x0 + w - 70, 950, 24, F.acero); }
    else if (b.t === 'columna') pon(gr, w, b.techo || 2400, 300, x0, 0, 0, F.pared);
  }

  /* ─── escena completa ─── */
  function construir(esc, img, pedir) {
    LIN = LIN || new T.LineBasicMaterial({ color: 0x1a1512, transparent: true, opacity: 0.45 }); azar = 7;
    const cache = { img, pedir }, F = fijos(cache), sc = new T.Scene(), movs = [], luces = [], grupos = [];
    sc.background = new T.Color(0xeeeae3); sc.fog = new T.Fog(0xeeeae3, 9, 26);
    const H = esc.techo || 2400, caja3 = new T.Box3();
    for (const p of esc.marcos) {
      const derecho = Math.abs(p.nx - -p.dy) < 0.5 && Math.abs(p.ny - p.dx) < 0.5;   // sentido de la pared: si va al revés se parte del otro extremo
      const X = derecho ? [p.dx, p.dy] : [-p.dx, -p.dy], o = derecho ? [p.ax, p.ay] : [p.ax + p.dx * p.l, p.ay + p.dy * p.l], esp = !derecho;
      const gr = new T.Group(); gr.matrixAutoUpdate = false;
      gr.matrix.makeBasis(new T.Vector3(X[0], 0, X[1]), new T.Vector3(0, 1, 0), new T.Vector3(p.nx, 0, p.ny)).setPosition(o[0] * S, 0, o[1] * S);
      const flip = (x, w) => (esp ? p.l - x - w : x);
      if (!p.isla) { const muro = pon(gr, p.l + 200, H, 100, -100, 0, -100, F.pared); muro.castShadow = false; muro.userData.muro = true; }   // la isla no tiene pared
      for (const m of p.mods) modulo(gr, { ...m, x: flip(m.x, m.w) }, esp, F, cache, movs, luces);
      if (p.correderas) correderas(gr, p.correderas, esp, p.l, cache, movs);
      for (const x of p.extras || []) extra(gr, { ...x, x: flip(x.x, x.w) }, F, cache, luces);
      for (const b of p.bloques || []) bloque(gr, { ...b, d: flip(b.d, b.w), techo: H }, F, p.l);
      sc.add(gr); gr.updateMatrixWorld(true); grupos.push({ gr, p, frente: new T.Vector3(p.nx, 0, p.ny), en: new T.Vector3(p.ax * S, 0, p.ay * S) }); caja3.expandByObject(gr);
    }
    const c = caja3.getCenter(new T.Vector3()), t = caja3.getSize(new T.Vector3());
    const piso = new T.Mesh(new T.PlaneGeometry(60, 60), F.piso); piso.rotation.x = -Math.PI / 2; piso.position.set(c.x, 0, c.z); piso.receiveShadow = true; sc.add(piso);
    const hemi = new T.HemisphereLight(0xffffff, 0xd6c7b2, 1.15), sol = new T.DirectionalLight(0xfff4e2, 1.9), amb = new T.AmbientLight(0xffffff, 0.35);
    sol.castShadow = true; sol.shadow.mapSize.set(1536, 1536); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02; const r = Math.max(t.x, t.z, 3);
    Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 6 }); sc.add(hemi, sol, sol.target, amb);
    const MAXL = 10, lz = luces.length <= MAXL ? luces : Array.from({ length: MAXL }, (_, i) => luces[Math.floor(i * luces.length / MAXL)]);   // más luces harían lento el celular
    const puntos = lz.map(l => { const q = new T.PointLight(0xffd59a, 0, Math.max(1.6, l.r * 3 * S), 1.6); q.position.set(l.x * S, l.y * S, l.z * S); l.g.add(q); return q; });
    /* luz del sol: desde el frente del espacio */
    const fr = new T.Vector3(); grupos.forEach(g => fr.add(g.frente)); if (fr.length() < 0.2) fr.copy(grupos[0] ? grupos[0].frente : new T.Vector3(0, 0, 1)); fr.normalize();
    sol.position.copy(c).add(new T.Vector3(fr.x * r + 1, r * 1.3, fr.z * r + 1)); sol.target.position.copy(c);
    const est = { noche: false, luces: true };
    const luz = () => {
      const n = est.noche; hemi.intensity = n ? 0.42 : 1.15; sol.intensity = n ? 0.35 : 1.9; amb.intensity = n ? 0.22 : 0.35; sc.fog.color.set(n ? 0x2a2723 : 0xeeeae3);
      sc.background = new T.Color(n ? 0x2a2723 : 0xeeeae3); puntos.forEach(q => { q.intensity = est.luces ? (n ? 0.9 : 0.35) : 0; });
      sc.traverse(o => { if (o.userData.led) o.material = est.luces ? F.led : F.ledOff; }); F.ventana.emissiveIntensity = n ? 0.05 : 0.55;
    };
    luz();
    return { sc, movs, grupos, c, t, fr, r, luz, est, puntos };
  }
  const poner = m => { if (m.eje === 'x0') m.obj.position.x = m.x0 + m.a * m.max; else if (m.eje === 'z') m.obj.position.z = m.a * m.max; else m.obj.rotation[m.eje] = m.a * m.max; };
  function camara(E, asp) {
    const cam = new T.PerspectiveCamera(34, asp, 0.05, 80), giro = E.grupos.length > 1 && !E.grupos.some(g => g.p.isla) ? 0.12 : 0.5, k = { cam, dist: 3, th: Math.atan2(E.fr.x, E.fr.z) + giro, ph: 1.38, tgt: new T.Vector3(E.c.x, E.t.y * 0.46, E.c.z) };
    /* se acerca hasta que el espacio llena la imagen */
    const lo = E.c.clone().sub(E.t.clone().multiplyScalar(0.5)), hi = E.c.clone().add(E.t.clone().multiplyScalar(0.5)), v = new T.Vector3();
    for (let d = 2; d < 20; d += 0.1) { k.dist = d; ubicar(k); cam.updateMatrixWorld(); let ok = true; for (let i = 0; i < 8 && ok; i++) { v.set(i & 1 ? lo.x : hi.x, i & 2 ? lo.y : hi.y, i & 4 ? lo.z : hi.z).applyMatrix4(cam.matrixWorldInverse); if (v.z > -0.3) ok = false; else { v.applyMatrix4(cam.projectionMatrix); if (Math.abs(v.x) > 0.94 || Math.abs(v.y) > 0.94) ok = false; } } if (ok) break; }
    return k;
  }
  function ubicar(k) { const s = Math.sin(k.ph) * k.dist; k.cam.position.set(k.tgt.x + s * Math.sin(k.th), k.tgt.y + Math.cos(k.ph) * k.dist, k.tgt.z + s * Math.cos(k.th)); k.cam.lookAt(k.tgt); }
  const niebla = (E, k) => { E.sc.fog.near = k.dist + 4; E.sc.fog.far = k.dist + 20; };
  function verParedes(E, cam) { for (const g of E.grupos) { const v = cam.position.clone().sub(g.en); g.gr.visible = g.p.isla || v.dot(g.frente) > -0.05; } }   // una pared vista por detrás no tapa el espacio
  const nuevoRender = (w, h, pr) => { const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'default' }); r.setPixelRatio(pr); r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; return r; };

  /* ─── visor interactivo ─── */
  async function montar(el, esc, opt = {}) {
    if (!hayWebGL()) throw new Error('Este equipo no puede mostrar el 3D.');
    await cargar(); const img = await cargarSprite();
    let pend = false, vivo = true;
    const pedir = () => { if (!pend && vivo) { pend = true; requestAnimationFrame(cuadro); } };
    let listo = false;
    const E = construir(esc, img, pedir), R = nuevoRender(10, 10, Math.min(2, window.devicePixelRatio || 1)), cv = R.domElement;
    cv.className = 'c3-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Vista 3D del espacio'); el.innerHTML = ''; el.appendChild(cv);
    const K = camara(E, (el.clientWidth || 320) / (el.clientHeight || 300));
    const medir = () => { const w = el.clientWidth || 320, h = el.clientHeight || 300; R.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px'; K.cam.aspect = w / h; K.cam.updateProjectionMatrix(); pedir(); };
    function cuadro() {
      pend = false; if (!vivo || !listo) return; let sigue = false;
      for (const m of E.movs) { const d = m.t - m.a; if (Math.abs(d) > 0.002) { m.a += d * 0.2; sigue = true; } else m.a = m.t; poner(m); }
      if (opt.girando && opt.girando()) { K.th += 0.004; sigue = true; }
      ubicar(K); niebla(E, K); verParedes(E, K.cam); R.render(E.sc, K.cam); if (sigue) pedir();
    }
    listo = true;
    const ro = window.ResizeObserver ? new ResizeObserver(medir) : null; if (ro) ro.observe(el); medir();
    /* girar, acercar y mover con los dedos o el mouse; un toque abre o cierra */
    const pts = new Map(); let movido = 0, pin = null;
    const punto = ev => { const b = cv.getBoundingClientRect(); return { x: ev.clientX - b.left, y: ev.clientY - b.top, w: b.width, h: b.height }; };
    cv.addEventListener('pointerdown', ev => { cv.setPointerCapture(ev.pointerId); pts.set(ev.pointerId, punto(ev)); movido = 0; pin = null; });
    cv.addEventListener('pointermove', ev => {
      if (!pts.has(ev.pointerId)) return;
      const a = pts.get(ev.pointerId), b = punto(ev), dx = b.x - a.x, dy = b.y - a.y; pts.set(ev.pointerId, b); movido += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 1) { K.th -= dx * 0.006; K.ph = Math.min(1.52, Math.max(0.25, K.ph - dy * 0.005)); }
      else if (pts.size === 2) {
        const [p, q] = [...pts.values()], d = Math.hypot(p.x - q.x, p.y - q.y), mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        if (pin) { K.dist = Math.min(20, Math.max(0.8, K.dist * pin.d / d)); const f = K.dist * 0.0016; K.tgt.x -= (mx - pin.x) * f * Math.cos(K.th); K.tgt.z += (mx - pin.x) * f * Math.sin(K.th); K.tgt.y = Math.min(2.6, Math.max(0.2, K.tgt.y + (my - pin.y) * f)); }
        pin = { d, x: mx, y: my };
      }
      pedir();
    });
    const soltar = ev => {
      const p = pts.get(ev.pointerId); pts.delete(ev.pointerId); pin = null;
      if (!p || movido > 8 || ev.type !== 'pointerup') return;
      const rc = new T.Raycaster(); rc.setFromCamera(new T.Vector2(p.x / p.w * 2 - 1, -(p.y / p.h) * 2 + 1), K.cam);
      const h = rc.intersectObjects(E.sc.children, true).find(x => { let o = x.object; while (o) { if (!o.visible) return false; o = o.parent; } return !x.object.userData.muro; });
      if (h && h.object.userData.mov) { const m = h.object.userData.mov; m.t = m.t ? 0 : 1; pedir(); if (opt.alTocar) opt.alTocar(m); }
    };
    cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
    cv.addEventListener('wheel', ev => { ev.preventDefault(); K.dist = Math.min(20, Math.max(0.8, K.dist * (1 + Math.sign(ev.deltaY) * 0.08))); pedir(); }, { passive: false });
    const ctl = {
      abrir(si) { E.movs.forEach(m => { m.t = si && !m.solo ? 1 : 0; }); pedir(); }, algunoAbierto: () => E.movs.some(m => m.t),
      luces(si) { E.est.luces = si; E.luz(); pedir(); }, noche(si) { E.est.noche = si; E.luz(); pedir(); },
      frente(i) { const g = E.grupos[i]; if (g) { K.th = Math.atan2(g.p.nx, g.p.ny); K.ph = 1.4; const c = g.gr.localToWorld(new T.Vector3(g.p.l / 2 * S, 0, 0)); K.tgt.set(c.x, 1.15, c.z); K.dist = Math.max(g.p.l * S, 2.4) / (2 * Math.tan(17 * Math.PI / 180)) / Math.min(1, K.cam.aspect) + 0.9; pedir(); } },
      pedir, puertas: E.movs.length, luz: E.puntos.length, estado: () => ({ abiertos: E.movs.filter(m => m.t).length, luces: E.est.luces, noche: E.est.noche, puntos: E.puntos.length }),
      foto: () => { cuadro(); return cv.toDataURL('image/jpeg', 0.9); },
      cerrar() { vivo = false; if (ro) ro.disconnect(); R.dispose(); E.sc.traverse(o => { if (o.geometry) o.geometry.dispose(); }); el.innerHTML = ''; },
    };
    pedir(); return ctl;
  }

  /* imagen para el PDF: puertas cerradas o abiertas, de día o de noche */
  async function foto(esc, o = {}) {
    if (!hayWebGL()) throw new Error('Este equipo no puede generar el render 3D.');
    await cargar(); const img = await cargarSprite();
    const w = o.w || 1400, h = o.h || 900, E = construir(esc, img, () => {}), R = nuevoRender(w, h, 1), K = camara(E, w / h);
    E.movs.forEach(m => { m.a = m.t = o.abierto && !m.solo && (m.tipo !== 'cajon' || !m.dentro) ? 1 : 0; if (o.abierto && m.tipo === 'cajon') m.a = m.dentro ? 0.35 : 0.55; poner(m); });
    E.est.noche = !!o.noche; E.est.luces = true; E.luz(); ubicar(K); niebla(E, K); verParedes(E, K.cam);
    await new Promise(ok => setTimeout(ok, o.espera != null ? o.espera : 900));   // deja llegar las fotos del catálogo si hay internet
    R.render(E.sc, K.cam); const d = R.domElement.toDataURL('image/jpeg', 0.88);
    R.dispose(); R.forceContextLoss && R.forceContextLoss(); return { data: d, w, h };
  }
  window.CHTres = { montar, foto, cargar, hayWebGL };
})();
