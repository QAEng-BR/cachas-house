/* Cocina: módulos bajos, alacenas y torres con su despiece. */
import { G, R } from './reglas.js';
import {
  CANTO,
  RANURA,
  altoCajon,
  amarres,
  caja,
  cajaCajon,
  entrepanos,
  fondo6,
  hj,
  led,
  puertasPor,
  pz,
  rielHj,
  rielPara,
} from './piezas.js';

/* ─── COCINA ─── tipos de módulo (bajos, alacenas, torres) */
export const BAJOS = {
  puertas: 'Puertas + entrepaño',
  cajones2: '2 cajones (cubiertero adentro)',
  cajones3: '3 cajones',
  'cajon-puertas': '1 cajón + puertas',
  fregadero: 'Fregadero (puertas)',
  horno: 'Horno empotrado + cajón',
  condimentero: 'Condimentero extraíble',
  canasta: 'Canasta extraíble (despensero)',
  basurero: 'Basurero extraíble',
  esquinero: 'Esquinero magic corner',
  torre: 'Torre despensa (piso a techo)',
  'torre-horno': 'Torre horno + microondas',
};
export const ALTAS = {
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
const REBAJE = `rebaje en L arriba adelante: ${R.gola.rebaje[0]} mm hacia adentro × ${R.gola.rebaje[1]} hacia abajo, para la gola corrida`;
/* un módulo de cocina: lo que se dibuja (items, y desde la base de la caja) + piezas + herrajes */
export function moduloCocina(tipo, zona, w, h, opt = {}) {
  const it = [],
    piezas = [],
    herrajes = [];
  const torre = tipo === 'torre' || tipo === 'torre-horno',
    alto = zona === 'alto';
  const f = opt.f || (alto ? (tipo === 'sobre-nevera' ? 600 : R.alacena.fondo) : R.bajo.fondo);
  const ai = w - 2 * G,
    prof = f - R.ranura.borde - R.fondoGrosor - (alto ? 5 : 10),
    riel = rielPara(f);
  if (tipo === 'ninguna') return { it, piezas, herrajes, f };
  const hc = h,
    y0 = 0,
    tapa = alto && !opt.sinPanel && !/^(campana|sobre-nevera)$/.test(tipo) ? R.alacena.panelLuz : 0, // el panel del LED va por debajo y se corta corrido (panelLuz)
    GP = R.gola.puerta - R.luz, // lo que baja la puerta para meter los dedos en la gola
    GC = R.gola.cajon - R.luz;
  const corrida = !alto && !torre && opt.gola; // va en una fila de muebles: la gola de arriba es una sola pieza y sale aparte
  const camp = opt.campana || { w: 600, h: 100 };
  /* caja */
  if (tipo === 'campana') {
    // campana empotrada: laterales y techo, sin piso; el entrepaño sostiene la campana
    const lat = hc - G;
    piezas.push(
      pz('Lateral', 2, lat, f, CANTO.caja, RANURA + '; bajan a los lados de la campana'),
      pz('Techo', 1, w, f, CANTO.caja, RANURA),
      amarres(ai, lat - camp.h),
      fondo6(lat - camp.h - 2 * G, ai),
      entrepanos(1, ai, f, true, 'Entrepaño soporte de campana', 'con corte para campana empotrada de ' + camp.w / 10 + ' cm'),
    );
    herrajes.push(hj('Campana empotrada ' + camp.w / 10 + ' × ' + camp.h / 10 + ' cm (la compra el cliente)', 1));
    it.push({ k: 'campanaEmp', y: 0, h: camp.h, w: Math.min(camp.w, w - 2 * G), nom: camp.w }, { k: 'entfijo', y: camp.h });
  } else if (alto || torre) {
    piezas.push(...caja(w, hc - tapa, f));
  } else {
    const lat = hc - G;
    /* los bajos de cocina no llevan fondo: 2 amarres atrás y, adelante, gola (puertas) o amarre (cajones) */
    const nr = corrida ? corrida.i + corrida.d : 0; // laterales con rebaje: los que tienen otro mueble al lado
    if (nr < 2) piezas.push(pz('Lateral', 2 - nr, lat, f, CANTO.caja));
    if (nr) piezas.push(pz('Lateral', nr, lat, f, CANTO.caja, REBAJE));
    piezas.push(pz('Piso', 1, w, f, CANTO.caja), amarres(ai, lat));
  }
  const ent = y => {
    it.push({ k: 'ent', y: y0 + y });
  };
  const nEnt = () => it.filter(x => x.k === 'ent').length;
  const puertasEn = (y, hh, n = puertasPor(w), vidrio = false) => {
    for (let i = 0; i < n; i++) it.push({ k: vidrio ? 'vidrio' : 'puerta', y: y0 + y, h: hh, x: (i * w) / n, w: w / n });
    if (vidrio)
      herrajes.push(hj('Puerta de vidrio con marco de aluminio (' + Math.round(w / n - R.luz) + ' × ' + Math.round(hh - R.luz) + ')', n));
    else piezas.push(pz('Puerta', n, hh - R.luz, w / n - R.luz, CANTO.frente));
    herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', n * R.bisagras(hh - R.luz)));
  };
  const puertasAltas = (y, hh, vidrio) => {
    if (hh - R.luz > R.puertaMaxAlto) {
      const a = Math.round(hh / 2);
      puertasEn(y, a, undefined, vidrio);
      puertasEn(y + a, hh - a, undefined, vidrio);
    } else puertasEn(y, hh, undefined, vidrio);
  };
  const frentes = [];
  const golas = []; // hueco de la gola encima de cada puerta o cajón
  const gola = (y, a) => {
    it.push({ k: 'gola', y, h: a });
    golas.push(y);
  };
  const cajon = (y, hh) => {
    it.push({ k: 'cajon', y: y0 + y, h: hh - GC });
    gola(y0 + y + hh - GC, GC);
    frentes.push(hh - GC);
  };
  const puertasBajas = (y, hh, n) => {
    puertasEn(y, hh - GP, n);
    gola(y + hh - GP, GP);
  };
  const ents = (desde, hasta, cada) => {
    const n = Math.max(1, Math.round((hasta - desde) / cada));
    for (let i = 1; i < n; i++) ent(Math.round(desde + ((hasta - desde) * i) / n));
  };
  switch (tipo) {
    case 'puertas':
      if (alto) {
        puertasAltas(0, hc);
        ents(0, hc, 300);
      } else {
        puertasBajas(0, hc);
        ent(Math.round(hc / 2));
      }
      break; // (39) un entrepaño en bajos · (53) uno cada 300 en alacenas
    case 'cajones2':
      cajon(0, hc / 2);
      cajon(hc / 2, hc / 2);
      it.push({ k: 'cubiertero', y: hc - 130, h: 90 });
      herrajes.push(hj('Organizador cubiertero', 1));
      break; // (44)
    case 'cajones3':
      for (let i = 0; i < 3; i++) cajon((i * hc) / 3, hc / 3);
      break;
    case 'cajon-puertas':
      cajon(hc - 200, 200);
      puertasBajas(0, hc - 200);
      ent(Math.round((hc - 200) / 2));
      break;
    case 'fregadero':
      puertasBajas(0, hc);
      break; // (36) sin fondo ni entrepaño
    case 'horno':
      cajon(0, 200);
      it.push({ k: 'horno', y: 200, h: Math.min(600, hc - 200) });
      piezas.push(pz('Base del horno', 1, ai, prof, CANTO.caja));
      break;
    case 'condimentero':
      puertasBajas(0, hc, 1);
      it.push({ k: 'canasta', y: 0, h: hc });
      herrajes.push(hj('Condimentero extraíble (' + Math.round(w) + ' mm)', 1));
      break;
    case 'canasta':
      puertasBajas(0, hc, 1);
      it.push({ k: 'canasta', y: 0, h: hc });
      herrajes.push(hj('Canasta extraíble despensero (' + Math.round(w) + ' mm)', 1));
      break; // (66)
    case 'basurero':
      puertasBajas(0, hc, 1);
      it.push({ k: 'basura', y: 0, h: hc });
      herrajes.push(hj('Basurero extraíble', 1));
      break;
    case 'esquinero': {
      const vis = Math.max(300, w - R.bajo.fondo - 20);
      it.push(
        { k: 'puerta', y: 0, h: hc - GP, x: 0, w: vis },
        { k: 'magic', y: 0, h: hc, x: vis * 0.08, w: vis * 0.84 },
        { k: 'oculto', y: 0, h: hc, x: vis, w: w - vis, txt: 'esquina' },
      );
      gola(hc - GP, GP);
      piezas.push(
        pz('Puerta', 1, hc - R.gola.puerta, vis - R.luz, CANTO.frente),
        pz('Tira de esquina', 2, hc, 100, CANTO.tira, 'en L, para que la puerta abra'),
      );
      herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', R.bisagras(hc)), hj('Esquinero magic corner', 1));
      break;
    } // (38)
    case 'torre':
      puertasEn(0, R.bajo.alto);
      puertasAltas(R.bajo.alto, hc - R.bajo.alto);
      ents(0, R.bajo.alto, 400);
      ent(R.bajo.alto);
      ents(R.bajo.alto, hc, 350);
      break;
    case 'torre-horno':
      cajon(0, R.bajo.alto / 2);
      cajon(R.bajo.alto / 2, R.bajo.alto / 2);
      it.push({ k: 'horno', y: R.bajo.alto + 20, h: 600 }, { k: 'micro', y: R.bajo.alto + 640, h: 400 });
      piezas.push(pz('Base del horno', 1, ai, prof, CANTO.caja), pz('Base del microondas', 1, ai, prof, CANTO.caja));
      if (hc - R.bajo.alto - 1060 > 150) puertasAltas(R.bajo.alto + 1060, hc - R.bajo.alto - 1060);
      ent(R.bajo.alto);
      break;
    case 'platero':
      puertasAltas(0, hc);
      it.push({ k: 'escurridor', y: Math.round(hc * 0.18) }, { k: 'escurridor', y: Math.round(hc * 0.6) });
      herrajes.push(hj('Escurridor de platos para alacena (' + Math.round(w) + ' mm)', 1));
      break;
    case 'abatible':
      it.push({ k: 'puerta', y: 0, h: hc, x: 0, w, abatible: true });
      piezas.push(pz('Puerta abatible', 1, w - R.luz, hc - R.luz, CANTO.frente));
      herrajes.push(hj('Pistón para puerta abatible', 2));
      ent(Math.round(hc / 2));
      break; // (50)
    case 'vitrina':
      puertasAltas(0, hc, true);
      ents(0, hc, 300);
      led(it, herrajes, 0, hc);
      break; // (27)
    case 'nicho':
      ent(Math.round(hc / 2));
      led(it, herrajes, 0, hc);
      break;
    case 'campana':
      puertasEn(camp.h + G, hc - camp.h - G);
      break;
    case 'esquinera': {
      const vis = Math.max(250, w - R.alacena.fondo - 20);
      it.push({ k: 'puerta', y: 0, h: hc, x: 0, w: vis }, { k: 'oculto', y: 0, h: hc, x: vis, w: w - vis, txt: 'esquina' });
      piezas.push(pz('Puerta', 1, hc - R.luz, vis - R.luz, CANTO.frente), pz('Tira de esquina', 1, hc - tapa - 2 * G, 100, CANTO.tira));
      herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', R.bisagras(hc)));
      ents(0, hc, 300);
      break;
    }
    case 'sobre-nevera':
      puertasEn(0, hc);
      break;
  }
  const n = nEnt();
  if (n) piezas.push(entrepanos(n, ai, prof));
  if (!alto && !torre) {
    if (frentes.length)
      piezas.push(
        corrida
          ? pz('Amarre superior', 1, ai, R.amarre, CANTO.tira, 'acostado, arriba y atrás')
          : pz('Amarre delantero', 1, ai, R.amarre, CANTO.tira, 'acostado, arriba'),
      );
    const ng = corrida || frentes.length ? golas.length - 1 : 1; // suelto y con cajones, arriba hace de gola el amarre delantero
    if (ng > 0) piezas.push(pz('Gola', 2 * ng, ai, R.gola.tira, CANTO.tira, 'dos tiras en L por gola'));
  } else if (torre && golas.length) piezas.push(pz('Gola', 2 * golas.length, ai, R.gola.tira, CANTO.tira, 'dos tiras en L por gola'));
  if (frentes.length) {
    for (const hf of frentes)
      piezas.push(pz('Frente de cajón', 1, w - R.luz, hf - R.luz, CANTO.frente), ...cajaCajon(ai, riel, altoCajon(hf - R.luz)));
    herrajes.push(rielHj(riel, frentes.length + (tipo === 'cajones2' ? 1 : 0)));
    if (tipo === 'cajones2') piezas.push(...cajaCajon(ai, riel, 95, 'cubiertero'));
  }
  if (!alto) {
    piezas.push(pz('Zócalo', 1, w, R.bajo.zocalo, CANTO.caja));
    herrajes.push(hj('Pata niveladora', R.patas(w)));
  }
  return { it, piezas, herrajes, f };
}
/* gola de arriba de los bajos: corre por toda la fila de muebles seguidos y se corta en cada nevera, torre u horno. A cada mueble le dice qué
   laterales llevan rebaje (gola = {i, d}): los de las puntas de la fila van completos y tapan la gola */
export function golasCorridas(bajos) {
  const filas = [];
  for (const m of bajos) {
    delete m.gola;
    if (/^(_nevera|torre|horno)/.test(m.tipo)) continue;
    const u = filas[filas.length - 1],
      a = u && u[u.length - 1];
    if (a && Math.abs(a.x + a.w - m.x) < 5) u.push(m);
    else filas.push([m]);
  }
  const out = [];
  for (const f of filas) {
    if (f.length < 2) continue; // un mueble solo lleva su gola entre los laterales
    f.forEach((m, k) => (m.gola = { i: k ? 1 : 0, d: k < f.length - 1 ? 1 : 0 }));
    const fin = f[f.length - 1].x + f[f.length - 1].w - G,
      tramos = [];
    let a = f[0].x + G;
    f.forEach((m, k) => {
      const hasta = k === f.length - 1 ? fin : m.x + m.w,
        sig = k === f.length - 2 ? fin : k < f.length - 1 ? f[k + 1].x + f[k + 1].w : null;
      if (sig == null || sig - a > R.lamina[0]) {
        tramos.push([a, hasta]);
        a = hasta;
      }
    });
    out.push({
      x: f[0].x + G,
      w: fin - f[0].x - G,
      tramos,
      piezas: tramos.map(([p, q]) =>
        pz(
          'Gola superior corrida',
          2,
          q - p,
          R.gola.tira,
          CANTO.tira,
          'dos tiras en L; ' +
            (tramos.length > 1 ? `va en ${tramos.length} tramos, empalme en la unión de dos muebles` : 'una sola pieza') +
            ` para ${f.length} muebles`,
        ),
      ),
      herrajes: [],
    });
  }
  return out;
}
/* panel corrido debajo de las alacenas seguidas: ahí se rutea la cinta LED. Largo del tramo × (fondo − 40), canto grueso por los 4 lados */
export function panelLuz(altos) {
  const tr = [];
  altos
    .filter(m => !/^(campana|sobre-nevera|ninguna)$/.test(m.tipo) && !m.y0)
    .forEach(m => {
      const u = tr[tr.length - 1];
      if (u && Math.abs(u[1] - m.x) < 5 && m.x + m.w - u[0] <= R.lamina[0]) u[1] = m.x + m.w;
      else tr.push([m.x, m.x + m.w]);
    });
  return tr.length
    ? {
        piezas: tr.map(([a, b]) =>
          pz(
            'Panel de luz LED',
            1,
            b - a,
            R.alacena.fondo - 40,
            CANTO.frente,
            'debajo de las alacenas; ranura para el perfil LED a la mitad',
          ),
        ),
        herrajes: [],
      }
    : null;
}
