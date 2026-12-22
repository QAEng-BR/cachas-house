/* La cotización dentro de Proyectos (Cachas Taller, solo jefes). Ruta #c-{id}.
   Al tocar «Cotización finalizada» la cotización aparece en Proyectos como «Cotización creada»; aquí está lo que el cliente no ve:
   presupuesto y costos, despiece, cantidad de módulos y planos con medidas. Cuando el cliente dice que sí, «Pasar a proyecto en progreso»
   crea el proyecto del taller con todo eso adentro: módulos, días, materiales por recibir, valor y WhatsApp.
   Los valores solo se guardan en nodos de jefes (taller-cotizaciones y taller-costos): cachas-projects se puede leer con el código del cliente.
   API: CHOperacion.vista(c) → html · CHOperacion.tarjetas(filtro) → html para la lista de Proyectos · CHOperacion.materiales(c) → lista para recibir */
import * as Cotizar from './cotizar/publico.js';
import { libro } from './cortes.js';

const B = () => window.CHBiblio,
  Q = () => window.CHPropuestas;
const ui = { ver: {}, confirmar: null, creando: false };
let ctx = null;
const PARTES = [
  ['resumen', 'Resumen'],
  ['costos', 'Costos'],
  ['despiece', 'Despiece'],
  ['planos', 'Planos'],
];
const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const elegidos = c => (c.espacios || []).map(e => ({ e, v: Q().elegida(e).e })).map(x => ({ ...x, p: Q().partesDe(x.v) }));
const modulosDe = c => elegidos(c).map(x => ({ nombre: x.e.nombre, n: Math.max(1, Math.round(x.p.nMod)), cu: x.p.cu }));

/* lista para recibir (taller/materiales): piezas iguales juntas, con color, grosor, medida, cantos y para qué son */
function materiales(c) {
  const piezas = {},
    herr = {},
    marca = Object.fromEntries((ctx ? ctx.colores() : []).map(x => [x.nombre, x.marca]));
  for (const { e, p } of elegidos(c))
    for (const { color, d } of p.partes) {
      for (const x of d.piezas) {
        const fondo = x.grosor <= 6,
          k = [fondo, color, x.grosor, x.largo, x.ancho, x.cantos].join('|');
        const it = (piezas[k] = piezas[k] || {
          tipo: fondo ? 'fondo' : 'pieza',
          nombre: [fondo ? 'Fondo' : '', color || 'Color por definir', String(x.grosor).replace('.', ',') + ' mm']
            .filter(Boolean)
            .join(' '),
          color: color || '',
          marca: marca[color] || '',
          grosor: x.grosor,
          largo: Math.round(x.largo),
          ancho: Math.round(x.ancho),
          cantidad: 0,
          unidad: 'piezas',
          cantos: x.cantos || '',
          usos: new Set(),
        });
        it.cantidad += x.cant;
        it.usos.add(`${x.nombre} (${e.nombre})`);
      }
      for (const h of d.herrajes) {
        const k = h.nombre + '|' + (h.unidad || ''),
          it = (herr[k] = herr[k] || { tipo: 'herraje', nombre: h.nombre, cantidad: 0, unidad: h.unidad === 'm' ? 'metros' : 'unidades' });
        it.cantidad += h.cant;
      }
    }
  for (const h of B().R.porProyecto) {
    const k = h.nombre + '|';
    herr[k] = herr[k] || { tipo: 'herraje', nombre: h.nombre, cantidad: 0, unidad: 'unidades' };
    herr[k].cantidad += h.cant;
  }
  const L = Object.values(piezas).map(({ usos, ...x }) => ({ ...x, detalle: [...usos].join(' · ').slice(0, 300) }));
  L.sort(
    (a, b) =>
      +(a.tipo === 'fondo') - +(b.tipo === 'fondo') ||
      a.color.localeCompare(b.color) ||
      a.grosor - b.grosor ||
      b.largo - a.largo ||
      b.ancho - a.ancho,
  );
  return L.concat(Object.values(herr).map(x => ({ ...x, cantidad: Math.round(x.cantidad * 100) / 100 })));
}

/* ─── vista ─── */
function vista(c) {
  const { esc } = Cotizar,
    ver = ui.ver[c.id] || 'resumen',
    prog = c.estado === 'aceptada',
    listo = (c.espacios || []).length && c.espacios.every(e => e.medido);
  const cab =
    `<div class="cz-ehead"><button class="cz-back" type="button"` +
    ` data-ir="${ctx.hay('proyectos') ? 'proyectos' : 'cotizar'}">` +
    `← ${ctx.hay('proyectos') ? 'Proyectos' : 'Cotizaciones'}</button><p class="cz-sync"></p></div> <div` +
    ` class="phead op-head"><h1>${esc(c.cliente)}</h1><p>${esc(c.ubicacion || '')}</p> <div class="steps op-pasos"><i` +
    ` class="on"></i><i class="${prog ? 'on' : ''}"></i></div><div class="stage-now">` +
    `${prog ? 'Proyecto en progreso' : 'Cotización creada'}` +
    (c.finalizada
      ? ` <small>· ` +
        esc(new Date(prog && c.aceptada ? c.aceptada : c.finalizada).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })) +
        `</small>`
      : '') +
    `</div></div>`;
  if (!listo)
    return (
      `<div class="pz op">${cab}<div class="empty">Faltan espacios por medir.</div><button class="btn" type="button"` +
      ` data-ir="q-${esc(c.id)}">Abrir la cotización</button></div>`
    );
  const r = Q().calcular(c),
    ok = Q().hayPrecios();
  const accion = !ctx.hay('proyectos')
    ? ''
    : prog
      ? `<button class="btn" type="button" data-ir="p-${esc(c.codigo)}">Abrir el proyecto en el taller</button>`
      : ui.confirmar === c.id
        ? `<div class="cz-delc op-conf" role="alert"><span>Se crea el proyecto con ` +
          pl(
            modulosDe(c).reduce((a, m) => a + m.n, 0),
            'módulo',
            'módulos',
          ) +
          `, la lista de materiales${ok ? ` y el valor de ${CHPresu.cop(r.final)}` : ''}. ` +
          `El cliente podrá seguirlo con su código.</span><div class="row-btns"><button class="btn btn-ghost btn-sm"` +
          ` type="button" data-opno>Todavía no</button><button class="btn btn-sm" type="button"` +
          ` data-opsi ${ui.creando ? 'disabled' : ''}>Crear proyecto</button></div></div>`
        : `<button class="btn" type="button" data-opasar>El cliente aceptó: pasar a proyecto en progreso</button>`;
  return (
    `<div class="pz op">${cab}${accion} <div class="op-acc"><button class="btn btn-ghost btn-sm" type="button"` +
    ` id="pz-pdf" ${ok && !Q().trabajando() ? '' : 'disabled'}>Descargar PDF</button><button` +
    ` class="btn btn-ghost btn-sm" type="button" data-ir="q-${esc(c.id)}">Cambiar el diseño</button>` +
    `</div> ${vLink(c)} <p class="muted pz-est" id="pz-est" role="status">` +
    (ok ? '' : 'Carga la lista de precios para tener el total y el PDF.') +
    `</p> <div class="seg op-tabs" role="group" aria-label="Ver">` +
    PARTES.map(
      ([k, n]) => `<button type="button" data-opver="${k}" class="${k === ver ? 'on' : ''}" aria-pressed="${k === ver}">${n}</button>`,
    ).join('') +
    `</div> ` +
    (ver === 'resumen' ? vResumen(c, r, ok) : ver === 'costos' ? Q().vPresu(c, r, ok) : ver === 'despiece' ? vDespiece(c) : vPlanos(c)) +
    `</div>`
  );
}
/* link del 3D para el cliente */
function vLink(c) {
  const { esc, waLink } = Cotizar,
    l = CHCompartir.link(c),
    wa = waLink(c.telefono);
  if (!l)
    return (
      `<div class="op-link"><p><b>3D para el cliente</b> Crea un link: ` +
      `el cliente lo abre en su celular y gira su diseño. No ocupa espacio en este equipo.</p><button` +
      ` class="btn btn-ghost btn-sm" type="button" data-opver3d ${ui.creando ? 'disabled' : ''}>` +
      `Crear link del 3D</button></div>`
    );
  return (
    `<div class="op-link"><p><b>3D para el cliente</b> <a href="${esc(l)}" target="_blank" rel="noopener">` +
    esc(l.replace(/^https?:\/\//, '').replace(/#(.{6}).*/, '#$1…')) +
    `</a><br><small>Se abre hasta el ` +
    esc(new Date(c.ver.vence).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })) +
    `. No muestra precios.</small></p> <div class="op-acc">` +
    (wa
      ? `<a class="btn btn-wa btn-sm" href="` +
        esc(wa + '?text=' + encodeURIComponent(CHCompartir.mensaje(c))) +
        `" target="_blank" rel="noopener">Enviar por WhatsApp</a>`
      : '') +
    `<button class="btn btn-ghost btn-sm" type="button" data-opcopiar>Copiar link</button></div> <div` +
    ` class="pz-links"><button class="cz-link" type="button" data-opver3d>Actualizar con el último diseño</button>` +
    `<button class="cz-link warn" type="button" data-opquitar>Quitar el link</button></div></div>`
  );
}
async function conLink(fn, bien) {
  ui.creando = true;
  Cotizar.render();
  try {
    await fn();
    ctx.toast(bien);
  } catch (e) {
    console.warn('taller-ver', e.code || e.message);
    ctx.toast(
      /permission/i.test(e.code || e.message || '')
        ? 'Falta publicar las reglas nuevas de Firebase para compartir el 3D.'
        : 'No se pudo. Revisa tu conexión.',
    );
  }
  ui.creando = false;
  Cotizar.render();
}
function vResumen(c, r, ok) {
  const { esc } = Cotizar,
    ms = modulosDe(c),
    mat = materiales(c),
    cop = CHPresu.cop,
    cant = n => String(Math.round(n * 100) / 100).replace('.', ',');
  const dias = r.porEsp.reduce((a, x) => a + (x.r.dias.carpintero || 0), 0);
  return (
    `<div class="money-grid op-nums"><div class="money"><span>Módulos</span><b>${ms.reduce((a, m) => a + m.n, 0)}</b>` +
    `</div><div class="money"><span>Láminas</span><b>${cant(r.porEsp.reduce((a, x) => a + x.r.laminas, 0))}</b>` +
    `</div> <div class="money"><span>Piezas de madera</span><b>` +
    mat.filter(x => x.tipo !== 'herraje').reduce((a, x) => a + x.cantidad, 0) +
    `</b></div><div class="money"><span>Días de carpintero</span><b>${cant(dias)}</b></div> <div class="money g">` +
    `<span>Total para el cliente</span><b>${ok ? cop(r.final) : '—'}</b></div></div> ` +
    (ok && r.faltan.length
      ? `<div class="pz-aviso warn"><b>Antes de enviar:</b> faltan precios de ${r.faltan.map(esc).join(', ')}. ` +
        `Cuentan en $0.<button class="btn btn-sm" type="button" data-ir="cotizar-precios">Completar precios</button>` +
        `</div>`
      : '') +
    ` ` +
    ms
      .map((m, i) => {
        const e = c.espacios[i],
          x = r.porEsp[i].r;
        return (
          `<div class="pz-fila"><div class="pz-fh"><b>${esc(m.nombre)}</b><span class="pz-tot">${ok ? cop(x.final) : ''}` +
          `</span></div><p class="muted">` +
          `${pl(m.n, 'módulo', 'módulos')} · ${cant(x.laminas)} láminas${x.led ? ` · ${cant(x.led)} m de LED` : ''}` +
          ([...m.cu.colores].filter(Boolean).length ? ' · ' + esc([...m.cu.colores].filter(Boolean).join(' y ')) : '') +
          `</p> <div class="pz-links"><button type="button" class="cz-link" data-p3d="${esc(e.id)}">Ver en 3D</button>` +
          `</div></div>`
        );
      })
      .join('')
  );
}
function vDespiece(c) {
  const { esc, paredes, despiecePared, fmt } = Cotizar;
  return (
    `<p class="muted">Lo que se corta y se compra, por espacio y por pared. ` +
    `Al pasar a proyecto en progreso queda como lista de materiales por recibir.</p> <div class="op-acc"><button` +
    ` class="btn btn-sm" type="button" data-opcortes>Descargar Excel de cortes</button></div>` +
    elegidos(c)
      .map(
        ({ e, v }) =>
          `<section class="op-esp"><div class="h-sec"><h2>${esc(e.nombre)}</h2></div> ` +
          paredes(v)
            .map(p => {
              const h = despiecePared(v, p);
              return h ? `<h3 class="cz-h3">Pared ${p.n} · ${fmt(p.s.l)} mm</h3>${h}` : '';
            })
            .join('') +
          `</section>`,
      )
      .join('') +
    ` <p class="cz-hint">Por proyecto: ` +
    B()
      .R.porProyecto.map(h => `${h.cant} ${esc(h.nombre.toLowerCase())}`)
      .join(' · ') +
    `. No se cuentan minifix, tornillos ni tapatornillos.</p>`
  );
}
function vPlanos(c) {
  const { esc } = Cotizar,
    prog = c.estado === 'aceptada' && c.codigo;
  return (
    `<p class="muted">Una hoja por módulo: frente por dentro, puertas, corte lateral, 3D, piezas y herrajes. ` +
    `Sin precios, para el equipo del taller.</p> <div class="op-acc"><button class="btn btn-sm" type="button"` +
    ` data-planospdf>Descargar planos (PDF)</button>` +
    (prog
      ? `<button class="btn btn-ghost btn-sm" type="button" data-opplanos ${ui.creando ? 'disabled' : ''}>` +
        `Actualizar los del taller</button>`
      : '') +
    `</div><p class="muted pl-est" role="status">` +
    (prog
      ? 'El equipo ve los planos que se enviaron al empezar el proyecto. Si cambiaste el diseño, actualízalos.'
      : 'Al pasar a proyecto en progreso los ve todo el equipo.') +
    `</p> ${CHPlanos.lista(CHPlanos.datos(c))}`
  );
}

/* ─── tarjetas para la lista de Proyectos ─── */
const deProyectos = () =>
  Cotizar
    ? Cotizar.todas()
        .filter(c => c.estado === 'pendiente')
        .sort((a, b) => (b.actualizado || 0) - (a.actualizado || 0))
    : [];
function tarjetas(q) {
  const { esc, hace } = Cotizar,
    n = ctx.norm;
  return deProyectos()
    .filter(c => !q || n(c.cliente + ' ' + c.ubicacion).includes(q))
    .map(
      c =>
        `<button class="pcard op-card" type="button" data-coti="${esc(c.id)}"> <div class="pcard-top"><div` +
        ` class="pcard-name">${esc(c.cliente)}</div>` +
        (c.ubicacion ? `<div class="pcard-meta">${esc(c.ubicacion)}</div>` : '') +
        `<span class="stage op-st">Cotización creada</span></div> <div class="prog"><span>` +
        `${esc((c.espacios || []).map(e => e.nombre).join(' · '))}</span></div><div class="pcard-note">` +
        `Último cambio ${hace(c.actualizado)}</div></button>`,
    );
}

/* ─── pasar a proyecto en progreso ─── */
async function pasar(c) {
  if (ui.creando) return;
  ui.creando = true;
  Cotizar.render();
  try {
    const r = Q().calcular(c),
      ms = modulosDe(c),
      total = Math.min(
        500,
        ms.reduce((a, m) => a + m.n, 0),
      ),
      dias = Math.ceil(r.porEsp.reduce((a, x) => a + (x.r.dias.carpintero || 0), 0));
    const code = await ctx.crearProyecto({
      project: ms.map(m => m.nombre).join(' + '),
      client: c.cliente,
      phone: c.telefono,
      total,
      dias,
      valor: Q().hayPrecios() ? r.final : 0,
      items: materiales(c),
      archivo: 'Cotización ' + c.cliente,
      planos: CHPlanos.datos(c),
    });
    c.estado = 'aceptada';
    c.codigo = code;
    c.aceptada = Date.now();
    Cotizar.guardar(c);
    ui.confirmar = null;
    ui.creando = false;
    ctx.toast('Proyecto en progreso ✓');
    location.hash = 'p-' + code;
  } catch (e) {
    console.warn('pasar a proyecto', e.code || e.message);
    ui.creando = false;
    Cotizar.render();
    ctx.toast(
      /permission/i.test(e.code || e.message || '')
        ? 'Sin permiso para crear el proyecto. Revisa que las reglas de Firebase estén publicadas.'
        : 'No se pudo crear. Revisa tu conexión e intenta otra vez.',
    );
  }
}
/* Excel para la empresa de corte, en su formato de siempre */
function cortes(c) {
  const marcas = Object.fromEntries(ctx.colores().map(x => [x.nombre, x.marca])),
    u = URL.createObjectURL(libro(CHPlanos.datos(c), color => marcas[color] || '')),
    a = document.createElement('a');
  a.href = u;
  a.download =
    `Cortes ${c.cliente}`
      .normalize('NFD')
      .replace(/[^\x20-\x7e]/g, '')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .trim() + '.xlsx';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
  ctx.toast('Excel de cortes descargado');
}
document.addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('.op button');
  if (!b || b.disabled) return;
  const d = b.dataset,
    c = Cotizar.cotAbierta();
  if (!c) return;
  if (d.opver) {
    ui.ver[c.id] = d.opver;
    Cotizar.render();
  } else if (d.opasar !== undefined) {
    ui.confirmar = c.id;
    Cotizar.render();
  } else if (d.opno !== undefined) {
    ui.confirmar = null;
    Cotizar.render();
  } else if (d.opsi !== undefined) pasar(c);
  else if (d.opcortes !== undefined) cortes(c);
  else if (d.opplanos !== undefined)
    conLink(
      () =>
        ctx.db
          .ref('taller/planos/' + c.codigo)
          .set({ datos: JSON.stringify(CHPlanos.datos(c)), at: Date.now(), por: String(ctx.quien() || '').slice(0, 60) }),
      'El taller ya ve los planos nuevos',
    );
  else if (d.opver3d !== undefined) conLink(() => CHCompartir.crear(c), 'Link del 3D listo');
  else if (d.opquitar !== undefined) conLink(() => CHCompartir.quitar(c), 'El link ya no abre');
  else if (d.opcopiar !== undefined)
    navigator.clipboard.writeText(CHCompartir.link(c)).then(
      () => ctx.toast('Link copiado'),
      () => prompt('Copia el link:', CHCompartir.link(c)),
    );
});
/* si se borra el proyecto, su cotización vuelve a «Cotización creada» */
const sinProyecto = code =>
  Cotizar.todas()
    .filter(c => c.codigo === code)
    .forEach(c => {
      c.estado = 'pendiente';
      c.codigo = null;
      Cotizar.guardar(c);
    });
window.CHOperacion = {
  iniciar: c => {
    ctx = c;
  },
  vista,
  tarjetas,
  materiales,
  modulosDe,
  deProyectos,
  sinProyecto,
};
