/* Cocina: módulos bajos, alacenas y torres con su despiece. */
import { G, R } from './reglas.js';
import { caja, hj, led, puertasPor, pz, rielPara } from './piezas.js';

/* ─── COCINA ─── tipos de módulo (bajos, alacenas, torres) */
export const BAJOS = {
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
/* un módulo de cocina: lo que se dibuja (items, y desde la base de la caja) + piezas + herrajes */
export function moduloCocina(tipo, zona, w, h, opt = {}) {
  const it = [],
    piezas = [],
    herrajes = [];
  const torre = tipo === 'torre' || tipo === 'torre-horno',
    alto = zona === 'alto';
  const f = opt.f || (alto ? (tipo === 'sobre-nevera' ? 600 : R.alacena.fondo) : R.bajo.fondo);
  const ai = w - 2 * G,
    prof = f - R.ranura.borde - R.fondoGrosor - 10,
    riel = rielPara(f);
  if (tipo === 'ninguna') return { it, piezas, herrajes, f };
  let hc = h,
    y0 = 0;
  const camp = opt.campana || { w: 600, h: 100 };
  /* caja */
  if (tipo === 'campana') {
    // campana empotrada: laterales y techo, sin piso; el entrepaño sostiene la campana
    const lat = hc - G;
    piezas.push(
      pz('Lateral', 2, lat, f, '1·0·0·0', 'ranura fondo 6 mm a 15 mm del borde, 8 mm de profundo'),
      pz('Techo', 1, w, f, '1·0·0·0'),
      pz('Fondo', 1, lat - camp.h + R.ranura.prof, ai + 2 * R.ranura.prof, '0·0·0·0', 'ranurado', R.fondoGrosor),
      pz('Entrepaño soporte de campana', 1, ai, prof, '1·0·0·0', 'con corte para campana empotrada de ' + camp.w / 10 + ' cm'),
    );
    herrajes.push(hj('Campana empotrada ' + camp.w / 10 + ' × ' + camp.h / 10 + ' cm (la compra el cliente)', 1));
    it.push({ k: 'campanaEmp', y: 0, h: camp.h, w: Math.min(camp.w, w - 2 * G), nom: camp.w }, { k: 'entfijo', y: camp.h });
  } else if (alto || torre) {
    const c = caja(w, hc, f);
    piezas.push(...c);
  } else {
    const lat = hc - G;
    piezas.push(
      pz('Lateral', 2, lat, f, '1·0·0·0', tipo === 'fregadero' ? 'sin fondo' : 'ranura fondo 6 mm a 15 mm del borde, 8 mm de profundo'),
      pz('Piso', 1, w, f, '1·0·0·0'),
      pz('Amarre', 2, ai, R.amarre, '1·0·0·0'),
    );
    if (tipo !== 'fregadero')
      piezas.push(pz('Fondo', 1, lat + R.ranura.prof, ai + 2 * R.ranura.prof, '0·0·0·0', 'ranurado', R.fondoGrosor));
  }
  const ent = (y, n = 1) => {
    it.push({ k: 'ent', y: y0 + y });
  };
  const nEnt = () => it.filter(x => x.k === 'ent').length;
  const puertasEn = (y, hh, n = puertasPor(w), vidrio = false) => {
    for (let i = 0; i < n; i++) it.push({ k: vidrio ? 'vidrio' : 'puerta', y: y0 + y, h: hh, x: (i * w) / n, w: w / n });
    if (vidrio)
      herrajes.push(hj('Puerta de vidrio con marco de aluminio (' + Math.round(w / n - R.luz) + ' × ' + Math.round(hh - R.luz) + ')', n));
    else piezas.push(pz('Puerta', n, hh - R.luz, w / n - R.luz, '2·2·2·2'));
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
  const cajon = (y, hh) => {
    it.push({ k: 'cajon', y: y0 + y, h: hh });
    frentes.push(hh);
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
        puertasEn(0, hc);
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
      puertasEn(0, hc - 200);
      ent(Math.round((hc - 200) / 2));
      break;
    case 'fregadero':
      puertasEn(0, hc);
      break; // (36) sin fondo ni entrepaño
    case 'horno':
      cajon(0, 200);
      it.push({ k: 'horno', y: 200, h: Math.min(600, hc - 200) });
      piezas.push(pz('Base del horno', 1, ai, prof, '1·0·0·0'));
      break;
    case 'canasta':
      puertasEn(0, hc, 1);
      it.push({ k: 'canasta', y: 0, h: hc });
      herrajes.push(hj('Canasta extraíble despensero (' + Math.round(w) + ' mm)', 1));
      break; // (66)
    case 'basurero':
      puertasEn(0, hc, 1);
      it.push({ k: 'basura', y: 0, h: hc });
      herrajes.push(hj('Basurero extraíble', 1));
      break;
    case 'esquinero': {
      const vis = Math.max(300, w - R.bajo.fondo - 20);
      it.push(
        { k: 'puerta', y: 0, h: hc, x: 0, w: vis },
        { k: 'magic', y: 0, h: hc, x: vis * 0.08, w: vis * 0.84 },
        { k: 'oculto', y: 0, h: hc, x: vis, w: w - vis, txt: 'esquina' },
      );
      piezas.push(pz('Puerta', 1, hc - R.luz, vis - R.luz, '2·2·2·2'), pz('Relleno de esquina', 1, hc, 100, '2·0·0·0'));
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
      piezas.push(pz('Base del horno', 1, ai, prof, '1·0·0·0'), pz('Base del microondas', 1, ai, prof, '1·0·0·0'));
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
      piezas.push(pz('Puerta abatible', 1, w - R.luz, hc - R.luz, '2·2·2·2'));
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
      piezas.push(pz('Puerta', 1, hc - R.luz, vis - R.luz, '2·2·2·2'), pz('Relleno de esquina', 1, hc, 80, '2·0·0·0'));
      herrajes.push(hj('Bisagra cazoleta 35 mm cierre lento', R.bisagras(hc)));
      ents(0, hc, 300);
      break;
    }
    case 'sobre-nevera':
      puertasEn(0, hc);
      break;
  }
  const n = nEnt();
  if (n) piezas.push(pz('Entrepaño', n, ai, prof, '1·0·0·0', ai > R.reengrueseDesde ? 'lleva reengruese (más de 800 mm)' : ''));
  if (frentes.length) {
    for (const hf of frentes)
      piezas.push(
        pz('Frente de cajón', 1, w - R.luz, hf - R.luz, '2·2·2·2'),
        pz('Lateral de cajón', 2, riel, hf - 40, '1·0·0·0'),
        pz('Frente y trasera interna de cajón', 2, ai - R.holguraRiel - 2 * G, hf - 40, '1·0·0·0'),
        pz('Piso de cajón', 1, ai - R.holguraRiel, riel, '0·0·0·0'),
      );
    herrajes.push(hj('Riel oculto ' + riel + ' mm (par)', frentes.length + (tipo === 'cajones2' ? 1 : 0), 'pares'));
    if (tipo === 'cajones2')
      piezas.push(
        pz('Lateral de cubiertero interno', 2, riel, 80, '1·0·0·0'),
        pz('Frente y trasera de cubiertero', 2, ai - R.holguraRiel - 2 * G, 80, '1·0·0·0'),
        pz('Piso de cubiertero', 1, ai - R.holguraRiel, riel, '0·0·0·0'),
      );
  }
  if (!alto) {
    piezas.push(pz('Zócalo', 1, w, R.bajo.zocalo, '1·0·0·0'));
    herrajes.push(hj('Pata niveladora', R.patas(w)));
  }
  return { it, piezas, herrajes, f };
}
