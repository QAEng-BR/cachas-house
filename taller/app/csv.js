/* Descargar los datos de un proyecto y entregar archivos. */
import { estado } from './estado.js';
import { $, CATS, REPARTO, STAGES, db, fail, isJefe, toast } from './nucleo.js';
import { hoyISO, norm, stageOf, tiempos } from './formato.js';
import { seguidos } from './descargas.js';
import { terminadosDe } from './avance.js';
import { resueltoDe } from './comentarios.js';
import { cuentas } from './costos.js';

/* ─── CSV DE UN PROYECTO (jefes) ───
   Separado por punto y coma y con BOM, para que Excel en español lo abra con tildes y columnas.
   En el celular se comparte (guardar en Archivos, WhatsApp…); en el computador se descarga. */
export const fechaCSV = ts => (ts ? new Date(ts).toLocaleDateString('es-CO', { year: 'numeric', month: '2-digit', day: '2-digit' }) : '');
const celda = v => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return String(Math.round(v * 100) / 100).replace('.', ',');
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita fórmulas al abrir en Excel
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const filaCSV = arr => arr.map(celda).join(';');
async function exportarCSV(code) {
  if (!isJefe() || !code) return;
  if (!seguidos[code]) {
    // entregado hace tiempo: sus comentarios y módulos se piden ahora
    const [cm, te, ok] = await Promise.all(
      ['comentarios/' + code, 'modulos/term_' + code, 'modulos/ok_' + code].map(r => db.ref('taller/' + r).get()),
    );
    estado.comentarios[code] = cm.val() || {};
    estado.marcas['term_' + code] = te.val() || {};
    estado.marcas['ok_' + code] = ok.val() || {};
  }
  const p = estado.projects[code] || {},
    a = estado.avance[code] || {},
    k = cuentas(code),
    c = estado.costos[code] || {},
    t = tiempos(code);
  let movsProyecto = [];
  try {
    const todos = (await db.ref('taller/movimientos').get()).val() || {};
    movsProyecto = Object.values(todos)
      .filter(m => m.proyecto === code)
      .sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0));
  } catch (e) {
    movsProyecto = Object.values(estado.movs).filter(m => m.proyecto === code);
  }
  const L = [];
  L.push(filaCSV([CH.MARCA.nombre.toUpperCase() + ' · RESUMEN DEL PROYECTO']));
  L.push(filaCSV(['Proyecto', p.project || code]));
  L.push(filaCSV(['Código', code]));
  if (p.client) L.push(filaCSV(['Cliente', p.client]));
  L.push(filaCSV(['Etapa', STAGES[stageOf(p)]]));
  L.push(filaCSV(['Descargado', new Date().toLocaleString('es-CO')]));
  L.push('');
  L.push(filaCSV(['MÓDULOS Y TIEMPOS']));
  L.push(filaCSV(['Módulos hechos', a.hechos || 0]));
  L.push(filaCSV(['Módulos totales', a.total || 0]));
  L.push(filaCSV(['Días estimados por Nico', a.diasNico || '']));
  L.push(filaCSV(['Días estimados por el equipo', a.diasEquipo || '']));
  L.push(filaCSV(['Inicio del armado', fechaCSV(a.inicio)]));
  L.push(filaCSV(['Fin del armado', fechaCSV(a.fin)]));
  L.push(filaCSV([a.fin ? 'Días reales de armado' : 'Días de armado hasta hoy', t.real || '']));
  L.push('');
  L.push(filaCSV(['DINERO', 'Valor']));
  L.push(filaCSV(['Valor del proyecto', k.valor]));
  L.push(filaCSV(['Recaudado', k.recaudado]));
  L.push(filaCSV(['Pendiente por cobrar', k.pendiente]));
  L.push(filaCSV(['Gastado total', k.gastado]));
  L.push(filaCSV(['Gastado en materiales y gastos', k.mat]));
  L.push(filaCSV(['Gastado en mano de obra', k.mano]));
  L.push(filaCSV(['Ganancia real (valor − gastos)', k.ganReal]));
  L.push(filaCSV(['Caja (recaudado − gastado)', k.caja]));
  L.push('');
  L.push(filaCSV(['REPARTO', 'Esperado', 'Cobrado al cliente', 'Gastado']));
  L.push(filaCSV(['Anticipo · materiales (' + REPARTO.materiales * 100 + '%)', k.cobros.antEsp, k.cobros.cobMat, k.mat]));
  L.push(filaCSV(['Mano de obra (' + REPARTO.mano * 100 + '%)', k.cobros.manoEsp, k.cobros.cobMano, k.mano]));
  L.push(filaCSV(['Ganancia (' + REPARTO.ganancia * 100 + '%)', k.cobros.ganEsp, k.cobros.cobGan, '']));
  L.push('');
  L.push(filaCSV(['MÓDULOS TERMINADOS']));
  L.push(filaCSV(['Módulo', 'Quién lo terminó', 'Fecha', 'Registró']));
  terminadosDe(code)
    .filter(t => (t.n || 0) <= (a.hechos || 0))
    .sort((x, y) => (x.n || 0) - (y.n || 0))
    .forEach(t => L.push(filaCSV([t.n, t.nombres || '', fechaCSV(t.fecha), t.por || ''])));
  L.push('');
  L.push(filaCSV(['ABONOS DEL CLIENTE']));
  L.push(filaCSV(['Fecha', 'Monto', 'Nota', 'Registró']));
  Object.values(c.abonos || {})
    .sort((x, y) => (x.fecha || 0) - (y.fecha || 0))
    .forEach(x => L.push(filaCSV([fechaCSV(x.fecha), x.monto, x.nota || '', x.autor || ''])));
  L.push('');
  L.push(filaCSV(['GASTOS']));
  L.push(filaCSV(['Fecha', 'Tipo', 'Monto', 'Detalle', 'Registró']));
  Object.values(c.gastos || {})
    .sort((x, y) => (x.fecha || 0) - (y.fecha || 0))
    .forEach(x => L.push(filaCSV([fechaCSV(x.fecha), CATS[x.cat] || x.cat, x.monto, x.nota || '', x.autor || ''])));
  L.push('');
  L.push(filaCSV(['MATERIAL DEL INVENTARIO USADO']));
  L.push(filaCSV(['Fecha', 'Elemento', 'Cantidad', 'Registró', 'Nota']));
  movsProyecto.forEach(m =>
    L.push(filaCSV([fechaCSV(m.createdAt), m.desc || '', Math.abs(m.delta || 0), m.authorName || '', m.nota || ''])),
  );
  L.push('');
  L.push(filaCSV(['COMENTARIOS']));
  L.push(filaCSV(['Fecha', 'Autor', 'Comentario', 'Estado']));
  Object.entries(estado.comentarios[code] || {})
    .sort(([, x], [, y]) => (x.createdAt || 0) - (y.createdAt || 0))
    .forEach(([id, x]) => {
      const ok = resueltoDe(code, id);
      L.push(
        filaCSV([
          fechaCSV(x.createdAt),
          x.authorName || '',
          x.text || '',
          ok ? 'Solucionado por ' + ok.por + ' el ' + fechaCSV(ok.at) : 'Pendiente',
        ]),
      );
    });

  const slug = norm(p.project || 'proyecto')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const nombreArchivo = 'cachas-taller_' + code + '_' + slug + '_' + hoyISO() + '.csv';
  await entregarCSV(L, nombreArchivo, 'Resumen ' + (p.project || code));
}
/* En el celular se comparte (guardar en Archivos, WhatsApp…); en el computador se descarga. */
async function entregarCSV(L, nombreArchivo, titulo) {
  return entregarArchivo(new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' }), nombreArchivo, titulo);
}
export async function entregarArchivo(blob, nombreArchivo, titulo) {
  try {
    const file = new File([blob], nombreArchivo, { type: blob.type.split(';')[0] });
    if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: titulo });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const url = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = url;
  link.download = nombreArchivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('Descargado: ' + nombreArchivo);
}
$('co-csv').addEventListener('click', () => exportarCSV(estado.costCode).catch(fail));
$('d-csv').addEventListener('click', () => exportarCSV(estado.current).catch(fail));
