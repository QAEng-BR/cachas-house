/* Servidor local para las pruebas: sirve la raíz del repo y, en las páginas que usan Firebase,
   reemplaza el SDK real por el Firebase simulado (support/mock-firebase.js). Nada toca la base real. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ = path.resolve(AQUI, '..', '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };

export function iniciarServidor() {
  const srv = http.createServer((req, res) => {
    let ruta = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    if (ruta === '/__test__/mock-firebase.js') {
      res.setHeader('content-type', TIPOS['.js']);
      // las reglas reales del repo (firebase/database.rules.json) van dentro del simulador: las escrituras se validan como en Firebase
      const reglas = fs.readFileSync(path.join(RAIZ, 'firebase', 'database.rules.json'), 'utf8');
      return res.end('window.__CH_RULES__ = ' + reglas + ';\n' + fs.readFileSync(path.join(AQUI, 'reglas.js'), 'utf8') + '\n' + fs.readFileSync(path.join(AQUI, 'mock-firebase.js'), 'utf8'));
    }
    if (ruta.endsWith('/')) ruta += 'index.html';
    const archivo = path.join(RAIZ, ruta);
    if (!archivo.startsWith(RAIZ) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { res.statusCode = 404; return res.end('no existe'); }
    const ext = path.extname(archivo).toLowerCase();
    res.setHeader('content-type', TIPOS[ext] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-store');
    if (ext === '.html') {
      let html = fs.readFileSync(archivo, 'utf8');
      if (/www\.gstatic\.com\/firebasejs/.test(html)) {
        html = html.replace(/<script src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+"><\/script>\s*/g, '');
        html = html.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'");   // el simulador evalúa las reglas con new Function; lo demás de la política queda igual
        html = html.replace(/<head>/i, '<head>\n<script src="/__test__/mock-firebase.js"></script>');
      }
      return res.end(html);
    }
    res.end(fs.readFileSync(archivo));
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({ url: 'http://localhost:' + srv.address().port, cerrar: () => new Promise(r => srv.close(r)) })));
}
