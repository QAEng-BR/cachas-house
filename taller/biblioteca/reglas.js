/* Reglas del taller. */

export const R = {
  grosor: 15, // (1) cuerpo 15 mm
  grosorPuerta: 15, // (2) puertas y frentes igual al cuerpo
  fondoGrosor: 6, // (3) fondo de 6 mm en ranura
  ranura: { borde: 15, prof: 8, juego: 1 }, // (4) a 15 mm del borde, 8 mm de profundo; el fondo se corta 1 mm más corto por cada lado para que entre
  interiorMismoColor: true, // (5)
  lamina: [2440, 2150], // (6)
  desperdicio: 0.15, // (7) al cotizar; el real sale del optimizador de corte (95)
  pisoDebajo: true, // (8) el piso va debajo de los laterales (ancho completo)
  amarre: 100, // (9) atrás van 2 amarres de 100 mm (3 si el lateral pasa de 1400)
  amarreMedioDesde: 1400,
  techoEncima: true, // (10) alacenas y torres: techo completo encima de los laterales
  porProyecto: [{ nombre: 'Pegante', cant: 1, unidad: 'unidades' }], // no se cuentan minifix, tornillos ni tapatornillos
  lateralVisto: { fondo: 20, alto: 20 }, // (12) canto rígido por todo lado, 2 cm más grande de fondo y de alto
  cajaIndependiente: true, // (13) cada módulo es una caja con sus dos laterales
  // (16) 1 = 0,45 mm · 2 = 2 mm; cuerpo: los 4 lados delgado, como en los Excel de corte (por la humedad, 20); amarres, golas
  // y cajones: los 2 largos; puertas: 4 lados grueso (18)
  canto: { delgado: 1, grueso: 2 },
  luz: 3,
  descuentoLado: 1.5, // (23 / 24)
  puertaMaxAncho: 500,
  puertaMaxAlto: 1800, // (25 / 26)
  bajo: { alto: 800, zocalo: 100, fondo: 580, meson: 20, anchoMin: 200, anchoMax: 1000, fregadero: 800 }, // (29–36) mesón a 920
  alacena: { fondo: 330, sep: 600, hastaTecho: true, panelLuz: 15 }, // (47–49) por debajo lleva un panel corrido donde va el LED; la puerta lo tapa
  /* solo las torres iluminadas del mueble de TV: fondo de 15 metido 15 mm (por detrás va el cableado), entrepaños dobles (RG) y 3 cm menos de
     profundos. Todo lo demás: fondo de 6 y entrepaños sencillos de 15; el otro RG es el que sostiene la campana (Brahian, 2026-12-22) */
  torreAbierta: { entrepano: 300, retiro: 30 },
  rieles: [300, 350, 400, 450],
  /* caja de cajón: 18 mm menos que el hueco (9 por lado) y 10 menos que el riel; los laterales bajan 25 más que el frente y la trasera (15 del piso + 10 para el riel) */
  cajon: { holgura: 18, riel: 10, baja: 25 },
  /* gola: perfil en L con dos tiras de 70. Descuenta 40 a la puerta y 35 a cada frente de cajón */
  gola: { tira: 70, puerta: 40, cajon: 35, rebaje: [75, 80] }, // rebaje en L de los laterales para que pase la gola corrida: hacia adentro × hacia abajo
  maxCajonesBajo: 3, // (40–46) riel oculto, caja de cajón toda en 15 mm
  nevera: { holgura: 20, fondo: 600 }, // 20 mm por lado para que respire (Brahian, 2026-12-22; el cuestionario decía 50)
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
  // en laterales, a 10 cm del frente; (103–108) cinta en perfil empotrado: ranura de 12 mm de ancho × 8 de profundo; bajo la
  // alacena, a la mitad del fondo
  led: { ranura: [12, 8], tono: 'cálida 3000 K', frente: 100 },
  precio: { imprevistos: 0.05, herramientas: 0.02, ganancia: [0.25, 0.3], anticipo: 0.6, validezDias: 30 }, // (91–94) nunca por metro lineal (92)
};
export const G = R.grosor;
