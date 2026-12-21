/* ─── Cachas Taller · Biblioteca de módulos (tipo lego) ──────────────────────────────────────────
   Reglas del taller tomadas del cuestionario que respondió Nicolás (dic. 2026; el número entre
   paréntesis es la pregunta) y módulos que, con sus medidas, dan su despiece (piezas + herrajes).
   Todo en milímetros. Sin internet: es código, no pide nada a la red.

   Pendientes de confirmar con Nicolás (ver docs/biblioteca-modulos.md):
     · (45) alto de la caja del cajón vs. su frente → por ahora frente − 40 mm
     · (55) ancho más común de torre de despensa → sin valor
   Confirmado después: no se cuentan minifix, tornillos ni tapatornillos; por proyecto va un pegante;
   lateral visto +20 mm de fondo y de alto; frentes de cajón del closet con canto grueso; campana
   empotrada; cajones y entrepaños de closet a elección; verticales del TV sobre el mueble.
   Módulos: closet (cuerpo, 9 distribuciones, puertas batientes o corredizas), maletero y cocina
   (bajos, alacenas y torres: puertas, cajones con cubiertero, fregadero, horno, canasta, basurero,
   esquinero magic corner, platero, abatible, vitrina, nicho, sobre campana, sobre nevera). */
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
    porProyecto: [{ nombre: 'Pegante', cant: 1, unidad: 'unidades' }],   // no se cuentan minifix, tornillos ni tapatornillos
    lateralVisto: { fondo: 20, alto: 20 },   // (12) canto rígido por todo lado, 2 cm más grande de fondo y de alto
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
    tv: { alto: 400, fondo: 400, flotante: 350, tablaExtra: 200 },   // (82 / 83) flotante a 35–40 cm; tabla detrás del TV 20 cm más grande por lado
    campana: { anchos: [600, 700, 800], altos: [80, 90, 100] },   // campana empotrada: el mueble no lleva piso, lleva un entrepaño
    cajonMinUtil: 80, cajoneraMax: 900, cajonesMax: 4, entrepanoMinLibre: 300,   // closet: cajón de 8 cm útiles mínimo; grupo de hasta 90 cm y 4 cajones; 30 cm libres entre entrepaños
    led: { ranura: [12, 8], tono: 'cálida 3000 K' },   // (103–108) cinta en perfil empotrado: ranura de 12 mm de ancho × 8 de profundo; bajo la alacena, a la mitad del fondo
    precio: { imprevistos: 0.05, herramientas: 0.02, ganancia: [0.25, 0.30], anticipo: 0.60, validezDias: 30 },   // (91–94) nunca por metro lineal (92)
  };
  const G = R.grosor;

  const pz = (nombre, cant, largo, ancho, cantos = '0·0·0·0', detalle = '', grosor = G) =>
    ({ nombre, cant, largo: Math.round(largo), ancho: Math.round(ancho), grosor, cantos, detalle });
  const hj = (nombre, cant, unidad = 'unidades') => ({ nombre, cant, unidad });
  /* nichos abiertos y vitrinas llevan cinta LED en los dos laterales (por confirmar perfil y ranura en el cuestionario, sección O) */
  const led = (it, herrajes, y, h) => { if (h < 150) return; it.push({ k: 'led', y, h }); herrajes.push(hj('Cinta LED en los 2 laterales (m)', Math.round(2 * h / 10) / 100, 'm')); };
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
    'cajonera-ent': 'Cajonera + entrepaños',
    zapatero: 'Zapatero',
    pantalonero: 'Pantalonero + entrepaños',
    'corto-abajo': 'Colgar corto abajo + entrepaños arriba',
  };
  /* plan del interior: cajones abajo (0 a 4, grupo de máx. 90 cm, cada uno con 8 cm útiles) y entrepaños en la zona
     libre (mín. 30 cm libres entre ellos; el límite es cuando no caben). opt = { cajones, entrepanos } del usuario */
  const DEF_CAJ = { cajonera: R.closet.cajones, 'cajonera-ent': R.closet.cajones };
  const ARRIBA = { largo: R.closet.colgarLargo + 60, doble: 2 * R.closet.colgarCorto + 160, cajonera: R.closet.colgarCorto + 60, mixto: R.closet.colgarCorto + 100,
    'corto-abajo': R.closet.colgarCorto + 100 + R.entrepanoMinLibre, pantalonero: 1020 + R.entrepanoMinLibre, entrepanos: R.entrepanoMinLibre, 'cajonera-ent': R.entrepanoMinLibre, zapatero: Infinity };
  const ALTO_CAJON = 180;
  /* altura del grupo de cajones: el borde de arriba no pasa de 90 cm (ni quita lo que se cuelga encima). Con pocos cajones empieza
     arriba y queda libre abajo; con muchos (menos de 30 cm libres debajo) empieza en el piso. cajY del usuario lo sube o lo baja */
  function lugarCajones(dist, hi, nCaj, hf, cajY) {
    const yMax = Math.max(0, Math.min(R.cajoneraMax, hi - (ARRIBA[dist] || 300) - 20) - nCaj * hf);
    return { yMax, y0: cajY != null ? Math.max(0, Math.min(yMax, cajY)) : yMax >= R.entrepanoMinLibre ? yMax : 0 };
  }
  function planCloset(dist, hi, opt = {}) {
    const out = [], tubo = hi - 60, cc = R.closet.colgarCorto;
    const ent = y => out.push({ k: 'entrepano', y: Math.round(y) });
    const HF = ALTO_CAJON, maxCaj = Math.max(0, Math.min(R.cajonesMax, Math.floor((hi - (ARRIBA[dist] || 300) - 20) / HF), Math.floor(R.cajoneraMax / (R.cajonMinUtil + 40))));
    const nCaj = Math.max(0, Math.min(maxCaj, opt.cajones != null ? opt.cajones : (DEF_CAJ[dist] || 0)));
    const hf = nCaj ? Math.min(HF, Math.floor(R.cajoneraMax / nCaj)) : 0, { y0, yMax } = nCaj ? lugarCajones(dist, hi, nCaj, hf, opt.cajY) : { y0: 0, yMax: 0 }, base = nCaj ? y0 + nCaj * hf + 20 : 0;
    if (y0 >= G) ent(y0 - G);   // tablero que sostiene los cajones cuando no van en el piso
    for (let i = 0; i < nCaj; i++) out.push({ k: 'cajon', y: y0 + i * hf, h: hf });
    if (nCaj) ent(base);
    let zona = null, defN = 0;
    if (dist === 'zapatero') {
      const n = Math.max(3, Math.floor(hi / 220));
      for (let i = 0; i < n; i++) out.push({ k: 'zapato', y: Math.round(80 + (hi - 160) * i / (n - 1)) });
    } else if (dist === 'largo') { out.push({ k: 'tubo', y: tubo }); zona = [base, tubo - R.closet.colgarLargo]; }
    else if (dist === 'doble') {
      out.push({ k: 'tubo', y: tubo });
      const t2 = tubo - cc - 100;
      if (t2 - base >= cc) { ent(t2 + 40); out.push({ k: 'tubo', y: t2 }); zona = [base, t2 - cc]; } else zona = [base, tubo - cc];
    } else if (dist === 'cajonera') { if (tubo - base >= cc) out.push({ k: 'tubo', y: tubo }); zona = [base, tubo - cc]; }
    else if (dist === 'mixto') { const top = Math.max(base + 350, tubo - cc - 40); ent(top); out.push({ k: 'tubo', y: tubo }); zona = [base, top]; defN = Math.max(0, Math.round((top - base) / 350) - 1); }
    else if (dist === 'pantalonero') { out.push({ k: 'pantalon', y: base, h: 1000 }); ent(base + 1020); zona = [base + 1020, hi]; defN = Math.max(0, Math.round((hi - base - 1020) / 350) - 1); }
    else if (dist === 'corto-abajo') { const t = base + cc + 60; out.push({ k: 'tubo', y: t }); ent(t + 40); zona = [t + 40, hi]; defN = Math.max(0, Math.round((hi - t - 40) / 350) - 1); }
    else { zona = [base, hi]; defN = Math.max(1, Math.round((hi - base) / 350) - 1); }   // entrepaños, cajonera-ent
    const maxEnt = zona ? Math.max(0, Math.floor((zona[1] - zona[0]) / R.entrepanoMinLibre) - 1) : 0;
    const nEnt = Math.max(0, Math.min(maxEnt, opt.entrepanos != null ? opt.entrepanos : defN));
    for (let k = 1; k <= nEnt; k++) ent(zona[0] + (zona[1] - zona[0]) * k / (nEnt + 1));
    return { it: out, nCaj, nEnt, maxCaj, maxEnt, hf, y0, yMax };
  }
  const interior = (dist, hi, opt) => planCloset(dist, hi, opt).it;
  const ORDEN_DIST = ['largo', 'cajonera', 'entrepanos', 'doble', 'mixto', 'zapatero', 'cajonera-ent'];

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
        cuerpos.push({ i, x: a + R.relleno + base * k, w, dist, nd: puertasPor(w), opt: { cajones: cfg.cj && cfg.cj[i] != null ? cfg.cj[i] : null, entrepanos: cfg.en && cfg.en[i] != null ? cfg.en[i] : null, cajY: cfg.cy && cfg.cy[i] != null ? cfg.cy[i] : null } });
        i++;
      }
    }
    if (cuerpos.length && !cuerpos.some(c => c.dist === 'cajonera') && !(cfg.dist && cfg.dist.length)) cuerpos[Math.min(1, cuerpos.length - 1)].dist = 'cajonera';   // (81) siempre una cajonera
    return { Z, alto, maletero, top: Z + alto, cuerpos, fondo: R.closet.fondo };
  }

  function despieceCloset({ w, h, f = R.closet.fondo, dist = 'entrepanos', puertas: conPuertas = true, opt = {} }) {
    const hi = h - 2 * G, ancho = w - 2 * G, prof = f - R.ranura.borde - R.fondoGrosor - 10;
    const piezas = caja(w, h, f), herrajes = [];
    const det = interior(dist, hi, opt);
    const ents = det.filter(d => d.k === 'entrepano').length;
    if (ents) piezas.push(pz('Entrepaño', ents, ancho, prof, '1·0·0·0', ancho > R.reengrueseDesde ? 'lleva reengruese (más de 800 mm)' : ''));
    const zap = det.filter(d => d.k === 'zapato').length;
    if (zap) piezas.push(pz('Entrepaño zapatero (inclinado, con tope)', zap, ancho, prof - 40, '1·0·0·0'), pz('Tope de zapatero', zap, ancho, 40, '1·0·0·0'));
    if (det.some(d => d.k === 'pantalon')) herrajes.push(hj('Pantalonero extraíble', 1));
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
    if (conPuertas === true) { const p = puertas(w, h, puertasPor(w)); piezas.push(...p.piezas); herrajes.push(...p.herrajes); }
    piezas.push(pz('Zócalo', 1, w, R.bajo.zocalo, '1·0·0·0'));
    herrajes.push(hj('Pata niveladora', R.patas(w)));
    return { piezas, herrajes };
  }
  function despieceMaletero({ w, h, f = R.closet.fondo, puertas: conPuertas = true }) {
    const piezas = caja(w, h, f), herrajes = [];
    if (conPuertas) { const p = puertas(w, h, puertasPor(w)); piezas.push(...p.piezas); herrajes.push(...p.herrajes); }
    return { piezas, herrajes };
  }

  /* puertas corredizas para todo el frente del closet (78 / 79: riel inferior con rodamiento) */
  function corredizas(W, h) {
    const n = Math.max(2, Math.round(W / 900)), tr = 30, hw = (W + tr * (n - 1)) / n;
    return { n, hw, piezas: [pz('Hoja corrediza', n, h - R.luz, hw, '2·2·2·2')],
      herrajes: [hj('Riel corredizo inferior con rodamiento (' + Math.round(W) + ' mm)', 1), hj('Riel guía superior (' + Math.round(W) + ' mm)', 1), hj('Juego de rodachinas para hoja', n)] };
  }

  /* ─── COCINA ─── tipos de módulo (bajos, alacenas, torres) */
  const BAJOS = {
    puertas: 'Puertas + entrepaño',
    cajones2: '2 cajones (cubiertero adentro)',
    cajones3: '3 cajones',
    'cajon-puertas': '1 cajón + puertas',
    fregadero: 'Fregadero (puertas)',
    horno: 'Horno empotrado + cajón',
    canasta: 'Canasta extraíble (despensero)',
    basurero: 'Basurero extraíble',
    esquinero: 'Esquinero magic corner',
    torre: 'Torre despensa (piso a techo)',
    'torre-horno': 'Torre horno + microondas',
  };
  const ALTAS = {
    puertas: 'Puertas + entrepaños',
    platero: 'Platero (escurridor)',
    abatible: 'Abatible con pistón',
    vitrina: 'Vitrina de vidrio',
    nicho: 'Nicho abierto',
    campana: 'Sobre la campana',
    'sobre-nevera': 'Sobre la nevera',
    esquinera: 'Alacena esquinera',
    ninguna: 'Sin alacena',
  };
  /* un módulo de cocina: lo que se dibuja (items, y desde la base de la caja) + piezas + herrajes */
  function moduloCocina(tipo, zona, w, h, opt = {}) {
    const it = [], piezas = [], herrajes = [];
    const torre = tipo === 'torre' || tipo === 'torre-horno', alto = zona === 'alto';
    const f = opt.f || (alto ? (tipo === 'sobre-nevera' ? 600 : R.alacena.fondo) : R.bajo.fondo);
    const ai = w - 2 * G, prof = f - R.ranura.borde - R.fondoGrosor - 10, riel = rielPara(f);
    if (tipo === 'ninguna') return { it, piezas, herrajes, f };
    let hc = h, y0 = 0;
    const camp = opt.campana || { w: 600, h: 100 };
    /* caja */
    if (tipo === 'campana') {   // campana empotrada: laterales y techo, sin piso; el entrepaño sostiene la campana
      const lat = hc - G;
      piezas.push(pz('Lateral', 2, lat, f, '1·0·0·0', 'ranura fondo 6 mm a 15 mm del borde, 8 mm de profundo'), pz('Techo', 1, w, f, '1·0·0·0'),
        pz('Fondo', 1, lat - camp.h + R.ranura.prof, ai + 2 * R.ranura.prof, '0·0·0·0', 'ranurado', R.fondoGrosor),
        pz('Entrepaño soporte de campana', 1, ai, prof, '1·0·0·0', 'con corte para campana empotrada de ' + camp.w / 10 + ' cm'));
      herrajes.push(hj('Campana empotrada ' + camp.w / 10 + ' × ' + camp.h / 10 + ' cm (la compra el cliente)', 1));
      it.push({ k: 'campanaEmp', y: 0, h: camp.h, w: Math.min(camp.w, w - 2 * G), nom: camp.w }, { k: 'entfijo', y: camp.h });
    } else if (alto || torre) {
      const c = caja(w, hc, f); piezas.push(...c);
    } else {
      const lat = hc - G;
      piezas.push(pz('Lateral', 2, lat, f, '1·0·0·0', tipo === 'fregadero' ? 'sin fondo' : 'ranura fondo 6 mm a 15 mm del borde, 8 mm de profundo'),
        pz('Piso', 1, w, f, '1·0·0·0'), pz('Amarre', 2, ai, R.amarre, '1·0·0·0'));
      if (tipo !== 'fregadero') piezas.push(pz('Fondo', 1, lat + R.ranura.prof, ai + 2 * R.ranura.prof, '0·0·0·0', 'ranurado', R.fondoGrosor));
    }
    const ent = (y, n = 1) => { it.push({ k: 'ent', y: y0 + y }); };
    const nEnt = () => it.filter(x => x.k === 'ent').length;
    const puertasEn = (y, hh, n = puertasPor(w), vidrio = false) => {
      for (let i = 0; i < n; i++) it.push({ k: vidrio ? 'vidrio' : 'puerta', y: y0 + y, h: hh, x: i * w / n, w: w / n });
      if (vidrio) herrajes.push(hj('Puerta de vidrio con marco de aluminio (' + Math.round(w / n - R.luz) + ' × ' + Math.round(hh - R.luz) + ')', n));
      else piezas.push(pz('Puerta', n, hh - R.luz, w / n - R.luz, '2·2·2·2'));
      herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', n * R.bisagras(hh - R.luz)));
    };
    const puertasAltas = (y, hh, vidrio) => { if (hh - R.luz > R.puertaMaxAlto) { const a = Math.round(hh / 2); puertasEn(y, a, undefined, vidrio); puertasEn(y + a, hh - a, undefined, vidrio); } else puertasEn(y, hh, undefined, vidrio); };
    const frentes = [];
    const cajon = (y, hh) => { it.push({ k: 'cajon', y: y0 + y, h: hh }); frentes.push(hh); };
    const ents = (desde, hasta, cada) => { const n = Math.max(1, Math.round((hasta - desde) / cada)); for (let i = 1; i < n; i++) ent(Math.round(desde + (hasta - desde) * i / n)); };
    switch (tipo) {
      case 'puertas': if (alto) { puertasAltas(0, hc); ents(0, hc, 300); } else { puertasEn(0, hc); ent(Math.round(hc / 2)); } break;   // (39) un entrepaño en bajos · (53) uno cada 300 en alacenas
      case 'cajones2': cajon(0, hc / 2); cajon(hc / 2, hc / 2); it.push({ k: 'cubiertero', y: hc - 130, h: 90 }); herrajes.push(hj('Organizador cubiertero', 1)); break;   // (44)
      case 'cajones3': for (let i = 0; i < 3; i++) cajon(i * hc / 3, hc / 3); break;
      case 'cajon-puertas': cajon(hc - 200, 200); puertasEn(0, hc - 200); ent(Math.round((hc - 200) / 2)); break;
      case 'fregadero': puertasEn(0, hc); break;   // (36) sin fondo ni entrepaño
      case 'horno': cajon(0, 200); it.push({ k: 'horno', y: 200, h: Math.min(600, hc - 200) }); piezas.push(pz('Base del horno', 1, ai, prof, '1·0·0·0')); break;
      case 'canasta': puertasEn(0, hc, 1); it.push({ k: 'canasta', y: 0, h: hc }); herrajes.push(hj('Canasta extraíble despensero (' + Math.round(w) + ' mm)', 1)); break;   // (66)
      case 'basurero': puertasEn(0, hc, 1); it.push({ k: 'basura', y: 0, h: hc }); herrajes.push(hj('Basurero extraíble', 1)); break;
      case 'esquinero': { const vis = Math.max(300, w - R.bajo.fondo - 20); it.push({ k: 'puerta', y: 0, h: hc, x: 0, w: vis }, { k: 'magic', y: 0, h: hc, x: vis * 0.08, w: vis * 0.84 }, { k: 'oculto', y: 0, h: hc, x: vis, w: w - vis, txt: 'esquina' });
        piezas.push(pz('Puerta', 1, hc - R.luz, vis - R.luz, '2·2·2·2'), pz('Relleno de esquina', 1, hc, 100, '2·0·0·0'));
        herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', R.bisagras(hc)), hj('Esquinero magic corner', 1)); break; }   // (38)
      case 'torre': puertasEn(0, R.bajo.alto); puertasAltas(R.bajo.alto, hc - R.bajo.alto); ents(0, R.bajo.alto, 400); ent(R.bajo.alto); ents(R.bajo.alto, hc, 350); break;
      case 'torre-horno': cajon(0, R.bajo.alto / 2); cajon(R.bajo.alto / 2, R.bajo.alto / 2);
        it.push({ k: 'horno', y: R.bajo.alto + 20, h: 600 }, { k: 'micro', y: R.bajo.alto + 640, h: 400 });
        piezas.push(pz('Base del horno', 1, ai, prof, '1·0·0·0'), pz('Base del microondas', 1, ai, prof, '1·0·0·0'));
        if (hc - R.bajo.alto - 1060 > 150) puertasAltas(R.bajo.alto + 1060, hc - R.bajo.alto - 1060); ent(R.bajo.alto); break;
      case 'platero': puertasAltas(0, hc); it.push({ k: 'escurridor', y: Math.round(hc * 0.18) }, { k: 'escurridor', y: Math.round(hc * 0.6) });
        herrajes.push(hj('Escurridor de platos para alacena (' + Math.round(w) + ' mm)', 1)); break;
      case 'abatible': it.push({ k: 'puerta', y: 0, h: hc, x: 0, w, abatible: true }); piezas.push(pz('Puerta abatible', 1, w - R.luz, hc - R.luz, '2·2·2·2'));
        herrajes.push(hj('Pistón para puerta abatible', 2)); ent(Math.round(hc / 2)); break;   // (50)
      case 'vitrina': puertasAltas(0, hc, true); ents(0, hc, 300); led(it, herrajes, 0, hc); break;   // (27)
      case 'nicho': ent(Math.round(hc / 2)); led(it, herrajes, 0, hc); break;
      case 'campana': puertasEn(camp.h + G, hc - camp.h - G); break;
      case 'esquinera': { const vis = Math.max(250, w - R.alacena.fondo - 20); it.push({ k: 'puerta', y: 0, h: hc, x: 0, w: vis }, { k: 'oculto', y: 0, h: hc, x: vis, w: w - vis, txt: 'esquina' });
        piezas.push(pz('Puerta', 1, hc - R.luz, vis - R.luz, '2·2·2·2'), pz('Relleno de esquina', 1, hc, 80, '2·0·0·0')); herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', R.bisagras(hc)));
        ents(0, hc, 300); break; }
      case 'sobre-nevera': puertasEn(0, hc); break;
    }
    const n = nEnt();
    if (n) piezas.push(pz('Entrepaño', n, ai, prof, '1·0·0·0', ai > R.reengrueseDesde ? 'lleva reengruese (más de 800 mm)' : ''));
    if (frentes.length) {
      for (const hf of frentes) piezas.push(pz('Frente de cajón', 1, w - R.luz, hf - R.luz, '2·2·2·2'), pz('Lateral de cajón', 2, riel, hf - 40, '1·0·0·0'),
        pz('Frente y trasera interna de cajón', 2, ai - R.holguraRiel - 2 * G, hf - 40, '1·0·0·0'), pz('Piso de cajón', 1, ai - R.holguraRiel, riel, '0·0·0·0'));
      herrajes.push(hj('Riel oculto ' + riel + ' mm (par)', frentes.length + (tipo === 'cajones2' ? 1 : 0), 'pares'));
      if (tipo === 'cajones2') piezas.push(pz('Lateral de cubiertero interno', 2, riel, 80, '1·0·0·0'), pz('Frente y trasera de cubiertero', 2, ai - R.holguraRiel - 2 * G, 80, '1·0·0·0'), pz('Piso de cubiertero', 1, ai - R.holguraRiel, riel, '0·0·0·0'));
    }
    if (!alto) { piezas.push(pz('Zócalo', 1, w, R.bajo.zocalo, '1·0·0·0')); herrajes.push(hj('Pata niveladora', R.patas(w))); }
    return { it, piezas, herrajes, f };
  }

  const BAJO_VENTANA = { cajones2: '2 cajones', cajones3: '3 cajones', puertas: 'Puertas + entrepaño', 'cajon-puertas': '1 cajón + puertas' };
  function moduloBajoVentana(tipo, w, h, f = R.closet.fondo) {
    const m = moduloCocina(tipo, 'bajo', w, h, { f });
    m.piezas = m.piezas.filter(x => x.nombre !== 'Amarre' && !/cubiertero/i.test(x.nombre)).concat(pz('Techo', 1, w, f, '1·0·0·0', 'debajo de la ventana'));
    m.it = m.it.filter(x => x.k !== 'cubiertero');
    m.herrajes = m.herrajes.filter(x => x.nombre !== 'Organizador cubiertero').map(x => (tipo === 'cajones2' && /^Riel oculto/.test(x.nombre) ? { ...x, cant: x.cant - 1 } : x));
    return m;
  }
  /* reparte una pared de cocina: módulos fijos (fregadero, estufa, horno, nevera), esquinas y espacios libres.
     bl = elementos fijos de la pared {t, d, w, piso, alto}; esq = { ini, fin } si otra pared con muebles llega a esa punta */
  function distribuirCocina(L, H, bl, cfg = {}, esq = {}) {
    const Z = R.bajo.zocalo, top0 = Z + R.bajo.alto, meson = top0 + R.bajo.meson, alac0 = meson + R.alacena.sep, alac1 = H;
    const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    const ini = esq.ini ? R.bajo.fondo + 20 : R.relleno, fin = esq.fin ? L : L - R.relleno;
    const iniA = esq.ini ? R.alacena.fondo + 20 : R.relleno;
    const fijosB = [], fijosA = [], fuera = [], fueraA = [];
    for (const b of bl) {
      if (b.t === 'nevera') {
        const a = cl(b.d - R.nevera.holgura - G, 0, L), z = cl(b.d + b.w + R.nevera.holgura + G, 0, L);
        fuera.push([a, z]);
        const hn = H - ((b.alto || 1800) + 50);
        if (hn >= 250) fijosA.push({ x: a, w: z - a, tipo: 'sobre-nevera', fijo: 'nevera', y0: H - hn, h: hn }); else fueraA.push([a, z]);   // (57) mueble encima de la nevera
        fijosB.push({ x: a, w: z - a, tipo: '_nevera', nevera: b });
      } else if (b.t === 'lavaplatos' || b.t === 'estufa' || b.t === 'horno') {
        const W = Math.max(b.w, b.t === 'lavaplatos' ? R.bajo.fregadero : 600), c = b.d + b.w / 2;
        const x = Math.round(cl(c - W / 2, ini, Math.max(ini, fin - W)));
        fijosB.push({ x, w: W, tipo: b.t === 'lavaplatos' ? 'fregadero' : b.t === 'horno' ? 'horno' : 'cajones2', fijo: b.t });
        if (b.t === 'lavaplatos') fijosA.push({ x, w: W, tipo: 'platero', fijo: 'lavaplatos' });
        if (b.t === 'estufa') { const cw = Math.max(W, (cfg.campana && cfg.campana.w) || 600); fijosA.push({ x: Math.round(cl(x + W / 2 - cw / 2, iniA, Math.max(iniA, fin - cw))), w: cw, tipo: 'campana', fijo: 'estufa' }); }
      } else if (b.t === 'puerta' || b.t === 'columna') { fuera.push([b.d, b.d + b.w]); fueraA.push([b.d, b.d + b.w]); }
      else if (b.t === 'ventana') {   // donde está la ventana no van muebles; normalmente va entre los bajos y las alacenas
        if (b.piso < alac1 && b.piso + b.alto > alac0) {
          fueraA.push([b.d, b.d + b.w]);
          const y0 = b.piso + b.alto + 50;   // alacena corta encima de la ventana si caben 30 cm
          if (alac1 - y0 >= 300 && b.w >= R.bajo.anchoMin) fijosA.push({ x: b.d, w: b.w, tipo: 'puertas', fijo: 'ventana', y0, h: alac1 - y0, sobreVentana: true });
        }
        if (b.piso < meson) fuera.push([b.d, b.d + b.w]);
      }
    }
    if (esq.fin) {   // (38) esquinero magic corner abajo y alacena esquinera arriba
      const W = Math.min(1000, fin - ini); if (W >= 700) fijosB.push({ x: fin - W, w: W, tipo: 'esquinero', fijo: 'esquina' });
      const WA = Math.min(700, fin - iniA); if (WA >= 450) fijosA.push({ x: fin - WA, w: WA, tipo: 'esquinera', fijo: 'esquina' });
    }
    const huecos = (a0, a1, ocup) => {
      const occ = ocup.map(([a, b]) => [cl(a, a0, a1), cl(b, a0, a1)]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
      const out = []; let x = a0;
      for (const [a, b] of occ) { if (a > x) out.push([x, a]); x = Math.max(x, b); }
      if (x < a1) out.push([x, a1]); return out;
    };
    /* bajos */
    const bajos = [], rellenos = [];
    const libres = huecos(ini, fin, fuera.concat(fijosB.map(m => [m.x, m.x + m.w])));
    let ti = 0;
    for (const [a, b] of libres) {
      const W = b - a;
      if (W < R.bajo.anchoMin) { if (W > 0) rellenos.push({ x: a, w: W, zona: 'bajo' }); continue; }
      const auto = Math.max(1, Math.ceil(W / 900));
      const n = Math.max(1, Math.min(Math.floor(W / R.bajo.anchoMin), (cfg.n && cfg.n[ti]) || auto));
      const base = Math.floor(W / n);
      for (let k = 0; k < n; k++) bajos.push({ x: a + base * k, w: k === n - 1 ? W - base * (n - 1) : base, tipo: 'puertas', tramo: ti, libre: W });
      ti++;
    }
    for (const m of fijosB) bajos.push({ ...m });
    bajos.sort((p, q) => p.x - q.x);
    /* tipos por defecto: canasta en módulos angostos y al menos un módulo de cajones */
    const normales = bajos.filter(m => !m.fijo && m.tipo !== '_nevera');
    normales.forEach(m => { if (m.w < 350) m.tipo = 'canasta'; });
    if (!bajos.some(m => /cajon/.test(m.tipo))) { const m = normales.find(x => x.w >= 400 && x.tipo === 'puertas'); if (m) m.tipo = 'cajones2'; }
    bajos.forEach((m, i) => { m.key = 'b' + i; if (cfg.b && cfg.b[m.key] && m.tipo !== '_nevera') m.tipo = cfg.b[m.key]; });
    /* alacenas: alineadas con los bajos, sin pasar por ventanas, torres ni nevera */
    const torres = bajos.filter(m => /^torre/.test(m.tipo)).map(m => [m.x, m.x + m.w]);
    const altos = [];
    if (alac1 - alac0 >= 250) {
      const libresA = huecos(iniA, fin, fueraA.concat(torres, fijosA.filter(m => !fueraA.concat(torres).some(([a, b]) => a < m.x + m.w && b > m.x)).map(m => [m.x, m.x + m.w])));
      for (const [a, b] of libresA) {
        if (b - a < R.bajo.anchoMin) { rellenos.push({ x: a, w: b - a, zona: 'alto' }); continue; }
        let cortes = bajos.filter(m => m.tipo !== '_nevera').map(m => [Math.max(a, m.x), Math.min(b, m.x + m.w)]).filter(([p, q]) => q - p > 0);
        if (!cortes.length) cortes = [[a, b]];
        cortes[0][0] = a; cortes[cortes.length - 1][1] = b;
        for (let i = 1; i < cortes.length; i++) cortes[i][0] = cortes[i - 1][1];
        const juntos = [];
        for (const c of cortes) { const prev = juntos[juntos.length - 1]; if (prev && (c[1] - c[0] < R.bajo.anchoMin || prev[1] - prev[0] < R.bajo.anchoMin) && c[1] - prev[0] <= R.bajo.anchoMax) prev[1] = c[1]; else juntos.push(c.slice()); }
        for (const [p, q] of juntos) {
          const n = Math.max(1, Math.ceil((q - p) / R.bajo.anchoMax)), wb = (q - p) / n;
          for (let k = 0; k < n; k++) altos.push({ x: Math.round(p + wb * k), w: Math.round(wb), tipo: 'puertas' });
        }
      }
      const choca = m => fueraA.concat(torres).some(([a, b]) => a < m.x + m.w && b > m.x);   // p. ej. ventana encima del lavaplatos: no hay platero
      for (const m of fijosA) if (m.sobreVentana ? !torres.some(([a, b]) => a < m.x + m.w && b > m.x) : !choca(m)) altos.push({ ...m });
      altos.sort((p, q) => p.x - q.x);
      altos.forEach((m, i) => { m.key = 'a' + i; if (cfg.a && cfg.a[m.key]) m.tipo = cfg.a[m.key]; });
    }
    return { Z, top0, meson, alac0, alac1, bajos, altos, rellenos, libres: libres.filter(([a, b]) => b - a >= R.bajo.anchoMin), campana: cfg.campana || { w: 600, h: 100 } };
  }
  /* despiece de una pared de cocina ya repartida */
  function despieceCocina(lay, H) {
    const ds = [];
    for (const m of lay.bajos) {
      if (m.tipo === '_nevera') {
        ds.push({ piezas: [pz('Lateral de nevera (piso a techo)', 2, H - R.bajo.zocalo, 600, '1·0·0·0')], herrajes: [] });
        continue;
      }
      const h = /^torre/.test(m.tipo) ? H - lay.Z : R.bajo.alto;
      ds.push(moduloCocina(m.tipo, 'bajo', m.w, h));
    }
    for (const m of lay.altos) ds.push(moduloCocina(m.tipo, 'alto', m.w, m.h || lay.alac1 - lay.alac0, { campana: lay.campana }));
    for (const r of lay.rellenos) ds.push({ piezas: [pz('Relleno', 1, r.zona === 'alto' ? lay.alac1 - lay.alac0 : R.bajo.alto, r.w, '2·0·0·0')], herrajes: [] });
    return juntar(ds);
  }

  /* ─── MUEBLE DE TV ─── (82 / 83) centro de entretenimiento: normalmente 3 módulos, dos con puertas y uno vacío */
  const TVTIPOS = { puertas: 'Puertas', vacio: 'Vacío (nicho abierto)', abatible: 'Puerta abatible', cajon: 'Cajón', cajones2: '2 cajones', entrepano: 'Abierto con entrepaño' };
  const tvPorDefecto = n => (n === 1 ? ['vacio'] : n === 2 ? ['puertas', 'vacio'] : Array.from({ length: n }, (_, i) => (i === Math.floor(n / 2) ? 'vacio' : i % 2 && n > 3 ? 'cajon' : 'puertas')));
  function moduloTV(tipo, w, h, f) {
    const it = [], piezas = caja(w, h, f), herrajes = [], ai = w - 2 * G, prof = f - R.ranura.borde - R.fondoGrosor - 10, riel = rielPara(f);
    const cajon = (y, hh) => { it.push({ k: 'cajon', y, h: hh });
      piezas.push(pz('Frente de cajón', 1, w - R.luz, hh - R.luz, '2·2·2·2'), pz('Lateral de cajón', 2, riel, hh - 40, '1·0·0·0'), pz('Frente y trasera interna de cajón', 2, ai - R.holguraRiel - 2 * G, hh - 40, '1·0·0·0'), pz('Piso de cajón', 1, ai - R.holguraRiel, riel, '0·0·0·0'));
      herrajes.push(hj('Riel oculto ' + riel + ' mm (par)', 1, 'pares')); };
    if (tipo === 'puertas') { const n = puertasPor(w); for (let i = 0; i < n; i++) it.push({ k: 'puerta', y: 0, h, x: i * w / n, w: w / n }); piezas.push(pz('Puerta', n, h - R.luz, w / n - R.luz, '2·2·2·2')); herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', n * R.bisagras(h))); it.push({ k: 'ent', y: Math.round(h / 2) }); piezas.push(pz('Entrepaño', 1, ai, prof, '1·0·0·0')); }
    if (tipo === 'abatible') { it.push({ k: 'puerta', y: 0, h, x: 0, w }); piezas.push(pz('Puerta abatible', 1, w - R.luz, h - R.luz, '2·2·2·2')); herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', 2), hj('Compás para puerta abatible', 2)); }
    if (tipo === 'cajon') cajon(0, h);
    if (tipo === 'cajones2') { cajon(0, h / 2); cajon(h / 2, h / 2); }
    if (tipo === 'vacio') { it.push({ k: 'pasacables', y: h / 2 }); herrajes.push(hj('Pasacables', 1)); led(it, herrajes, 0, h); }
    if (tipo === 'entrepano') { it.push({ k: 'ent', y: Math.round(h / 2) }); piezas.push(pz('Entrepaño', 1, ai, prof, '1·0·0·0')); led(it, herrajes, 0, h); }
    return { it, piezas, herrajes };
  }
  /* mueble vertical (columna): junto al mueble de TV o suelto */
  const VERTICAL = { mixto: 'Puertas abajo + abierto arriba', puertas: 'Puertas + entrepaños', abierto: 'Abierto con entrepaños', vitrina: 'Vitrina de vidrio', cajones: 'Cajones abajo + abierto arriba' };
  function moduloVertical(tipo, w, h, f, apoyo = 'piso') {
    if (apoyo === true) apoyo = 'flotante'; if (apoyo === false) apoyo = 'piso';
    const it = [], piezas = caja(w, h, f), herrajes = [], ai = w - 2 * G, prof = f - R.ranura.borde - R.fondoGrosor - 10, riel = rielPara(f);
    const ents = (a, b, cada) => { const n = Math.max(1, Math.round((b - a) / cada)); for (let i = 1; i < n; i++) it.push({ k: 'ent', y: Math.round(a + (b - a) * i / n) }); };
    const puertas = (y, hh, vidrio) => {
      const tramos = hh - R.luz > R.puertaMaxAlto ? [[y, Math.round(hh / 2)], [y + Math.round(hh / 2), hh - Math.round(hh / 2)]] : [[y, hh]];
      for (const [yy, ht] of tramos) { const n = puertasPor(w); for (let i = 0; i < n; i++) it.push({ k: vidrio ? 'vidrio' : 'puerta', y: yy, h: ht, x: i * w / n, w: w / n });
        if (vidrio) herrajes.push(hj('Puerta de vidrio con marco de aluminio (' + Math.round(w / n - R.luz) + ' × ' + Math.round(ht - R.luz) + ')', n)); else piezas.push(pz('Puerta', n, ht - R.luz, w / n - R.luz, '2·2·2·2'));
        herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', n * R.bisagras(ht - R.luz))); }
    };
    const baja = Math.min(800, Math.round(h * 0.45));
    if (tipo === 'puertas') { puertas(0, h); ents(0, h, 350); }
    else if (tipo === 'vitrina') { puertas(0, h, true); ents(0, h, 350); led(it, herrajes, 0, h); }
    else if (tipo === 'abierto') { ents(0, h, 350); led(it, herrajes, 0, h); }
    else if (tipo === 'cajones') {
      for (let i = 0; i < 2; i++) { const hh = baja / 2; it.push({ k: 'cajon', y: i * hh, h: hh });
        piezas.push(pz('Frente de cajón', 1, w - R.luz, hh - R.luz, '2·2·2·2'), pz('Lateral de cajón', 2, riel, hh - 40, '1·0·0·0'), pz('Frente y trasera interna de cajón', 2, ai - R.holguraRiel - 2 * G, hh - 40, '1·0·0·0'), pz('Piso de cajón', 1, ai - R.holguraRiel, riel, '0·0·0·0')); }
      herrajes.push(hj('Riel oculto ' + riel + ' mm (par)', 2, 'pares')); it.push({ k: 'ent', y: baja }); ents(baja, h, 350); led(it, herrajes, baja, h - baja);
    } else { puertas(0, baja); it.push({ k: 'ent', y: baja }); ents(baja, h, 350); led(it, herrajes, baja, h - baja); }
    const n = it.filter(x => x.k === 'ent').length;
    if (n) piezas.push(pz('Entrepaño', n, ai, prof, '1·0·0·0', tipo === 'vitrina' ? 'o en vidrio' : ''));
    if (apoyo === 'flotante') herrajes.push(hj('Soporte para mueble flotante', 2));
    else if (apoyo === 'piso') { piezas.push(pz('Zócalo', 1, w, R.bajo.zocalo, '1·0·0·0')); herrajes.push(hj('Pata niveladora', R.patas(w))); }   // sobre el mueble: no lleva zócalo
    return { it, piezas, herrajes };
  }

  /* módulos sueltos: cualquier módulo de la biblioteca puesto donde se necesite */
  const sinClave = (o, ks) => Object.fromEntries(Object.entries(o).filter(([k]) => !ks.includes(k)));
  const SUELTOS = {
    bajo: { n: 'Bajo de cocina', tipos: sinClave(BAJOS, ['torre', 'torre-horno', 'esquinero']), w: 600, h: R.bajo.alto, f: R.bajo.fondo, piso: R.bajo.zocalo, fijoF: true },
    alto: { n: 'Alacena', tipos: sinClave(ALTAS, ['campana', 'sobre-nevera', 'esquinera', 'ninguna']), w: 600, h: 700, f: R.alacena.fondo, piso: 1520, fijoF: true },
    torre: { n: 'Torre', tipos: { torre: BAJOS.torre, 'torre-horno': BAJOS['torre-horno'] }, w: 600, h: 2200, f: R.bajo.fondo, piso: R.bajo.zocalo, fijoF: true },
    closet: { n: 'Cuerpo de closet', tipos: DIST, w: 900, h: 1900, f: R.closet.fondo, piso: R.bajo.zocalo },
    maletero: { n: 'Maletero', tipos: { puertas: 'Con puertas' }, w: 900, h: 400, f: R.closet.fondo, piso: 2000 },
    tv: { n: 'Módulo de TV', tipos: TVTIPOS, w: 600, h: R.tv.alto, f: R.tv.fondo, piso: 300 },
    vertical: { n: 'Mueble vertical', tipos: VERTICAL, w: 400, h: 1800, f: 350, piso: R.bajo.zocalo },
  };
  function moduloSuelto(m) {
    const { cat, tipo, w, h } = m, f = SUELTOS[cat].fijoF ? SUELTOS[cat].f : (m.f || SUELTOS[cat].f), flot = m.piso > R.bajo.zocalo + 5;
    if (cat === 'bajo' || cat === 'torre') return moduloCocina(tipo, 'bajo', w, h);
    if (cat === 'alto') return moduloCocina(tipo, 'alto', w, h);
    if (cat === 'tv') { const d = moduloTV(tipo, w, h, f); if (flot) d.herrajes.push(hj('Soporte para mueble flotante', 2)); return d; }
    if (cat === 'vertical') return moduloVertical(tipo, w, h, f, flot ? 'flotante' : 'piso');
    const nd = puertasPor(w), it = [];
    for (let i = 0; i < nd; i++) it.push({ k: 'puerta', y: 0, h, x: i * w / nd, w: w / nd });
    if (cat === 'maletero') return { it, ...despieceMaletero({ w, h, f }) };
    const d = despieceCloset({ w, h, f, dist: tipo });   // closet
    return { it: interior(tipo, h - 2 * G).map(x => ({ ...x, y: x.y + G })).concat(it), ...d };
  }

  const tvMedidas = pulg => { const d = pulg * 25.4; return { w: Math.round(d * 0.8716), h: Math.round(d * 0.4903) }; };
  function distribuirTV(L, H, cfg = {}) {
    const ancho = Math.min(cfg.ancho || Math.min(L - 2 * R.relleno, 2400), L), alto = cfg.alto || R.tv.alto, fondo = cfg.fondo || R.tv.fondo;
    const x = cfg.x != null ? Math.max(0, Math.min(L - ancho, cfg.x)) : Math.round((L - ancho) / 2);
    const piso = Math.max(0, Math.min(H - alto, cfg.piso != null ? cfg.piso : R.tv.flotante));
    const n = Math.max(1, cfg.n || 3), def = tvPorDefecto(n), base = Math.floor(ancho / n);
    const mods = Array.from({ length: n }, (_, i) => ({ i, x: x + base * i, w: i === n - 1 ? ancho - base * (n - 1) : base, tipo: (cfg.dist && cfg.dist[i]) || def[i] }));
    const tvm = cfg.tvW && cfg.tvH ? { w: cfg.tvW, h: cfg.tvH } : tvMedidas(cfg.pulg || 55), tv = { ...tvm, x: cfg.tvX != null ? Math.max(0, Math.min(L - tvm.w, cfg.tvX)) : x + ancho / 2 - tvm.w / 2,
      y: cfg.tvY != null ? Math.max(0, Math.min(H - tvm.h, cfg.tvY)) : Math.min(H - tvm.h - 100, (piso > 0 ? piso : R.bajo.zocalo) + alto + R.tv.tablaExtra) };   // el TV también se mueve con flechas
    const te = R.tv.tablaExtra, tabla = cfg.tabla === false ? null : { x: Math.max(0, tv.x - te), y: Math.max(0, tv.y - te), w: Math.min(L, tv.w + 2 * te), h: Math.min(H, tv.h + 2 * te) };
    let rec = null;
    if (cfg.rec) {
      const ra = Math.min(L, cfg.recAncho || ancho), rx = Math.max(0, Math.min(L - ra, cfg.recX != null ? cfg.recX : x + ancho / 2 - ra / 2)), rd = cfg.recDesde != null ? cfg.recDesde : 0, rh = Math.min(H - rd, cfg.recAlto || H - rd);
      const la = cfg.lisAncho || 40, sep = cfg.lisSep != null ? cfg.lisSep : 10, nl = Math.max(1, Math.floor((ra + sep) / (la + sep)));
      const sobra = ra - (nl * la + (nl - 1) * sep);
      rec = { x: rx, w: ra, y: rd, h: rh, la, sep, n: nl, x0: rx + sobra / 2, fondo: cfg.recFondo !== false };
    }
    const verts = [];
    if (cfg.vLado) {
      const top = (piso > 0 ? piso : R.bajo.zocalo) + alto;   // los verticales descansan sobre el mueble
      const vw = cfg.vAncho || 400, vp = cfg.vPiso != null ? cfg.vPiso : top, vf = cfg.vFondo || 350, vt = cfg.vTipo || 'mixto';
      const lados = cfg.vLado === 'ambos' ? ['izq', 'der'] : [cfg.vLado];
      for (const l of lados) {   // pegado al mueble, o donde se haya movido con las flechas (vX / vP por lado)
        const px = cfg.vX && cfg.vX[l] != null ? cfg.vX[l] : l === 'izq' ? x : x + ancho - vw, pp = cfg.vP && cfg.vP[l] != null ? cfg.vP[l] : vp;
        const vh = Math.min(cfg.vAlto || 1600, H - pp), apoyo = Math.abs(pp - top) < 2 ? 'mueble' : pp <= R.bajo.zocalo + 5 ? 'piso' : 'flotante';
        verts.push({ lado: l, x: Math.max(0, Math.min(L - vw, px)), w: vw, h: Math.max(200, vh), piso: pp, f: vf, tipo: vt, apoyo, flotante: apoyo !== 'piso' });
      }
    }
    return { x, ancho, piso, alto, fondo, mods, tv, tabla, rec, verts, flotante: piso > 0 };
  }
  function despieceTV(lay, parte) {   // parte: 'abajo' (el mueble) o 'arriba' (verticales, tabla y listones) cuando van de otro color
    if (parte === 'abajo') lay = { ...lay, verts: [], tabla: null, rec: null };
    const ds = (parte === 'arriba' ? [] : lay.mods.map(m => moduloTV(m.tipo, m.w, lay.alto, lay.fondo))).concat(lay.verts.map(v => moduloVertical(v.tipo, v.w, v.h, v.f, v.apoyo)));
    if (parte === 'arriba') {
      if (lay.tabla) ds.push({ piezas: [pz('Tabla detrás del TV', 1, lay.tabla.h, lay.tabla.w, '2·2·2·2', '20 cm más grande que el TV por cada lado')], herrajes: [] });
      if (lay.rec) { const r = lay.rec, ps = [pz('Listón de recubrimiento', r.n, r.h, r.la, '1·1·0·0', 'separación ' + r.sep + ' mm')]; if (r.fondo) ps.push(pz('Tablero de fondo del recubrimiento', 1, r.h, r.w, '0·0·0·0', r.h > R.lamina[0] || r.w > R.lamina[1] ? 'va en varias láminas' : '')); ds.push({ piezas: ps, herrajes: [] }); }
      return juntar(ds);
    }
    if (lay.tabla) ds.push({ piezas: [pz('Tabla detrás del TV', 1, lay.tabla.h, lay.tabla.w, '2·2·2·2', '20 cm más grande que el TV por cada lado')], herrajes: [] });
    if (lay.flotante) ds.push({ piezas: [pz('Listón de anclaje con chaflán (CF)', 2, lay.ancho - 2 * G, 80, '0·0·0·0', 'chaflán para colgar el mueble flotante')], herrajes: [hj('Soporte para mueble flotante', Math.max(2, Math.ceil(lay.ancho / 600)))] });   // (21)
    else ds.push({ piezas: [pz('Zócalo', 1, lay.ancho, R.bajo.zocalo, '1·0·0·0')], herrajes: [hj('Pata niveladora', R.patas(lay.ancho))] });
    if (lay.rec) {
      const r = lay.rec, ps = [pz('Listón de recubrimiento', r.n, r.h, r.la, '1·1·0·0', 'separación ' + r.sep + ' mm')];
      if (r.fondo) ps.push(pz('Tablero de fondo del recubrimiento', 1, r.h, r.w, '0·0·0·0', r.h > R.lamina[0] || r.w > R.lamina[1] ? 'va en varias láminas' : ''));
      ds.push({ piezas: ps, herrajes: [] });
    }
    return juntar(ds);
  }

  /* suma piezas iguales (mismo nombre, medidas, grosor, cantos y detalle) */
  function juntar(lista) {
    const piezas = new Map(), herrajes = new Map();
    for (const d of lista) {
      for (const p of d.piezas) { const k = [p.nombre, p.largo, p.ancho, p.grosor, p.cantos, p.detalle].join('|'); const x = piezas.get(k); if (x) x.cant += p.cant; else piezas.set(k, { ...p }); }
      for (const h of d.herrajes) { const k = h.nombre + '|' + h.unidad; const x = herrajes.get(k); if (x) x.cant = Math.round((x.cant + h.cant) * 100) / 100; else herrajes.set(k, { ...h }); }
    }
    return { piezas: [...piezas.values()], herrajes: [...herrajes.values()] };
  }

  const MODULOS = {
    closet: { n: 'Cuerpo de closet', despiece: despieceCloset },
    maletero: { n: 'Maletero', despiece: despieceMaletero },
    cocina: { n: 'Módulo de cocina', despiece: ({ tipo, zona, w, h }) => moduloCocina(tipo, zona, w, h) },
  };

  window.CHBiblio = { R, planCloset, BAJO_VENTANA, moduloBajoVentana, despieceMaletero, DIST, BAJOS, ALTAS, TVTIPOS, VERTICAL, SUELTOS, moduloSuelto, moduloVertical, MODULOS, interior, distribuirCloset, distribuirCocina, despieceCocina, moduloCocina, corredizas,
    distribuirTV, despieceTV, moduloTV, tvMedidas, puertasPor, juntar };
})();
