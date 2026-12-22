/* Color principal y segundo color de un espacio, y sus muestras para el SVG. */
import { estado } from './estado.js';
import { MUESTRAS, esc, muestra } from './datos.js';
import { rutaQ } from './rutas.js';

/* textura de la madera elegida para puertas y frentes (patrón SVG con el recorte del catálogo) */
export function colorEsp(e) {
  const { c } = rutaQ();
  return (e && e.color) || (c && c.color) || '';
}
export function maderaPat(color, id) {
  const i = MUESTRAS.indexOf(color);
  if (i < 0) return '';
  const T = 700;
  return (
    `<pattern id="${id}" width="${T}" height="${T}" patternUnits="userSpaceOnUse"><image href="img/colores.jpg"` +
    ` x="${-(i % 6) * T}" y="${-Math.floor(i / 6) * T}" width="${6 * T}"` +
    ` height="${6 * T}" preserveAspectRatio="none"/></pattern>`
  );
}
export const color2Esp = e => (e && e.color2 && e.color2 !== colorEsp(e) ? e.color2 : ''); // color de arriba (alacenas, maleteros, verticales del TV)
const ARRIBA_TXT = {
  cocina: 'Color de arriba (alacenas)',
  closet: 'Color de los maleteros',
  tv: 'Color de los verticales, la tabla y los listones',
  otro: 'Color de arriba (alacenas y maleteros)',
};
export function selColor2(e, attr = 'data-color2') {
  return (
    `<label class="cz-clr cz-c2"><span>` +
    `${ARRIBA_TXT[e.tipo] || ARRIBA_TXT.otro} ${muestra(color2Esp(e) || colorEsp(e))}</span>` +
    `<select ${attr} aria-label="Color de arriba"><option value="">` +
    `Igual que abajo${colorEsp(e) ? ' (' + esc(colorEsp(e)) + ')' : ''}</option>` +
    estado.ctx
      .colores()
      .map(x => `<option ${x.nombre === e.color2 ? 'selected' : ''}>${esc(x.nombre)}</option>`)
      .join('') +
    `</select></label>`
  );
}
