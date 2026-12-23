/* ─── Cachas Taller · service worker ────────────────────────────────
   · Archivos de la app (esta carpeta): primero la red, así cada vez que se abre
     con internet carga la última versión publicada; sin internet usa la copia guardada.
   · SDK de Firebase y fuentes (URLs con versión fija): primero la copia guardada.
   · Los datos (Firebase Realtime Database / Auth) nunca pasan por aquí: siempre en vivo. */
const CACHE = 'cachas-taller-v17';
const SHELL = ['./', './index.html', './cotizar.css', './manifest.webmanifest', './version.json', '../images/logo/logo-light.png'];
SHELL.push(...['icon-180.png', 'icon-192.png', 'icon-512.png', 'colores.jpg'].map(f => './img/' + f));
SHELL.push(...['three.min.js', 'jspdf.umd.min.js', 'poppins.js'].map(f => './vendor/' + f));
/* código: carpeta → archivos (tests/21-codigo revisa que no falte ninguno) */
const CODIGO = {
  '.':
    'catalogo-madecentro compartir config cortes cotas cotizacion-pdf inicio materiales operacion presets ' +
    'presupuesto recordatorios xlsx-leer xlsx',
  app:
    'avance avisos catalogo comentarios costo-proyecto costos csv descargas detalle estado exportar ' +
    'formato gastos historial indice inventario inventario-ids inventario-mover materiales ' +
    'materiales-lista navegacion nucleo otros planos-proyecto proyecto-editar proyectos sesion sobrantes ' +
    'tabla tablas-guardar tablas-varias version',
  biblioteca: 'closet cocina cocina-reparto indice piezas reglas sueltos tv',
  cotizar:
    'asistente base cambios choques clics clics-mueble closet cocina colores cotizacion datos despiece ' +
    'distancias edicion espacio estado eventos frente geometria indice lienzo lista mover nube pantalla ' +
    'planta publico rutas sueltos tarjetas tv',
  planos: 'armado base datos dibujos estado gola hojas indice pdf ubicacion',
  propuestas:
    'base calculo costos-md escena estado eventos indice pdf pdf-cotizacion pdf-espacio precios precios-base presupuesto variantes visor vista vista-precios',
  tres: 'cargar construir cotas estado extras indice materiales modulos visor',
};
for (const [carpeta, lista] of Object.entries(CODIGO))
  SHELL.push(...lista.split(' ').map(f => (carpeta === '.' ? './' : './' + carpeta + '/') + f + '.js'));
SHELL.push(
  ...[
    'c-lineal',
    'c-torre',
    'c-l',
    'c-l-luz',
    'c-u',
    'c-isla',
    'k-pareja',
    'k-corredizas',
    'k-ventana',
    'k-walk-l',
    'k-walk-u',
    't-flotante',
    't-torres',
    't-listones',
    't-piso',
  ].map(i => './img/presets/' + i + '.jpg'),
); // fotos de los diseños listos
const STATIC_HOSTS = ['www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const SDK = ['app', 'database', 'auth'].map(x => 'https://www.gstatic.com/firebasejs/9.22.0/firebase-' + x + '-compat.js');

self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c =>
        Promise.allSettled([
          ...SHELL.map(u => c.add(new Request(u, { cache: 'reload' }))),
          ...SDK.map(u => fetch(u, { mode: 'no-cors' }).then(res => c.put(u, res))),
        ]),
      )
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const enApp =
    url.origin === self.location.origin &&
    (url.pathname.startsWith(new URL('./', self.location).pathname) || url.pathname.endsWith('/images/logo/logo-light.png'));
  if (enApp) {
    if (url.pathname.endsWith('/version.json')) return; // siempre de la red
    e.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))),
    );
    return;
  }
  if (STATIC_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(
        r =>
          r ||
          fetch(req).then(res => {
            if (res.ok || res.type === 'opaque') {
              const copy = res.clone();
              caches.open(CACHE).then(c => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});

/* tocar un aviso de comentario abre la app en ese proyecto */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const w = list.find(c => c.url.startsWith(self.registration.scope));
      if (w) {
        w.navigate(url).catch(() => {});
        return w.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
