/* Cocina: reparte los módulos en una pared según sus medidas y bloques. */
import { G, R } from './reglas.js';
import { CANTO, juntar, pz } from './piezas.js';
import { golasCorridas, moduloCocina, panelLuz } from './cocina.js';

/* reparte una pared de cocina: módulos fijos (fregadero, estufa, horno, nevera), esquinas y espacios libres.
   bl = elementos fijos de la pared {t, d, w, piso, alto}; esq = { ini, fin } si otra pared con muebles llega a esa punta */
export function distribuirCocina(L, H, bl, cfg = {}, esq = {}) {
  const Z = R.bajo.zocalo,
    top0 = Z + R.bajo.alto,
    meson = top0 + R.bajo.meson,
    alac0 = meson + R.alacena.sep,
    alac1 = H;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const ini = esq.ini ? R.bajo.fondo + 20 : R.relleno,
    fin = esq.fin ? L : L - R.relleno;
  const iniA = esq.ini ? R.alacena.fondo + 20 : R.relleno;
  const fijosB = [],
    fijosA = [],
    fuera = [],
    fueraA = [];
  for (const b of bl) {
    if (b.t === 'nevera') {
      /* donde la cocina sigue al lado va una tabla de piso a techo y de ahí arrancan los muebles; contra la pared no lleva nada */
      const h0 = cl(b.d - R.nevera.holgura, 0, L),
        h1 = cl(b.d + b.w + R.nevera.holgura, 0, L),
        sigue = (p, q) => p >= ini && q <= fin && !bl.some(o => /^(puerta|columna)$/.test(o.t) && o.d < q && o.d + o.w > p),
        izq = sigue(h0 - G - R.bajo.anchoMin, h0),
        der = sigue(h1, h1 + G + R.bajo.anchoMin),
        a = izq ? h0 - G : h0,
        z = der ? h1 + G : h1;
      fuera.push([a, z]);
      const hn = H - ((b.alto || 1800) + 50);
      if (hn >= 250) fijosA.push({ x: h0, w: h1 - h0, tipo: 'sobre-nevera', fijo: 'nevera', y0: H - hn, h: hn });
      else fueraA.push([h0, h1]); // (57) mueble encima de la nevera
      if (izq) fueraA.push([a, h0]);
      if (der) fueraA.push([h1, z]);
      fijosB.push({ x: a, w: z - a, tipo: '_nevera', nevera: b, tablas: (izq ? [a] : []).concat(der ? [h1] : []) });
    } else if (b.t === 'lavaplatos' || b.t === 'estufa' || b.t === 'horno') {
      const W = Math.max(b.w, b.t === 'lavaplatos' ? R.bajo.fregadero : 600),
        c = b.d + b.w / 2;
      const x = Math.round(cl(c - W / 2, ini, Math.max(ini, fin - W)));
      fijosB.push({ x, w: W, tipo: b.t === 'lavaplatos' ? 'fregadero' : b.t === 'horno' ? 'horno' : 'cajones2', fijo: b.t });
      if (b.t === 'lavaplatos') fijosA.push({ x, w: W, tipo: 'platero', fijo: 'lavaplatos' });
      if (b.t === 'estufa') {
        const cw = Math.max(W, (cfg.campana && cfg.campana.w) || 600);
        fijosA.push({ x: Math.round(cl(x + W / 2 - cw / 2, iniA, Math.max(iniA, fin - cw))), w: cw, tipo: 'campana', fijo: 'estufa' });
      }
    } else if (b.t === 'puerta' || b.t === 'columna') {
      fuera.push([b.d, b.d + b.w]);
      fueraA.push([b.d, b.d + b.w]);
    } else if (b.t === 'ventana') {
      // donde está la ventana no van muebles; normalmente va entre los bajos y las alacenas
      if (b.piso < alac1 && b.piso + b.alto > alac0) {
        fueraA.push([b.d, b.d + b.w]);
        const y0 = b.piso + b.alto + 50; // alacena corta encima de la ventana si caben 30 cm
        if (alac1 - y0 >= 300 && b.w >= R.bajo.anchoMin)
          fijosA.push({ x: b.d, w: b.w, tipo: 'puertas', fijo: 'ventana', y0, h: alac1 - y0, sobreVentana: true });
      }
      if (b.piso < meson) fuera.push([b.d, b.d + b.w]);
    }
  }
  if (esq.fin) {
    // (38) esquinero magic corner abajo y alacena esquinera arriba
    const W = Math.min(1000, fin - ini);
    if (W >= 700) fijosB.push({ x: fin - W, w: W, tipo: 'esquinero', fijo: 'esquina' });
    const WA = Math.min(700, fin - iniA);
    if (WA >= 450) fijosA.push({ x: fin - WA, w: WA, tipo: 'esquinera', fijo: 'esquina' });
  }
  const huecos = (a0, a1, ocup) => {
    const occ = ocup
      .map(([a, b]) => [cl(a, a0, a1), cl(b, a0, a1)])
      .filter(([a, b]) => b > a)
      .sort((p, q) => p[0] - q[0]);
    const out = [];
    let x = a0;
    for (const [a, b] of occ) {
      if (a > x) out.push([x, a]);
      x = Math.max(x, b);
    }
    if (x < a1) out.push([x, a1]);
    return out;
  };
  /* bajos */
  /** @type {any[]} */
  const bajos = [],
    rellenos = [];
  const libres = huecos(ini, fin, fuera.concat(fijosB.map(m => [m.x, m.x + m.w])));
  let ti = 0;
  for (const [a, b] of libres) {
    const W = b - a;
    if (W < R.bajo.anchoMin) {
      const suelta = fijosB.some(
        m => m.nevera && ((Math.abs(m.x - b) < 1 && !m.tablas.includes(m.x)) || (Math.abs(m.x + m.w - a) < 1 && !m.tablas.includes(a - G))),
      ); // entre la nevera y la pared no va relleno: es aire
      if (W > 0 && !suelta) rellenos.push({ x: a, w: W, zona: 'bajo' });
      continue;
    }
    const auto = Math.max(1, Math.ceil(W / 900));
    const n = Math.max(1, Math.min(Math.floor(W / R.bajo.anchoMin), (cfg.n && cfg.n[ti]) || auto));
    const base = Math.floor(W / n);
    for (let k = 0; k < n; k++)
      bajos.push({ x: a + base * k, w: k === n - 1 ? W - base * (n - 1) : base, tipo: 'puertas', tramo: ti, libre: W });
    ti++;
  }
  for (const m of fijosB) bajos.push({ ...m });
  bajos.sort((p, q) => p.x - q.x);
  /* tipos por defecto: canasta en módulos angostos y al menos un módulo de cajones */
  const normales = bajos.filter(m => !m.fijo && m.tipo !== '_nevera');
  normales.forEach(m => {
    if (m.w < 350) m.tipo = m.w <= 250 ? 'condimentero' : 'canasta';
  });
  if (!bajos.some(m => /cajon/.test(m.tipo))) {
    const m = normales.find(x => x.w >= 400 && x.tipo === 'puertas');
    if (m) m.tipo = 'cajones2';
  }
  bajos.forEach((m, i) => {
    m.key = 'b' + i;
    if (cfg.b && cfg.b[m.key] && m.tipo !== '_nevera') m.tipo = cfg.b[m.key];
  });
  /* alacenas: alineadas con los bajos, sin pasar por ventanas, torres ni nevera */
  const torres = bajos.filter(m => /^torre/.test(m.tipo)).map(m => [m.x, m.x + m.w]);
  /** @type {any[]} */
  const altos = [];
  if (alac1 - alac0 >= 250) {
    const libresA = huecos(
      iniA,
      fin,
      fueraA.concat(
        torres,
        fijosA.filter(m => !fueraA.concat(torres).some(([a, b]) => a < m.x + m.w && b > m.x)).map(m => [m.x, m.x + m.w]),
      ),
    );
    for (const [a, b] of libresA) {
      if (b - a < R.bajo.anchoMin) {
        rellenos.push({ x: a, w: b - a, zona: 'alto' });
        continue;
      }
      let cortes = bajos
        .filter(m => m.tipo !== '_nevera')
        .map(m => [Math.max(a, m.x), Math.min(b, m.x + m.w)])
        .filter(([p, q]) => q - p > 0);
      if (!cortes.length) cortes = [[a, b]];
      cortes[0][0] = a;
      cortes[cortes.length - 1][1] = b;
      for (let i = 1; i < cortes.length; i++) cortes[i][0] = cortes[i - 1][1];
      const juntos = [];
      for (const c of cortes) {
        const prev = juntos[juntos.length - 1];
        if (prev && (c[1] - c[0] < R.bajo.anchoMin || prev[1] - prev[0] < R.bajo.anchoMin) && c[1] - prev[0] <= R.bajo.anchoMax)
          prev[1] = c[1];
        else juntos.push(c.slice());
      }
      for (const [p, q] of juntos) {
        const n = Math.max(1, Math.ceil((q - p) / R.bajo.anchoMax)),
          wb = (q - p) / n;
        for (let k = 0; k < n; k++) altos.push({ x: Math.round(p + wb * k), w: Math.round(wb), tipo: 'puertas' });
      }
    }
    const choca = m => fueraA.concat(torres).some(([a, b]) => a < m.x + m.w && b > m.x); // p. ej. ventana encima del lavaplatos: no hay platero
    for (const m of fijosA) if (m.sobreVentana ? !torres.some(([a, b]) => a < m.x + m.w && b > m.x) : !choca(m)) altos.push({ ...m });
    altos.sort((p, q) => p.x - q.x);
    altos.forEach((m, i) => {
      m.key = 'a' + i;
      if (cfg.a && cfg.a[m.key]) m.tipo = cfg.a[m.key];
    });
  }
  const golas = golasCorridas(bajos);
  return {
    Z,
    top0,
    meson,
    alac0,
    alac1,
    bajos,
    altos,
    golas,
    rellenos,
    libres: libres.filter(([a, b]) => b - a >= R.bajo.anchoMin),
    campana: cfg.campana || { w: 600, h: 100 },
  };
}
/* despiece de una pared de cocina ya repartida */
export function despieceCocina(lay, H) {
  const ds = [];
  for (const m of lay.bajos) {
    if (m.tipo === '_nevera') {
      ds.push({
        piezas: m.tablas.length
          ? [
              pz(
                'Tabla de nevera, piso a techo',
                m.tablas.length,
                H,
                R.nevera.fondo,
                CANTO.frente,
                'a la vista, entre la nevera y los muebles',
              ),
            ]
          : [],
        herrajes: [],
      });
      continue;
    }
    const h = /^torre/.test(m.tipo) ? H - lay.Z : R.bajo.alto;
    ds.push(moduloCocina(m.tipo, 'bajo', m.w, h, { gola: m.gola }));
  }
  for (const m of lay.altos)
    ds.push(moduloCocina(m.tipo, 'alto', m.w, m.h || lay.alac1 - lay.alac0, { campana: lay.campana, sinPanel: !!m.y0 }));
  ds.push(...(lay.golas || []));
  const luz = lay.sinPanel ? null : panelLuz(lay.altos);
  if (luz) ds.push(luz);
  for (const r of lay.rellenos)
    ds.push({ piezas: [pz('Relleno', 1, r.zona === 'alto' ? lay.alac1 - lay.alac0 : R.bajo.alto, r.w, CANTO.tira)], herrajes: [] });
  return juntar(ds);
}
