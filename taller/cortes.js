/* Excel de cortes (Cachas Taller, jefes): el mismo formato que se le envía a la empresa de corte y canteado.
   Hoja «cortes»: COLOR (solo en la primera fila de cada color) · CANTIDAD · LARGO · ANCHO · DESCRIPCION · BETA · 4 cantos (1 delgado, 2 grueso) · SERVICIOS ESPECIALES.
   Hoja «Herrajeria»: ITEM · MEDIDA · CANTIDAD. La app lo vuelve a leer tal cual (taller/materiales.js) para la recepción.
   API: filas(d, marca) → { cortes, herrajes } · libro(d, marca) → Blob; d = CHPlanos.datos(c), marca = color → marca del tablero */

const CAB = ['COLOR', 'CANTIDAD', 'LARGO', 'ANCHO', 'DESCRIPCION', 'BETA', 'LARGO', 'LARGO', 'ANCHO', 'ANCHO', 'SERVICIOS ESPECIALES'];
const FRENTE = /^(Puerta|Frente de cajón|Hoja corrediza|Cubierta|Lateral final|Tabla detrás|Panel de luz)/;

/* lo que tiene que hacer la empresa de corte además de cortar */
function servicio(p) {
  const [, , largo, , , , det] = p,
    s = [];
  if (/^ranura fondo 6 mm/.test(det)) s.push(`RANURADO DE 6MM A 15MM DEL BORDE Y 8MM DE PROFUNDIDAD, POR UN LADO DE ${largo}MM`);
  if (/^reengruese/.test(det)) s.push('REENGRUESE');
  if (/maní chaflán/.test(det)) s.push('MANI CHAFLAN DE UN LADO LARGO');
  if (/corte chaflán/.test(det)) s.push('CORTE CHAFLAN');
  return s.join('; ');
}

/** @param {any} d @param {(color: string) => string} [marca] */
export function filas(d, marca = () => '') {
  const grupos = new Map(),
    herr = new Map();
  const pieza = (color, lugar, cod, p) => {
    const fondo = p[4] <= 9,
      nombre = (color || 'COLOR POR DEFINIR').toUpperCase(),
      m = marca(color),
      titulo = (fondo ? `FONDO ${p[4]} MM ${nombre}` : nombre + (p[4] === 15 ? '' : ` DE ${p[4]}MM`)) + (m ? ` - ${m.toUpperCase()}` : '');
    if (!grupos.has(titulo)) grupos.set(titulo, { fondo, piezas: new Map() });
    const g = grupos.get(titulo).piezas,
      serv = servicio(p),
      k = [p[2], p[3], p[5], serv].join('|');
    if (!g.has(k)) g.set(k, { l: p[2], a: p[3], c: p[5].split('·').map(Number), serv, n: 0, usos: new Map() });
    const x = g.get(k),
      uso = FRENTE.test(p[0]) ? p[0].toUpperCase() : p[0];
    x.n += p[1];
    if (!x.usos.has(uso)) x.usos.set(uso, new Map());
    const en = x.usos.get(uso);
    if (!en.has(lugar)) en.set(lugar, new Set());
    if (cod) en.get(lugar).add(cod);
  };
  const varios = d.espacios.length > 1;
  d.espacios.forEach(e => {
    const lugar = varios ? e.n : '';
    e.hojas.forEach(h => h.pz.forEach(p => pieza(h.co, lugar, (e.paredes.length > 1 ? `P${h.p}-` : '') + h.c, p)));
    e.otras.forEach(o => o.pz.forEach(p => pieza(o.co, lugar, '', p)));
    [...e.hojas, ...e.otras].forEach(h =>
      h.hj.forEach(([n, cant, u]) => {
        const it = herraje(n, u),
          k = it.join('|');
        herr.set(k, { it, n: Math.round(((herr.has(k) ? herr.get(k).n : 0) + cant) * 100) / 100, u });
      }),
    );
  });
  const cortes = [CAB];
  [...grupos]
    .sort((a, b) => +a[1].fondo - +b[1].fondo || a[0].localeCompare(b[0]))
    .forEach(([titulo, g]) =>
      [...g.piezas.values()]
        .sort((a, b) => b.l - a.l || b.a - a.a)
        .forEach((x, i) => {
          const usos = [...x.usos]
            .map(([u, en]) => u + ': ' + [...en].map(([l, cs]) => [l, [...cs].join(', ')].filter(Boolean).join(' ')).join('; '))
            .map(t => t.replace(/: $/, ''))
            .join(' / ');
          cortes.push([
            i ? '' : titulo,
            x.n,
            x.l,
            x.a,
            usos.length > 140 ? usos.slice(0, 139) + '…' : usos,
            '',
            ...x.c.map(v => v || ''),
            x.serv.replace('REENGRUESE', `REENGRUESE ${Math.round(x.n / 2)} PIEZAS`),
          ]);
        }),
    );
  const herrajes = [
    ['ITEM', 'MEDIDA', 'CANTIDAD'],
    ...[...herr.values()]
      .sort((a, b) => a.it[0].localeCompare(b.it[0]) || String(a.it[1]).localeCompare(String(b.it[1])))
      .map(h => [...h.it, h.u === 'm' ? String(h.n).replace('.', ',') + ' mts' : h.n]),
  ];
  return { cortes, herrajes };
}
/* nombre de la app → como se pide en la ferretería: [item, medida] */
function herraje(n, u) {
  const m = /^(.*?)\s*\(([^)]*)\)$/.exec(n),
    r = /^Riel oculto (\d+)/.exec(n);
  if (r) return ['Riel montaje bajo cierre lento', +r[1] / 10 + ' cm'];
  if (/^Cinta LED/.test(n)) return ['Cinta LED cálida 3000K con perfil', ''];
  if (/^Pata niveladora/.test(n)) return ['Patas niveladoras', '10 cm'];
  return m && u !== 'm' ? [m[1], m[2]] : [n, ''];
}
export const libro = (d, marca) => {
  const f = filas(d, marca);
  return CHXlsx.libro([
    { nombre: 'cortes', filas: f.cortes, anchos: [26, 10, 9, 9, 46, 7, 8, 8, 8, 8, 62] },
    { nombre: 'Herrajeria', filas: f.herrajes, anchos: [48, 22, 12] },
  ]);
};
window.CHCortes = { filas, libro };
