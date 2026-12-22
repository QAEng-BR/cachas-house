/* Generador mínimo de Excel (.xlsx) para Cachas Taller, sin librerías externas.
   Un .xlsx es un ZIP con archivos XML; aquí se arma sin compresión (método "store").
   Uso: const blob = CHXlsx.libro([{ nombre: 'Madera', filas: [['Color', 'Cantidad'], ['Blanco', 14]], anchos: [24, 10] }]);
   · La primera fila de cada hoja va en negrilla y queda fija al bajar.
   · Números → celdas numéricas; todo lo demás → texto (nunca fórmulas). */
(function () {
  const enc = new TextEncoder();
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  const crc32 = b => {
    let c = 0xffffffff;
    for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  function zip(archivos) {
    // [{ nombre, datos: Uint8Array }]
    const partes = [],
      central = [];
    let off = 0;
    for (const f of archivos) {
      const nom = enc.encode(f.nombre),
        d = f.datos,
        crc = crc32(d);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true);
      h.setUint16(4, 20, true);
      h.setUint16(6, 0x0800, true);
      h.setUint16(8, 0, true);
      h.setUint16(10, 0, true);
      h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true);
      h.setUint32(18, d.length, true);
      h.setUint32(22, d.length, true);
      h.setUint16(26, nom.length, true);
      h.setUint16(28, 0, true);
      partes.push(new Uint8Array(h.buffer), nom, d);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true);
      c.setUint16(4, 20, true);
      c.setUint16(6, 20, true);
      c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true);
      c.setUint16(12, 0, true);
      c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true);
      c.setUint32(20, d.length, true);
      c.setUint32(24, d.length, true);
      c.setUint16(28, nom.length, true);
      c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), nom);
      off += 30 + nom.length + d.length;
    }
    const tam = central.reduce((s, p) => s + p.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(8, archivos.length, true);
    e.setUint16(10, archivos.length, true);
    e.setUint32(12, tam, true);
    e.setUint32(16, off, true);
    return new Blob([...partes, ...central, new Uint8Array(e.buffer)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }
  const esc = s =>
    String(s)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const col = n => {
    let s = '';
    n++;
    while (n) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  };
  function hoja(filas, anchos) {
    const cols = (anchos || []).length
      ? '<cols>' + anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>'
      : '';
    const rows = filas
      .map(
        (f, r) =>
          `<row r="${r + 1}">` +
          f
            .map((v, c) => {
              if (v === null || v === undefined || v === '') return '';
              const ref = col(c) + (r + 1),
                s = r === 0 ? ' s="1"' : '';
              return typeof v === 'number' && isFinite(v)
                ? `<c r="${ref}"${s}><v>${v}</v></c>`
                : `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
            })
            .join('') +
          '</row>',
      )
      .join('');
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet ' +
      'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      ('<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" ' +
        'state="frozen"/></sheetView></sheetViews>') +
      cols +
      `<sheetData>${rows}</sheetData></worksheet>`
    );
  }
  /* nombre de hoja válido en Excel: máx. 31 caracteres, sin : \ / ? * [ ] y sin repetir */
  function nombresHoja(lista) {
    const usados = new Set();
    return lista.map(n => {
      let b =
          String(n || 'Hoja')
            .replace(/[:\\/?*[\]]/g, ' ')
            .trim()
            .slice(0, 31) || 'Hoja',
        x = b,
        i = 2;
      while (usados.has(x.toLowerCase())) {
        const suf = ' ' + i++;
        x = b.slice(0, 31 - suf.length) + suf;
      }
      usados.add(x.toLowerCase());
      return x;
    });
  }
  function libro(hojas) {
    const nombres = nombresHoja(hojas.map(h => h.nombre));
    const x = (nombre, texto) => ({ nombre, datos: enc.encode(texto) });
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const archivos = [
      x(
        '[Content_Types].xml',
        head +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          ('<Default Extension="rels" ' +
            'ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ' +
            'ContentType="application/xml"/>') +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          hojas
            .map(
              (_, i) =>
                `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
            )
            .join('') +
          '</Types>',
      ),
      x(
        '_rels/.rels',
        head +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          ('<Relationship Id="rId1" ' +
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" ' +
            'Target="xl/workbook.xml"/></Relationships>'),
      ),
      x(
        'xl/workbook.xml',
        head +
          ('<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>') +
          nombres.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
          '</sheets></workbook>',
      ),
      x(
        'xl/_rels/workbook.xml.rels',
        head +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          hojas
            .map(
              (_, i) =>
                `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
            )
            .join('') +
          (`<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
            `</Relationships>`),
      ),
      x(
        'xl/styles.xml',
        head +
          '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
          '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
          '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
          '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
          ('<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" ' +
            'fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>') +
          '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
      ),
      ...hojas.map((h, i) => x(`xl/worksheets/sheet${i + 1}.xml`, hoja(h.filas, h.anchos))),
    ];
    return zip(archivos);
  }
  window.CHXlsx = { libro, nombresHoja };
})();
