/* Mueble de TV y módulos verticales. */
import { G, R } from './reglas.js';
import { caja, hj, juntar, led, puertasPor, pz, rielPara } from './piezas.js';

/* ─── MUEBLE DE TV ─── (82 / 83) centro de entretenimiento: normalmente 3 módulos, dos con puertas y uno vacío */
export const TVTIPOS = {
  puertas: 'Puertas',
  vacio: 'Vacío (nicho abierto)',
  abatible: 'Puerta abatible',
  cajon: 'Cajón',
  cajones2: '2 cajones',
  entrepano: 'Abierto con entrepaño',
};
const tvPorDefecto = n =>
  n === 1
    ? ['vacio']
    : n === 2
      ? ['puertas', 'vacio']
      : Array.from({ length: n }, (_, i) => (i === Math.floor(n / 2) ? 'vacio' : i % 2 && n > 3 ? 'cajon' : 'puertas'));
export function moduloTV(tipo, w, h, f) {
  const it = [],
    piezas = caja(w, h, f),
    herrajes = [],
    ai = w - 2 * G,
    prof = f - R.ranura.borde - R.fondoGrosor - 10,
    riel = rielPara(f);
  const cajon = (y, hh) => {
    it.push({ k: 'cajon', y, h: hh });
    piezas.push(
      pz('Frente de cajón', 1, w - R.luz, hh - R.luz, '2·2·2·2'),
      pz('Lateral de cajón', 2, riel, hh - 40, '1·0·0·0'),
      pz('Frente y trasera interna de cajón', 2, ai - R.holguraRiel - 2 * G, hh - 40, '1·0·0·0'),
      pz('Piso de cajón', 1, ai - R.holguraRiel, riel, '0·0·0·0'),
    );
    herrajes.push(hj('Riel oculto ' + riel + ' mm (par)', 1, 'pares'));
  };
  if (tipo === 'puertas') {
    const n = puertasPor(w);
    for (let i = 0; i < n; i++) it.push({ k: 'puerta', y: 0, h, x: (i * w) / n, w: w / n });
    piezas.push(pz('Puerta', n, h - R.luz, w / n - R.luz, '2·2·2·2'));
    herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', n * R.bisagras(h)));
    it.push({ k: 'ent', y: Math.round(h / 2) });
    piezas.push(pz('Entrepaño', 1, ai, prof, '1·0·0·0'));
  }
  if (tipo === 'abatible') {
    it.push({ k: 'puerta', y: 0, h, x: 0, w });
    piezas.push(pz('Puerta abatible', 1, w - R.luz, h - R.luz, '2·2·2·2'));
    herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', 2), hj('Compás para puerta abatible', 2));
  }
  if (tipo === 'cajon') cajon(0, h);
  if (tipo === 'cajones2') {
    cajon(0, h / 2);
    cajon(h / 2, h / 2);
  }
  if (tipo === 'vacio') {
    it.push({ k: 'pasacables', y: h / 2 });
    herrajes.push(hj('Pasacables', 1));
    led(it, herrajes, 0, h);
  }
  if (tipo === 'entrepano') {
    it.push({ k: 'ent', y: Math.round(h / 2) });
    piezas.push(pz('Entrepaño', 1, ai, prof, '1·0·0·0'));
    led(it, herrajes, 0, h);
  }
  return { it, piezas, herrajes };
}
/* mueble vertical (columna): junto al mueble de TV o suelto */
export const VERTICAL = {
  mixto: 'Puertas abajo + abierto arriba',
  puertas: 'Puertas + entrepaños',
  abierto: 'Abierto con entrepaños',
  vitrina: 'Vitrina de vidrio',
  cajones: 'Cajones abajo + abierto arriba',
};
/** @param {string | boolean} apoyo */
export function moduloVertical(tipo, w, h, f, apoyo = 'piso') {
  if (apoyo === true) apoyo = 'flotante';
  if (apoyo === false) apoyo = 'piso';
  const it = [],
    piezas = caja(w, h, f),
    herrajes = [],
    ai = w - 2 * G,
    prof = f - R.ranura.borde - R.fondoGrosor - 10,
    riel = rielPara(f);
  const ents = (a, b, cada) => {
    const n = Math.max(1, Math.round((b - a) / cada));
    for (let i = 1; i < n; i++) it.push({ k: 'ent', y: Math.round(a + ((b - a) * i) / n) });
  };
  const puertas = (y, hh, vidrio) => {
    const tramos =
      hh - R.luz > R.puertaMaxAlto
        ? [
            [y, Math.round(hh / 2)],
            [y + Math.round(hh / 2), hh - Math.round(hh / 2)],
          ]
        : [[y, hh]];
    for (const [yy, ht] of tramos) {
      const n = puertasPor(w);
      for (let i = 0; i < n; i++) it.push({ k: vidrio ? 'vidrio' : 'puerta', y: yy, h: ht, x: (i * w) / n, w: w / n });
      if (vidrio)
        herrajes.push(hj('Puerta de vidrio con marco de aluminio (' + Math.round(w / n - R.luz) + ' × ' + Math.round(ht - R.luz) + ')', n));
      else piezas.push(pz('Puerta', n, ht - R.luz, w / n - R.luz, '2·2·2·2'));
      herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', n * R.bisagras(ht - R.luz)));
    }
  };
  const baja = Math.min(800, Math.round(h * 0.45));
  if (tipo === 'puertas') {
    puertas(0, h);
    ents(0, h, 350);
  } else if (tipo === 'vitrina') {
    puertas(0, h, true);
    ents(0, h, 350);
    led(it, herrajes, 0, h);
  } else if (tipo === 'abierto') {
    ents(0, h, 350);
    led(it, herrajes, 0, h);
  } else if (tipo === 'cajones') {
    for (let i = 0; i < 2; i++) {
      const hh = baja / 2;
      it.push({ k: 'cajon', y: i * hh, h: hh });
      piezas.push(
        pz('Frente de cajón', 1, w - R.luz, hh - R.luz, '2·2·2·2'),
        pz('Lateral de cajón', 2, riel, hh - 40, '1·0·0·0'),
        pz('Frente y trasera interna de cajón', 2, ai - R.holguraRiel - 2 * G, hh - 40, '1·0·0·0'),
        pz('Piso de cajón', 1, ai - R.holguraRiel, riel, '0·0·0·0'),
      );
    }
    herrajes.push(hj('Riel oculto ' + riel + ' mm (par)', 2, 'pares'));
    it.push({ k: 'ent', y: baja });
    ents(baja, h, 350);
    led(it, herrajes, baja, h - baja);
  } else {
    puertas(0, baja);
    it.push({ k: 'ent', y: baja });
    ents(baja, h, 350);
    led(it, herrajes, baja, h - baja);
  }
  const n = it.filter(x => x.k === 'ent').length;
  if (n) piezas.push(pz('Entrepaño', n, ai, prof, '1·0·0·0', tipo === 'vitrina' ? 'o en vidrio' : ''));
  if (apoyo === 'flotante') herrajes.push(hj('Soporte para mueble flotante', 2));
  else if (apoyo === 'piso') {
    piezas.push(pz('Zócalo', 1, w, R.bajo.zocalo, '1·0·0·0'));
    herrajes.push(hj('Pata niveladora', R.patas(w)));
  } // sobre el mueble: no lleva zócalo
  return { it, piezas, herrajes };
}
export const tvMedidas = pulg => {
  const d = pulg * 25.4;
  return { w: Math.round(d * 0.8716), h: Math.round(d * 0.4903) };
};
export function distribuirTV(L, H, cfg = {}) {
  const ancho = Math.min(cfg.ancho || Math.min(L - 2 * R.relleno, 2400), L),
    alto = cfg.alto || R.tv.alto,
    fondo = cfg.fondo || R.tv.fondo;
  const x = cfg.x != null ? Math.max(0, Math.min(L - ancho, cfg.x)) : Math.round((L - ancho) / 2);
  const piso = Math.max(0, Math.min(H - alto, cfg.piso != null ? cfg.piso : R.tv.flotante));
  const n = Math.max(1, cfg.n || 3),
    def = tvPorDefecto(n),
    base = Math.floor(ancho / n);
  const mods = Array.from({ length: n }, (_, i) => ({
    i,
    x: x + base * i,
    w: i === n - 1 ? ancho - base * (n - 1) : base,
    tipo: (cfg.dist && cfg.dist[i]) || def[i],
  }));
  const tvm = cfg.tvW && cfg.tvH ? { w: cfg.tvW, h: cfg.tvH } : tvMedidas(cfg.pulg || 55),
    tv = {
      ...tvm,
      x: cfg.tvX != null ? Math.max(0, Math.min(L - tvm.w, cfg.tvX)) : x + ancho / 2 - tvm.w / 2,
      y:
        cfg.tvY != null
          ? Math.max(0, Math.min(H - tvm.h, cfg.tvY))
          : Math.min(H - tvm.h - 100, (piso > 0 ? piso : R.bajo.zocalo) + alto + R.tv.tablaExtra),
    }; // el TV también se mueve con flechas
  const te = R.tv.tablaExtra,
    tabla =
      cfg.tabla === false
        ? null
        : { x: Math.max(0, tv.x - te), y: Math.max(0, tv.y - te), w: Math.min(L, tv.w + 2 * te), h: Math.min(H, tv.h + 2 * te) };
  let rec = null;
  if (cfg.rec) {
    const ra = Math.min(L, cfg.recAncho || ancho),
      rx = Math.max(0, Math.min(L - ra, cfg.recX != null ? cfg.recX : x + ancho / 2 - ra / 2)),
      rd = cfg.recDesde != null ? cfg.recDesde : 0,
      rh = Math.min(H - rd, cfg.recAlto || H - rd);
    const la = cfg.lisAncho || 40,
      sep = cfg.lisSep != null ? cfg.lisSep : 10,
      nl = Math.max(1, Math.floor((ra + sep) / (la + sep)));
    const sobra = ra - (nl * la + (nl - 1) * sep);
    rec = { x: rx, w: ra, y: rd, h: rh, la, sep, n: nl, x0: rx + sobra / 2, fondo: cfg.recFondo !== false };
  }
  const verts = [];
  if (cfg.vLado) {
    const top = (piso > 0 ? piso : R.bajo.zocalo) + alto; // los verticales descansan sobre el mueble
    const vw = cfg.vAncho || 400,
      vp = cfg.vPiso != null ? cfg.vPiso : top,
      vf = cfg.vFondo || 350,
      vt = cfg.vTipo || 'mixto';
    const lados = cfg.vLado === 'ambos' ? ['izq', 'der'] : [cfg.vLado];
    for (const l of lados) {
      // pegado al mueble, o donde se haya movido con las flechas (vX / vP por lado)
      const px = cfg.vX && cfg.vX[l] != null ? cfg.vX[l] : l === 'izq' ? x : x + ancho - vw,
        pp = cfg.vP && cfg.vP[l] != null ? cfg.vP[l] : vp;
      const vh = Math.min(cfg.vAlto || 1600, H - pp),
        apoyo = Math.abs(pp - top) < 2 ? 'mueble' : pp <= R.bajo.zocalo + 5 ? 'piso' : 'flotante';
      verts.push({
        lado: l,
        x: Math.max(0, Math.min(L - vw, px)),
        w: vw,
        h: Math.max(200, vh),
        piso: pp,
        f: vf,
        tipo: vt,
        apoyo,
        flotante: apoyo !== 'piso',
      });
    }
  }
  return { x, ancho, piso, alto, fondo, mods, tv, tabla, rec, verts, flotante: piso > 0 };
}
export function despieceTV(lay, parte) {
  // parte: 'abajo' (el mueble) o 'arriba' (verticales, tabla y listones) cuando van de otro color
  if (parte === 'abajo') lay = { ...lay, verts: [], tabla: null, rec: null };
  const ds = (parte === 'arriba' ? [] : lay.mods.map(m => moduloTV(m.tipo, m.w, lay.alto, lay.fondo))).concat(
    lay.verts.map(v => moduloVertical(v.tipo, v.w, v.h, v.f, v.apoyo)),
  );
  if (parte === 'arriba') {
    if (lay.tabla)
      ds.push({
        piezas: [pz('Tabla detrás del TV', 1, lay.tabla.h, lay.tabla.w, '2·2·2·2', '20 cm más grande que el TV por cada lado')],
        herrajes: [],
      });
    if (lay.rec) {
      const r = lay.rec,
        ps = [pz('Listón de recubrimiento', r.n, r.h, r.la, '1·1·0·0', 'separación ' + r.sep + ' mm')];
      if (r.fondo)
        ps.push(
          pz(
            'Tablero de fondo del recubrimiento',
            1,
            r.h,
            r.w,
            '0·0·0·0',
            r.h > R.lamina[0] || r.w > R.lamina[1] ? 'va en varias láminas' : '',
          ),
        );
      ds.push({ piezas: ps, herrajes: [] });
    }
    return juntar(ds);
  }
  if (lay.tabla)
    ds.push({
      piezas: [pz('Tabla detrás del TV', 1, lay.tabla.h, lay.tabla.w, '2·2·2·2', '20 cm más grande que el TV por cada lado')],
      herrajes: [],
    });
  if (lay.flotante)
    ds.push({
      piezas: [pz('Listón de anclaje con chaflán (CF)', 2, lay.ancho - 2 * G, 80, '0·0·0·0', 'chaflán para colgar el mueble flotante')],
      herrajes: [hj('Soporte para mueble flotante', Math.max(2, Math.ceil(lay.ancho / 600)))],
    }); // (21)
  else ds.push({ piezas: [pz('Zócalo', 1, lay.ancho, R.bajo.zocalo, '1·0·0·0')], herrajes: [hj('Pata niveladora', R.patas(lay.ancho))] });
  if (lay.rec) {
    const r = lay.rec,
      ps = [pz('Listón de recubrimiento', r.n, r.h, r.la, '1·1·0·0', 'separación ' + r.sep + ' mm')];
    if (r.fondo)
      ps.push(
        pz(
          'Tablero de fondo del recubrimiento',
          1,
          r.h,
          r.w,
          '0·0·0·0',
          r.h > R.lamina[0] || r.w > R.lamina[1] ? 'va en varias láminas' : '',
        ),
      );
    ds.push({ piezas: ps, herrajes: [] });
  }
  return juntar(ds);
}
