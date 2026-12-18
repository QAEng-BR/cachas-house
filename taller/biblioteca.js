/* ─── Cachas Taller · Biblioteca de módulos (tipo lego) ──────────────────────────────────────────
   Reglas del taller tomadas del cuestionario que respondió Nicolás (dic. 2026; el número entre
   paréntesis es la pregunta) y módulos que, con sus medidas, dan su despiece (piezas + herrajes).
   Todo en milímetros. Sin internet: es código, no pide nada a la red.

   Pendientes de confirmar con Nicolás (ver docs/biblioteca-modulos.md):
     · (45) alto de la caja del cajón vs. su frente → por ahora frente − 40 mm
     · (55) ancho más común de torre de despensa → sin valor
     · (11 / 64 / 65) unión: tornillo con tapa tornillo vs. minifix vs. solo tornillo → por ahora tornillo
     · (12) lateral visto 2 cm más grande: se toma +20 mm de fondo para tapar las puertas
   Módulos listos: closet (cuerpo) y maletero. Siguen los de cocina, uno por uno. */
(function () {
  const R = {
    grosor: 15,                 // (1) cuerpo 15 mm
    grosorPuerta: 15,           // (2) puertas y frentes igual al cuerpo
    fondoGrosor: 6,             // (3) fondo de 6 mm en ranura
    ranura: { borde: 15, prof: 8 },   // (4) a 15 mm del borde, 8 mm de profundo
    interiorMismoColor: true,   // (5)
    lamina: [2440, 2150],       // (6)
    desperdicio: 0.15,          // (7) al cotizar; el real sale del optimizador de corte (95)
    pisoDebajo: true,           // (8) el piso va debajo de los laterales (ancho completo)
    amarre: 100,                // (9) bajos: dos amarres de 100 mm adelante y atrás
    techoEncima: true,          // (10) alacenas y torres: techo completo encima de los laterales
    union: 'tornillo',          // (11 / 65) — (64) dice minifix: por confirmar
    lateralVistoExtra: 20,      // (12) canto rígido por todo lado, 2 cm más grande
    cajaIndependiente: true,    // (13) cada módulo es una caja con sus dos laterales
    reengrueseDesde: 800,       // (14 / 15) entrepaños de más de 800 mm llevan reengruese o soporte
    canto: { delgado: 1, grueso: 2 },  // (16) 1 = 0,45 mm · 2 = 2 mm; cuerpo: solo el borde de adelante (17); puertas: 4 lados grueso (18)
    luz: 3, descuentoLado: 1.5, // (23 / 24)
    puertaMaxAncho: 500, puertaMaxAlto: 1800,   // (25 / 26)
    bajo: { alto: 800, zocalo: 100, fondo: 580, meson: 20, anchoMin: 200, anchoMax: 1000, fregadero: 800 },   // (29–36) mesón a 920
    alacena: { fondo: 330, sep: 600, hastaTecho: true },   // (47–49)
    rieles: [350, 400, 450], holguraRiel: 10, maxCajonesBajo: 3,   // (40–46) riel oculto, caja de cajón toda en 15 mm
    nevera: { holgura: 50 },    // (56) 50 mm por lado
    relleno: 40,                // (58) 30–50 mm contra pared o esquina
    bisagras: alto => (alto <= 900 ? 2 : alto <= 1600 ? 3 : 4),   // (60) cazoleta 35 mm cierre lento (61)
    patas: ancho => (ancho > 800 ? 6 : 4),   // (63)
    closet: { fondo: 600, anchoMax: 1000, colgarLargo: 1500, colgarCorto: 900, cajones: 4 },   // (73–81) maletero con puertas aparte, tubo ovalado, fondo ranurado
    tv: { alto: 400, fondo: 400 },   // (82 / 83)
    precio: { imprevistos: 0.05, herramientas: 0.02, ganancia: [0.25, 0.30], anticipo: 0.60, validezDias: 30 },   // (91–94) nunca por metro lineal (92)
  };
  const G = R.grosor;

  const pz = (nombre, cant, largo, ancho, cantos = '0·0·0·0', detalle = '', grosor = G) =>
    ({ nombre, cant, largo: Math.round(largo), ancho: Math.round(ancho), grosor, cantos, detalle });
  const hj = (nombre, cant, unidad = 'unidades') => ({ nombre, cant, unidad });
  const rielPara = f => R.rieles.filter(l => l <= f - 30).pop() || R.rieles[0];
  const puertasPor = w => (w <= R.puertaMaxAncho ? 1 : Math.ceil(w / R.puertaMaxAncho));

  /* caja: laterales, piso debajo, techo encima, fondo de 6 mm en ranura */
  function caja(w, h, f, { nombre = 'Lateral', techo = true } = {}) {
    const lat = h - G - (techo ? G : 0);
    return [
      pz(nombre, 2, lat, f, '1·0·0·0', 'ranura fondo 6 mm a 15 mm del borde, 8 mm de profundo'),
      pz('Piso', 1, w, f, '1·0·0·0'),
      ...(techo ? [pz('Techo', 1, w, f, '1·0·0·0')] : []),
      pz('Fondo', 1, lat + 2 * R.ranura.prof, w - 2 * G + 2 * R.ranura.prof, '0·0·0·0', 'ranurado', R.fondoGrosor),
    ];
  }
  function puertas(w, h, n) {
    const pw = w / n - R.luz, ph = h - R.luz;
    return { piezas: [pz('Puerta', n, ph, pw, '2·2·2·2')], herrajes: [hj('Bisagra cazoleta 35 mm cierre lento', n * R.bisagras(ph))] };
  }

  /* ─── CLOSET ─── distribuciones del interior (y = desde el piso interior hacia arriba) */
  const DIST = {
    cajonera: 'Cajonera + colgar corto',
    largo: 'Colgar largo',
    doble: 'Colgar doble',
    entrepanos: 'Entrepaños',
    mixto: 'Entrepaños + colgar corto',
  };
  function interior(dist, hi) {
    const out = [], tubo = hi - 60;
    const ent = y => out.push({ k: 'entrepano', y });
    if (dist === 'cajonera') {
      const n = R.closet.cajones, hf = 180;
      for (let i = 0; i < n; i++) out.push({ k: 'cajon', y: i * hf, h: hf });
      ent(n * hf + 20);
      if (tubo - (n * hf + 20) >= R.closet.colgarCorto) out.push({ k: 'tubo', y: tubo });
    } else if (dist === 'largo') {
      if (tubo - R.closet.colgarLargo >= 300) ent(300);   // zapatero
      out.push({ k: 'tubo', y: tubo });
    } else if (dist === 'doble') {
      out.push({ k: 'tubo', y: tubo });
      const t2 = tubo - R.closet.colgarCorto - 100;
      if (t2 >= R.closet.colgarCorto) { ent(t2 + 40); out.push({ k: 'tubo', y: t2 }); }
    } else if (dist === 'mixto') {
      const corte = Math.max(350, hi - 60 - R.closet.colgarCorto - 40);
      const n = Math.max(1, Math.round(corte / 350));
      for (let i = 1; i <= n; i++) ent(Math.round(corte * i / n));
      out.push({ k: 'tubo', y: tubo });
    } else {
      const n = Math.max(1, Math.round(hi / 350) - 1);
      for (let i = 1; i <= n; i++) ent(Math.round(hi * i / (n + 1)));
    }
    return out;
  }
  const ORDEN_DIST = ['largo', 'cajonera', 'entrepanos', 'doble', 'mixto'];

  /* reparte una pared de closet en cuerpos (+ maletero) dentro de los espacios libres */
  function distribuirCloset(L, H, libres, cfg = {}) {
    const Z = R.bajo.zocalo, top = Math.max(1900, Math.min(H - 400, 2200));
    const maletero = H - top - 20 >= 250 ? H - top - 20 : 0;
    const alto = maletero ? top - Z : H - 20 - Z;
    const cuerpos = []; let i = 0;
    const tramos = libres.filter(([a, b]) => b - a - 2 * R.relleno >= R.bajo.anchoMin);
    for (const [a, b] of tramos) {
      const W = b - a - 2 * R.relleno;
      const n = tramos.length === 1 && cfg.n ? cfg.n : Math.max(1, Math.ceil(W / R.closet.anchoMax));
      const base = Math.floor(W / n);
      for (let k = 0; k < n; k++) {
        const w = k === n - 1 ? W - base * (n - 1) : base;
        const dist = (cfg.dist && cfg.dist[i]) || (tramos.length === 1 && n === 1 ? 'cajonera' : ORDEN_DIST[i % ORDEN_DIST.length]);
        cuerpos.push({ i, x: a + R.relleno + base * k, w, dist, nd: puertasPor(w) });
        i++;
      }
    }
    if (cuerpos.length && !cuerpos.some(c => c.dist === 'cajonera') && !(cfg.dist && cfg.dist.length)) cuerpos[Math.min(1, cuerpos.length - 1)].dist = 'cajonera';   // (81) siempre una cajonera
    return { Z, alto, maletero, top: Z + alto, cuerpos, fondo: R.closet.fondo };
  }

  function despieceCloset({ w, h, f = R.closet.fondo, dist = 'entrepanos', puertas: conPuertas = true }) {
    const hi = h - 2 * G, ancho = w - 2 * G, prof = f - R.ranura.borde - R.fondoGrosor - 10;
    const piezas = caja(w, h, f), herrajes = [];
    const det = interior(dist, hi);
    const ents = det.filter(d => d.k === 'entrepano').length;
    if (ents) piezas.push(pz('Entrepaño', ents, ancho, prof, '1·0·0·0', ancho > R.reengrueseDesde ? 'lleva reengruese (más de 800 mm)' : ''));
    const tubos = det.filter(d => d.k === 'tubo').length;
    if (tubos) herrajes.push(hj('Tubo colgador ovalado (' + Math.round(ancho) + ' mm)', tubos), hj('Soporte de tubo', tubos * 2));
    const cajones = det.filter(d => d.k === 'cajon');
    if (cajones.length) {
      const riel = rielPara(f), hf = cajones[0].h, hc = hf - 40, ai = ancho - R.holguraRiel;   // (45) caja = frente − 40: por confirmar
      piezas.push(
        pz('Frente de cajón', cajones.length, ancho - R.luz, hf - R.luz, '2·2·2·2', 'interior, detrás de las puertas'),
        pz('Lateral de cajón', cajones.length * 2, riel, hc, '1·0·0·0'),
        pz('Frente y trasera interna de cajón', cajones.length * 2, ai - 2 * G, hc, '1·0·0·0'),
        pz('Piso de cajón', cajones.length, ai, riel, '0·0·0·0'));
      herrajes.push(hj('Riel oculto ' + riel + ' mm (par)', cajones.length, 'pares'));
    }
    if (conPuertas) { const p = puertas(w, h, puertasPor(w)); piezas.push(...p.piezas); herrajes.push(...p.herrajes); }
    piezas.push(pz('Zócalo', 1, w, R.bajo.zocalo, '1·0·0·0'));
    herrajes.push(hj('Pata niveladora', R.patas(w)));
    return { piezas, herrajes };
  }
  function despieceMaletero({ w, h, f = R.closet.fondo }) {
    const piezas = caja(w, h, f), herrajes = [];
    const p = puertas(w, h, puertasPor(w)); piezas.push(...p.piezas); herrajes.push(...p.herrajes);
    return { piezas, herrajes };
  }

  /* suma piezas iguales (mismo nombre, medidas, grosor, cantos y detalle) */
  function juntar(lista) {
    const piezas = new Map(), herrajes = new Map();
    for (const d of lista) {
      for (const p of d.piezas) { const k = [p.nombre, p.largo, p.ancho, p.grosor, p.cantos, p.detalle].join('|'); const x = piezas.get(k); if (x) x.cant += p.cant; else piezas.set(k, { ...p }); }
      for (const h of d.herrajes) { const k = h.nombre + '|' + h.unidad; const x = herrajes.get(k); if (x) x.cant += h.cant; else herrajes.set(k, { ...h }); }
    }
    return { piezas: [...piezas.values()], herrajes: [...herrajes.values()] };
  }

  const MODULOS = {
    closet: { n: 'Cuerpo de closet', despiece: despieceCloset },
    maletero: { n: 'Maletero', despiece: despieceMaletero },
  };

  window.CHBiblio = { R, DIST, MODULOS, interior, distribuirCloset, puertasPor, juntar };
})();
