/* Mueble de TV y módulos verticales. */
import { G, R } from './reglas.js';
import {
  CANTO,
  RANURA,
  altoCajon,
  amarres,
  caja,
  cajaCajon,
  cajaVista,
  entrepanos,
  fondo6,
  hj,
  juntar,
  led,
  puertasPor,
  pz,
  rielHj,
  rielPara,
} from './piezas.js';

/* ─── MUEBLE DE TV ─── (82 / 83) centro de entretenimiento: normalmente 3 módulos, dos con puertas y uno vacío */
export const TVTIPOS = {
  puertas: 'Puertas',
  vacio: 'Vacío (nicho abierto)',
  abatible: 'Puerta abatible',
  cajon: 'Cajón',
  cajones2: '2 cajones',
  entrepano: 'Abierto con entrepaño',
};
const CHAFLAN = 'maní chaflán en un lado largo (para abrir sin manija)';
const tvPorDefecto = n =>
  n === 1
    ? ['vacio']
    : n === 2
      ? ['puertas', 'vacio']
      : Array.from({ length: n }, (_, i) => (i === Math.floor(n / 2) ? 'vacio' : i % 2 && n > 3 ? 'cajon' : 'puertas'));
/* módulo del mueble bajo: sin techo (lo tapa la cubierta corrida); los cerrados sin fondo, los abiertos con fondo de 6 en ranura */
function cajaTV(w, h, f, abierto) {
  const lat = h - 2 * G,
    ai = w - 2 * G;
  return [
    pz('Lateral', 2, lat, f, CANTO.caja, abierto ? RANURA : ''),
    pz('Piso', 1, w, f, CANTO.caja, abierto ? RANURA : ''),
    pz('Amarre superior', 2, ai, R.amarre, CANTO.tira, 'acostados, adelante y atrás, debajo de la cubierta'),
    abierto ? fondo6(lat - G, ai) : amarres(ai, lat), // el fondo sube hasta el amarre de atrás
  ];
}
export function moduloTV(tipo, w, h, f) {
  const it = [],
    piezas = cajaTV(w, h, f, tipo === 'vacio' || tipo === 'entrepano'),
    herrajes = [],
    ai = w - 2 * G,
    prof = f - R.ranura.borde - R.fondoGrosor - 10,
    riel = rielPara(f);
  const cajon = (y, hh) => {
    it.push({ k: 'cajon', y, h: hh });
    piezas.push(pz('Frente de cajón', 1, w - R.luz, hh - R.luz, CANTO.frente, CHAFLAN), ...cajaCajon(ai, riel, altoCajon(hh - R.luz)));
    herrajes.push(rielHj(riel, 1));
  };
  if (tipo === 'puertas') {
    const n = puertasPor(w);
    for (let i = 0; i < n; i++) it.push({ k: 'puerta', y: 0, h, x: (i * w) / n, w: w / n });
    piezas.push(pz('Puerta', n, h - R.luz, w / n - R.luz, CANTO.frente, CHAFLAN));
    herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', n * R.bisagras(h)));
    it.push({ k: 'ent', y: Math.round(h / 2) });
    piezas.push(entrepanos(1, ai, prof));
  }
  if (tipo === 'abatible') {
    it.push({ k: 'puerta', y: 0, h, x: 0, w });
    piezas.push(pz('Puerta abatible', 1, w - R.luz, h - R.luz, CANTO.frente, CHAFLAN));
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
    piezas.push(entrepanos(1, ai, prof));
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
  const abierto = tipo !== 'puertas', // lleva luz: fondo de 15 metido 15 y entrepaños dobles. El abierto, además, laterales dobles
    doble = tipo === 'abierto';
  const it = [],
    piezas = abierto ? cajaVista(w, h, f, doble) : caja(w, h, f),
    herrajes = [],
    ai = w - (doble ? 4 : 2) * G,
    prof = f - (abierto ? R.torreAbierta.retiro : R.ranura.borde + R.fondoGrosor + 10),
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
      else piezas.push(pz('Puerta', n, ht - R.luz, w / n - R.luz, CANTO.frente));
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
  } else if (doble) {
    ents(0, h, R.torreAbierta.entrepano + 2 * G);
    led(it, herrajes, 0, h);
  } else if (tipo === 'cajones') {
    for (let i = 0; i < 2; i++) {
      const hh = baja / 2;
      it.push({ k: 'cajon', y: i * hh, h: hh });
      piezas.push(pz('Frente de cajón', 1, w - R.luz, hh - R.luz, CANTO.frente), ...cajaCajon(ai, riel, altoCajon(hh - R.luz)));
    }
    herrajes.push(rielHj(riel, 2));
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
  if (n) piezas.push(entrepanos(n, ai, prof, abierto, 'Entrepaño', tipo === 'vitrina' ? 'o en vidrio' : ''));
  if (apoyo === 'flotante') herrajes.push(hj('Soporte para mueble flotante', 2));
  else if (apoyo === 'piso') {
    piezas.push(pz('Zócalo', 1, w, R.bajo.zocalo, CANTO.caja));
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
/* tabla del TV y el marco que la separa de la pared para que salga la luz */
const piezasTabla = t => [
  pz('Tabla detrás del TV', 1, t.h, t.w, CANTO.frente, '20 cm más grande que el TV por cada lado'),
  pz('Marco separador, largo', 2, t.w - 200, 70, CANTO.caja, 'detrás de la tabla, metido 10 cm: ahí va la cinta LED'),
  pz('Marco separador, corto', 2, t.h - 230, 70, CANTO.caja, 'detrás de la tabla'),
];
export function despieceTV(lay, parte) {
  // parte: 'abajo' (el mueble) o 'arriba' (verticales, tabla y listones) cuando van de otro color
  if (parte === 'abajo') lay = { ...lay, verts: [], tabla: null, rec: null };
  const ds = (parte === 'arriba' ? [] : lay.mods.map(m => moduloTV(m.tipo, m.w, lay.alto, lay.fondo))).concat(
    lay.verts.map(v => moduloVertical(v.tipo, v.w, v.h, v.f, v.apoyo)),
  );
  if (parte === 'arriba') {
    if (lay.tabla)
      ds.push({
        piezas: piezasTabla(lay.tabla),
        herrajes: [],
      });
    if (lay.rec) {
      const r = lay.rec,
        ps = [pz('Listón de recubrimiento', r.n, r.h, r.la, CANTO.tira, 'separación ' + r.sep + ' mm')];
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
      piezas: piezasTabla(lay.tabla),
      herrajes: [],
    });
  ds.push({
    piezas: [
      pz('Cubierta', 1, lay.ancho, lay.fondo + 20, CANTO.frente, 'corrida sobre todos los módulos'),
      pz('Lateral final', 2, lay.alto - G, lay.fondo + 20, CANTO.frente, 'vista de cada punta'),
    ],
    herrajes: [],
  });
  if (lay.flotante)
    ds.push({
      piezas: [
        pz(
          'Listón de anclaje con chaflán (CF)',
          2,
          lay.ancho - 2 * G,
          100,
          CANTO.tira,
          'corte chaflán: uno va en la pared y el otro en el mueble',
        ),
      ],
      herrajes: [hj('Soporte para mueble flotante', Math.max(2, Math.ceil(lay.ancho / 600)))],
    }); // (21)
  else ds.push({ piezas: [pz('Zócalo', 1, lay.ancho, R.bajo.zocalo, CANTO.caja)], herrajes: [hj('Pata niveladora', R.patas(lay.ancho))] });
  if (lay.rec) {
    const r = lay.rec,
      ps = [pz('Listón de recubrimiento', r.n, r.h, r.la, CANTO.tira, 'separación ' + r.sep + ' mm')];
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
