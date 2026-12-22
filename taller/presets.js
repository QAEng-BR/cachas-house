/* Diseños listos (Cachas Taller): puntos de partida por tipo de espacio para no armar cada cotización desde cero.
   Un diseño es una regla, no un dibujo fijo: dice qué va en cada pared (al inicio, o en qué parte del espacio libre) y qué módulos lleva.
   Se acomoda a las medidas reales con la misma biblioteca de módulos del 2D, el 3D y el despiece: nada queda en las esquinas ni encima de otra cosa.
   Mientras nadie cambie el diseño a mano, al escribir otra medida se vuelve a acomodar solo (e.preset + e.huella).
   Las imágenes de img/presets/ salen del mismo 3D: tests/herramientas/presets.mjs las vuelve a hacer. */
import * as Cotizar from './cotizar/publico.js';

const B = () => window.CHBiblio;
const LISTA = [
  {
    id: 'c-lineal',
    tipo: 'cocina',
    forma: 'lineal',
    n: 'Lineal',
    d: 'Todo en una pared, con cajones',
    largos: [3600],
    paredes: [['nevera', ['lavaplatos', 0.4], ['estufa', 0.85]]],
    reglas: ['cajones'],
  },
  {
    id: 'c-torre',
    tipo: 'cocina',
    forma: 'lineal',
    n: 'Lineal con torre',
    d: 'Despensa de piso a techo',
    largos: [4400],
    paredes: [['nevera', ['lavaplatos', 0.45, 1], ['estufa', 0.8]]],
    reglas: ['torre', 'cajones'],
  },
  {
    id: 'c-l',
    tipo: 'cocina',
    forma: 'l',
    n: 'En L',
    d: 'Lavaplatos bajo la ventana',
    largos: [3600, 2600],
    paredes: [['nevera', ['lavaplatos', 0.75, 1]], [['estufa', 0.5]]],
    reglas: ['cajones'],
  },
  {
    id: 'c-l-luz',
    tipo: 'cocina',
    forma: 'l',
    n: 'En L con luz',
    d: 'Vitrinas y nichos con LED',
    largos: [3800, 2800],
    paredes: [['nevera', ['lavaplatos', 0.75]], [['estufa', 0.5]]],
    reglas: ['cajones', 'vitrinas'],
  },
  {
    id: 'c-u',
    tipo: 'cocina',
    forma: 'u',
    n: 'En U',
    d: 'Tres paredes, dos esquineros',
    largos: [2600, 3400, 2600],
    paredes: [['nevera'], [['lavaplatos', 0.5, 1]], [['estufa', 0.6]]],
    reglas: ['cajones'],
  },
  {
    id: 'c-isla',
    tipo: 'cocina',
    forma: 'isla',
    n: 'Con isla',
    d: 'Isla con cajones al centro',
    largos: [4200, 2000],
    paredes: [['nevera', ['lavaplatos', 0.4], ['estufa', 0.8]], []],
    reglas: ['torre', 'cajones'],
  },
  {
    id: 'k-pareja',
    tipo: 'closet',
    forma: 'recto',
    n: 'Para dos',
    d: 'Colgar doble, largo y cajones',
    largos: [3000],
    dist: ['doble', 'cajonera-ent', 'largo', 'cajonera'],
  },
  {
    id: 'k-corredizas',
    tipo: 'closet',
    forma: 'recto',
    n: 'Puertas corredizas',
    d: 'Para cuartos angostos',
    largos: [2600],
    dist: ['doble', 'cajonera', 'mixto'],
    cl: { tipoP: 'corredizas' },
  },
  {
    id: 'k-ventana',
    tipo: 'closet',
    forma: 'recto',
    n: 'Con ventana',
    d: 'Cajones debajo de la ventana',
    largos: [3800],
    ventana: 'cajones2',
    dist: ['doble', 'cajonera', 'entrepanos', 'largo'],
  },
  {
    id: 'k-walk-l',
    tipo: 'closet',
    forma: 'l',
    n: 'Walking en L',
    d: 'Abierto, sin puertas',
    largos: [2800, 2400],
    dist: ['doble', 'cajonera-ent', 'zapatero', 'largo'],
    cl: { tipoP: 'walkin' },
  },
  {
    id: 'k-walk-u',
    tipo: 'closet',
    forma: 'u',
    n: 'Walking en U',
    d: 'Tres paredes abiertas',
    largos: [2400, 3000, 2400],
    dist: ['doble', 'entrepanos', 'cajonera-ent', 'largo'],
    cl: { tipoP: 'walkin' },
  },
  { id: 't-flotante', tipo: 'tv', forma: 'recto', n: 'Flotante', d: 'Nicho con luz en el centro', largos: [3000], tv: {} },
  {
    id: 't-torres',
    tipo: 'tv',
    forma: 'recto',
    n: 'Con torres',
    d: 'Vitrinas con luz a los lados',
    largos: [3800],
    tv: { ancho: 3200, vLado: 'ambos', vTipo: 'vitrina' },
    sinAncho: ['der', ''],
  },
  {
    id: 't-listones',
    tipo: 'tv',
    forma: 'recto',
    n: 'Con listones',
    d: 'Pared recubierta de piso a techo',
    largos: [3400],
    tv: { rec: true, recDesde: 0, recAlto: 'techo' },
  },
  {
    id: 't-piso',
    tipo: 'tv',
    forma: 'recto',
    n: 'Sobre el piso',
    d: 'Cajones a los lados',
    largos: [2800],
    tv: { piso: 0, alto: 500, dist: ['cajones2', 'vacio', 'cajones2'], n: 3 },
  },
];
const lista = tipo => LISTA.filter(p => p.tipo === tipo),
  de = id => LISTA.find(p => p.id === id);
const ANCHO = { nevera: 700, lavaplatos: 800, estufa: 600 },
  LADO = { nevera: 65 }; // la nevera lleva 5 cm de aire y su lateral a cada lado

/* reglas de módulos: se aplican sobre lo que ya repartió la biblioteca, sin tocar lo que está fijo */
function reglasCocina(e, p, z, reglas) {
  const mod = { ...(z.mod || {}) },
    b = { ...(mod.b || {}) },
    a = { ...(mod.a || {}) };
  z.mod = mod;
  const libre = m => !m.fijo && m.tipo !== '_nevera',
    ver = () => {
      mod.b = b;
      mod.a = a;
      return Cotizar.cocinaDe(e, p, z);
    };
  if (reglas.includes('torre') && !p.t.isla) {
    const L = ver().bajos,
      i = L.findIndex(m => m.tipo === '_nevera'),
      c = [L[i + 1], L[i - 1], L[L.length - 1], L[0]].find(
        m =>
          m &&
          libre(m) &&
          m.w >= 400 &&
          m.w <= 1000 &&
          !e.bloques.some(v => v.p === p.s.id && v.t === 'ventana' && v.d < m.x + m.w - 1 && v.d + v.w > m.x + 1),
      );
    if (c) b[c.key] = 'torre';
  }
  if (reglas.includes('cajones')) {
    let i = 0;
    ver().bajos.forEach(m => {
      if (libre(m) && m.w >= 400 && !/^(cajones|torre)/.test(m.tipo) && i++ % 2 === 0) b[m.key] = 'cajones3';
    });
  }
  if (reglas.includes('vitrinas')) {
    let i = 0;
    ver().altos.forEach(m => {
      if (!m.fijo && m.tipo === 'puertas' && i++ % 2 === 0) a[m.key] = i % 4 === 3 ? 'nicho' : 'vitrina';
    });
  }
  mod.b = b;
  mod.a = a;
  return z;
}

/* pone los elementos de una pared en su espacio libre; devuelve los que no cupieron */
function acomodar(items, r0, r1) {
  let L = items.map(x => {
    const t = Array.isArray(x) ? x[0] : x,
      m = LADO[t] || 0;
    return { t, w: ANCHO[t] + 2 * m, m, at: Array.isArray(x) ? x[1] : null, ventana: Array.isArray(x) && !!x[2] };
  });
  const fuera = [];
  while (L.length && L.reduce((s, x) => s + x.w, 0) > r1 - r0) fuera.unshift(L.pop());
  let x = r0;
  L.forEach(i => {
    i.x = i.at == null ? x : Math.max(x, r0 + i.at * (r1 - r0) - i.w / 2);
    if (i.x - x < 220) i.x = x;
    x = i.x + i.w;
  }); // sin huecos donde no cabe un módulo
  let fin = r1;
  for (const i of L.slice().reverse()) {
    i.x = Math.min(i.x, fin - i.w);
    fin = i.x;
  }
  return { L: L.map(i => ({ ...i, d: Math.round(i.x + i.m), w: ANCHO[i.t] })), fuera };
}

const huella = e => {
  const t = JSON.stringify([e.bloques, e.paredes, e.tramos.map(x => x.segs.length)]);
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return t.length + '-' + h.toString(36);
};
/* arma el diseño sobre las paredes que tenga el espacio. Devuelve lo que no cupo. */
function armar(e, P) {
  const Q = Cotizar,
    ws = Q.paredes(e),
    H = e.techo || Q.ALTOS.techo;
  e.bloques = [];
  e.paredes = {};
  let pend = [];
  const bloque = (t, p, d, w, piso, alto) => e.bloques.push({ id: 'bp' + e.bloques.length, t, p: p.s.id, d, w, piso, alto });
  ws.forEach((p, i) => {
    const z = { ...Q.zonasDe(e, p.s) };
    if (P.tipo === 'cocina') {
      const zs = Q.zonasEsq(e, p),
        REL = B().R.relleno,
        r0 = Math.max(REL, ...zs.filter(q => q[0] === 0).map(q => q[1])),
        r1 = Math.min(p.s.l - REL, ...zs.filter(q => q[0] > 0).map(q => q[0]));
      const { L, fuera } = acomodar(p.t.isla ? P.paredes[i] || [] : pend.map(x => [x.t, x.at || 0.5]).concat(P.paredes[i] || []), r0, r1);
      if (!p.t.isla) pend = fuera;
      L.forEach(x => {
        bloque(x.t, p, x.d, x.w, 0, x.t === 'nevera' ? 1800 : 900);
        if (x.ventana) {
          const nv = L.find(q => q.t === 'nevera'),
            a = nv ? nv.d + nv.w + 80 : 0,
            w = Math.min(P.reglas.includes('torre') ? 800 : 1000, 2 * Math.min(x.d + x.w / 2 - a, p.s.l - x.d - x.w / 2));
          if (w >= 500) bloque('ventana', p, Math.round(x.d + x.w / 2 - w / 2), Math.round(w), 1000, Math.min(1000, H - 1350));
        }
      });
      e.paredes[p.s.id] = z;
      reglasCocina(e, p, z, P.reglas);
    }
  });
  if (P.tipo === 'closet') {
    if (P.ventana && ws[0] && ws[0].s.l >= 2400) {
      const w = Math.min(1200, ws[0].s.l - 1600);
      bloque('ventana', ws[0], Math.round((ws[0].s.l - w) / 2), w, 1000, Math.min(1200, H - 1100));
    }
    let k = 0;
    ws.forEach(p => {
      const z = { ...Q.zonasDe(e, p.s), cl: { ...(P.cl || {}) } },
        n = Q.closetDe(e, p, z).cuerpos.length;
      z.cl.dist = Array.from({ length: n }, () => P.dist[k++ % P.dist.length]);
      if (P.ventana) z.cl.bv = Object.fromEntries(e.bloques.filter(b => b.p === p.s.id && b.t === 'ventana').map(b => [b.id, P.ventana]));
      e.paredes[p.s.id] = z;
    });
  }
  if (P.tipo === 'tv')
    ws.forEach((p, i) => {
      if (i) {
        e.paredes[p.s.id] = { ...Q.zonasDe(e, p.s), mueble: false };
        return;
      } // el mueble va en la primera pared
      const L = p.s.l,
        pon = v => {
          const tv = { ...P.tv, ...v };
          if (tv.ancho) tv.ancho = Math.max(1200, Math.min(tv.ancho, L - 80));
          if (tv.recAlto === 'techo') tv.recAlto = H;
          if (tv.rec) tv.recAncho = Math.min(L, Math.max(1200, Q.tvDe(e, p, { tv }).ancho + 200));
          tv.pulg = L < 2200 ? 43 : L < 2800 ? 50 : 55;
          e.paredes[p.s.id] = { ...Q.zonasDe(e, p.s), tv };
          return !Q.choquesEsp(e).length;
        };
      if (!pon({})) for (const l of P.sinAncho || []) if (pon({ vLado: l || null })) break;
    });
  if (Q.choquesEsp(e).length) {
    const mal = new Set(
      Q.choquesEsp(e)
        .flatMap(c => [c.a, c.b])
        .filter(x => x && x.bid)
        .map(x => x.bid),
    );
    pend = pend.concat(e.bloques.filter(b => mal.has(b.id)));
    e.bloques = e.bloques.filter(b => !mal.has(b.id));
  } // por si la pared es muy rara: se quita y se avisa
  return [...new Set(pend.map(x => x.t))];
}
/* e = espacio de la cotización; plantilla(tipo, forma) = paredes de esa forma sin medir. Si ya tiene esa forma con medidas, se conservan. */
function aplicar(e, id, plantilla) {
  const P = de(id);
  if (!P) return [];
  if (e.forma !== P.forma || !e.tramos.length || !e.tramos.every(t => t.segs.length)) {
    e.tramos = plantilla(P.tipo, P.forma);
    Cotizar.paredes(e).forEach((p, i) => {
      if (P.largos[i]) p.s.l = P.largos[i];
    });
    if (P.forma === 'u') e.tramos[0].y = P.largos[0];
  }
  e.forma = P.forma;
  e.preset = id;
  e.medido = false;
  const no = armar(e, P);
  e.huella = huella(e);
  return no;
}
/* después de cambiar una medida: si nadie ha tocado el diseño, se acomoda otra vez */
function reacomodar(e, antes) {
  const P = e.preset && de(e.preset);
  if (!P || antes !== e.huella) return null;
  const no = armar(e, P);
  e.huella = huella(e);
  return no;
}
window.CHPresets = { LISTA, lista, de, aplicar, reacomodar, huella, reglasCocina };
