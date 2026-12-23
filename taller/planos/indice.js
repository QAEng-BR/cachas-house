/* Planos de taller, módulo por módulo (Cachas Taller). Reemplazan las láminas que se acotaban en LayOut: de cada mueble sale una hoja con
   el frente por dentro, puertas y frentes, corte lateral, 3D, sus piezas con medida y cantos, y sus herrajes. Todo sale de la misma cotización.
   No llevan precios: los ve todo el equipo dentro del proyecto (taller/planos/{código} = { datos, at, por }).
   API: CHPlanos.datos(c) → objeto para guardar · lista(d) y hoja(d, i) → html · pdf(d) → Blob · escena(h) → 3D de un módulo
   Los dibujos se arman una sola vez como trazos en milímetros (y hacia arriba) y se pintan en SVG (pantalla) o en jsPDF. */
/* Botones de los planos y window.CHPlanos. */
import { estado } from './estado.js';
import { datos, todas } from './datos.js';
import { vUbica } from './ubicacion.js';
import { filasGola, pasosGola, vFila, vFrenteGola, vRebaje } from './gola.js';
import { cajonesDe, piezasDe, vArmado, vCajon } from './armado.js';
import { vFrente, vLado, vPared, vPuertas } from './dibujos.js';
import { encajar, escena, hoja, lista } from './hojas.js';
import { pdf } from './pdf.js';

/* toques en la lista, en una hoja o en «Descargar planos» (sirve igual en el proyecto y en la cotización) */
let app = null,
  ocupado = false;
document.addEventListener('click', async ev => {
  const b = ev.target.closest && ev.target.closest('[data-plano], [data-plano3d], [data-planospdf]');
  if (!b || b.disabled || !estado.act || !app) return;
  const d = estado.act;
  if (b.dataset.plano !== undefined) {
    app.abrir(hoja(d, +b.dataset.plano, Math.min(document.documentElement.clientWidth - 40, 460)));
    return;
  }
  if (b.dataset.plano3d !== undefined) {
    const m = todas(d)[+b.dataset.plano3d];
    window.CHPropuestas.visor3D({ titulo: `${m.c} · ${m.n}`, escena: escena(m), paredes: 1, archivo: `${d.cliente} - ${m.c} 3D` });
    return;
  }
  if (ocupado) return;
  ocupado = true;
  b.disabled = true;
  const est = t => {
    const x = document.querySelector('.pl-est');
    if (x) x.textContent = t;
  };
  try {
    const u = URL.createObjectURL(await pdf(d, est)),
      a = document.createElement('a');
    a.href = u;
    a.download =
      `Planos ${d.cliente}`
        .normalize('NFD')
        .replace(/[^\x20-\x7e]/g, '')
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .trim() + '.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
    est('Planos descargados.');
    app.toast('Planos descargados');
  } catch (e) {
    console.error('planos', e);
    est('No se pudieron generar. Intenta otra vez.');
    app.toast('No se pudieron generar los planos');
  }
  ocupado = false;
  b.disabled = false;
});
window.CHPlanos = {
  iniciar: o => {
    app = o;
  },
  datos,
  todas,
  lista,
  hoja,
  escena,
  pdf,
  _vistas: {
    filasGola,
    pasosGola,
    vFila,
    vFrenteGola,
    vRebaje,
    vUbica,
    vArmado,
    vCajon,
    cajonesDe,
    piezasDe,
    vFrente,
    vPuertas,
    vLado,
    vPared,
    encajar,
  },
};
