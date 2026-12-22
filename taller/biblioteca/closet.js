/* Closet: planeación de cuerpos, distribuciones, puertas corredizas, maletero y bajo de ventana. */
import { G, R } from './reglas.js';
import { CANTO, altoCajon, caja, cajaCajon, entrepanos, hj, puertas, puertasPor, pz, rielHj, rielPara } from './piezas.js';
import { moduloCocina } from './cocina.js';

/* ─── CLOSET ─── distribuciones del interior (y = desde el piso interior hacia arriba) */
export const DIST = {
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
const ARRIBA = {
  largo: R.closet.colgarLargo + 60,
  doble: 2 * R.closet.colgarCorto + 160,
  cajonera: R.closet.colgarCorto + 60,
  mixto: R.closet.colgarCorto + 100,
  'corto-abajo': R.closet.colgarCorto + 100 + R.entrepanoMinLibre,
  pantalonero: 1020 + R.entrepanoMinLibre,
  entrepanos: R.entrepanoMinLibre,
  'cajonera-ent': R.entrepanoMinLibre,
  zapatero: Infinity,
};
const ALTO_CAJON = 200; // frentes de unos 20 cm, como en los closets que ya hizo el taller
/* altura del grupo de cajones: el borde de arriba no pasa de 90 cm (ni quita lo que se cuelga encima). Con pocos cajones empieza
   arriba y queda libre abajo; con muchos (menos de 30 cm libres debajo) empieza en el piso. cajY del usuario lo sube o lo baja */
function lugarCajones(dist, hi, nCaj, hf, cajY) {
  const yMax = Math.max(0, Math.min(R.cajoneraMax, hi - (ARRIBA[dist] || 300) - 20) - nCaj * hf);
  return { yMax, y0: cajY != null ? Math.max(0, Math.min(yMax, cajY)) : yMax >= R.entrepanoMinLibre ? yMax : 0 };
}
export function planCloset(dist, hi, opt = {}) {
  const out = [],
    tubo = hi - 60,
    cc = R.closet.colgarCorto;
  const ent = y => out.push({ k: 'entrepano', y: Math.round(y) });
  const HF = ALTO_CAJON,
    maxCaj = Math.max(
      0,
      Math.min(R.cajonesMax, Math.floor((hi - (ARRIBA[dist] || 300) - 20) / HF), Math.floor(R.cajoneraMax / (R.cajonMinUtil + 40))),
    );
  const nCaj = Math.max(0, Math.min(maxCaj, opt.cajones != null ? opt.cajones : DEF_CAJ[dist] || 0));
  const hf = nCaj ? Math.min(HF, Math.floor(R.cajoneraMax / nCaj)) : 0,
    { y0, yMax } = nCaj ? lugarCajones(dist, hi, nCaj, hf, opt.cajY) : { y0: 0, yMax: 0 },
    base = nCaj ? y0 + nCaj * hf + 20 : 0;
  if (y0 >= G) ent(y0 - G); // tablero que sostiene los cajones cuando no van en el piso
  for (let i = 0; i < nCaj; i++) out.push({ k: 'cajon', y: y0 + i * hf, h: hf });
  if (nCaj) ent(base);
  let zona = null,
    defN = 0;
  if (dist === 'zapatero') {
    const n = Math.max(3, Math.floor(hi / 220));
    for (let i = 0; i < n; i++) out.push({ k: 'zapato', y: Math.round(80 + ((hi - 160) * i) / (n - 1)) });
  } else if (dist === 'largo') {
    out.push({ k: 'tubo', y: tubo });
    zona = [base, tubo - R.closet.colgarLargo];
  } else if (dist === 'doble') {
    out.push({ k: 'tubo', y: tubo });
    const t2 = tubo - cc - 100;
    if (t2 - base >= cc) {
      ent(t2 + 40);
      out.push({ k: 'tubo', y: t2 });
      zona = [base, t2 - cc];
    } else zona = [base, tubo - cc];
  } else if (dist === 'cajonera') {
    if (tubo - base >= cc) out.push({ k: 'tubo', y: tubo });
    zona = [base, tubo - cc];
  } else if (dist === 'mixto') {
    const top = Math.max(base + 350, tubo - cc - 40);
    ent(top);
    out.push({ k: 'tubo', y: tubo });
    zona = [base, top];
    defN = Math.max(0, Math.round((top - base) / 350) - 1);
  } else if (dist === 'pantalonero') {
    out.push({ k: 'pantalon', y: base, h: 1000 });
    ent(base + 1020);
    zona = [base + 1020, hi];
    defN = Math.max(0, Math.round((hi - base - 1020) / 350) - 1);
  } else if (dist === 'corto-abajo') {
    const t = base + cc + 60;
    out.push({ k: 'tubo', y: t });
    ent(t + 40);
    zona = [t + 40, hi];
    defN = Math.max(0, Math.round((hi - t - 40) / 350) - 1);
  } else {
    zona = [base, hi];
    defN = Math.max(1, Math.round((hi - base) / 350) - 1);
  } // entrepaños, cajonera-ent
  const maxEnt = zona ? Math.max(0, Math.floor((zona[1] - zona[0]) / R.entrepanoMinLibre) - 1) : 0;
  const nEnt = Math.max(0, Math.min(maxEnt, opt.entrepanos != null ? opt.entrepanos : defN));
  for (let k = 1; k <= nEnt; k++) ent(zona[0] + ((zona[1] - zona[0]) * k) / (nEnt + 1));
  return { it: out, nCaj, nEnt, maxCaj, maxEnt, hf, y0, yMax };
}
export const interior = (dist, hi, opt) => planCloset(dist, hi, opt).it;
const ORDEN_DIST = ['largo', 'cajonera', 'entrepanos', 'doble', 'mixto', 'zapatero', 'cajonera-ent'];
/* reparte una pared de closet en cuerpos (+ maletero) dentro de los espacios libres */
export function distribuirCloset(L, H, libres, cfg = {}) {
  const Z = R.bajo.zocalo,
    top = Math.max(1900, Math.min(H - 400, 2200));
  const maletero = H - top - 20 >= 250 ? H - top - 20 : 0;
  const alto = maletero ? top - Z : H - 20 - Z;
  const cuerpos = [];
  let i = 0;
  const tramos = libres.filter(([a, b]) => b - a - 2 * R.relleno >= R.bajo.anchoMin);
  for (const [a, b] of tramos) {
    const W = b - a - 2 * R.relleno;
    const n = tramos.length === 1 && cfg.n ? cfg.n : Math.max(1, Math.ceil(W / R.closet.anchoMax));
    const base = Math.floor(W / n);
    for (let k = 0; k < n; k++) {
      const w = k === n - 1 ? W - base * (n - 1) : base;
      const dist = (cfg.dist && cfg.dist[i]) || (tramos.length === 1 && n === 1 ? 'cajonera' : ORDEN_DIST[i % ORDEN_DIST.length]);
      cuerpos.push({
        i,
        x: a + R.relleno + base * k,
        w,
        dist,
        nd: puertasPor(w),
        opt: {
          cajones: cfg.cj && cfg.cj[i] != null ? cfg.cj[i] : null,
          entrepanos: cfg.en && cfg.en[i] != null ? cfg.en[i] : null,
          cajY: cfg.cy && cfg.cy[i] != null ? cfg.cy[i] : null,
        },
      });
      i++;
    }
  }
  if (cuerpos.length && !cuerpos.some(c => c.dist === 'cajonera') && !(cfg.dist && cfg.dist.length))
    cuerpos[Math.min(1, cuerpos.length - 1)].dist = 'cajonera'; // (81) siempre una cajonera
  return { Z, alto, maletero, top: Z + alto, cuerpos, fondo: R.closet.fondo };
}
export function despieceCloset({ w, h, f = R.closet.fondo, dist = 'entrepanos', puertas: conPuertas = true, opt = {} }) {
  const hi = h - 2 * G,
    ancho = w - 2 * G,
    prof = f - R.ranura.borde - R.fondoGrosor - 10;
  const piezas = caja(w, h, f),
    herrajes = [];
  const det = interior(dist, hi, opt);
  const ents = det.filter(d => d.k === 'entrepano').length;
  if (ents) piezas.push(entrepanos(ents, ancho, prof));
  const zap = det.filter(d => d.k === 'zapato').length;
  if (zap)
    piezas.push(
      pz('Entrepaño zapatero (inclinado, con tope)', zap, ancho, prof - 40, CANTO.caja),
      pz('Tope de zapatero', zap, ancho, 40, CANTO.tira),
    );
  if (det.some(d => d.k === 'pantalon')) herrajes.push(hj('Pantalonero extraíble', 1));
  const tubos = det.filter(d => d.k === 'tubo').length;
  if (tubos) herrajes.push(hj('Tubo colgador ovalado (' + Math.round(ancho) + ' mm)', tubos), hj('Soporte de tubo', tubos * 2));
  const cajones = det.filter(d => d.k === 'cajon');
  if (cajones.length) {
    /* la cajonera va entre dos laterales propios, para que los cajones salgan sin pegar en las puertas ni en las bisagras */
    const interna = conPuertas === true,
      hf = cajones[0].h,
      ai = ancho - (interna ? 2 * G : 0),
      fi = interna ? f - 120 : f,
      riel = rielPara(fi);
    if (interna)
      piezas.push(
        pz(
          'Lateral interno de cajonera',
          2,
          Math.max(...cajones.map(c => c.y)) + hf,
          fi,
          CANTO.caja,
          'pegados a los laterales, metidos 12 cm',
        ),
      );
    piezas.push(pz('Frente de cajón', cajones.length, ai - 2 * R.luz, hf - R.luz, CANTO.frente, 'interior, detrás de las puertas'));
    cajaCajon(ai, riel, altoCajon(hf - R.luz)).forEach(p => piezas.push({ ...p, cant: p.cant * cajones.length }));
    herrajes.push(rielHj(riel, cajones.length));
  }
  if (conPuertas === true) {
    const p = puertas(w, h, puertasPor(w));
    piezas.push(...p.piezas);
    herrajes.push(...p.herrajes);
  }
  piezas.push(pz('Zócalo', 1, w, R.bajo.zocalo, CANTO.caja));
  herrajes.push(hj('Pata niveladora', R.patas(w)));
  return { piezas, herrajes };
}
export function despieceMaletero({ w, h, f = R.closet.fondo, puertas: conPuertas = true }) {
  const piezas = caja(w, h, f),
    herrajes = [];
  if (conPuertas) {
    const p = puertas(w, h, puertasPor(w));
    piezas.push(...p.piezas);
    herrajes.push(...p.herrajes);
  }
  return { piezas, herrajes };
}
/* puertas corredizas para todo el frente del closet (78 / 79: riel inferior con rodamiento) */
export function corredizas(W, h) {
  const n = Math.max(2, Math.round(W / 900)),
    tr = 30,
    hw = (W + tr * (n - 1)) / n;
  return {
    n,
    hw,
    piezas: [pz('Hoja corrediza', n, h - R.luz, hw, CANTO.frente)],
    herrajes: [
      hj('Riel corredizo inferior con rodamiento (' + Math.round(W) + ' mm)', 1),
      hj('Riel guía superior (' + Math.round(W) + ' mm)', 1),
      hj('Juego de rodachinas para hoja', n),
    ],
  };
}
export const BAJO_VENTANA = {
  cajones2: '2 cajones',
  cajones3: '3 cajones',
  puertas: 'Puertas + entrepaño',
  'cajon-puertas': '1 cajón + puertas',
};
export function moduloBajoVentana(tipo, w, h, f = R.closet.fondo) {
  const m = moduloCocina(tipo, 'bajo', w, h, { f });
  m.piezas = m.piezas
    .filter(x => x.nombre !== 'Amarre delantero' && !/cubiertero/i.test(x.nombre))
    .map(x => (x.nombre === 'Lateral' ? { ...x, largo: x.largo - G } : x)) // con techo encima
    .concat(pz('Techo', 1, w, f, CANTO.caja, 'debajo de la ventana'));
  m.it = m.it.filter(x => x.k !== 'cubiertero');
  m.herrajes = m.herrajes
    .filter(x => x.nombre !== 'Organizador cubiertero')
    .map(x => (tipo === 'cajones2' && /^Riel oculto/.test(x.nombre) ? { ...x, cant: x.cant - 1 } : x));
  return m;
}
