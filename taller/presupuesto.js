/* Presupuesto de una cotización (Cachas Taller): convierte el despiece de la biblioteca en láminas, cantos, herrajes, luz LED y
   mano de obra, y les pone precio con la lista de precios del taller (la misma hoja "Base de datos precios" de Costos.xlsx).
   Aquí solo están los nombres de cada partida: los precios de proveedor de arranque están en propuestas/precios-base.js y los que cargue
   el jefe, con la mano de obra y los costos fijos, en Firebase (taller-precios, solo jefes).

   Fórmula (hoja "Calculador de costos" + reglas de Nicolás):
     subtotal = materiales + herrajes + iluminación + adicionales + trabajadores
     total    = (subtotal + imprevistos % + herramientas %) / (1 − ganancia %)        → ganancia sobre el precio de venta
   Por defecto imprevistos 5 %, herramientas 2 %, ganancia 20 % (Brahian, 2026-12-23; el cuestionario decía 25); se cambian en cada cotización.
   Láminas: área de piezas / (lámina × (1 − desperdicio 15 %)), redondeado a media lámina, por cada color. */
(function () {
  const B = () => window.CHBiblio;
  const norm = t =>
    String(t || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();

  /* partidas: [clave, nombre en Costos.xlsx (o nuestro si no está), categoría, unidad] */
  const PARTIDAS = [
    ['mel-color', 'Melamina de color', 'madera', 'lámina'],
    ['mel-blanca', 'Melamina blanca', 'madera', 'lámina'],
    ['mel-36', 'Lamina de 36 mm', 'madera', 'lámina'],
    ['fondo6', 'fondo de 6 mm', 'madera', 'lámina'],
    ['corte', 'Servicio de corte', 'madera', 'lámina'],
    ['cflex-blanco', 'canto flexible blanco', 'madera', 'm'],
    ['crig-blanco', 'canto rigido blanco', 'madera', 'm'],
    ['cflex-color', 'canto flexible color', 'madera', 'm'],
    ['crig-color', 'canto rigido color', 'madera', 'm'],
    ['pegado-flex', 'Servicio pegado de canto flexible', 'madera', 'm'],
    ['pegado-rig', 'Servicio pegado de canto rigido', 'madera', 'm'],
    ['ranura', 'Servicio de ranura para el fondo', 'madera', 'pieza'],
    ['chaflan', 'Servicio de chaflán', 'madera', 'pieza'],
    ['sanduche', 'Servicio de reengruese (pegar dos tableros)', 'madera', 'und'],
    ['pegante', 'pegantes boxer 750 ml', 'madera', 'und'],
    ['bisagra', 'Bisagras cierre lento click on', 'herrajes', 'und'],
    ['bisagra-inox', 'Bisagras cierre lento click on inox', 'herrajes', 'und'],
    ['riel', 'Rieles de cajon cierre lento Montaje bajo', 'herrajes', 'par'],
    ['riel-45', 'Rieles de cajon cierre lento Montaje bajo 45cm', 'herrajes', 'par'],
    ['riel-40', 'Rieles de cajon cierre lento Montaje bajo 40cm', 'herrajes', 'par'],
    ['riel-35', 'Rieles de cajon cierre lento Montaje bajo 35cm', 'herrajes', 'par'],
    ['riel-30', 'Rieles de cajon cierre lento Montaje bajo 30cm', 'herrajes', 'par'],
    ['brazo', 'Brazos neumaticos cierre lento', 'herrajes', 'und'],
    ['tubo', 'Tubo ovalado negro', 'herrajes', 'und'],
    ['tubo-sop', 'Soporte de tubo', 'herrajes', 'und'],
    ['platera', 'Platera', 'herrajes', 'und'],
    ['patas', 'Patas', 'herrajes', 'und'],
    ['doblej-sis', 'Sistema doble j', 'herrajes', 'und'],
    ['doblej-riel', 'Riel doble j', 'herrajes', 'und'],
    ['condimentero', 'Condimentero', 'herrajes', 'und'],
    ['canasta', 'Canasta extraíble (despensero)', 'herrajes', 'und'],
    ['magic', 'Esquinero magic corner', 'herrajes', 'und'],
    ['basurero', 'Basurero extraíble', 'herrajes', 'und'],
    ['cubiertero', 'Organizador cubiertero', 'herrajes', 'und'],
    ['pantalonero', 'Pantalonero extraíble', 'herrajes', 'und'],
    ['soporte-flot', 'Soporte para mueble flotante', 'herrajes', 'und'],
    ['pasacables', 'Pasacables', 'herrajes', 'und'],
    ['vid-perfil', 'Perfil negro puerta de vidiro', 'vidrio', 'tira 3 m'],
    ['vid-platina', 'platinas puertas de vidirio', 'vidrio', 'und'],
    ['vid-empaque', 'empaque puertas de vidrio', 'vidrio', 'm'],
    ['vid-vidrio', 'Vidrio', 'vidrio', 'm²'],
    ['vid-mo', 'mano de obra puertas de vidrio', 'vidrio', 'puerta'],
    ['led', 'Luz led (metros)', 'iluminacion', 'm'],
    ['led-perfil', 'Perfil led (metros)', 'iluminacion', 'm'],
    ['led-cable', 'Cableado (metros)', 'iluminacion', 'm'],
    ['led-sensor', 'Sensor touch', 'iluminacion', 'und'],
    ['led-fuente', 'Fuente 3 amp', 'iluminacion', 'und'],
    ['led-cinta', 'Cinta negra', 'iluminacion', 'und'],
    ['acarreo', 'Acarreo', 'adicionales', 'viaje'],
    ['carpintero', 'Carpintero', 'trabajadores', 'día'],
    ['ayudante', 'Ayudante', 'trabajadores', 'día'],
    ['fijos', 'costo fijos (arriendo, servicios)', 'trabajadores', 'día'],
    ['admin', 'costos administrativos', 'trabajadores', 'día'],
    ['meson-granito', 'Mesón en granito', 'meson', 'm'],
    ['meson-quartzone', 'Mesón en quartzone', 'meson', 'm'],
    ['meson-sinterizado', 'Mesón en piedra sinterizada', 'meson', 'm'],
  ];
  const DEF = Object.fromEntries(PARTIDAS.map(([k, n, c, u]) => [k, { k, n, cat: c, u }]));
  const CATS = [
    ['madera', 'Madera, cantos y corte'],
    ['herrajes', 'Herrajes'],
    ['vidrio', 'Puertas de vidrio'],
    ['iluminacion', 'Iluminación'],
    ['adicionales', 'Adicionales'],
    ['trabajadores', 'Trabajadores'],
    ['meson', 'Mesón en piedra (precio al cliente, va aparte)'],
  ];
  const CFG = { imprev: 5, herr: 2, util: 20, desperdicio: 15, anticipo: 60, validez: 30, acarreo: true, descuento: 0, inox: false };
  const CANTO_MAS = 1.09; // en las facturas se compra 9 % más canto del que se pega: puntas y sobrantes de rollo
  const VIAJES = 1.2; // acarreo: así se cobra en las cotizaciones del taller

  /* ─── lista de precios desde Costos.xlsx (CHXlsxLeer.leer) ─── */
  function desdeExcel(libro) {
    const hoja = libro.hojas.find(h => norm(h.nombre) === 'base de datos precios') || libro.hojas[0];
    if (!hoja) throw new Error('El Excel no tiene la hoja "Base de datos precios".');
    const porNombre = {};
    hoja.filas.forEach(f => {
      if (f && typeof f[1] === 'string' && typeof f[2] === 'number') porNombre[norm(f[1])] = f[2];
    });
    // costos fijos por día: si la celda es fórmula sin valor guardado, se suma la fila (arriendo, servicios, …) / 30
    const ff = hoja.filas.find(f => f && norm(f[1]).startsWith('costo fijos'));
    if (ff && typeof ff[2] !== 'number') {
      const s = ff
        .slice(4, 13)
        .filter(v => typeof v === 'number')
        .reduce((a, b) => a + b, 0);
      if (s) porNombre[norm(ff[1])] = Math.round(s / 30);
    }
    const precios = {},
      encontrados = [];
    for (const p of PARTIDAS) {
      const v = porNombre[norm(p[1])];
      if (typeof v === 'number') {
        precios[p[0]] = v;
        encontrados.push(p[0]);
      }
    }
    if (!encontrados.length) throw new Error('No encontré precios en el Excel: revisa que sea Costos.xlsx (hoja "Base de datos precios").');
    return { precios, encontrados };
  }

  /* ─── cantidades de una parte del despiece {color, d: {piezas, herrajes}} ─── */
  const esBlanco = c => norm(c) === 'blanco';
  const mediaLamina = (area, desp) => {
    const R = B().R,
      lam = (R.lamina[0] * R.lamina[1]) / 1e6;
    return area > 0 ? Math.ceil((area / (lam * (1 - desp / 100))) * 2 - 1e-9) / 2 : 0;
  };
  function cantidades(partes, cfg) {
    const q = {},
      sum = (k, v) => {
        if (v) q[k] = (q[k] || 0) + v;
      };
    let area6 = 0,
      nPiezas = 0;
    const vidrios = [];
    for (const { color, d } of partes) {
      const blanco = esBlanco(color);
      let area15 = 0,
        area36 = 0;
      for (const p of d.piezas) {
        const a = (p.cant * p.largo * p.ancho) / 1e6;
        nPiezas += p.cant;
        if (p.grosor <= 9) area6 += a;
        else if (p.grosor >= 30) area36 += a;
        else area15 += a;
        const c = String(p.cantos || '0·0·0·0')
            .split('·')
            .map(Number),
          lados = [p.largo, p.largo, p.ancho, p.ancho];
        let flex = 0,
          rig = 0;
        c.forEach((v, i) => {
          if (v === 1) flex += lados[i];
          if (v === 2) rig += lados[i];
        });
        sum(blanco ? 'cflex-blanco' : 'cflex-color', (p.cant * flex * CANTO_MAS) / 1000);
        sum(blanco ? 'crig-blanco' : 'crig-color', (p.cant * rig * CANTO_MAS) / 1000);
        sum('pegado-flex', (p.cant * flex) / 1000);
        sum('pegado-rig', (p.cant * rig) / 1000);
        const det = String(p.detalle || '');
        if (/^ranura fondo/.test(det)) sum('ranura', p.cant);
        if (/chaflán/.test(det)) sum('chaflan', p.cant);
        if (/^reengruese/.test(det)) sum('sanduche', 1); // se pega un tablero sobre otro y de ahí se cortan las piezas iguales
      }
      sum(blanco ? 'mel-blanca' : 'mel-color', mediaLamina(area15, cfg.desperdicio));
      sum('mel-36', mediaLamina(area36, cfg.desperdicio));
      for (const h of d.herrajes) {
        const n = h.nombre,
          c = h.cant;
        let m;
        if (/^Bisagra/.test(n)) sum(cfg.inox ? 'bisagra-inox' : 'bisagra', c);
        else if ((m = /^Riel oculto (\d+)/.exec(n)))
          sum({ 450: 'riel-45', 400: 'riel-40', 350: 'riel-35', 300: 'riel-30' }[m[1]] || 'riel', c);
        else if (/^Pistón|^Compás/.test(n)) sum('brazo', c);
        else if (/^Tubo colgador/.test(n)) sum('tubo', c);
        else if (/^Soporte de tubo/.test(n)) sum('tubo-sop', c);
        else if (/^Escurridor/.test(n)) sum('platera', c);
        else if (/^Pata niveladora/.test(n)) sum('patas', c);
        else if (/^Riel corredizo inferior/.test(n)) sum('doblej-riel', c);
        else if (/^Juego de rodachinas/.test(n)) sum('doblej-sis', c);
        else if (/^Condimentero/.test(n)) sum('condimentero', c);
        else if (/^Canasta extraíble/.test(n)) sum('canasta', c);
        else if (/^Esquinero magic/.test(n)) sum('magic', c);
        else if (/^Basurero/.test(n)) sum('basurero', c);
        else if (/^Organizador cubiertero/.test(n)) sum('cubiertero', c);
        else if (/^Pantalonero/.test(n)) sum('pantalonero', c);
        else if (/^Soporte para mueble flotante/.test(n)) sum('soporte-flot', c);
        else if (/^Pasacables/.test(n)) sum('pasacables', c);
        else if (/^Cinta LED/.test(n)) sum('led', c);
        else if ((m = /^Puerta de vidrio .*\((\d+) × (\d+)\)/.exec(n))) for (let i = 0; i < c; i++) vidrios.push([+m[1], +m[2]]);
        // riel guía superior y campana (la compra el cliente): sin costo aparte
      }
    }
    sum('fondo6', mediaLamina(area6, cfg.desperdicio));
    sum('corte', (q['mel-color'] || 0) + (q['mel-blanca'] || 0) + (q['mel-36'] || 0));
    for (const [w, h] of vidrios) {
      sum('vid-perfil', Math.ceil((2 * (w + h)) / 3000));
      sum('vid-platina', 4);
      sum('vid-empaque', (2 * (w + h)) / 1000);
      sum('vid-vidrio', (w * h) / 1e6);
      sum('vid-mo', 1);
    }
    if (q.led) {
      q.led = Math.round(q.led * 10) / 10;
      sum('led-perfil', q.led);
      sum('led-cable', Math.round(q.led * 25) / 10);
      sum('led-sensor', 1);
      sum('led-fuente', 1);
      sum('led-cinta', 1);
    }
    for (const k of Object.keys(q)) q[k] = Math.round(q[k] * 100) / 100;
    return { q, nPiezas };
  }
  /* días de carpintero y ayudante sugeridos: 1,5 por lámina, que es lo que dan las cotizaciones hechas a mano (4 láminas → 7 días, 7 → 10).
     Los costos fijos y administrativos se cobran en el 70 % de esos días */
  const medios = n => Math.ceil(n * 2 - 1e-9) / 2,
    diasSugeridos = laminas => Math.max(1, medios(laminas * 1.5));

  /* ─── presupuesto de un espacio ─── */
  function espacio(partes, precios, cfg, opt = {}) {
    cfg = { ...CFG, ...(cfg || {}) };
    const { q, nPiezas } = cantidades(partes, cfg);
    const d = opt.dias || {},
      sug = diasSugeridos((q['mel-color'] || 0) + (q['mel-blanca'] || 0) + (q['mel-36'] || 0));
    const carp = d.carpintero != null && d.carpintero !== '' ? +d.carpintero : sug,
      ayu = d.ayudante != null && d.ayudante !== '' ? +d.ayudante : carp;
    q.carpintero = carp;
    q.ayudante = ayu;
    q.fijos = q.admin = medios(carp * 0.7);
    if (opt.proyecto) {
      q.pegante = (q.pegante || 0) + 1;
      if (cfg.acarreo) q.acarreo = VIAJES;
    } // una vez por cotización: pegante (Nicolás) y acarreo
    const lineas = [],
      faltan = [];
    for (const [k, v] of Object.entries(q)) {
      if (!v) continue;
      const p = DEF[k],
        precio = precios && typeof precios[k] === 'number' ? precios[k] : null;
      if (precio == null) faltan.push(p.n);
      lineas.push({ k, nombre: p.n, cat: p.cat, unidad: p.u, cant: v, precio, sub: v * (precio || 0) });
    }
    lineas.sort((a, b) => CATS.findIndex(c => c[0] === a.cat) - CATS.findIndex(c => c[0] === b.cat));
    const sub = lineas.reduce((a, l) => a + l.sub, 0),
      imp = (sub * cfg.imprev) / 100,
      her = (sub * cfg.herr) / 100;
    const u = Math.min(Math.max(+cfg.util || 0, 0), 90) / 100;
    const total = (sub + imp + her) / (1 - u);
    const precio = Math.round(total / 10000) * 10000;
    const final = Math.round((precio * (1 - Math.min(Math.max(+cfg.descuento || 0, 0), 90) / 100)) / 10000) * 10000;
    return {
      lineas,
      faltan,
      sub,
      imp,
      her,
      u,
      total,
      precio,
      final,
      dias: { carpintero: carp, ayudante: ayu, sug },
      nPiezas,
      laminas: (q['mel-color'] || 0) + (q['mel-blanca'] || 0) + (q['mel-36'] || 0),
      led: q.led || 0,
    };
  }
  /* ─── presupuesto de la cotización: lista de espacios {id, partes, nMod, dias} ─── */
  function cotizacion(espacios, precios, cfg) {
    cfg = { ...CFG, ...(cfg || {}) };
    const porEsp = espacios.map((e, i) => ({
      id: e.id,
      r: espacio(e.partes, precios, cfg, { dias: e.dias, nMod: e.nMod, proyecto: i === 0 }),
    }));
    const s = f => porEsp.reduce((a, x) => a + f(x.r), 0);
    const faltan = [...new Set(porEsp.flatMap(x => x.r.faltan))];
    const final = s(r => r.final);
    return {
      porEsp,
      faltan,
      sub: s(r => r.sub),
      imp: s(r => r.imp),
      her: s(r => r.her),
      total: s(r => r.total),
      precio: s(r => r.precio),
      final,
      anticipo: Math.round((final * cfg.anticipo) / 100 / 1000) * 1000,
      cfg,
    };
  }
  /* mesón: lo hace un tercero; se ofrece en varias piedras y no entra en el total */
  const mesones = (metros, precios) =>
    metros > 0
      ? PARTIDAS.filter(p => p[2] === 'meson' && precios && precios[p[0]] > 0).map(p => ({
          nombre: p[1],
          metros,
          precio: precios[p[0]],
          total: Math.round(metros * precios[p[0]]),
        }))
      : [];
  const cop = n => '$' + Math.round(n || 0).toLocaleString('es-CO');
  window.CHPresu = { PARTIDAS, DEF, CATS, CFG, desdeExcel, cantidades, espacio, cotizacion, diasSugeridos, mesones, cop, norm };
})();
