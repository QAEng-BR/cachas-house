/* Crear, editar y borrar proyectos. */
import { estado } from './estado.js';
import { $, TS, db, hay, isJefe, quien, toast } from './nucleo.js';
import { plural, waDigits } from './formato.js';
import { closeSheets, openSheet } from './navegacion.js';
import { listaMat } from './materiales-lista.js';

/* ─── NUEVO / EDITAR PROYECTO (jefes) ─── */
let editCode = null;
const genCode = () => CH.codigoNuevo(estado.projects);
export function openProj(code) {
  const p = code ? estado.projects[code] || {} : {},
    a = code ? estado.avance[code] || {} : {};
  $('np-title').textContent = code ? 'Editar proyecto' : 'Nuevo proyecto';
  $('np-save').textContent = code ? 'Guardar cambios' : 'Crear proyecto';
  $('np-name').value = p.project || '';
  $('np-mods').value = a.total || (code ? '' : 1);
  $('np-dias').value = a.diasNico || '';
  $('np-client').value = p.client || '';
  $('np-phone').value = code ? (estado.privados[code] || {}).phone || '' : '';
  $('np-err').textContent = '';
  $('np-del').classList.toggle('hidden', !code);
  openSheet('s-proj');
  editCode = code || null;
}
/* eliminar un proyecto del taller (jefes): borra módulos, tiempos, comentarios, costos, WhatsApp y marcas.
   El proyecto sale del taller (solo se ven los que tienen taller/avance). Con las reglas publicadas, el registro de
   seguimiento del cliente (cachas-projects) solo lo puede borrar un admin con Google; si es admin, se borra también.
   El historial del inventario se conserva. */
$('np-del').addEventListener('click', async () => {
  const code = editCode;
  if (!code || !isJefe()) return;
  const p = estado.projects[code] || {},
    c = estado.costos[code] || {};
  const nAb = Object.keys(c.abonos || {}).length,
    nGa = Object.keys(c.gastos || {}).length;
  const dinero = nAb || nGa ? `\n\nTambién se borran ${plural(nAb, 'abono', 'abonos')} y ${plural(nGa, 'gasto', 'gastos')} de Costos.` : '';
  if (
    !confirm(
      `¿Eliminar "${p.project || code}" (${code})?\n\nSe borran sus módulos, tiempos y comentarios.${dinero}\n\nNo se puede deshacer.`,
    )
  )
    return;
  const up = {};
  [
    'taller/avance/',
    'taller/comentarios/',
    'taller-costos/',
    'taller/modulos/term_',
    'taller/modulos/ok_',
    'taller/materiales/',
    'taller/planos/',
  ].forEach(r => {
    up[r + code] = null;
  });
  if ((estado.privados[code] || {}).phone) up['cachas-private/' + code + '/phone'] = null;
  if (estado.me.role === 'admin') up['cachas-projects/' + code] = null;
  $('np-del').disabled = true;
  try {
    await db.ref().update(up);
    if (window.CHOperacion) CHOperacion.sinProyecto(code);
    closeSheets();
    location.hash = 'proyectos';
    toast('Proyecto eliminado');
  } catch (err) {
    $('np-err').textContent =
      err && /permission/i.test(err.code || err.message || '')
        ? 'Sin permiso para eliminar. Revisa que tu usuario esté como ★ jefe.'
        : 'No se pudo eliminar. Revisa tu conexión.';
  } finally {
    $('np-del').disabled = false;
  }
});
/* crea el proyecto del taller a partir de una cotización aceptada (operacion.js): todo en una sola escritura.
   En cachas-projects solo va lo que el cliente puede ver con su código; el valor va en taller-costos (jefes). */
export async function crearProyecto(d) {
  const code = genCode(),
    up = {},
    base = 'taller/avance/' + code + '/',
    phone = String(d.phone || '')
      .trim()
      .slice(0, 30);
  up['cachas-projects/' + code] = {
    project: String(d.project || 'Proyecto').slice(0, 120),
    client: String(d.client || '').slice(0, 120),
    status: 0,
    deliveryDate: '',
    delayReason: '',
    updatedAt: new Date().toISOString(),
  };
  if (waDigits(phone).length >= 10) up['cachas-private/' + code + '/phone'] = phone;
  up[base + 'total'] = d.total;
  up[base + 'hechos'] = 0;
  if (d.dias >= 1 && d.dias <= 365) up[base + 'diasNico'] = d.dias;
  up[base + 'updatedAt'] = TS;
  up[base + 'updatedBy'] = quien();
  if (d.valor > 0) {
    up['taller-costos/' + code + '/valor'] = Math.round(d.valor);
    up['taller-costos/' + code + '/updatedAt'] = TS;
    up['taller-costos/' + code + '/updatedBy'] = quien();
  }
  if (d.items && d.items.length) {
    const m = listaMat(d.items, {}, d.archivo);
    up['taller/materiales/' + code + '/info'] = m.info;
    up['taller/materiales/' + code + '/items'] = m.items;
  }
  if (d.planos) up['taller/planos/' + code] = { datos: JSON.stringify(d.planos), at: TS, por: quien().slice(0, 60) };
  await db.ref().update(up);
  return code;
}
$('p-add').addEventListener('click', () => openProj(null));
$('p-edit').addEventListener('click', () => openProj(estado.current));
$('d-coti').addEventListener('click', () => {
  location.hash = 'c-' + $('d-coti').dataset.coti;
});
$('c-nuevo').addEventListener('click', () => openProj(null)); // Costos solo, sin la parte de Proyectos
$('c-precios').addEventListener('click', () => {
  location.hash = 'cotizar-precios';
});
$('np-form').addEventListener('submit', async e => {
  e.preventDefault();
  const project = $('np-name').value.trim(),
    total = parseInt($('np-mods').value, 10),
    dias = parseInt($('np-dias').value, 10);
  const client = $('np-client').value.trim().slice(0, 120),
    phone = $('np-phone').value.trim().slice(0, 30);
  if (phone && waDigits(phone).length < 10) {
    $('np-err').textContent = 'Revisa el WhatsApp del cliente (con indicativo, ej. +57 300 000 0000).';
    return;
  }
  if (!project) {
    $('np-err').textContent = 'Escribe el nombre del proyecto.';
    return;
  }
  if (!(total >= 1 && total <= 500)) {
    $('np-err').textContent = 'Escribe cuántos módulos son (1 o más).';
    return;
  }
  const a = editCode ? estado.avance[editCode] || {} : {};
  if (total < (a.hechos || 0)) {
    $('np-err').textContent = 'Ya van ' + a.hechos + ' módulos hechos: el total no puede ser menor.';
    return;
  }
  const code = editCode || genCode(),
    up = {},
    base = 'taller/avance/' + code + '/';
  if (!editCode)
    up['cachas-projects/' + code] = {
      project: project.slice(0, 120),
      client,
      status: 0,
      deliveryDate: '',
      delayReason: '',
      updatedAt: new Date().toISOString(),
    };
  else {
    up['cachas-projects/' + code + '/project'] = project.slice(0, 120);
    up['cachas-projects/' + code + '/client'] = client;
  }
  if (phone) up['cachas-private/' + code + '/phone'] = phone;
  else if (editCode && (estado.privados[code] || {}).phone) up['cachas-private/' + code + '/phone'] = null;
  up[base + 'total'] = total;
  up[base + 'diasNico'] = dias >= 1 && dias <= 365 ? dias : null;
  if (!editCode) up[base + 'hechos'] = 0;
  else if ((a.hechos || 0) === total && a.inicio && !a.fin) up[base + 'fin'] = TS;
  else if ((a.hechos || 0) < total && a.fin) up[base + 'fin'] = null;
  up[base + 'updatedAt'] = TS;
  up[base + 'updatedBy'] = quien();
  $('np-save').disabled = true;
  $('np-err').textContent = '';
  try {
    await db.ref().update(up);
    const nuevo = !editCode;
    closeSheets();
    toast(nuevo ? 'Proyecto creado' : 'Proyecto actualizado');
    if (nuevo && hay('proyectos')) location.hash = 'p-' + code;
  } catch (err) {
    $('np-err').textContent =
      err && /permission/i.test(err.code || err.message || '')
        ? 'Sin permiso para guardar. Revisa que las reglas de Firebase estén publicadas y que tu usuario esté como ★ jefe.'
        : 'No se pudo guardar. Revisa tu conexión.';
  } finally {
    $('np-save').disabled = false;
  }
});
