/* Lo que otras partes de la app pueden usar de Cotizar. Todo lo demás es interno: se puede cambiar sin tocar nada afuera. */
import { estado } from './estado.js';
import { borrarCot } from './lista.js';
import { rutaQ } from './rutas.js';

export { ALTOS, BLQ, TIPOS, esc, fmt, muestra } from './datos.js';
export { root, ui } from './base.js';
export { num, paredes, plantilla, zonasDe, zonasEsq } from './geometria.js';
export { cocinaDe } from './cocina.js';
export { bajosVentana, closetDe } from './closet.js';
export { tvDe } from './tv.js';
export { color2Esp, colorEsp } from './colores.js';
export { colorDe, despieceDe, despiecePared, partesPared } from './despiece.js';
export { choquesEsp } from './choques.js';
export { svgFrente } from './frente.js';
export { waLink } from './cotizacion.js';
export { hace } from './lista.js';
export { guardar } from './nube.js';
export { render } from './pantalla.js';
export { iniciar, mostrar, titulo } from './rutas.js';

/* ya entró un jefe y las cotizaciones están cargadas */
export const listo = () => !!estado.ctx;
export const cot = id => estado.cots[id];
export const todas = () => Object.values(estado.cots).filter(c => !c.borrada);
export const cotAbierta = () => rutaQ().c;
/* borra sin cambiar de pantalla */
export const borrar = id => borrarCot(id, true);
