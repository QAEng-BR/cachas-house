/* Aviso por WhatsApp al cliente cuando cambia la etapa. */
import { estado } from './estado.js';
import { $, STAGES, esc, isJefe } from './nucleo.js';
import { waDigits } from './formato.js';
import { openProj } from './proyecto-editar.js';

/* ─── AVISO AL CLIENTE POR WHATSAPP (solo si el jefe quiere) ───
   Después de cambiar la etapa aparece una tarjeta: "Avisar por WhatsApp" abre WhatsApp con el mensaje
   listo para el cliente (el jefe lo envía); "No avisar" la cierra. El WhatsApp del cliente vive en
   cachas-private/{code}/phone (lo ven solo jefes y admins). */

export function ofrecerAvisoCliente(code, status) {
  estado.avisoEtapa = { code, status };
  if (estado.current === code) renderAvisoCliente();
}
function mensajeEtapa(code, status) {
  const p = estado.projects[code] || {},
    nombre = String(p.client || '')
      .trim()
      .split(' ')[0];
  return (
    (nombre ? 'Hola ' + nombre + ' 👋' : 'Hola 👋') +
    '\n\nActualización de tu proyecto *' +
    (p.project || code) +
    '*\n\n*Etapa actual:* ' +
    STAGES[status] +
    (status >= STAGES.length - 1 ? '\n\n¡Tu proyecto está entregado! Gracias por confiar en ' + CH.MARCA.nombre + '.' : '') +
    (CH.taller ? '' : '\n\nSigue tu proyecto aquí (código ' + code + '):\n' + CH.SITE_URL + '/seguimiento.html?code=' + code) +
    '\n\n_' +
    [CH.MARCA.nombre, CH.MARCA.oficio].filter(Boolean).join(' - ') +
    '_'
  );
}
export function renderAvisoCliente() {
  const el = $('d-aviso-cliente');
  if (!estado.avisoEtapa || estado.avisoEtapa.code !== estado.current || !isJefe()) {
    el.innerHTML = '';
    return;
  }
  const { code, status } = estado.avisoEtapa,
    p = estado.projects[code] || {},
    phone = waDigits((estado.privados[code] || {}).phone);
  const quienCli = p.client ? esc(p.client) : 'el cliente';
  el.innerHTML = phone
    ? `<div class="aviso-cli"><p>Etapa cambiada a <b>${esc(STAGES[status])}</b>. ` +
      `¿Quieres avisarle a ${quienCli} por WhatsApp?</p> <div class="row-btns"><button class="btn btn-ghost"` +
      ` type="button" id="aviso-no">No avisar</button> <a class="btn btn-wa" id="aviso-si" target="_blank"` +
      ` rel="noopener" href="https://wa.me/${phone}?text=${encodeURIComponent(mensajeEtapa(code, status))}">` +
      `Avisar por WhatsApp</a></div></div>`
    : `<div class="aviso-cli"><p>Etapa cambiada a <b>${esc(STAGES[status])}</b>. ` +
      `Para avisarle a ${quienCli} por WhatsApp, agrega su número en <b>Editar proyecto</b>.</p> <div class="row-btns">` +
      `<button class="btn btn-ghost" type="button" id="aviso-no">Ahora no</button> <button class="btn" type="button"` +
      ` id="aviso-editar">Agregar WhatsApp</button></div></div>`;
}
$('d-aviso-cliente').addEventListener('click', e => {
  if (e.target.closest('#aviso-no') || e.target.closest('#aviso-si')) {
    setTimeout(
      () => {
        estado.avisoEtapa = null;
        renderAvisoCliente();
      },
      e.target.closest('#aviso-si') ? 600 : 0,
    );
  } else if (e.target.closest('#aviso-editar')) openProj(estado.current);
});
