/* Versión nueva publicada y service worker. */
import { $ } from './nucleo.js';

/* ─── APP INSTALABLE Y ACTUALIZACIONES ───
   · sw.js guarda la app para abrirla sin señal y siempre busca la última versión.
   · version.json: al publicar un cambio, sube el número de "version". Quien tenga la app
     abierta ve el aviso "Hay una versión nueva · Actualizar"; quien la abra de nuevo ya la ve nueva. */
let versionCargada = null;
async function revisarVersion() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const v = (await r.json()).version;
    if (!versionCargada) {
      versionCargada = v;
      $('app-ver').textContent = CH.MARCA.app + ' · versión ' + v;
      return;
    }
    if (v && v !== versionCargada) $('update').hidden = false;
  } catch (e) {
    /* sin internet: se revisa en la próxima */
  }
}
$('update-btn').addEventListener('click', () => location.reload());
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(err => console.warn('service worker', err));
}
revisarVersion();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') revisarVersion();
});
setInterval(revisarVersion, 15 * 60 * 1000);
