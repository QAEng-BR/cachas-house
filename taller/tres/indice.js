/* Vista 3D de un espacio cotizado (Cachas Taller). Usa three.js (vendor/three.min.js), que se carga solo al abrir el 3D.
   La escena la arma propuestas/escena.js: marcos = paredes con sus módulos en milímetros
     { techo, marcos: [{ ax, ay, dx, dy, nx, ny, l, mods: [{ x, w, y, h, f, color, zoc, it: [...] }], extras: [...], bloques: [...] }] }
   Los it son los de la biblioteca: puerta, vidrio, cajon, ent, tubo, horno, micro, campanaEmp, led, canasta, oculto…
   Lo usan el taller y la página del cliente (ver/index.html). Tocar una puerta o un cajón los abre y los cierra; luces LED encendidas o apagadas, de día o de noche.
   API: CHTres.montar(div, escena) → control · CHTres.foto(escena, { abierto, noche, w, h }) → imagen JPEG (para el PDF). */
/* Publica window.CHTres. */
import { cargar, hayWebGL } from './cargar.js';
import { foto, montar } from './visor.js';

window.CHTres = { montar, foto, cargar, hayWebGL };
