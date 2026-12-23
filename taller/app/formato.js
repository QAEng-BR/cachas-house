/* Textos, fechas, dinero, etapas y días hábiles. */
import { estado } from './estado.js';
import { STAGES } from './nucleo.js';

/* ─── utilidades ─── */
export const norm = s =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
/* un formato para todos: crearlo en cada fila es lo que más demora con listas largas */
const DM = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' }),
  HM = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' }),
  NUM = new Intl.NumberFormat('es-CO');
export const fecha = d => (d ? DM.format(new Date(d + 'T12:00:00')) : '');
export const dia = ts => DM.format(new Date(ts));
export const hora = ts => HM.format(new Date(ts));
export const cuando = ts => dia(ts) + ' · ' + hora(ts);
export const stageOf = p => Math.max(0, Math.min(STAGES.length - 1, parseInt(p && p.status, 10) || 0));
export const projName = code => (estado.projects[code] && estado.projects[code].project) || code;
/* El taller solo muestra los proyectos creados en la app (los que tienen taller/avance).
   Los proyectos viejos de cachas-projects siguen existiendo para el seguimiento del cliente. */
export const delTaller = () => Object.entries(estado.projects).filter(([c]) => estado.avance[c]);
export const pesos = n => (n < 0 ? '−' : '') + '$' + NUM.format(Math.round(Math.abs(n || 0)));
export const soloNum = s => parseInt(String(s || '').replace(/[^0-9]/g, ''), 10) || 0;
export const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
export const hoyISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
/* días hábiles (lunes a sábado) entre dos fechas, contando el día de inicio */
function habiles(a, b) {
  const d = new Date(a),
    end = new Date(b);
  d.setHours(12, 0, 0, 0);
  end.setHours(12, 0, 0, 0);
  if (d > end) return 1;
  const total = Math.round((end.getTime() - d.getTime()) / 864e5) + 1, // Colombia no cambia de hora; el redondeo cubre los que sí
    domingos = Math.floor((total + ((d.getDay() + 6) % 7)) / 7);
  return Math.max(1, total - domingos);
}
/* tiempos de un proyecto: estimado de Nico, estimado del equipo y tiempo real */
/** @param {string} code @returns {Tiempos} */
export function tiempos(code) {
  const a = estado.avance[code] || {};
  const base = { nico: a.diasNico || 0, equipo: a.diasEquipo || 0 };
  if (!a.inicio) return { ...base, st: 'espera' };
  const real = habiles(a.inicio, a.fin || Date.now());
  const ref = base.equipo || base.nico;
  return { ...base, st: a.fin ? 'hecho' : 'armando', real, late: !!(ref && real > ref), inicio: a.inicio, fin: a.fin };
}
/* comparación con un estimado: en curso dice cuánto queda; terminado dice si sobró o faltó */
export const difTxt = (real, est, terminado) =>
  !est
    ? ''
    : terminado
      ? real === est
        ? 'justo'
        : real > est
          ? '+' + plural(real - est, 'día', 'días')
          : plural(est - real, 'día', 'días') + ' antes'
      : real < est
        ? 'quedan ' + (est - real)
        : real === est
          ? 'último día'
          : 'se pasó ' + plural(real - est, 'día', 'días');
export const waDigits = s => String(s || '').replace(/[^0-9]/g, '');
/* hoja de costos de un proyecto */
export const fmtInput = el => {
  const n = soloNum(el.value);
  el.value = n ? pesos(n) : '';
};
