/* Lee un .xlsx (sin compresión, como los que arma taller/xlsx.js) para revisar su contenido en las pruebas.
   Devuelve { hojas: ['Madera', ...], filas: { Madera: [[...], ...] }, archivos: { ruta: texto } }. */
export function leerXlsx(buf) {
  const b = Buffer.from(buf), archivos = {};
  let fin = b.length - 22;
  while (fin >= 0 && b.readUInt32LE(fin) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error('no es un zip');
  let p = b.readUInt32LE(fin + 16);
  const n = b.readUInt16LE(fin + 10);
  for (let i = 0; i < n; i++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('directorio central roto');
    const metodo = b.readUInt16LE(p + 10), tam = b.readUInt32LE(p + 20), largoNom = b.readUInt16LE(p + 28), extra = b.readUInt16LE(p + 30), com = b.readUInt16LE(p + 32), off = b.readUInt32LE(p + 42);
    const nombre = b.toString('utf8', p + 46, p + 46 + largoNom);
    if (metodo !== 0) throw new Error('compresión no esperada');
    const ini = off + 30 + b.readUInt16LE(off + 26) + b.readUInt16LE(off + 28);
    archivos[nombre] = b.toString('utf8', ini, ini + tam);
    p += 46 + largoNom + extra + com;
  }
  const des = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const hojas = [...archivos['xl/workbook.xml'].matchAll(/<sheet name="([^"]*)"/g)].map(m => des(m[1]));
  const filas = {};
  hojas.forEach((h, i) => {
    const xml = archivos[`xl/worksheets/sheet${i + 1}.xml`];
    filas[h] = [...xml.matchAll(/<row r="\d+">(.*?)<\/row>/g)].map(r => {
      const out = [];
      for (const c of r[1].matchAll(/<c r="([A-Z]+)\d+"[^>]*?(?: t="inlineStr")?>(?:<is><t[^>]*>(.*?)<\/t><\/is>|<v>(.*?)<\/v>)<\/c>/g)) {
        const col = [...c[1]].reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        while (out.length < col) out.push('');
        out[col] = c[2] !== undefined ? des(c[2]) : Number(c[3]);
      }
      return out;
    });
  });
  return { hojas, filas, archivos };
}
