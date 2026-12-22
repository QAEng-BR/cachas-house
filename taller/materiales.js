/* Lista de materiales de un proyecto a partir del Excel que se envía a la empresa de corte.
   Formato (hoja "cortes"): COLOR | CANTIDAD | LARGO o ALTO | ANCHO | DESCRIPCION | BETA | 4 cantos | SERVICIOS ESPECIALES.
     · El color va solo en la primera fila de cada grupo; las de abajo lo heredan.
     · El grosor viene dentro del color: "POSITANO 15MM", "FRESNO DE 36", "Cartagena de 15 mm". La marca a veces: "CAPRI - PELÍKANO".
     · Los fondos van aparte: "FONDO 6 MM CAPRI", "FONOD POSITANO 6", "Positano de 6mm".
   Hoja "Herrajeria": nombre | medida o referencia | cantidad (a veces con unidad: "10mts").
   Las piezas iguales (mismo color, grosor y medida) se agrupan en una sola línea para revisarlas fácil al recibirlas. */
(function () {
  const norm = s =>
    String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const titulo = s =>
    String(s)
      .toLowerCase()
      .replace(/(^|\s)\S/g, x => x.toUpperCase());
  const MARCAS = ['pelikano', 'kronospan', 'primadera'];
  const num = v =>
    typeof v === 'number' && isFinite(v)
      ? v
      : typeof v === 'string' && /^\s*\d+([.,]\d+)?\s*$/.test(v)
        ? parseFloat(v.replace(',', '.'))
        : null;

  /* "CAPRI - PELÍKANO" → { color: 'Capri', marca: 'Pelikano' } · "FRESNO DE 36" → { color: 'Fresno Europeo', grosor: 36 } */
  function leerColor(texto, catalogo) {
    let t = norm(texto),
      marca = '',
      grosor = null,
      fondo = false;
    for (const m of MARCAS)
      if (new RegExp('\\b' + m + '\\b').test(t)) {
        marca = titulo(m);
        t = t.replace(new RegExp('\\b' + m + '\\b'), ' ');
      }
    if (/\bfon(do|od)s?\b/.test(t)) {
      fondo = true;
      t = t.replace(/\bfon(do|od)s?\b/g, ' ');
    }
    const g =
      /(\d+(?:[.,]\d+)?)\s*(?:mm|m\.m\.?)\b/.exec(t) ||
      /\bde\s+(\d+(?:[.,]\d+)?)\b/.exec(t) ||
      /(?:^|\s)(\d{1,2}(?:[.,]\d)?)\s*$/.exec(t) ||
      /(?:^|\s)(\d{1,2})(?:\s|$)/.exec(t);
    if (g) {
      grosor = parseFloat(g[1].replace(',', '.'));
      t = t.replace(g[0], ' ');
    }
    t = t
      .replace(/[-–—,()]/g, ' ')
      .replace(/\b(de|mm)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    let color = t ? titulo(t) : '';
    if (t && catalogo && catalogo.length) {
      // el nombre del catálogo: "fresno" → "Fresno Europeo"
      const exacto = catalogo.find(c => norm(c.color) === t),
        empieza = catalogo.find(c => norm(c.color).startsWith(t + ' ') || norm(c.color).startsWith(t));
      const c = exacto || empieza;
      if (c) {
        color = c.color;
        if (!marca && c.marca) marca = c.marca;
      }
    }
    return { color, marca, grosor, fondo };
  }

  const fila = r => (r || []).map(v => (typeof v === 'string' ? v.trim() : v));
  const esCabecera = (r, ...palabras) => {
    const t = r.map(norm);
    return palabras.every(p => t.some(x => x === p || x.startsWith(p)));
  };

  function interpretar(hojas, catalogo) {
    const piezas = {},
      herrajes = {},
      avisos = [];
    let filasPiezas = 0,
      filasHerrajes = 0;
    for (const h of hojas) {
      const filas = h.filas.map(fila);
      const iCab = filas.findIndex(r => esCabecera(r, 'color', 'cantidad'));
      if (iCab >= 0) {
        // ── hoja de cortes ──
        const cab = filas[iCab].map(norm);
        const col = n => cab.findIndex(x => x === n || x.startsWith(n));
        const cColor = col('color'),
          cCant = col('cantidad'),
          cDesc = col('descripcion'),
          cBeta = col('beta'),
          cServ = col('servicio');
        const cLargo = cab.findIndex((x, i) => i > cCant && (x.startsWith('largo') || x.startsWith('alto')));
        const cAncho = cab.findIndex((x, i) => i > cLargo && x.startsWith('ancho'));
        const cCantos = cBeta >= 0 ? [1, 2, 3, 4].map(k => cBeta + k) : [];
        let actual = null;
        for (let i = iCab + 1; i < filas.length; i++) {
          const r = filas[i];
          if (!r.some(v => v !== null && v !== '')) continue;
          if (esCabecera(r, 'color', 'cantidad')) continue;
          if (r[cColor] !== null && r[cColor] !== undefined && String(r[cColor]).trim()) actual = leerColor(r[cColor], catalogo);
          const largo = num(r[cLargo]),
            ancho = num(r[cAncho]);
          if (!largo || !ancho) {
            if (r.some((v, k) => k !== cColor && v !== null)) avisos.push(`Fila ${i + 1} de "${h.nombre}": sin medida, no se tomó.`);
            continue;
          }
          if (!actual || (!actual.color && !actual.fondo)) {
            avisos.push(`Fila ${i + 1} de "${h.nombre}": sin color, no se tomó.`);
            continue;
          }
          let cant = num(r[cCant]),
            sinCant = false;
          if (!cant) {
            cant = 1;
            sinCant = true;
          }
          const desc = cDesc >= 0 && r[cDesc] ? String(r[cDesc]).trim() : '';
          const cantos = cCantos.map(k => num(r[k]) || 0).join('·');
          const serv = cServ >= 0 && r[cServ] ? String(r[cServ]).trim() : '';
          const key = [actual.fondo ? 'fondo' : 'pieza', norm(actual.color), norm(actual.marca), actual.grosor || '', largo, ancho].join(
            '|',
          );
          const p = (piezas[key] = piezas[key] || {
            tipo: 'pieza',
            color: actual.color || '',
            marca: actual.marca || '',
            grosor: actual.grosor || null,
            fondo: actual.fondo,
            largo,
            ancho,
            cantidad: 0,
            descs: [],
            cantos: new Set(),
            servicios: [],
            sinCantidad: false,
          });
          p.cantidad += cant;
          p.sinCantidad = p.sinCantidad || sinCant;
          if (desc && !p.descs.includes(desc)) p.descs.push(desc);
          if (cantos !== '0·0·0·0' && cCantos.length) p.cantos.add(cantos);
          if (serv && !p.servicios.includes(serv)) p.servicios.push(serv);
          filasPiezas++;
          if (sinCant) avisos.push(`Fila ${i + 1}: "${desc || actual.color}" sin cantidad; se contó 1.`);
        }
        continue;
      }
      const iH = filas.findIndex(r => r.some(v => norm(v) === 'cantidad'));
      if (iH >= 0) {
        // ── hoja de herrajería ──
        const cab = filas[iH].map(norm);
        const cCant = cab.findIndex(x => x === 'cantidad'),
          cMed = cab.findIndex(x => x === 'medida' || x.startsWith('medida'));
        let cNom = cab.findIndex(x => x === 'nombre' || x === 'item' || x.startsWith('descrip'));
        for (let i = iH + 1; i < filas.length; i++) {
          const r = filas[i];
          let nombre = cNom >= 0 ? r[cNom] : null;
          if (!nombre) {
            const k = r.findIndex((v, j) => j !== cCant && j !== cMed && typeof v === 'string' && v.trim());
            nombre = k >= 0 ? r[k] : null;
          }
          if (!nombre || !String(nombre).trim()) continue;
          nombre = String(nombre).trim().replace(/\s+/g, ' ');
          const medida = cMed >= 0 && r[cMed] !== null && r[cMed] !== undefined ? String(r[cMed]).trim() : '';
          let cant = null,
            unidad = 'unidades',
            sinCant = false;
          const cv = r[cCant];
          if (typeof cv === 'number') cant = cv;
          else if (typeof cv === 'string') {
            const m = /(\d+(?:[.,]\d+)?)\s*([a-zA-Záéíóú.]*)/.exec(cv);
            if (m) {
              cant = parseFloat(m[1].replace(',', '.'));
              const u = norm(m[2]).replace(/\./g, '');
              if (/^(m|mt|mts|metro|metros)$/.test(u)) unidad = 'metros';
              else if (u) unidad = u;
            }
          }
          if (!cant) {
            cant = 1;
            sinCant = true;
            avisos.push(`Herrajería: "${nombre}" sin cantidad; se contó 1.`);
          }
          const key = norm(nombre) + '|' + norm(medida) + '|' + unidad;
          const x = (herrajes[key] = herrajes[key] || { tipo: 'herraje', nombre, medida, unidad, cantidad: 0, sinCantidad: false });
          x.cantidad += cant;
          x.sinCantidad = x.sinCantidad || sinCant;
          filasHerrajes++;
        }
      }
    }
    const lista = Object.values(piezas)
      .map(p => ({
        tipo: p.fondo ? 'fondo' : 'pieza',
        nombre: [p.fondo ? 'Fondo' : '', p.color || '', p.grosor ? String(p.grosor).replace('.', ',') + ' mm' : '']
          .filter(Boolean)
          .join(' '),
        color: p.color,
        marca: p.marca,
        grosor: p.grosor,
        largo: p.largo,
        ancho: p.ancho,
        cantidad: p.cantidad,
        unidad: 'piezas',
        detalle: p.descs.join(' · ').slice(0, 300),
        cantos: p.cantos.size === 1 ? [...p.cantos][0] : p.cantos.size ? 'varios' : '',
        servicio: p.servicios.join(' · ').slice(0, 300),
        sinCantidad: p.sinCantidad,
      }))
      .sort(
        (a, b) =>
          +(a.tipo === 'fondo') - +(b.tipo === 'fondo') ||
          norm(a.color).localeCompare(norm(b.color)) ||
          (a.grosor || 0) - (b.grosor || 0) ||
          b.largo - a.largo ||
          b.ancho - a.ancho,
      )
      .concat(
        Object.values(herrajes).map(
          h =>
            /** @type {any} */ ({
              tipo: 'herraje',
              nombre: h.nombre.slice(0, 120),
              medida: h.medida.slice(0, 40),
              cantidad: h.cantidad,
              unidad: h.unidad,
              sinCantidad: h.sinCantidad,
            }),
        ),
      );
    return { items: lista, filasPiezas, filasHerrajes, avisos };
  }
  const api = { interpretar, leerColor, norm };
  if (typeof window !== 'undefined') window.CHMateriales = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
