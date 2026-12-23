/* Cotización ya medida (cocina en L, closet y mueble de TV) y precios inventados, para las pruebas de propuestas y presupuesto. */
const seg = (id, a, l) => ({ id, a, l, ok: true });
export const cotLista = () => ({ id: 'cotprueba', cliente: 'Carolina Pérez', ubicacion: 'Serena del Mar, Cartagena', telefono: '300 123 4567', color: 'Taupe', estado: 'medicion', creado: 1, actualizado: 1, por: 'Prueba', pend: true,
  espacios: [
    { id: 'eco', nombre: 'Cocina', tipo: 'cocina', forma: 'l', techo: 2400, color: '', color2: 'Nogal Europeo', medido: true, notas: '',
      tramos: [{ id: 't1', x: 0, y: 0, segs: [seg('c1', 0, 3800), seg('c2', 90, 2600)] }],
      bloques: [{ id: 'b1', t: 'nevera', p: 'c1', d: 60, w: 700, piso: 0, alto: 1800 }, { id: 'b2', t: 'lavaplatos', p: 'c1', d: 1500, w: 800, piso: 0, alto: 900 }, { id: 'b3', t: 'estufa', p: 'c2', d: 1100, w: 600, piso: 0, alto: 900 }, { id: 'b4', t: 'ventana', p: 'c1', d: 1400, w: 1000, piso: 1000, alto: 1000 }],
      paredes: {} },
    { id: 'ecl', nombre: 'Closet principal', tipo: 'closet', forma: 'recto', techo: 2400, color: 'Rovere', medido: true, tramos: [{ id: 't2', x: 0, y: 0, segs: [seg('k1', 0, 3000)] }], bloques: [], paredes: {} },
    { id: 'etv', nombre: 'Mueble de TV', tipo: 'tv', forma: 'recto', techo: 2400, color: 'Cartagena', medido: true, tramos: [{ id: 't3', x: 0, y: 0, segs: [seg('v1', 0, 3600)] }], bloques: [], paredes: {} },
  ] });
/* todo a precios redondos inventados: nada real en el repo */
export const PRECIOS = { 'mel-color': 100000, 'mel-blanca': 50000, 'mel-36': 200000, fondo6: 40000, corte: 100, 'cflex-blanco': 100, 'crig-blanco': 200, 'cflex-color': 100, 'crig-color': 200, 'pegado-flex': 100, 'pegado-rig': 100, pegante: 1000,
  bisagra: 1000, riel: 2000, 'riel-45': 2000, 'riel-40': 2000, 'riel-35': 2000, brazo: 1000, tubo: 1000, platera: 5000, patas: 100, 'doblej-sis': 1000, 'doblej-riel': 2000, canasta: 9000, condimentero: 9000, 'bisagra-inox': 3000, 'riel-30': 2000, 'meson-granito': 100000, 'meson-quartzone': 200000, magic: 9000, basurero: 9000, cubiertero: 3000, pantalonero: 9000,
  'soporte-flot': 500, pasacables: 200, 'vid-perfil': 2000, 'vid-platina': 100, 'vid-empaque': 100, 'vid-vidrio': 1000, 'vid-mo': 1000, led: 1000, 'led-perfil': 1000, 'led-cable': 100, 'led-sensor': 1000, 'led-fuente': 1000, 'led-cinta': 100, acarreo: 10000,
  carpintero: 10000, ayudante: 8000, fijos: 5000, admin: 5000 };
/* la app abre con la cotización y (si se piden) los precios guardados en el equipo */
export async function conCotizacion(ctx, { precios = PRECIOS, cot = cotLista() } = {}) {
  await ctx.addInitScript(([c, p]) => {
    if (localStorage.getItem('__cot')) return; localStorage.setItem('__cot', '1');
    localStorage.setItem('ch-cotizaciones-v1', JSON.stringify({ [c.id]: c }));
    if (p) localStorage.setItem('ch-precios-v1', JSON.stringify({ precios: p, empresa: {}, base: 'prueba', pend: true, actualizado: 5 }));
  }, [cot, precios]);
}
