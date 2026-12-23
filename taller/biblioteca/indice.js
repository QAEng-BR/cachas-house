/* ─── Cachas Taller · Biblioteca de módulos (tipo lego) ──────────────────────────────────────────
   Reglas del taller tomadas del cuestionario que respondió Nicolás (dic. 2026; el número entre
   paréntesis es la pregunta) y módulos que, con sus medidas, dan su despiece (piezas + herrajes).
   Todo en milímetros. Sin internet: es código, no pide nada a la red.

   Pendientes de confirmar con Nicolás (ver docs/biblioteca-modulos.md):
     · (45) alto de la caja del cajón vs. su frente → por ahora frente − 40 mm
     · (55) ancho más común de torre de despensa → sin valor
   Confirmado después: no se cuentan minifix, tornillos ni tapatornillos; por proyecto va un pegante;
   lateral visto +20 mm de fondo y de alto; frentes de cajón del closet con canto grueso; campana
   empotrada; cajones y entrepaños de closet a elección; verticales del TV sobre el mueble.
   Módulos: closet (cuerpo, 9 distribuciones, puertas batientes o corredizas), maletero y cocina
   (bajos, alacenas y torres: puertas, cajones con cubiertero, fregadero, horno, canasta, basurero,
   esquinero magic corner, platero, abatible, vitrina, nicho, sobre campana, sobre nevera). */
/* Une la biblioteca y publica window.CHBiblio. */
import { R } from './reglas.js';
import { juntar, puertasPor } from './piezas.js';
import {
  BAJO_VENTANA,
  DIST,
  corredizas,
  despieceCloset,
  despieceMaletero,
  distribuirCloset,
  interior,
  moduloBajoVentana,
  planCloset,
} from './closet.js';
import { ALTAS, BAJOS, golasCorridas, moduloCocina, panelLuz } from './cocina.js';
import { despieceCocina, distribuirCocina } from './cocina-reparto.js';
import { TVTIPOS, VERTICAL, despieceTV, distribuirTV, moduloTV, moduloVertical, tvMedidas } from './tv.js';
import { SUELTOS, moduloSuelto } from './sueltos.js';

const MODULOS = {
  closet: { n: 'Cuerpo de closet', despiece: despieceCloset },
  maletero: { n: 'Maletero', despiece: despieceMaletero },
  cocina: { n: 'Módulo de cocina', despiece: ({ tipo, zona, w, h }) => moduloCocina(tipo, zona, w, h) },
};
window.CHBiblio = {
  R,
  planCloset,
  BAJO_VENTANA,
  moduloBajoVentana,
  despieceMaletero,
  DIST,
  BAJOS,
  ALTAS,
  TVTIPOS,
  VERTICAL,
  SUELTOS,
  moduloSuelto,
  moduloVertical,
  MODULOS,
  interior,
  distribuirCloset,
  distribuirCocina,
  despieceCocina,
  moduloCocina,
  panelLuz,
  golasCorridas,
  corredizas,
  distribuirTV,
  despieceTV,
  moduloTV,
  tvMedidas,
  puertasPor,
  juntar,
};
