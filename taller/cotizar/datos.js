/* Textos y tablas fijas de Cotizar: tipos de espacio, formas, bloques, zonas, altos y muestras de color. */
import { R } from '../biblioteca/reglas.js';

export const esc = s => CH.esc(s == null ? '' : s);
export const LS = 'ch-cotizaciones-v1';
export const RAD = Math.PI / 180;
export const fmt = n => Math.round(Number(n) || 0).toLocaleString('es-CO');
export const RB = R; // reglas del taller (taller/biblioteca/reglas.js)
export const TIPOS = {
  cocina: { n: 'Cocina', fondo: RB.bajo.fondo, formas: ['lineal', 'l', 'u', 'paralela', 'isla', 'libre'], zonas: ['bajos', 'altos'] },
  closet: { n: 'Closet', fondo: RB.closet.fondo, formas: ['recto', 'l', 'u', 'libre'], zonas: ['closet'] },
  tv: { n: 'Mueble de TV', fondo: RB.tv.fondo, formas: ['recto', 'l', 'libre'], zonas: ['mueble'] },
  otro: { n: 'Otro mueble', fondo: 500, formas: ['recto', 'l', 'libre'], zonas: ['mueble'] },
};
export const FORMAS = {
  lineal: ['Lineal', 'M4 10h32'],
  recto: ['Una pared', 'M4 10h32'],
  l: ['En L', 'M4 6h28v24'],
  u: ['En U', 'M4 30V6h32v24'],
  paralela: ['Paralela', 'M4 6h32M4 30h32'],
  isla: ['Con isla', 'M4 6h32M12 26h16'],
  libre: ['Dibujar libre', 'M5 30l8-8 14-14 4 4-14 14-8 8z'],
};
export const ZONAS = { bajos: 'Muebles bajos', altos: 'Alacenas', closet: 'Closet', mueble: 'Mueble' };
/* bloques fijos: ocupa = el espacio no queda para módulos normales; zona = dónde estorba en el frente */
export const BLQ = {
  nevera: { n: 'Nevera', w: 700, f: 700, piso: 0, alto: 1800, ocupa: 1 },
  estufa: { n: 'Estufa', w: 600, f: 600, piso: 0, alto: 900, ocupa: 1, campana: 1 },
  lavaplatos: { n: 'Lavaplatos', w: 800, f: 600, piso: 0, alto: 900, ocupa: 1 },
  horno: { n: 'Horno', w: 600, f: 600, piso: 0, alto: 900, ocupa: 1 },
  ventana: { n: 'Ventana', w: 1000, f: 120, piso: 1000, alto: 1200, hueco: 1 },
  puerta: { n: 'Puerta', w: 900, f: 120, piso: 0, alto: 2100, ocupa: 1, hueco: 1 },
  columna: { n: 'Columna', w: 300, f: 300, piso: 0, alto: 0, ocupa: 1 },
  agua: { n: 'Punto de agua', w: 100, f: 60, piso: 500, alto: 100, punto: 1 },
  toma: { n: 'Toma', w: 100, f: 60, piso: 1100, alto: 100, punto: 1 },
};
export const BLQ_DE = {
  cocina: ['nevera', 'estufa', 'lavaplatos', 'horno', 'ventana', 'puerta', 'columna', 'agua', 'toma'],
  closet: ['ventana', 'puerta', 'columna', 'toma'],
  tv: ['ventana', 'puerta', 'columna', 'toma'],
  otro: ['ventana', 'puerta', 'columna', 'agua', 'toma'],
};
export const ALTOS = {
  techo: 2400,
  zocalo: RB.bajo.zocalo,
  bajo: RB.bajo.alto,
  meson: RB.bajo.meson,
  sep: RB.alacena.sep,
  mueble: RB.tv.alto,
}; // alacenas hasta el techo
export const PASO = 50;
export const SUELO = /^(nevera|estufa|lavaplatos|columna|puerta)$/;
export const NO_ESQ = /^(nevera|lavaplatos|estufa|horno)$/,
  ESQ_ANCHO = 1000; // en la esquina de una cocina en L / U solo va el esquinero mágico (hasta 1000 mm): nada más
export const AVISO_ESQ = 'En la esquina solo va el esquinero mágico: ahí no se puede poner nevera, lavaplatos, estufa ni horno';
/* muestras de color: recortes del catálogo de Madecentro en img/colores.jpg (6 × 6, en este orden) */
export const MUESTRAS = window.CHCatalogo.MUESTRAS;
export const muestra = nombre => {
  const i = MUESTRAS.indexOf(nombre);
  return i < 0
    ? '<span class="cz-mu vacia"></span>'
    : `<span class="cz-mu" style="background-position:${(i % 6) * 20}% ${Math.floor(i / 6) * 20}%"></span>`;
}; // flechas para mover elementos fijos (mm)
