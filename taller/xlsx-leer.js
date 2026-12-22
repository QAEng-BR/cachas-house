/* Lector de Excel (.xlsx) para Cachas Taller, sin librerías externas.
   Un .xlsx es un ZIP de archivos XML; se descomprime con DecompressionStream('deflate-raw') del navegador
   (Chrome/Android, Safari iOS 16.4+). Devuelve { hojas: [{ nombre, filas: [[valor, ...], ...] }] } con
   números como número y textos como texto (celdas vacías = null). */
(function () {
  const dec = new TextDecoder();
  async function inflar(datos) {
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([datos]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function unzip(buf) {
    const b = new Uint8Array(buf),
      v = new DataView(b.buffer, b.byteOffset, b.byteLength),
      out = {};
    let fin = b.length - 22;
    while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
    if (fin < 0) throw new Error('El archivo no es un Excel (.xlsx) válido.');
    let p = v.getUint32(fin + 16, true);
    const n = v.getUint16(fin + 10, true);
    for (let i = 0; i < n; i++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const metodo = v.getUint16(p + 10, true),
        tam = v.getUint32(p + 20, true);
      const ln = v.getUint16(p + 28, true),
        le = v.getUint16(p + 30, true),
        lc = v.getUint16(p + 32, true),
        off = v.getUint32(p + 42, true);
      const nombre = dec.decode(b.subarray(p + 46, p + 46 + ln));
      const ini = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
      const datos = b.subarray(ini, ini + tam);
      if (/\.xml$|\.rels$/.test(nombre)) out[nombre] = metodo === 8 ? await inflar(datos) : metodo === 0 ? datos : null;
      p += 46 + ln + le + lc;
    }
    return out;
  }
  const xml = bytes => new DOMParser().parseFromString(dec.decode(bytes), 'application/xml');
  const kids = (el, tag) => Array.from(el.getElementsByTagName(tag));
  const colNum = ref => {
    let n = 0;
    for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64;
    return n - 1;
  };
  async function leer(buf) {
    const z = await unzip(buf);
    if (!z['xl/workbook.xml']) throw new Error('El archivo no es un Excel (.xlsx) válido.');
    const comp = (z['xl/sharedStrings.xml'] ? kids(xml(z['xl/sharedStrings.xml']), 'si') : []).map(si =>
      kids(si, 't')
        .map(t => t.textContent)
        .join(''),
    );
    const rels = {};
    if (z['xl/_rels/workbook.xml.rels'])
      kids(xml(z['xl/_rels/workbook.xml.rels']), 'Relationship').forEach(r => {
        rels[r.getAttribute('Id')] = r.getAttribute('Target');
      });
    const hojas = [];
    for (const s of kids(xml(z['xl/workbook.xml']), 'sheet')) {
      const rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      let t = rels[rid] || '';
      t = t.replace(/^\/?xl\//, '').replace(/^\//, '');
      const ruta = 'xl/' + t,
        datos = z[ruta];
      if (!datos) continue;
      const filas = [];
      for (const row of kids(xml(datos), 'row')) {
        const r = parseInt(row.getAttribute('r'), 10) - 1,
          fila = [];
        for (const c of kids(row, 'c')) {
          const ref = c.getAttribute('r'),
            tipo = c.getAttribute('t'),
            vEl = c.getElementsByTagName('v')[0];
          let val = null;
          if (tipo === 's' && vEl) val = comp[parseInt(vEl.textContent, 10)] ?? null;
          else if (tipo === 'inlineStr')
            val = kids(c, 't')
              .map(x => x.textContent)
              .join('');
          else if (tipo === 'str' || tipo === 'e') val = vEl ? vEl.textContent : null;
          else if (tipo === 'b') val = vEl ? vEl.textContent === '1' : null;
          else if (vEl) {
            const num = Number(vEl.textContent);
            val = isNaN(num) ? vEl.textContent : num;
          }
          if (typeof val === 'string' && !val.trim()) val = null;
          fila[ref ? colNum(ref) : fila.length] = val;
        }
        filas[isNaN(r) ? filas.length : r] = Array.from(fila, x => (x === undefined ? null : x));
      }
      hojas.push({ nombre: s.getAttribute('name'), filas: Array.from(filas, f => f || []) });
    }
    return { hojas };
  }
  window.CHXlsxLeer = { leer };
})();
