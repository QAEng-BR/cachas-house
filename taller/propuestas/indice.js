/* Propuestas de una cotización (Cachas Taller): 3 variantes 2D por espacio, vista 3D, presupuesto y PDF.
   Usa cotizar/publico.js, los precios y el cálculo de presupuesto.js, el visor de tres/ y cotizacion-pdf.js.
   Rutas: #q-{id}/propuestas (variantes, 3D, presupuesto) y #cotizar-precios (lista de precios del taller).
   En la cotización se guarda: espacio.var ('A' | 'B' | 'C') y presu = { util, imprev, herr, descuento, acarreo,
   dias: {idEspacio: {carpintero, ayudante}}, textos: {idEspacio: {desc, vinetas, nota}} }.
   Los precios de proveedor están en precios-base.js (público, sale de costos.md); los que cargue el jefe, la mano de obra y los costos fijos viven
   solo en Firebase (taller-precios, solo jefes), con copia en el equipo para trabajar sin internet. */
/* Une las propuestas y publica window.CHPropuestas. */
import { emp, iniciar } from './precios.js';
import { ui } from './base.js';
import { elegida, luzDe, partesDe, variantes } from './variantes.js';
import { calcular, hayPrecios, textoAuto } from './calculo.js';
import { escena } from './escena.js';
import { mini, vista } from './vista.js';
import { vPresu } from './presupuesto.js';
import { vistaPrecios } from './vista-precios.js';
import { abrir3D, visor, visor3D } from './visor.js';
import './eventos.js';
import { hacerPdf } from './pdf.js';

window.CHPropuestas = {
  iniciar,
  vista,
  vPresu,
  visor3D,
  empresa: emp,
  hacerPdf,
  hayPrecios,
  trabajando: () => ui.trabajando,
  vistaPrecios,
  abrir3D,
  variantes,
  partesDe,
  calcular,
  escena,
  elegida,
  luzDe,
  textoAuto,
  mini,
  visor: () => visor && visor.ctl,
};
