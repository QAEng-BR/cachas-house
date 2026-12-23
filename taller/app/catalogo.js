/* Colores de Madecentro, códigos de color, IDs de las tablas y nombres del inventario. */
import { estado } from './estado.js';
import { norm, plural } from './formato.js';

/* Inventario: solo melamina RH. Colores del catálogo de Madecentro (madecentro.com, dic. 2026). */
export const MATERIAL = 'Melamina';
export const CATALOGO = {
  Pelikano: [
    'Ámbar',
    'Artiko',
    'Avellana',
    'Bardolino',
    'Bellota',
    'Blanco nevado',
    'Burdeos',
    'Capri',
    'Cartagena',
    'Ceniza',
    'Duna',
    'Fresno Europeo',
    'Gales',
    'Galápagos',
    'Inox',
    'Macadamia',
    'Mamba',
    'Milán',
    'Nácar',
    'Niebla',
    'Nogal Europeo',
    'Onix',
    'Plomo',
    'Positano',
    'Roble negro',
    'Rovere',
    'Taupe',
    'Tívoli',
    'Toquilla',
  ],
  Kronospan: ['Cannolo', 'Cotta', 'Gold', 'Náutico', 'Ristretto'],
  Primadera: ['Blanco'],
};
/* Otros elementos del inventario (herrajes, cantos, tornillos…). Las reglas publicadas de Firebase solo tienen los campos
   de las tablas, así que se guardan así (sin tocar las reglas): material = 'Categoría|unidad', color = nombre del elemento,
   marca = marca, tipo = 'estandar', largo = ancho = 1 (no se usan). Las tablas tienen material = 'Melamina'. */
export const CATS_INV = ['Herrajes', 'Cantos', 'Tornillería', 'Pegantes', 'Herramientas', 'Otros'];
export const UNIDADES = {
  unidades: 'unidad',
  pares: 'par',
  cajas: 'caja',
  paquetes: 'paquete',
  metros: 'metro',
  milímetros: 'milímetro',
  pulgadas: 'pulgada',
  rollos: 'rollo',
  galones: 'galón',
  litros: 'litro',
  kilos: 'kilo',
  gramos: 'gramo',
};
export const esMadera = it => !it || !it.material || String(it.material).split('|')[0] === MATERIAL;
/* ID opcional de cada tabla: las reglas publicadas no tienen ese campo, así que va en material = 'Melamina|ID' */
export const idDe = it => (esMadera(it) && String((it && it.material) || '').split('|')[1]) || '';
/* Formato del ID: número + 2 letras del color. "02", "2" o "02TAUPE" quedan 02TA. Sin número no hay ID válido.
   Cada color tiene SUS 2 letras, sin repetir entre colores (tabla fija; no cambiarla, los IDs guardados dependen de ella).
   Regla: dos palabras → iniciales (Fresno Europeo → FE); una palabra → sus 2 primeras letras (Taupe → TA). Si eso chocaba
   con otro color: primera letra + la siguiente letra libre del nombre (Galápagos → GL porque Gales ya es GA).
   Excepción pedida por el taller: Cartagena → CTG (3 letras). */
const CODIGO_COLOR = {
  Ámbar: 'AM',
  Artiko: 'AR',
  Avellana: 'AV',
  Bardolino: 'BA',
  Bellota: 'BE',
  'Blanco nevado': 'BN',
  Burdeos: 'BU',
  Capri: 'CA',
  Cartagena: 'CTG',
  Ceniza: 'CE',
  Duna: 'DU',
  'Fresno Europeo': 'FE',
  Gales: 'GA',
  Galápagos: 'GL',
  Inox: 'IN',
  Macadamia: 'MA',
  Mamba: 'MB',
  Milán: 'MI',
  Nácar: 'NA',
  Niebla: 'NI',
  'Nogal Europeo': 'NE',
  Onix: 'ON',
  Plomo: 'PL',
  Positano: 'PO',
  'Roble negro': 'RN',
  Rovere: 'RO',
  Taupe: 'TA',
  Tívoli: 'TI',
  Toquilla: 'TO',
  Cannolo: 'CN',
  Cotta: 'CO',
  Gold: 'GO',
  Náutico: 'NU',
  Ristretto: 'RI',
  Blanco: 'BL',
};
const CODIGO_N = Object.fromEntries(Object.entries(CODIGO_COLOR).map(([c, k]) => [norm(c), k]));
const codigoBase = color => {
  const w = norm(color)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  return !w.length ? '' : (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase();
};
function codigoLibre(color, usados) {
  // para un color fuera del catálogo: el normal, o primera letra + siguiente letra libre
  const d = codigoBase(color);
  if (!d || !usados.has(d)) return d;
  const l = norm(color).replace(/[^a-z]/g, ''),
    f = l[0];
  for (const ch of l.slice(1) + 'abcdefghijklmnopqrstuvwxyz') {
    const x = (f + ch).toUpperCase();
    if (ch !== f && !usados.has(x)) return x;
  }
  return d;
}
export function codigoColor(color) {
  const n = norm(color).replace(/\s+/g, ' ').trim();
  if (!n) return '';
  if (CODIGO_N[n]) return CODIGO_N[n];
  // colores escritos a mano ("Otro color"): sin repetir las letras del catálogo ni de otros colores propios (en orden alfabético)
  const usados = new Set(Object.values(CODIGO_COLOR));
  const propios = [
    ...new Set(
      tablas()
        .map(it => norm(it.color).replace(/\s+/g, ' ').trim())
        .filter(c => c && !CODIGO_N[c])
        .concat(n),
    ),
  ].sort();
  for (const c of propios) {
    const k = codigoLibre(c, usados);
    if (c === n) return k;
    usados.add(k);
  }
  return codigoBase(color);
}
export const formatoId = (txt, color) => {
  const m = /\d+/.exec(String(txt || '')),
    cod = codigoColor(color),
    n = m ? parseInt(m[0], 10) : 0;
  return n > 0 && cod ? String(n).padStart(2, '0') + cod : null;
};
export const numId = it => {
  const m = /^(\d+)/.exec(idDe(it));
  return m ? parseInt(m[1], 10) : Infinity;
}; // para ordenar 01, 02, 03…
export const siguienteId = (cod, usados) => {
  const ya = usados || new Set(Object.values(estado.inventario).map(idDe).filter(Boolean));
  let n = 1;
  while (ya.has(String(n).padStart(2, '0') + cod)) n++;
  return String(n).padStart(2, '0') + cod;
};
export const catDe = it => String(it.material || '').split('|')[0] || 'Otros';
export const unidadDe = it => String(it.material || '').split('|')[1] || 'unidades';
export const cantTxt = (it, n) =>
  esMadera(it) ? plural(n, 'tabla', 'tablas') : n + ' ' + (n === 1 ? UNIDADES[unidadDe(it)] || unidadDe(it) : unidadDe(it));
export const medidaTabla = it =>
  (it.largo || '?') + ' × ' + (it.ancho || '?') + ' mm' + (it.grosor ? ' · ' + String(it.grosor).replace('.', ',') + ' mm de grosor' : '');
export const medida = it => (esMadera(it) ? medidaTabla(it) : unidadDe(it));
export const nombre = it => (esMadera(it) ? it.color + ' RH' : it.color);
export const descItem = it =>
  (esMadera(it) ? [nombre(it), it.marca, medida(it), idDe(it) && 'ID ' + idDe(it)] : [nombre(it), it.marca, catDe(it)])
    .filter(Boolean)
    .join(' · ');
/* tono aproximado de cada color (solo para el puntico de la lista) */
const SWATCH = [
  ['blanco', '#F4F2EE'],
  ['artiko', '#F1EFEA'],
  ['nacar', '#ECE6DA'],
  ['niebla', '#CFCCC6'],
  ['inox', '#B7B9BA'],
  ['plomo', '#6D6E70'],
  ['gales', '#8E8B86'],
  ['onix', '#2E2D2B'],
  ['mamba', '#4E4A44'],
  ['roble negro', '#3A322C'],
  ['taupe', '#8B7D70'],
  ['ceniza', '#A89F95'],
  ['duna', '#D8C3A0'],
  ['toquilla', '#D9C29A'],
  ['positano', '#D7C2A3'],
  ['macadamia', '#CFB896'],
  ['milan', '#C4B8A6'],
  ['capri', '#B9A58C'],
  ['fresno', '#CDB291'],
  ['ambar', '#C8925A'],
  ['avellana', '#A9805A'],
  ['bellota', '#B88A5C'],
  ['rovere', '#B08A62'],
  ['tivoli', '#A98563'],
  ['cartagena', '#9C7A5B'],
  ['bardolino', '#7A5A44'],
  ['nogal', '#6E4B33'],
  ['galapagos', '#6F6A5F'],
  ['burdeos', '#6E2F2F'],
  ['cannolo', '#E6D6BC'],
  ['cotta', '#B5643F'],
  ['gold', '#C79B5B'],
  ['nautico', '#2E4A6B'],
  ['ristretto', '#5A3E2B'],
];
export const swatch = color => {
  const c = norm(color);
  const f = SWATCH.find(([k]) => c.includes(k));
  return f ? f[1] : '#C9A878';
};
/* colores del catálogo para cotizar, con cuántas tablas hay en el taller */
export function coloresCatalogo() {
  const hay = {};
  Object.values(estado.inventario).forEach(it => {
    if (esMadera(it)) hay[norm(it.color)] = (hay[norm(it.color)] || 0) + (Number(it.cantidad) || 0);
  });
  return Object.entries(CATALOGO).flatMap(([marca, cs]) => cs.map(c => ({ nombre: c, marca, tablas: hay[norm(c)] || 0 })));
}
const items = () => Object.entries(estado.inventario).map(([id, it]) => ({ id, ...it }));
export const tablas = () => items().filter(esMadera);
export const otros = () => items().filter(it => !esMadera(it));
