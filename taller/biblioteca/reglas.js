/* Reglas del taller. */

export const R = {
  grosor: 15, // (1) cuerpo 15 mm
  grosorPuerta: 15, // (2) puertas y frentes igual al cuerpo
  fondoGrosor: 6, // (3) fondo de 6 mm en ranura
  ranura: { borde: 15, prof: 8 }, // (4) a 15 mm del borde, 8 mm de profundo
  interiorMismoColor: true, // (5)
  lamina: [2440, 2150], // (6)
  desperdicio: 0.15, // (7) al cotizar; el real sale del optimizador de corte (95)
  pisoDebajo: true, // (8) el piso va debajo de los laterales (ancho completo)
  amarre: 100, // (9) bajos: dos amarres de 100 mm adelante y atrás
  techoEncima: true, // (10) alacenas y torres: techo completo encima de los laterales
  porProyecto: [{ nombre: 'Pegante', cant: 1, unidad: 'unidades' }], // no se cuentan minifix, tornillos ni tapatornillos
  lateralVisto: { fondo: 20, alto: 20 }, // (12) canto rígido por todo lado, 2 cm más grande de fondo y de alto
  cajaIndependiente: true, // (13) cada módulo es una caja con sus dos laterales
  reengrueseDesde: 800, // (14 / 15) entrepaños de más de 800 mm llevan reengruese o soporte
  canto: { delgado: 1, grueso: 2 }, // (16) 1 = 0,45 mm · 2 = 2 mm; cuerpo: solo el borde de adelante (17); puertas: 4 lados grueso (18)
  luz: 3,
  descuentoLado: 1.5, // (23 / 24)
  puertaMaxAncho: 500,
  puertaMaxAlto: 1800, // (25 / 26)
  bajo: { alto: 800, zocalo: 100, fondo: 580, meson: 20, anchoMin: 200, anchoMax: 1000, fregadero: 800 }, // (29–36) mesón a 920
  alacena: { fondo: 330, sep: 600, hastaTecho: true }, // (47–49)
  rieles: [350, 400, 450],
  holguraRiel: 10,
  maxCajonesBajo: 3, // (40–46) riel oculto, caja de cajón toda en 15 mm
  nevera: { holgura: 50 }, // (56) 50 mm por lado
  relleno: 40, // (58) 30–50 mm contra pared o esquina
  bisagras: alto => (alto <= 900 ? 2 : alto <= 1600 ? 3 : 4), // (60) cazoleta 35 mm cierre lento (61)
  patas: ancho => (ancho > 800 ? 6 : 4), // (63)
  closet: { fondo: 600, anchoMax: 1000, colgarLargo: 1500, colgarCorto: 900, cajones: 4 }, // (73–81) maletero con puertas aparte, tubo ovalado, fondo ranurado
  tv: { alto: 400, fondo: 400, flotante: 350, tablaExtra: 200 }, // (82 / 83) flotante a 35–40 cm; tabla detrás del TV 20 cm más grande por lado
  campana: { anchos: [600, 700, 800], altos: [80, 90, 100] }, // campana empotrada: el mueble no lleva piso, lleva un entrepaño
  cajonMinUtil: 80,
  cajoneraMax: 900,
  cajonesMax: 4,
  entrepanoMinLibre: 300, // closet: cajón de 8 cm útiles mínimo; grupo de hasta 90 cm y 4 cajones; 30 cm libres entre entrepaños
  led: { ranura: [12, 8], tono: 'cálida 3000 K' }, // (103–108) cinta en perfil empotrado: ranura de 12 mm de ancho × 8 de profundo; bajo la alacena, a la mitad del fondo
  precio: { imprevistos: 0.05, herramientas: 0.02, ganancia: [0.25, 0.3], anticipo: 0.6, validezDias: 30 }, // (91–94) nunca por metro lineal (92)
};
export const G = R.grosor;
