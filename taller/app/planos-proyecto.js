/* Planos de taller dentro del proyecto. */
import { estado } from './estado.js';
import { $, toast } from './nucleo.js';
import { plural } from './formato.js';
import { escuchar } from './descargas.js';
import { openSheet } from './navegacion.js';

/* planos por módulo (taller/planos/{código}): se leen al abrir el proyecto; los manda la cotización (operacion.js) */

export function renderPlanos() {
  const code = estado.current;
  if (estado.planos.code !== code) {
    if (estado.planos.soltar) estado.planos.soltar();
    estado.planos = { code, d: null };
    $('d-planos').innerHTML = '';
    $('d-planos-h').classList.add('hidden');
    estado.planos.soltar = escuchar('taller/planos/' + code, v => {
      if (estado.planos.code !== code) return;
      let d = null;
      try {
        d = v ? JSON.parse(v.datos) : null;
      } catch (e) {
        console.warn('planos', e.message);
      }
      estado.planos.d = d;
      $('d-planos-h').classList.toggle('hidden', !d);
      $('d-planos-hint').textContent = d
        ? plural(
            CHPlanos.todas(d).reduce((a, h) => a + h.cs.length, 0),
            'módulo',
            'módulos',
          )
        : '';
      $('d-planos').innerHTML = d
        ? `<details class="pl-det"><summary>Ver los módulos</summary>${CHPlanos.lista(d)}</details><button` +
          ` class="btn btn-ghost btn-sm" type="button" data-planospdf>Descargar planos (PDF)</button><p` +
          ` class="muted pl-est" role="status"></p>`
        : '';
    });
  } else if (estado.planos.d) CHPlanos.lista(estado.planos.d); // vuelve a ser la lista activa
}
CHPlanos.iniciar({
  toast,
  abrir: html => {
    $('pl-cuerpo').innerHTML = html;
    if (!$('s-plano').classList.contains('open')) openSheet('s-plano');
    $('s-plano').scrollTop = 0;
  },
});
