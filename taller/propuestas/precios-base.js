/* Precios de los proveedores de Cachas House para que la app cotice desde el primer día. Este archivo es PÚBLICO (Brahian lo autorizó el
   2026-12-22 porque son precios de proveedor). Lo que el jefe cargue o cambie en la lista de precios manda sobre estos.
   La mano de obra y los costos fijos NO van aquí: viven solo en Firebase (taller-precios, solo jefes). */
/* Lo que se paga de verdad, con descuento e IVA (facturas de Madecentro de abril a diciembre de 2026; si un precio cambió, el último).
   Costos.xlsx traía el precio de lista: la lámina de 580.000 se paga a 480.200. Sin factura todavía: melamina y cantos blancos, brazo, platera,
   doble j, condimentero, LED, vidrio y acarreo. */
export const FACTURA = (
  'mel-color mel-36 fondo6 corte cflex-color crig-color pegado-flex pegado-rig ranura chaflan sanduche bisagra riel-45 riel-40 tubo tubo-sop ' +
  'vid-perfil vid-platina vid-empaque'
).split(' ');
export const BASE = {
  'mel-color': 480200,
  'mel-blanca': 350000,
  'mel-36': 897000,
  fondo6: 264900,
  'cflex-blanco': 1300,
  'crig-blanco': 4200,
  'cflex-color': 690,
  'crig-color': 2510,
  'pegado-flex': 1290,
  'pegado-rig': 2220,
  pegante: 22000,
  bisagra: 9400,
  'bisagra-inox': 30000,
  riel: 44500,
  'riel-45': 44500,
  'riel-40': 42200,
  'riel-35': 42200,
  'riel-30': 42200,
  brazo: 12000,
  tubo: 14800,
  platera: 80000,
  'doblej-sis': 15000,
  'doblej-riel': 60000,
  condimentero: 270000,
  'vid-perfil': 62000,
  'vid-platina': 2080,
  'vid-empaque': 850,
  'vid-vidrio': 20000,
  led: 9000,
  'led-perfil': 12000,
  'led-cable': 6000,
  'led-sensor': 50000,
  'led-fuente': 60000,
  'led-cinta': 6000,
  acarreo: 200000,
  corte: 2950,
  ranura: 1400,
  chaflan: 2240,
  sanduche: 15900,
  'tubo-sop': 1980,
};
/* no están en Costos.xlsx ni en las facturas: precio de internet menos el 20 % que suele dar Madecentro, por confirmar */
export const REF = {
  patas: [2180, 'Madecentro: pata para zócalo de 100 mm'],
  cubiertero: [57900, 'Madecentro: serie A2 de 530 mm'],
  magic: [987900, 'Madecentro: HSO837-01, módulo de 900'],
  basurero: [277400, 'Madecentro: HSO460-40, dos contenedores'],
  canasta: [227000, 'Madecentro: canasta de dos niveles, cierre lento'],
  pantalonero: [248300, 'Madecentro: HSO511-60'],
  pasacables: [1990, 'Madecentro: HVA733-00'],
  'soporte-flot': [15000, 'Mercado Libre: soporte oculto de 25 cm'],
};
