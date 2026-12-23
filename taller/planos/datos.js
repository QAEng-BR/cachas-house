/* De la cotización a las hojas de taller (lo que se guarda en taller/planos/{código}). */
import * as Cotizar from '../cotizar/publico.js';
import { BORDE, FONDO, fmt, r1 } from './base.js';

const tiene = (x, n) => x.d.piezas.some(q => q.nombre === n);

/* alacenas con el panel del LED por debajo: la caja mide 15 mm menos */
const conPanel = (x, m, R) =>
  x.grupo === 'alacenas' &&
  x.d.piezas.some(q => q.nombre === 'Lateral' && Math.abs(q.largo - (m.h - 2 * R.grosor - R.alacena.panelLuz)) < 2);
/* lo que hay que saber para armarlo, como se escribe en las láminas del taller */
function comoSeArma(x, m, R, led) {
  const o = [],
    det = re => x.d.piezas.find(q => re.test(q.detalle || '')),
    pza = re => x.d.piezas.find(q => re.test(q.nombre));
  if (tiene(x, 'Fondo')) o.push(`Lleva fondo de ${FONDO} mm en ranura de 8 mm, a ${BORDE} mm del borde de atrás.`);
  else if (tiene(x, 'Fondo de 15 mm')) o.push(`Fondo de 15 mm, metido ${BORDE} mm del borde de atrás: por ese espacio va el cableado.`);
  else o.push('No lleva fondo.');
  if (det(/^dobles/)) o.push('Laterales dobles: van dos tableros pegados por lado.');
  if (det(/^reengruese/)) o.push('Entrepaños (RG): se pegan de a dos piezas.');
  const g = x.m && x.m.gola,
    [ra, rb] = R.gola.rebaje;
  if (g) {
    o.push(
      `Rebaje en L arriba, adelante, en ${g.i && g.d ? 'los dos laterales' : 'el lateral ' + (g.i ? 'izquierdo' : 'derecho')}: ` +
        `${ra} mm hacia adentro y ${rb} mm hacia abajo.` +
        (g.i && g.d ? '' : ' El otro va completo: es la punta y tapa la gola.') +
        ' Se corta en el taller y queda sin canto.',
    );
    o.push('La gola de arriba no va en este módulo: es una sola pieza para toda la fila y se pone con los muebles ya unidos.');
  }
  if (tiene(x, 'Gola')) o.push(`Gola: dos tiras de ${R.gola.tira} mm en L.`);
  if (m.it.some(q => q.k === 'gola') && m.it.some(q => q.k === 'puerta'))
    o.push(`La puerta queda ${R.gola.puerta} mm más abajo que el lateral.`);
  if (det(/maní chaflán/)) o.push('Puertas con maní chaflán en un lado largo, para abrir sin manija.');
  const c = pza(/^Lateral de cajón$/);
  if (c) o.push(`Cajones: riel oculto de ${c.largo + R.cajon.riel} mm, 9 mm libres por lado y el piso a 10 mm del borde de abajo.`);
  if (tiene(x, 'Lateral interno de cajonera'))
    o.push('La cajonera va entre los laterales internos, metida 12 cm para que no pegue en las puertas.');
  const ran = `ranura de ${R.led.ranura[0]} × ${R.led.ranura[1]} mm`;
  if (m.it.some(q => q.k === 'led') || (x.grupo === 'cuerpos' && led))
    o.push(
      `Lleva luz LED en los laterales, a ${R.led.frente} mm del frente: ${ran}, de arriba a abajo. El cable va por una ranura detrás del fondo.`,
    );
  else if (led && conPanel(x, m, R))
    o.push(`Por debajo lleva el panel de la luz LED (sale corrido, en las piezas aparte): ${ran}, a la mitad.`);
  return o;
}
/* ─── datos ─── */
const limpiarIt = it =>
  it.map(i => {
    const o = { k: i.k, y: r1(i.y || 0) };
    ['h', 'x', 'w'].forEach(q => {
      if (i[q] != null) o[q] = r1(i[q]);
    });
    if (i.dentro) o.dentro = 1;
    if (i.abatible) o.abatible = 1;
    return o;
  });
export const piezas = d => d.piezas.map(p => [p.nombre, p.cant, p.largo, p.ancho, p.grosor, p.cantos, p.detalle || '']);
export const herrajes = d => d.herrajes.map(h => [h.nombre, Math.round(h.cant * 100) / 100, h.unidad]);
export function datos(c) {
  const Q = window.CHPropuestas,
    R = window.CHBiblio.R;
  return {
    v: 1,
    cliente: String(c.cliente || ''),
    lugar: String(c.ubicacion || ''),
    fecha: Date.now(),
    espacios: (c.espacios || []).map(e0 => {
      const e = Q.elegida(e0).e,
        sc = Q.escena(e),
        hojas = [],
        otras = [],
        paredes = [];
      Cotizar.paredes(e).forEach((p, i) => {
        const mc = sc.marcos[i],
          cods = {};
        for (const x of Cotizar.partesPared(e, p)) {
          const k = x.k || (x.grupo === 'sueltos' ? 's' + x.cod.slice(1) : ''),
            m = k && mc.mods.find(q => q.k === k);
          if (!m) {
            otras.push({ p: p.n, n: x.nombre, co: x.color, pz: piezas(x.d), hj: herrajes(x.d) });
            continue;
          }
          cods[k] = x.cod;
          const notas = [];
          notas.push(
            m.zoc ? `Va sobre zócalo de ${fmt(m.y)} mm.` : m.y > 0 ? `Se instala a ${fmt(m.y)} mm del piso.` : 'Va directo al piso.',
          );
          notas.push(...comoSeArma(x, m, R, e.led !== false));
          hojas.push({
            p: p.n,
            c: x.cod,
            n: x.nombre,
            co: x.color,
            w: r1(m.w),
            h: r1(m.h),
            f: r1(m.f),
            y: r1(m.y),
            am: /^(bajos|bajo la ventana)$/.test(x.grupo) && !tiene(x, 'Techo') ? 1 : tiene(x, 'Amarre superior') ? 2 : 0, // sin techo: 1 bajo de cocina, 2 mueble de TV
            ...(x.m && x.m.gola ? { gc: 1, ri: x.m.gola.i, rd: x.m.gola.d } : {}), // gola corrida y qué laterales llevan rebaje
            sp: m.piso === false ? 1 : 0,
            sf: tiene(x, 'Fondo') ? 0 : 1,
            f15: tiene(x, 'Fondo de 15 mm') ? 1 : 0,
            dl: x.d.piezas.some(q => q.nombre === 'Lateral' && q.cant === 4) ? 1 : 0, // laterales dobles
            pl: conPanel(x, m, R) ? R.alacena.panelLuz : 0, // panel del LED por debajo
            zo: m.zoc ? 1 : 0,
            it: limpiarIt(m.it),
            pz: piezas(x.d),
            hj: herrajes(x.d),
            no: notas,
          });
        }
        const luz = Q.luzDe(e, p, Cotizar.zonasDe(e, p.s));
        if (luz) otras.push({ p: p.n, n: 'Luz LED', co: '', pz: [], hj: herrajes({ herrajes: [luz] }) });
        if (mc.mods.length)
          paredes.push({
            n: p.n,
            l: p.s.l,
            g: [mc.ax, mc.ay, mc.dx, mc.dy, mc.nx, mc.ny].map(r1),
            is: mc.isla ? 1 : 0,
            mods: mc.mods.map(m => ({
              x: r1(m.x),
              w: r1(m.w),
              y: r1(m.y),
              h: r1(m.h),
              f: m.f,
              s: m.solido ? 1 : 0,
              co: m.color,
              zo: m.zoc ? 1 : 0,
              c: cods[m.k] || '',
              it: limpiarIt(m.it.filter(q => /^(puerta|vidrio|cajon)$/.test(q.k))),
            })),
            meson: (mc.extras.find(x => x.mat === 'meson') || {}).y
              ? mc.extras.filter(x => x.mat === 'meson').map(x => ({ x: x.x, w: x.w, y: x.y, h: x.h, mat: 'meson' }))
              : [],
            tv: mc.extras
              .filter(x => x.k === 'tv' || (x.color && x.h > 300 && x.w > 300))
              .map(x => ({ k: x.k, x: x.x, y: x.y, w: x.w, h: x.h, color: x.color })),
            bl: mc.bloques.map(b => ({ t: b.t, d: b.d, w: b.w, piso: b.piso, alto: b.alto })),
          });
      });
      return { n: String(e.nombre), H: sc.techo, paredes, hojas, otras, nota: String(e.notas || '').slice(0, 1000) };
    }),
  };
}
/* los módulos iguales del mismo espacio van en una sola hoja: «son 2 módulos iguales» */
export const juntas = (e, ei = 0) => {
  const por = new Map();
  e.hojas.forEach(h => {
    const { c, p, no, ...resto } = h,
      k = JSON.stringify(resto),
      u = por.get(k);
    if (u) {
      u.cs.push(c);
      u.cp.push(`P${p}-${c}`);
      if (!u.ps.includes(p)) u.ps.push(p);
      no.forEach(t => u.no.includes(t) || u.no.push(t));
    } else por.set(k, { ...h, no: [...no], cs: [c], cp: [`P${p}-${c}`], ps: [p], e: e.n, ei });
  });
  /* cada pared vuelve a contar desde 1: si hay iguales en dos paredes, el código dice en cuál va cada uno */
  return [...por.values()].map(h => (h.ps.length > 1 ? { ...h, cs: h.cp } : h));
};
export const todas = d => d.espacios.flatMap(juntas);
