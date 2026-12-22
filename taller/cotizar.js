/* ─── Cachas Taller · Cotizaciones: toma de medidas (taller/index.html, pestaña Cotizar) ───────────
   Solo jefes. Pensado para iPad con lápiz y también para el celular.

   Flujo: 5 preguntas (cliente, ubicación, qué incluye, color, teléfono) → lista de espacios
   (cocina, closets de varios cuartos, mueble de TV, otro) → por espacio: forma → planta → frente.
   Las propuestas (3 variantes 2D) y el 3D final se lanzan después con un botón (fase siguiente).

   Sin internet: todo se guarda primero en el equipo (localStorage) y se sube a Firebase
   (taller-cotizaciones/{id}) cuando hay señal. Si dos equipos cambian la misma cotización, queda la más reciente.

   Datos de una cotización (en Firebase va como texto JSON en "datos", más cliente/ubicación/estado para listar):
     { id, cliente, ubicacion, telefono, color, estado: 'medicion', creado, actualizado, por,
       espacios: [{ id, tipo: cocina|closet|tv|otro, nombre, color?, forma, techo, medido, notas,
                    tramos: [{ id, x, y, lado: 1|-1, isla?, segs: [{ id, a: ángulo (0 → derecha, 90 ↓), l: mm, ok }] }],
                    bloques: [{ id, t: nevera|estufa|…, p: id de la pared, d: desde el inicio (mm), w: ancho, piso, alto }],
                    paredes: { [idPared]: { bajos, altos, closet, mueble } } }] }
   Medidas en milímetros. Altos, fondos y módulos salen de las reglas del taller en taller/biblioteca.js. */
(function () {
  const esc = s => CH.esc(s == null ? '' : s);
  const LS = 'ch-cotizaciones-v1';
  const RAD = Math.PI / 180;
  const fmt = n => Math.round(Number(n) || 0).toLocaleString('es-CO');

  const RB = window.CHBiblio.R;   // reglas del taller (taller/biblioteca.js)
  const TIPOS = {
    cocina: { n: 'Cocina', fondo: RB.bajo.fondo, formas: ['lineal', 'l', 'u', 'paralela', 'isla', 'libre'], zonas: ['bajos', 'altos'] },
    closet: { n: 'Closet', fondo: RB.closet.fondo, formas: ['recto', 'l', 'u', 'libre'], zonas: ['closet'] },
    tv: { n: 'Mueble de TV', fondo: RB.tv.fondo, formas: ['recto', 'l', 'libre'], zonas: ['mueble'] },
    otro: { n: 'Otro mueble', fondo: 500, formas: ['recto', 'l', 'libre'], zonas: ['mueble'] },
  };
  const FORMAS = {
    lineal: ['Lineal', 'M4 10h32'], recto: ['Una pared', 'M4 10h32'], l: ['En L', 'M4 6h28v24'], u: ['En U', 'M4 30V6h32v24'],
    paralela: ['Paralela', 'M4 6h32M4 30h32'], isla: ['Con isla', 'M4 6h32M12 26h16'], libre: ['Dibujar libre', 'M5 30l8-8 14-14 4 4-14 14-8 8z'],
  };
  const ZONAS = { bajos: 'Muebles bajos', altos: 'Alacenas', closet: 'Closet', mueble: 'Mueble' };
  /* bloques fijos: ocupa = el espacio no queda para módulos normales; zona = dónde estorba en el frente */
  const BLQ = {
    nevera: { n: 'Nevera', w: 700, f: 700, piso: 0, alto: 1800, ocupa: 1 },
    estufa: { n: 'Estufa', w: 600, f: 600, piso: 0, alto: 900, ocupa: 1, campana: 1 },
    lavaplatos: { n: 'Lavaplatos', w: 800, f: 600, piso: 0, alto: 900, ocupa: 1 },
    horno: { n: 'Horno', w: 600, f: 600, piso: 0, alto: 900, ocupa: 1 },
    ventana: { n: 'Ventana', w: 1000, f: 120, piso: 1000, alto: 1200, hueco: 1 },
    puerta: { n: 'Puerta', w: 900, f: 120, piso: 0, alto: 2100, ocupa: 1, hueco: 1 },
    columna: { n: 'Columna', w: 300, f: 300, piso: 0, alto: 0, ocupa: 1 },
    agua: { n: 'Punto de agua', w: 100, f: 60, piso: 500, alto: 100, punto: 1 },
    toma: { n: 'Toma', w: 100, f: 60, piso: 1100, alto: 100, punto: 1 },
  };
  const BLQ_DE = { cocina: ['nevera', 'estufa', 'lavaplatos', 'horno', 'ventana', 'puerta', 'columna', 'agua', 'toma'],
    closet: ['ventana', 'puerta', 'columna', 'toma'], tv: ['ventana', 'puerta', 'columna', 'toma'], otro: ['ventana', 'puerta', 'columna', 'agua', 'toma'] };
  const ALTOS = { techo: 2400, zocalo: RB.bajo.zocalo, bajo: RB.bajo.alto, meson: RB.bajo.meson, sep: RB.alacena.sep, mueble: RB.tv.alto };   // alacenas hasta el techo
  const PASO = 50;
  const SUELO = /^(nevera|estufa|lavaplatos|columna|puerta)$/;
  const NO_ESQ = /^(nevera|lavaplatos|estufa|horno)$/, ESQ_ANCHO = 1000;   // en la esquina de una cocina en L / U solo va el esquinero mágico (hasta 1000 mm): nada más
  /* tramos de la pared que son esquina (cocina en L / U): al final de la pared que llega, el esquinero (1000); al inicio de la otra, su lado */
  function zonasEsq(e, p) {
    if (e.tipo !== 'cocina' || zonasDe(e, p.s).bajos === false) return [];
    const q = esquinasDe(e, p), L = p.s.l, out = [];
    if (q.ini) out.push([0, RB.bajo.fondo + 20]);
    if (q.fin) out.push([Math.max(0, L - ESQ_ANCHO), L]);
    return out;
  }
  const enEsquina = (e, b) => { if (!NO_ESQ.test(b.t)) return false; const p = paredes(e).find(x => x.s.id === b.p); return !!p && zonasEsq(e, p).some(([a, c]) => Math.min(c, b.d + b.w) - Math.max(a, b.d) > 1); };
  const AVISO_ESQ = 'En la esquina solo va el esquinero mágico: ahí no se puede poner nevera, lavaplatos, estufa ni horno';   // elementos en el piso: no se pueden superponer entre sí
  /* muestras de color: recortes del catálogo de Madecentro en img/colores.jpg (6 × 6, en este orden) */
  const MUESTRAS = window.CHCatalogo.MUESTRAS;
  const muestra = nombre => { const i = MUESTRAS.indexOf(nombre); return i < 0 ? '<span class="cz-mu vacia"></span>' : `<span class="cz-mu" style="background-position:${(i % 6) * 20}% ${Math.floor(i / 6) * 20}%"></span>`; };   // flechas para mover elementos fijos (mm)

  let ctx = null, cots = {}, online = true, reglasOk = true;
  const ui = { ruta: '', sel: null, cuerpo: null, mod: null, suelto: null, suAgregar: false, verColor: false, modo: 'tocar', colocar: null, paso: {}, pared: {}, pre: {}, card: {}, marc: { de: '', s: new Set() }, confirm: null, wz: null, busca: '', editar: false, otroTipo: false };
  const $ = id => document.getElementById(id);
  const root = () => $('t-cotizar');
  const nid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  /* ─── guardar en el equipo y subir a Firebase ─── */
  function leer() { try { cots = JSON.parse(localStorage.getItem(CH.enEquipo(LS)) || '{}') || {}; } catch (e) { cots = {}; } }
  function escribirLS() {
    try { localStorage.setItem(CH.enEquipo(LS), JSON.stringify(cots)); }
    catch (e) { ctx.toast('No queda espacio en este equipo para guardar.'); }
  }
  function guardar(c, { quieta } = {}) {   // quieta = no cuenta como cambio para los recordatorios
    c.actualizado = Date.now(); if (!quieta) c.movido = c.actualizado; else if (!c.movido) c.movido = (c.rec || {}).base || c.creado || c.actualizado; c.por = ctx.quien(); c.pend = true;
    cots[c.id] = c; escribirLS(); subirPronto(); pintarEstado(); if (ctx.alCambiar) ctx.alCambiar();
  }
  let tSubir = null, subiendo = false, activa = false;   // activa: hay un jefe adentro; al salir no se sube nada más (el siguiente puede ser de otro taller)
  function subirPronto() { clearTimeout(tSubir); tSubir = setTimeout(subir, 500); }
  const paraNube = c => {
    const { pend, sub, ...d } = c;
    return { datos: JSON.stringify(d), cliente: String(c.cliente || '').slice(0, 80), ubicacion: String(c.ubicacion || '').slice(0, 120),
      estado: c.estado || 'medicion', actualizado: c.actualizado, por: String(c.por || '').slice(0, 60) };
  };
  async function subir() {
    if (!online || subiendo || !activa) return;
    subiendo = true;
    try {
      for (const c of Object.values(cots).filter(x => x.pend)) {
        if (!activa) break;
        const ref = ctx.db.ref('taller-cotizaciones/' + c.id), at = c.actualizado;
        try {
          if (c.borrada) await ref.remove(); else await ref.set(paraNube(c));
          reglasOk = true;
          const cur = cots[c.id];
          if (cur && cur.actualizado === at) { if (cur.borrada) delete cots[c.id]; else { cur.pend = false; cur.sub = true; } escribirLS(); }
        } catch (e) {
          if (/permission/i.test(String(e.code || e.message))) reglasOk = false;
          console.warn('cotizaciones', e.code || e.message); break;
        }
      }
    } finally { subiendo = false; pintarEstado(); }
  }
  function mezclar(rem) {
    let cambio = false;
    for (const [id, r] of Object.entries(rem)) {
      const l = cots[id];
      if (!r || (l && (l.pend || (l.actualizado || 0) >= (r.actualizado || 0)))) continue;
      try { const d = JSON.parse(r.datos); if (!d || d.id !== id) continue; d.pend = false; d.sub = true; cots[id] = d; cambio = true; } catch (e) { /* dañada: se ignora */ }
    }
    for (const [id, l] of Object.entries(cots)) if (!rem[id] && l.sub && !l.pend) { delete cots[id]; cambio = true; }   // la borraron en otro equipo
    if (cambio) { escribirLS(); if (!editando()) render(); if (ctx.alCambiar) ctx.alCambiar(); }
  }
  const editando = () => { const a = document.activeElement; return !!a && root() && root().contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };

  function estadoTxt() {
    const pend = Object.values(cots).filter(c => c.pend).length;
    if (!online) return ['off', 'Sin internet · todo queda guardado en este equipo y se sube al volver la señal'];
    if (pend && !reglasOk) return ['warn', 'Guardado en este equipo · falta permiso en Firebase para subirlo'];
    if (pend) return ['wait', 'Subiendo…'];
    return ['ok', 'Todo sincronizado ✓'];
  }
  function pintarEstado() {
    const [k, t] = estadoTxt();
    document.querySelectorAll('.cz-sync').forEach(el => { el.className = 'cz-sync ' + k; el.textContent = t; });
  }

  /* ─── geometría ─── */
  function puntos(t) {
    let x = t.x, y = t.y; const p = [{ x, y }];
    for (const s of t.segs) { x += Math.cos(s.a * RAD) * s.l; y += Math.sin(s.a * RAD) * s.l; x = Math.round(x); y = Math.round(y); p.push({ x, y }); }
    return p;
  }
  function paredes(e) {
    const out = []; let n = 0;
    for (const t of e.tramos) {
      const p = puntos(t);
      t.segs.forEach((s, i) => {
        const dx = Math.round(Math.cos(s.a * RAD) * 1e6) / 1e6, dy = Math.round(Math.sin(s.a * RAD) * 1e6) / 1e6, lado = t.lado || 1;
        out.push({ n: ++n, t, s, a: p[i], b: p[i + 1], dx, dy, nx: -dy * lado, ny: dx * lado });
      });
    }
    return out;
  }
  const fondoDe = (e, t) => (t && t.isla ? 900 : TIPOS[e.tipo].fondo);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* espacios libres en una pared (para módulos normales): longitud menos los bloques que ocupan */
  function libresEn(e, s, filtro = b => BLQ[b.t] && BLQ[b.t].ocupa) {
    const L = s.l;
    const occ = e.bloques.filter(b => b.p === s.id && filtro(b)).map(b => [clamp(b.d, 0, L), clamp(b.d + b.w, 0, L)]).sort((a, b) => a[0] - b[0]);
    const out = []; let x = 0;
    for (const [a, b] of occ) { if (a > x) out.push([x, a]); x = Math.max(x, b); }
    if (x < L) out.push([x, L]);
    return out.filter(([a, b]) => b - a >= 1);
  }
  function num(v) {
    let s = String(v == null ? '' : v).trim().toLowerCase().replace(/\s/g, '');
    if (!s) return NaN;
    const metros = /\dm$/.test(s);
    s = s.replace(/[^0-9.,]/g, '');
    if (!s) return NaN;
    const dec = parseFloat(s.replace(',', '.'));
    if (metros || (/[.,]\d{1,2}$/.test(s) && dec < 20)) return Math.round(dec * 1000);
    return parseInt(s.replace(/[.,]/g, ''), 10);
  }

  /* plantillas de forma (medidas de arranque, sin confirmar) */
  function plantilla(tipo, forma) {
    const seg = (a, l) => ({ id: nid('s'), a, l, ok: false });
    const tr = (x, y, segs, extra = {}) => ({ id: nid('t'), x, y, lado: 1, segs, ...extra });
    const largo = tipo === 'cocina' ? 3000 : tipo === 'closet' ? 2400 : 2000, lado2 = tipo === 'cocina' ? 2400 : 1800;
    switch (forma) {
      case 'l': return [tr(0, 0, [seg(0, largo), seg(90, lado2)])];
      case 'u': return [tr(0, lado2, [seg(270, lado2), seg(0, largo), seg(90, lado2)])];
      case 'paralela': return [tr(0, 0, [seg(0, largo)]), tr(largo, 2400, [seg(180, largo)])];   // las dos se miden parado de frente, de izquierda a derecha
      case 'isla': return [tr(0, 0, [seg(0, 3600)]), tr(900, 1800, [seg(0, 1800)], { isla: true })];
      case 'libre': return [];
      default: return [tr(0, 0, [seg(0, largo)])];
    }
  }

  /* ─── API para app.js ─── */
  function iniciar(c) {
    ctx = c; leer(); online = true; reglasOk = true; activa = true; clearTimeout(tSubir);
    ctx.alSalir(() => { activa = false; clearTimeout(tSubir); cots = {}; });
    if (window.CHPropuestas) CHPropuestas.iniciar(c); if (window.CHOperacion) CHOperacion.iniciar(c); if (window.CHCompartir) CHCompartir.iniciar(c); if (window.CHRecordatorios) CHRecordatorios.iniciar(c);
    const r = ctx.db.ref('taller-cotizaciones');
    const h = r.on('value', s => { reglasOk = true; mezclar(s.val() || {}); pintarEstado(); },
      err => { reglasOk = false; console.warn('taller-cotizaciones', err && err.code); pintarEstado(); });
    ctx.alSalir(() => r.off('value', h));
    const con = ctx.db.ref('.info/connected');
    const hc = con.on('value', s => { online = !!s.val(); if (online) subirPronto(); pintarEstado(); });
    ctx.alSalir(() => con.off('value', hc));
    subirPronto();
  }
  /* h = hash sin "#": cotizar | cotizar-nueva | q-{id} | q-{id}/{espacio} */
  function mostrar(h) {
    if (h !== ui.ruta) { ui.sel = null; ui.colocar = null; ui.confirm = null; ui.editar = false; ui.otroTipo = false; if (h === 'cotizar-nueva' && !/^cotizar-nueva/.test(ui.ruta)) ui.wz = null; }
    ui.ruta = h; render();
    return titulo();
  }
  function rutaQ() {
    const m = /^[qc]-([^/]+)(?:\/(.+))?$/.exec(ui.ruta);
    if (!m) return {};
    const c = cots[m[1]]; if (!c || c.borrada) return { falta: true };
    if (ui.ruta[0] === 'c') return { c, oper: true };   // la cotización dentro de Proyectos: costos, despiece y planos (operacion.js)
    if (m[2] === 'propuestas') return { c, prop: true };   // variantes, 3D y presupuesto (propuestas.js)
    const e = m[2] ? (c.espacios || []).find(x => x.id === m[2]) : null;
    return { c, e, falta: !!m[2] && !e };
  }
  function titulo() {
    if (ui.ruta === 'cotizar-nueva') return 'Nueva cotización';
    if (ui.ruta === 'cotizar-precios') return 'Precios';
    const { c, e } = rutaQ();
    return e ? e.nombre : c ? c.cliente : 'Cotizaciones';
  }

  /* ─── vistas ─── */
  function render() {
    const el = root(); if (!el || !ctx) return;
    const ancho = /^q-[^/]+\/./.test(ui.ruta);
    document.body.classList.toggle('cz-ancho', ancho);
    if (ui.ruta === 'cotizar-nueva') el.innerHTML = vWizard();
    else if (ui.ruta === 'cotizar-precios') el.innerHTML = CHPropuestas.vistaPrecios();
    else if (/^[qc]-/.test(ui.ruta)) {
      const { c, e, falta, prop, oper } = rutaQ();
      if (oper) el.innerHTML = CHOperacion.vista(c);
      else if (prop) el.innerHTML = CHPropuestas.vista(c);
      else if (falta || !c) el.innerHTML = `<div class="empty">Esta cotización ya no existe.</div><button class="btn btn-ghost" type="button" data-ir="${ui.ruta[0] === 'c' ? 'proyectos' : 'cotizar'}">Volver</button>`;
      else el.innerHTML = e ? vEspacio(c, e) : vCot(c);
    } else el.innerHTML = vLista();
    pintarEstado();
    montar();
  }
  const sync = () => '<p class="cz-sync"></p>';

  /* lista de cotizaciones */
  function resumenEsp(c) {
    const n = {}; (c.espacios || []).forEach(e => { n[e.tipo] = (n[e.tipo] || 0) + 1; });
    return Object.entries(n).map(([t, k]) => (k > 1 ? k + ' ' + (t === 'closet' ? 'closets' : TIPOS[t].n.toLowerCase() + 's') : TIPOS[t].n)).join(' · ');
  }
  function hace(t) {
    const m = Math.round((Date.now() - (t || 0)) / 60000);
    return m < 1 ? 'ahora' : m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.round(m / 60) + ' h' : new Date(t).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  }
  function vLista() {
    return `<button class="btn" type="button" id="cz-nueva">+ Nueva cotización</button>
      ${sync()}${ctx.hay('proyectos') || !window.CHRecordatorios ? '' : CHRecordatorios.html()}
      <input class="search" id="cz-busca" type="search" placeholder="Buscar cliente o lugar" value="${esc(ui.busca)}">
      <div id="cz-lista">${listaHtml()}</div>`;
  }
  const confirmarBorrar = c => `<div class="cz-delc" role="alert"><span>¿Borrar la cotización de <b>${esc(c.cliente)}</b>? Se borra en todos los equipos.</span><div class="row-btns"><button class="btn btn-ghost btn-sm" type="button" data-delno>No</button><button class="btn btn-danger btn-sm" type="button" data-delsi="${esc(c.id)}">Sí, borrar</button></div></div>`;
  function borrarCot(id, quedarse) {
    const c = cots[id]; if (!c) return;
    if (c.ver && window.CHCompartir) CHCompartir.quitar(c).catch(e => console.warn('taller-ver', e.code || e.message));   // el link del cliente deja de abrir
    c.borrada = true; guardar(c); ui.confirm = null; ctx.toast('Cotización borrada');
    if (quedarse) return;
    if (location.hash !== '#cotizar') location.hash = 'cotizar'; else render();
  }
  const ESTADO = { pendiente: 'Cotización creada', aceptada: 'Proyecto en progreso' };
  function listaHtml() {
    const q = ctx.norm(ui.busca);
    const arr = Object.values(cots).filter(c => !c.borrada && (!q || ctx.norm(c.cliente + ' ' + c.ubicacion).includes(q))).sort((a, b) => (b.actualizado || 0) - (a.actualizado || 0));
    if (!arr.length) return `<div class="empty">${q ? 'No hay cotizaciones con esa búsqueda.' : 'Aún no hay cotizaciones.<br>Crea la primera con <b>+ Nueva cotización</b>.'}</div>`;
    return arr.map(c => {
      const es = c.espacios || [], med = es.filter(e => e.medido).length;
      return `<div class="cz-cardw"><button class="cz-card" type="button" data-cot="${esc(c.id)}">
        <b>${esc(c.cliente)}</b><span class="cz-ubi">${esc(c.ubicacion || '')}</span>
        <span class="cz-esp">${esc(resumenEsp(c))}</span>
        <span class="cz-meta"><span class="cz-chip ${med === es.length && es.length ? 'ok' : ''}">${med} de ${es.length} medidos</span>${ESTADO[c.estado] ? `<span class="cz-chip ok">${ESTADO[c.estado]}</span>` : ''}${c.pend ? '<span class="cz-chip wait">en este equipo</span>' : ''}<span>${hace(c.actualizado)}</span></span>
      </button><button class="cz-del" type="button" data-delcot="${esc(c.id)}" aria-label="Borrar la cotización de ${esc(c.cliente)}" title="Borrar">🗑</button>
      ${ui.confirm === 'del:' + c.id ? confirmarBorrar(c) : ''}</div>`;
    }).join('');
  }

  /* asistente de 5 preguntas */
  const PREG = ['¿Nombre del cliente?', '¿Dónde es el proyecto?', '¿Qué incluye el proyecto?', '¿Color de la madera?', 'Teléfono del cliente'];
  function vWizard() {
    const w = ui.wz || (ui.wz = { paso: 1, cliente: '', ubicacion: '', n: { cocina: 0, closet: 0, tv: 0, otro: 0 }, color: '', telefono: '', cbusca: '' });
    const dots = [1, 2, 3, 4, 5].map(i => `<i class="${i <= w.paso ? 'on' : ''}"></i>`).join('');
    let cuerpo = '';
    if (w.paso === 1) cuerpo = `<input class="wz-in" id="wz-in" autocomplete="off" autocapitalize="words" maxlength="80" placeholder="Ej.: Carolina Pérez" value="${esc(w.cliente)}" enterkeyhint="next">`;
    if (w.paso === 2) cuerpo = `<input class="wz-in" id="wz-in" autocomplete="off" maxlength="120" placeholder="Ciudad, barrio o dirección" value="${esc(w.ubicacion)}" enterkeyhint="next">`;
    if (w.paso === 3) cuerpo = `<p class="wz-help">Marca todo lo que se va a hacer. Los closets pueden ser de varios cuartos.</p><div class="wz-tipos">${
      Object.keys(TIPOS).map(t => `<div class="wz-tipo ${w.n[t] ? 'on' : ''}">
        <button type="button" class="wz-tname" data-wt="${t}">${t === 'closet' ? 'Closets' : TIPOS[t].n}</button>
        <div class="wz-cnt"><button type="button" data-wm="${t}" aria-label="Menos">−</button><b>${w.n[t]}</b><button type="button" data-wp="${t}" aria-label="Más">+</button></div>
      </div>`).join('')}</div>`;
    if (w.paso === 4) {
      const q = ctx.norm(w.cbusca);
      const cs = ctx.colores().filter(c => !q || ctx.norm(c.nombre).includes(q));
      cuerpo = `${w.color ? detalleColor(w.color) : ''}<input class="search" id="wz-cbusca" type="search" placeholder="Buscar color" value="${esc(w.cbusca)}">
        <div class="wz-colores"><button type="button" class="wz-color ${!w.color ? 'on' : ''}" data-wc="">Aún no se sabe</button>${
        cs.map(c => `<button type="button" class="wz-color ${w.color === c.nombre ? 'on' : ''}" data-wc="${esc(c.nombre)}">${muestra(c.nombre)}<span>${esc(c.nombre)}<small>${esc(c.marca)}</small></span></button>`).join('')}</div>`;
    }
    if (w.paso === 5) cuerpo = `<p class="wz-help">Opcional, para escribirle por WhatsApp.</p><input class="wz-in" id="wz-in" type="tel" inputmode="tel" autocomplete="off" maxlength="30" placeholder="300 123 4567" value="${esc(w.telefono)}" enterkeyhint="done">`;
    return `<form class="wz" id="wz" novalidate>
      <div class="wz-dots" aria-label="Pregunta ${w.paso} de 5">${dots}</div>
      <p class="wz-n">Pregunta ${w.paso} de 5</p>
      <h2 class="wz-q">${PREG[w.paso - 1]}</h2>
      ${cuerpo}
      <p class="err" id="wz-err"></p>
      <div class="wz-nav">${w.paso > 1 ? '<button class="btn btn-ghost" type="button" id="wz-atras">Atrás</button>' : '<button class="btn btn-ghost" type="button" data-ir="cotizar">Cancelar</button>'}
        <button class="btn" type="submit" id="wz-sig">${w.paso === 5 ? 'Crear cotización' : 'Siguiente'}</button></div>
    </form>`;
  }
  /* color elegido: muestra grande y, si se pide, foto de la textura y un ejemplo del catálogo de Madecentro */
  function detalleColor(nombre) {
    const i = MUESTRAS.indexOf(nombre), cat = window.CHCatalogo && CHCatalogo.de(nombre);
    let h = `<div class="cz-colsel"><span class="cz-mu grande" ${i < 0 ? '' : `style="background-position:${(i % 6) * 20}% ${Math.floor(i / 6) * 20}%"`}></span>
      <div><b>${esc(nombre)}</b>${cat ? `<button type="button" class="cz-link" data-vercolor>${ui.verColor ? 'Ocultar detalle' : 'Ver más detalle'}</button>` : ''}</div></div>`;
    if (cat && ui.verColor) h += `<div class="cz-colfotos">
        <figure><img src="${esc(cat.textura)}" alt="Textura ${esc(nombre)}" loading="lazy" onerror="this.closest('figure').classList.add('sin')"><figcaption>Textura</figcaption></figure>
        ${cat.ambiente ? `<figure><img src="${esc(cat.ambiente)}" alt="Ejemplo con ${esc(nombre)}" loading="lazy" onerror="this.closest('figure').classList.add('sin')"><figcaption>Ejemplo del catálogo</figcaption></figure>` : ''}
        <p class="cz-hint">Fotos de Madecentro (necesitan internet). <a href="${esc(cat.url)}" target="_blank" rel="noopener">Ver en madecentro.com</a></p></div>`;
    return h;
  }
  function wzTomar() {
    const w = ui.wz, inp = $('wz-in');
    if (!inp) return;
    if (w.paso === 1) w.cliente = inp.value.trim();
    if (w.paso === 2) w.ubicacion = inp.value.trim();
    if (w.paso === 5) w.telefono = inp.value.trim();
  }
  function wzSiguiente() {
    const w = ui.wz; wzTomar();
    const err = m => { $('wz-err').textContent = m; const i = $('wz-in'); if (i) i.focus(); };
    if (w.paso === 1 && !w.cliente) return err('Escribe el nombre del cliente.');
    if (w.paso === 2 && !w.ubicacion) return err('Escribe dónde es el proyecto.');
    if (w.paso === 3 && !Object.values(w.n).some(Boolean)) return err('Marca al menos un espacio.');
    if (w.paso < 5) { w.paso++; render(); const i = $('wz-in'); if (i) i.focus(); return; }
    crear();
  }
  function nombresEsp(n) {
    const out = [];
    const add = (tipo, nombre) => out.push({ id: nid('e'), tipo, nombre, forma: null, techo: ALTOS.techo, medido: false, notas: '', tramos: [], bloques: [], paredes: {} });
    for (let i = 0; i < n.cocina; i++) add('cocina', n.cocina > 1 ? 'Cocina ' + (i + 1) : 'Cocina');
    for (let i = 0; i < n.closet; i++) add('closet', i === 0 ? 'Closet principal' : 'Closet cuarto ' + (i + 1));
    for (let i = 0; i < n.tv; i++) add('tv', n.tv > 1 ? 'Mueble de TV ' + (i + 1) : 'Mueble de TV');
    for (let i = 0; i < n.otro; i++) add('otro', n.otro > 1 ? 'Otro mueble ' + (i + 1) : 'Otro mueble');
    return out;
  }
  function crear() {
    const w = ui.wz;
    const c = { id: nid('c'), cliente: w.cliente.slice(0, 80), ubicacion: w.ubicacion.slice(0, 120), telefono: w.telefono.slice(0, 30), color: w.color,
      estado: 'medicion', creado: Date.now(), espacios: nombresEsp(w.n) };
    guardar(c); ui.wz = null;
    ctx.toast('Cotización creada · ahora mide cada espacio');
    location.hash = 'q-' + c.id;
  }

  /* una cotización: datos y espacios */
  function waLink(t) {
    let d = String(t || '').replace(/\D/g, ''); if (!d) return '';
    if (d.length === 10 && d[0] === '3') d = '57' + d;
    return 'https://wa.me/' + d;
  }
  function vCot(c) {
    const es = c.espacios || [], med = es.filter(e => e.medido).length;
    const wa = waLink(c.telefono);
    const datos = ui.editar ? `<form class="cz-datos cz-edit" id="cz-edit">
        <label>Cliente<input id="qe-cliente" maxlength="80" value="${esc(c.cliente)}"></label>
        <label>Ubicación<input id="qe-ubi" maxlength="120" value="${esc(c.ubicacion)}"></label>
        <label>Teléfono<input id="qe-tel" type="tel" inputmode="tel" maxlength="30" value="${esc(c.telefono || '')}"></label>
        <label>Color<select id="qe-color"><option value="">Aún no se sabe</option>${ctx.colores().map(x => `<option ${x.nombre === c.color ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
        <div class="row-btns"><button class="btn btn-ghost btn-sm" type="button" id="qe-cancel">Cancelar</button><button class="btn btn-sm" type="submit">Guardar</button></div>
      </form>`
      : `<div class="cz-datos">
        <div class="cz-dh"><div><b>${esc(c.cliente)}</b><span>${esc(c.ubicacion)}</span></div><button class="btn btn-ghost btn-sm" type="button" id="cz-editar">Editar</button><button class="cz-del cz-del2" type="button" data-delcot="${esc(c.id)}" aria-label="Borrar cotización" title="Borrar cotización">🗑</button></div>
        ${ui.confirm === 'del:' + c.id ? confirmarBorrar(c) : ''}
        <div class="cz-dl">${c.color ? `<span class="cz-chip cz-chipc">${muestra(c.color)}${esc(c.color)}</span>` : '<span class="cz-chip">🎨 color por definir</span>'}
          ${c.telefono ? (wa ? `<a class="cz-chip wa" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp ${esc(c.telefono)}</a>` : `<span class="cz-chip">${esc(c.telefono)}</span>`) : ''}</div>
      </div>`;
    const tipos = Object.keys(TIPOS).map(t => `<button class="btn btn-ghost btn-sm" type="button" data-addesp="${t}">${TIPOS[t].n}</button>`).join('');
    const listos = es.length && med === es.length;
    return `${datos}${sync()}
      <div class="h-sec"><h2>Espacios</h2><span>${med} de ${es.length} medidos</span></div>
      <div class="cz-esps">${es.map(e => {
        const P = paredes(e), sin = P.filter(p => !p.s.ok).length;
        const est = choquesEsp(e).length ? ['warn', '⚠ Muebles cruzados'] : e.medido ? ['ok', 'Medido ✓'] : P.length ? ['wait', sin ? 'Faltan ' + sin + (sin > 1 ? ' medidas' : ' medida') : 'En proceso'] : ['', 'Sin medir'];
        return `<button class="cz-espr" type="button" data-esp="${esc(e.id)}"><span class="cz-espn"><b>${esc(e.nombre)}</b><small>${e.forma ? FORMAS[e.forma][0] + (P.length ? ' · ' + P.map(p => fmt(p.s.l)).join(' + ') + ' mm' : '') : TIPOS[e.tipo].n}</small></span><span class="cz-chip ${est[0]}">${est[1]}</span></button>`;
      }).join('')}</div>
      ${ui.otroTipo ? `<div class="cz-addesp">${tipos}</div>` : '<button class="btn btn-ghost" type="button" id="cz-addesp">+ Agregar espacio</button>'}
      <div class="cz-sig">
        <button class="btn btn-dark" type="button" ${listos ? `data-ir="q-${esc(c.id)}/propuestas"` : 'disabled'} id="cz-prop">Ver propuestas y 3D</button>
        <p class="muted">${listos ? 'Todo medido: escoge una propuesta por espacio y mírala en 3D.' : 'Primero mide todos los espacios.'}</p>
      </div>
      ${c.finalizada && !ctx.hay('proyectos') ? `<button class="btn btn-ghost" type="button" data-ir="c-${esc(c.id)}">Presupuesto, despiece y planos</button>` : ''}
      <button class="btn btn-danger" type="button" id="cz-borrar">${ui.confirm === 'cot' ? 'Toca otra vez para borrar la cotización' : 'Borrar cotización'}</button>`;
  }

  /* Tarjetas: lo que hay que llenar va por partes (Atrás / Siguiente). Todas están en la página; solo se ve la activa.
     «Ver todo junto» las muestra de una vez (queda guardado en el equipo). */
  const LS_TODO = 'ch-cz-todo';
  let verTodo = false; try { verTodo = localStorage.getItem(LS_TODO) === '1'; } catch (x) { /* sin almacenamiento */ }
  const cardKey = e => e.id + ':' + pasoDe(e);
  function cardDe(e, S) { const k = ui.card[cardKey(e)]; return S.some(s => s.k === k) ? k : S[0].k; }
  function ponerCard(e, k) {
    ui.card[cardKey(e)] = k;
    if (k !== 'dentro') ui.cuerpo = null; else if (ui.cuerpo == null) ui.cuerpo = 0;
    if (k !== 'sueltos') { ui.suelto = null; ui.suAgregar = false; }
    ui.mod = null;
  }
  function tarjetas(e, S) {
    const act = cardDe(e, S), i = S.findIndex(s => s.k === act), sig = destino(e, 1), atr = destino(e, -1);
    return `<div class="cz-tar ${verTodo ? 'todo' : ''}">
      <nav class="cz-prog" aria-label="Partes por llenar"><p><b>${esc(S[i].t)}</b> <small>${i + 1} de ${S.length}</small></p><div>${S.map((s, k) => `<button type="button" data-card="${s.k}" class="${k === i ? 'on' : k < i ? 'ya' : ''}" ${k === i ? 'aria-current="step"' : ''} aria-label="${k + 1}. ${esc(s.t)}" title="${esc(s.t)}">${k + 1}</button>`).join('')}</div></nav>
      ${S.map(s => `<section class="cz-sec ${s.k === act ? 'on' : ''}" data-sec="${s.k}"><h3 class="cz-h3">${esc(s.t)}</h3>${s.h}</section>`).join('')}
      <div class="cz-nav">${atr ? `<button type="button" class="btn btn-ghost" data-atr>← ${esc(atr.t)}</button>` : ''}${sig ? `<button type="button" class="btn" data-sig>${esc(sig.t)} →</button>` : ''}</div>
      <button type="button" class="cz-link cz-todob" data-todo>${verTodo ? 'Ver por partes' : 'Ver todo junto'}</button></div>`;
  }
  /* a dónde llevan Atrás (-1) y Siguiente (1): la tarjeta vecina, la otra pared o el otro paso. null = ya no hay más */
  const TAR_PLANTA = [{ k: 'medidas', t: 'Medidas de las paredes' }, { k: 'elementos', t: 'Lo que ya está fijo' }];
  function destino(e, dir) {
    const paso = pasoDe(e), P = paredes(e);
    if (paso === 'planta') {
      const i = TAR_PLANTA.findIndex(s => s.k === cardDe(e, TAR_PLANTA)) + dir;
      if (TAR_PLANTA[i]) return { t: dir > 0 ? 'Siguiente' : 'Atrás', ir: () => ponerCard(e, TAR_PLANTA[i].k) };
      if (dir < 0) return { t: 'Forma', ir: () => { ui.paso[e.id] = 'forma'; } };
      return P.length ? { t: 'Seguir con los muebles', ir: () => { ui.paso[e.id] = 'frente'; ui.pared[e.id] = P[0].s.id; ponerCard(e, 'pared'); } } : null;
    }
    const wi = Math.max(0, P.findIndex(x => x.s.id === ui.pared[e.id])), p = P[wi]; if (!p) return null;
    const K = clavesFrente(e, p, zonasDe(e, p.s)).map(k => ({ k })), act = cardDe(e, K), i = K.findIndex(x => x.k === act);
    if (act === 'dentro') {
      const cs = closetDe(e, p, zonasDe(e, p.s)).cuerpos, c = cs.findIndex(x => x.i === (ui.cuerpo || 0)) + dir;
      if (cs[c]) return { t: 'Cuerpo C' + (cs[c].i + 1), ir: () => { ui.cuerpo = cs[c].i; } };
    }
    if (K[i + dir]) return { t: dir > 0 ? 'Siguiente' : 'Atrás', ir: () => ponerCard(e, K[i + dir].k) };
    const q = P[wi + dir];
    if (q) return { t: (dir > 0 ? 'Seguir con la pared ' : 'Pared ') + q.n, ir: () => { ui.pared[e.id] = q.s.id; ponerCard(e, dir > 0 ? 'pared' : 'resumen'); } };
    return dir < 0 ? { t: 'Planta', ir: () => { ui.paso[e.id] = 'planta'; ui.card[cardKey(e)] = 'elementos'; } } : null;
  }
  const TITULO = { pared: 'La pared', bajos: 'Muebles de abajo', altos: 'Alacenas', cuerpos: 'Cuerpos y puertas', dentro: 'Por dentro', mueble: 'El mueble', mods: 'Módulos', tv: 'El TV', vert: 'Mueble vertical', rec: 'Listones', colores: 'Colores', sueltos: 'Módulos sueltos', resumen: 'Resumen' };
  function clavesFrente(e, p, z) {
    const K = ['pared'];
    if (z.closet) K.push('cuerpos', 'dentro', 'colores');
    if (e.tipo === 'cocina' && (z.bajos || z.altos)) K.push(...(z.bajos ? ['bajos'] : []), ...(z.altos ? ['altos'] : []), 'colores');
    if (e.tipo === 'tv' && z.mueble) K.push('mueble', 'mods', 'tv', 'vert', 'rec', 'colores');
    return K.concat('sueltos', 'resumen');
  }

  /* un espacio: forma → planta → frente */
  function pasoDe(e) {
    if (ui.paso[e.id]) return ui.paso[e.id];
    if (!e.forma) return 'forma';
    return 'planta';
  }
  function vEspacio(c, e) {
    const paso = pasoDe(e);
    const tabs = [['forma', '1 Forma'], ['planta', '2 Planta'], ['frente', '3 Frente']]
      .map(([k, n]) => `<button type="button" class="${paso === k ? 'on' : ''}" data-paso="${k}" ${k !== 'forma' && !e.forma ? 'disabled' : ''}>${n}</button>`).join('');
    let cuerpo = '';
    if (paso === 'forma') cuerpo = vForma(c, e);
    if (paso === 'planta') cuerpo = vPlanta(e);
    if (paso === 'frente') cuerpo = vFrente(e);
    return `<div class="cz-ehead"><button class="cz-back" type="button" data-ir="q-${esc(c.id)}">← ${esc(c.cliente)}</button>${sync()}</div>
      <div class="seg cz-pasos">${tabs}</div>
      ${cuerpo}
      ${paso !== 'forma' && paredes(e).length ? '<button class="btn btn-dark cz-v3d" type="button" data-v3d>Ver en 3D</button>' : ''}
      ${e.forma && (verTodo || e.medido || !paredes(e).length || (paso === 'frente' && !destino(e, 1))) ? `<label class="cz-notas">Notas de la visita<textarea id="cz-notas" rows="2" maxlength="1000" placeholder="Ej.: la pared de la estufa no está a plomo">${esc(e.notas || '')}</textarea></label>
      <button class="btn ${e.medido ? 'btn-ghost' : ''}" type="button" id="cz-medido">${e.medido ? '✓ Espacio medido · marcar como pendiente' : 'Listo · espacio medido ✓'}</button>` : ''}`;
  }
  /* diseños listos: se escogen en una lista y se ve la foto antes de usarlos */
  function selPreset(e) {
    const L = CHPresets.lista(e.tipo); if (!L.length) return '';
    const id = ui.pre[e.id] !== undefined ? ui.pre[e.id] : e.preset || '', q = L.find(x => x.id === id);
    return `<div class="cz-pres"><label>Diseño listo<select id="cz-pre"><option value="">Escoge uno para empezar</option>${L.map(x => `<option value="${x.id}" ${x.id === id ? 'selected' : ''}>${x.n}: ${x.d.charAt(0).toLowerCase() + x.d.slice(1)}</option>`).join('')}</select></label>
      ${q ? `<img src="img/presets/${q.id}.jpg" alt="Diseño ${q.n}" width="480" height="320">
      ${ui.confirm === 'pre:' + q.id ? '<p class="cz-aviso">Se reemplazan los muebles de este espacio. Toca otra vez para seguir.</p>' : ''}
      <button type="button" class="btn" data-preset="${q.id}">${e.preset === q.id ? 'Volver a este diseño' : 'Usar este diseño'}</button>` : ''}</div>`;
  }
  function vForma(c, e) {
    const T = TIPOS[e.tipo];
    return `<div class="cz-fdat">
        <label>Nombre<input id="qf-nombre" maxlength="60" value="${esc(e.nombre)}"></label>
        <label>Color ${muestra(e.color || c.color)}<select id="qf-color"><option value="">Igual a la cotización${c.color ? ' (' + esc(c.color) + ')' : ''}</option>${ctx.colores().map(x => `<option ${x.nombre === e.color ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
        ${selColor2(e, 'id="qf-color2"')}
      </div>
      ${selPreset(e)}
      <h3 class="cz-h3">${CHPresets.lista(e.tipo).length ? 'O escoge la forma y ármalo' : '¿Qué forma tiene?'}</h3>
      <div class="cz-formas">${T.formas.map(f => `<button type="button" class="cz-forma ${e.forma === f ? 'on' : ''}" data-forma="${f}">
        <svg viewBox="0 0 40 36" aria-hidden="true"><path d="${FORMAS[f][1]}"/></svg><span>${FORMAS[f][0]}</span></button>`).join('')}</div>
      ${ui.confirm && ui.confirm.startsWith('forma:') ? `<p class="cz-aviso">Ya hay paredes dibujadas. Toca otra vez <b>${FORMAS[ui.confirm.slice(6)][0]}</b> para reemplazarlas.</p>` : ''}
      <button class="btn btn-ghost btn-sm cz-delesp" type="button" id="cz-delesp">${ui.confirm === 'esp' ? 'Toca otra vez para quitar este espacio' : 'Quitar este espacio'}</button>`;
  }

  /* planta (vista desde arriba) */
  function vPlanta(e) {
    const pal = BLQ_DE[e.tipo].map(t => `<button type="button" class="cz-blq ${ui.colocar === t ? 'on' : ''}" data-add="${t}">${BLQ[t].n}</button>`).join('');
    const P = paredes(e), act = cardDe(e, TAR_PLANTA), ver = k => verTodo || !P.length || act === k;
    const cuerpo = panelPlanta(e, P);
    return `${ver('medidas') ? `<div class="cz-tools">
        <div class="seg cz-modo"><button type="button" class="${ui.modo === 'tocar' ? 'on' : ''}" data-modo="tocar">Tocar</button><button type="button" class="${ui.modo === 'dibujar' ? 'on' : ''}" data-modo="dibujar">✏️ Dibujar</button></div>
      </div>` : ''}
      ${ver('elementos') ? `<div class="cz-pal" aria-label="Elementos fijos">${pal}</div>` : ''}
      <div class="cz-dib"><div class="cz-lienzo ${ui.modo === 'dibujar' ? 'dibujar' : ''}">${svgPlanta(e)}</div></div>
      <div class="cz-panel" id="cz-panel">${P.length && !(ui.sel && ui.sel.k === 'blq') ? tarjetas(e, TAR_PLANTA.map(s => ({ ...s, h: s.k === act ? cuerpo : '' }))) : cuerpo}</div>
      ${P.length ? `<div class="cz-libres">${errPlanta(e)}<details ${verTodo || ui.libres ? 'open' : ''} data-libres><summary>Espacio libre para módulos</summary>${P.map(p => `<div class="cz-lib"><b>P${p.n}</b> ${fmt(p.s.l)} mm${p.s.ok ? '' : ' <span class="cz-chip warn">sin medir</span>'} · libre: ${libresEn(e, p.s).map(([a, b]) => fmt(b - a)).join(' + ') || '0'} mm</div>`).join('')}</details></div>` : ''}`;
  }
  function errPlanta(e) {
    const cs = choquesEsp(e).filter(c => c.a.bid && c.b && (c.b.bid || c.b.esq));
    if (!cs.length) return '';
    const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
    return `<p class="cz-error" role="alert">⚠ ${cs.map(({ a, b, p }) => b.esq ? `${cap(a.nombre)} no puede ir en la esquina de P${p.n}: ahí solo va el esquinero mágico` : `${cap(a.nombre)} se cruza con ${b.nombre} (P${p.n})`).join(' · ')}. Muévelos con las flechas.</p>`;
  }
  function vb(e, P) {
    if (!P.length) return { x: -500, y: -500, w: 4000, h: 3000 };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const p of P) { const f = fondoDe(e, p.t); add(p.a.x, p.a.y); add(p.b.x, p.b.y); add(p.a.x + p.nx * f, p.a.y + p.ny * f); add(p.b.x + p.nx * f, p.b.y + p.ny * f); }
    const pad = Math.max(700, (x1 - x0 + y1 - y0) * 0.12);
    let w = x1 - x0 + 2 * pad, h = y1 - y0 + 2 * pad;
    if (P.some(p => Math.abs(p.dx) < 0.5)) w += Math.max(w, h) / 100 * 22;   // espacio para las medidas al lado de paredes verticales
    w = Math.max(w, 2500); h = Math.max(h, 1800);
    return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h };
  }
  function svgPlanta(e) {
    const P = paredes(e), V = vb(e, P), u = Math.max(V.w, V.h) / 100;
    const sel = ui.sel || {}, cruz = blqCruzados(e);
    let s = `<svg id="cz-svg" class="cz-svg" viewBox="${V.x} ${V.y} ${V.w} ${V.h}" style="aspect-ratio:${Math.round(V.w)} / ${Math.round(V.h)}" data-u="${u}" role="img" aria-label="Planta del espacio">
      <defs><pattern id="cz-grid" width="250" height="250" x="-125" y="-125" patternUnits="userSpaceOnUse"><circle cx="125" cy="125" r="${u * 0.32}" class="cz-dot"/></pattern></defs>
      <rect x="${V.x}" y="${V.y}" width="${V.w}" height="${V.h}" fill="url(#cz-grid)"/>`;
    for (const p of P) {   // franja de muebles
      const f = fondoDe(e, p.t);
      s += `<polygon class="cz-band" points="${p.a.x},${p.a.y} ${p.b.x},${p.b.y} ${p.b.x + p.nx * f},${p.b.y + p.ny * f} ${p.a.x + p.nx * f},${p.a.y + p.ny * f}"/>`;
      if (p.s.ok) for (const [a, b] of libresEn(e, p.s)) {
        const m = (a + b) / 2, corto = b - a < 250, x = p.a.x + p.dx * m + p.nx * (corto ? f + u * 2.4 : f / 2), y = p.a.y + p.dy * m + p.ny * (corto ? f + u * 2.4 : f / 2);
        s += `<text class="cz-libt ${corto ? 'corto' : ''}" x="${x}" y="${y}" font-size="${u * (corto ? 1.6 : 1.9)}">${fmt(b - a)}</text>`;
      }
    }
    for (const p of P) for (const [a, c] of zonasEsq(e, p)) {   // esquina: solo esquinero mágico
      const f = fondoDe(e, p.t), A = { x: p.a.x + p.dx * a, y: p.a.y + p.dy * a }, Z = { x: p.a.x + p.dx * c, y: p.a.y + p.dy * c };
      s += `<polygon class="cz-esqz" points="${A.x},${A.y} ${Z.x},${Z.y} ${Z.x + p.nx * f},${Z.y + p.ny * f} ${A.x + p.nx * f},${A.y + p.ny * f}"/>`;
    }
    for (const b of e.bloques) {   // elementos fijos
      const p = P.find(x => x.s.id === b.p); if (!p) continue;
      const B = BLQ[b.t] || {}, f = B.f || 300, d0 = clamp(b.d, 0, p.s.l), d1 = clamp(b.d + b.w, 0, p.s.l);
      const A = { x: p.a.x + p.dx * d0, y: p.a.y + p.dy * d0 }, Z = { x: p.a.x + p.dx * d1, y: p.a.y + p.dy * d1 };
      const cls = 'cz-bl ' + b.t + (sel.k === 'blq' && sel.id === b.id ? ' sel' : '') + (cruz.has(b.id) ? ' cruce' : '');
      s += `<g class="${cls}" data-blq="${esc(b.id)}"><polygon points="${A.x},${A.y} ${Z.x},${Z.y} ${Z.x + p.nx * f},${Z.y + p.ny * f} ${A.x + p.nx * f},${A.y + p.ny * f}"/>
        <text x="${(A.x + Z.x) / 2 + p.nx * (f / 2 + (B.hueco ? u * 2.4 : 0))}" y="${(A.y + Z.y) / 2 + p.ny * (f / 2 + (B.hueco ? u * 2.4 : 0))}" font-size="${u * 2}">${esc(B.n || b.t)}</text></g>`;
    }
    if (sel.k === 'blq') {   // espacio a cada lado del elemento que se está moviendo
      const b = e.bloques.find(x => x.id === sel.id), p = b && P.find(x => x.s.id === b.p);
      if (p && !BLQ[b.t].punto) {
        const f = fondoDe(e, p.t) + u * 4, at = d => ({ x: p.a.x + p.dx * d + p.nx * f, y: p.a.y + p.dy * d + p.ny * f });
        for (const v of ladosDe(e, p, b)) {
          const A = at(v.x0), Z = at(v.x1), M = at((v.x0 + v.x1) / 2), t = u * 1.1;
          s += `<g class="cz-dist on"><line x1="${A.x}" y1="${A.y}" x2="${Z.x}" y2="${Z.y}" stroke-width="${u * 0.35}"/><line x1="${A.x - p.nx * t}" y1="${A.y - p.ny * t}" x2="${A.x + p.nx * t}" y2="${A.y + p.ny * t}" stroke-width="${u * 0.35}"/><line x1="${Z.x - p.nx * t}" y1="${Z.y - p.ny * t}" x2="${Z.x + p.nx * t}" y2="${Z.y + p.ny * t}" stroke-width="${u * 0.35}"/>
            <text x="${M.x + p.nx * u * 2.6}" y="${M.y + p.ny * u * 2.6}" font-size="${u * 2.3}" dominant-baseline="middle">${fmt(v.g)}</text></g>`;
        }
      }
    }
    for (const p of P) {   // paredes y medidas
      const on = sel.k === 'seg' && sel.id === p.s.id;
      s += `<line class="cz-wall ${p.s.ok ? '' : 'sin'} ${on ? 'sel' : ''}" x1="${p.a.x}" y1="${p.a.y}" x2="${p.b.x}" y2="${p.b.y}" stroke-width="${u * 1.1}"/>`;
      const vert = Math.abs(p.dx) < 0.5, anc = !vert ? 'middle' : -p.nx > 0 ? 'start' : 'end';   // en paredes verticales el texto va al lado
      const off = vert ? u * 2.2 : u * 3.4, mx = (p.a.x + p.b.x) / 2 - p.nx * off, my = (p.a.y + p.b.y) / 2 - p.ny * off;
      s += `<text class="cz-med ${p.s.ok ? '' : 'sin'}" x="${mx}" y="${my}" style="text-anchor:${anc}" font-size="${u * 2.7}">P${p.n} · ${p.s.ok ? fmt(p.s.l) : '¿' + fmt(p.s.l) + '?'}</text>`;
      if (on) s += `<circle class="cz-ini" cx="${p.a.x}" cy="${p.a.y}" r="${u * 1.3}"/><text class="cz-init" x="${p.a.x - p.dx * u * 2.2 - p.nx * u * 2.2}" y="${p.a.y - p.dy * u * 2.2 - p.ny * u * 2.2}" style="text-anchor:${vert ? anc : p.dx > 0 ? 'end' : 'start'}" font-size="${u * 1.9}">inicio</text>`;
      s += `<line class="cz-hit" data-seg="${esc(p.s.id)}" x1="${p.a.x}" y1="${p.a.y}" x2="${p.b.x}" y2="${p.b.y}" stroke-width="${u * 6}"/>`;
    }
    for (const t of e.tramos) {   // flechas para seguir la pared
      if (!t.segs.length || t.isla) continue;
      const p = puntos(t), end = p[p.length - 1], last = t.segs[t.segs.length - 1].a;
      for (const a of [0, 90, 180, 270]) {
        if (((a - last + 360) % 360) === 180) continue;
        const r = u * 2.3, cx = end.x + Math.cos(a * RAD) * u * 6.5, cy = end.y + Math.sin(a * RAD) * u * 6.5;
        s += `<g class="cz-arrow" data-arrow="${esc(t.id)}:${a}"><circle cx="${cx}" cy="${cy}" r="${r}"/><path d="M${cx - r * 0.45},${cy}L${cx + r * 0.45},${cy}M${cx + r * 0.05},${cy - r * 0.4}L${cx + r * 0.45},${cy}L${cx + r * 0.05},${cy + r * 0.4}" transform="rotate(${a} ${cx} ${cy})" stroke-width="${u * 0.45}"/></g>`;
      }
    }
    if (!P.length) s += `<text class="cz-vacio" x="${V.x + V.w / 2}" y="${V.y + V.h / 2}" font-size="${u * 3.2}">Toca ✏️ Dibujar y traza las paredes</text>`;
    s += `<line id="cz-prev" class="cz-prev" x1="0" y1="0" x2="0" y2="0" stroke-width="${u * 0.9}" visibility="hidden"/><text id="cz-prevt" class="cz-med" font-size="${u * 2.7}" visibility="hidden"></text></svg>`;
    return s;
  }
  function panelPlanta(e, P) {
    const sel = ui.sel;
    if (ui.colocar) return `<p class="cz-hint">Toca la pared donde va <b>${BLQ[ui.colocar].n.toLowerCase()}</b>. <button class="cz-link" type="button" data-cancelar>Cancelar</button></p>`;
    if (sel && sel.k === 'seg') {
      const p = P.find(x => x.s.id === sel.id);
      if (p) {
        const dir = { 0: 'hacia la derecha', 90: 'hacia abajo', 180: 'hacia la izquierda', 270: 'hacia arriba' }[p.s.a] || '';
        return `<form class="cz-med-f" id="cz-med-f"><span class="cz-ptit">Pared ${p.n} <small>${dir}</small></span>
          <label class="cz-numl"><input class="cz-num" id="cz-l" inputmode="decimal" autocomplete="off" value="${p.s.ok ? p.s.l : ''}" placeholder="${p.s.l}" enterkeyhint="next" aria-label="Medida de la pared ${p.n} en milímetros"><span>mm</span></label>
          <button class="btn btn-sm" type="submit">✓</button></form>
          <div class="cz-acc"><button type="button" class="cz-link" data-acc="lado">⇄ Muebles al otro lado</button><button type="button" class="cz-link" data-acc="frente">Ver frente</button><button type="button" class="cz-link warn" data-acc="borrar">Borrar pared</button></div>`;
      }
    }
    if (sel && sel.k === 'blq') {
      const b = e.bloques.find(x => x.id === sel.id), p = b && P.find(x => x.s.id === b.p);
      if (b && p) return panelBloque(b, p, false);
    }
    if (!P.length) return '<p class="cz-hint">Elige una forma en el paso 1, o dibuja: toca ✏️ Dibujar y arrastra el dedo o el lápiz de un punto a otro.</p>';
    const sin = P.filter(p => !p.s.ok).length;
    if (!verTodo && cardDe(e, TAR_PLANTA) === 'elementos') return `<p class="cz-hint">${e.tipo === 'cocina' ? 'Nevera, estufa, lavaplatos, ventanas y puertas' : 'Ventanas, puertas y columnas'}: toca el elemento arriba y luego la pared donde va. Si no hay nada fijo, sigue.</p>`;
    return `<p class="cz-hint">${sin ? `Faltan <b>${sin}</b> ${sin > 1 ? 'medidas' : 'medida'}: toca una pared para escribir su largo.` : 'Todas las paredes tienen medida ✓.'} Las flechas al final de la pared agregan otra.</p>
      ${sin ? '<button class="btn btn-sm" type="button" data-siguiente>Medir la siguiente pared</button>' : ''}`;
  }
  function dpad(p, enFrente, attr = 'mv') {
    const V = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
    const ok = d => enFrente || Math.abs(V[d][0] * p.dx + V[d][1] * p.dy) >= 0.5;
    const bt = (d, t, l) => `<button type="button" class="cz-mv-${d}" data-${attr}="${d}" aria-label="${l}" ${ok(d) ? '' : 'disabled'}>${t}</button>`;
    return `<div class="cz-dpad" title="Mover ${PASO} mm por toque (mantén para seguir)">${bt('up', '▲', enFrente ? 'Subir' : 'Mover arriba')}${bt('left', '◀', 'Mover a la izquierda')}<span>${PASO}</span>${bt('right', '▶', 'Mover a la derecha')}${bt('down', '▼', enFrente ? 'Bajar' : 'Mover abajo')}</div>`;
  }
  function distBloque(b, p) {
    const r = actual(); if (!r || BLQ[b.t].punto) return '<p class="cz-hint cz-bdist"></p>';
    const otros = delPiso(r.e, p).filter(x => x.id !== b.id);
    const izq = otros.filter(x => x.d + x.w <= b.d + 1).sort((x, y) => y.d + y.w - (x.d + x.w))[0], der = otros.filter(x => x.d >= b.d + b.w - 1).sort((x, y) => x.d - y.d)[0];
    const t = [izq ? `◀ <b>${fmt(b.d - izq.d - izq.w)} mm</b> hasta ${BLQ[izq.t].n.toLowerCase()}` : `◀ <b>${fmt(b.d)} mm</b> hasta el inicio`, der ? `<b>${fmt(der.d - b.d - b.w)} mm</b> hasta ${BLQ[der.t].n.toLowerCase()} ▶` : `<b>${fmt(p.s.l - b.d - b.w)} mm</b> hasta el final ▶`];
    return `<p class="cz-hint cz-bdist">${t.join(' · ')}</p>`;
  }
  function panelBloque(b, p, enFrente) {
    const B = BLQ[b.t];
    return `<form class="cz-blf" id="cz-blf" data-b="${esc(b.id)}"><div class="cz-blh"><span class="cz-ptit">${esc(B.n)} <small>en pared ${p.n}</small></span>${dpad(p, enFrente)}</div>
      <div class="cz-grid2">
        <label>Ancho<span class="cz-numl"><input class="cz-num" data-k="w" inputmode="decimal" value="${b.w}"><span>mm</span></span></label>
        <label>Desde el inicio<span class="cz-numl"><input class="cz-num" data-k="d" inputmode="decimal" value="${b.d}"><span>mm</span></span></label>
        ${B.hueco || B.punto ? `<label>Altura desde el piso<span class="cz-numl"><input class="cz-num" data-k="piso" inputmode="decimal" value="${b.piso}"><span>mm</span></span></label>
        <label>Alto<span class="cz-numl"><input class="cz-num" data-k="alto" inputmode="decimal" value="${b.alto}"><span>mm</span></span></label>` : ''}
      </div>
      ${distBloque(b, p)}
      <div class="cz-acc"><button class="btn btn-sm" type="submit">✓ Listo</button><button type="button" class="cz-link warn" data-borrarb>Quitar</button></div></form>`;
  }

  /* frente (vista de cada pared) */
  function zonasDe(e, s) {
    const z = e.paredes[s.id];
    if (z) return z;
    const isla = e.tramos.some(t => t.isla && t.segs.some(x => x.id === s.id));   // la isla no lleva alacenas
    const d = {}; TIPOS[e.tipo].zonas.forEach(k => { d[k] = !(isla && k === 'altos'); }); return d;
  }
  function vFrente(e) {
    const P = paredes(e);
    if (!P.length) return '<div class="empty">Primero dibuja las paredes en la planta.</div>';
    let pid = ui.pared[e.id]; if (!P.some(p => p.s.id === pid)) pid = P[0].s.id;
    ui.pared[e.id] = pid;
    const p = P.find(x => x.s.id === pid), z = zonasDe(e, p.s);
    const sel = ui.sel && ui.sel.k === 'blq' ? e.bloques.find(b => b.id === ui.sel.id && b.p === pid) : null;
    return `<div class="cz-barra"><div class="cz-chips">${P.map(x => `<button type="button" class="chip ${x.s.id === pid ? 'on' : ''}" data-pared="${esc(x.s.id)}">P${x.n} · ${x.s.ok ? fmt(x.s.l) : '¿?'}</button>`).join('')}</div>${verOpc(e, z)}</div>
      <div class="cz-dib"><div class="cz-lienzo ${ui.cotas ? 'cotas' : ''}">${svgFrente(e, p, z)}</div></div>
      <div class="cz-panel">${errHtml(e, p, z)}${sel ? panelBloque(sel, p, true) : tarjetas(e, seccionesFrente(e, p, z))}</div>`;
  }
  /* interruptores de lo que se ve en el dibujo */
  function verOpc(e, z) {
    const at = z.closet ? 'data-clp' : e.tipo === 'cocina' ? 'data-kp' : e.tipo === 'tv' ? 'data-tvp' : '';
    const walk = z.closet && (z.cl || {}).tipoP === 'walkin';
    return `<div class="cz-opc">${at ? `<label class="cz-sw"><input type="checkbox" ${at} ${e.cerrado ? 'checked' : ''}><span>${walk ? 'Color de la madera' : 'Puertas'}</span></label>` : ''}<label class="cz-sw"><input type="checkbox" data-cotas ${ui.cotas ? 'checked' : ''}><span>Medidas</span></label></div>`;
  }
  function seccionesFrente(e, p, z) {
    const M = z.closet ? panelCloset(e, p, z) : e.tipo === 'cocina' && (z.bajos || z.altos) ? panelCocina(e, p, z) : e.tipo === 'tv' && z.mueble ? panelTV(e, p, z) : {};
    M.pared = `<div class="cz-grid2">
          <label>Largo de esta pared<span class="cz-numl"><input class="cz-num" id="qf-l" inputmode="decimal" value="${p.s.ok ? p.s.l : ''}" placeholder="${p.s.l}"><span>mm</span></span></label>
          <label>Alto del techo<span class="cz-numl"><input class="cz-num" id="qf-techo" inputmode="decimal" value="${e.techo || ALTOS.techo}"><span>mm</span></span></label>
        </div>
        <div class="cz-zonas">${TIPOS[e.tipo].zonas.map(k => `<label class="cz-sw"><input type="checkbox" data-zona="${k}" ${z[k] ? 'checked' : ''}><span>${ZONAS[k]} en esta pared</span></label>`).join('')}</div>
        <p class="cz-hint">Toca un elemento del dibujo (ventana, puerta…) para moverlo o cambiar su altura.</p>`;
    M.sueltos = `<p class="cz-hint">Opcional: muebles aparte que no van en la fila (una repisa, un maletero…).</p>${panelSueltos(e, p, z)}`;
    if (M.colores !== undefined) M.colores = `<div class="cz-cl" data-v="colores"><label class="cz-clr"><span>Color principal ${muestra(colorEsp(e))}</span><select data-color1 aria-label="Color principal"><option value="">Igual a la cotización</option>${ctx.colores().map(x => `<option ${x.nombre === e.color ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>${selColor2(e)}${M.colores}</div>`;
    const vacio = '<p class="cz-hint">No queda espacio para módulos en esta pared.</p>';
    return clavesFrente(e, p, z).map(k => ({ k, t: TITULO[k], h: M[k] || (k === 'resumen' ? '<p class="cz-hint">En esta pared no van muebles.</p>' : vacio) }));
  }
  /* ─── choques: un mueble que se puede mover no puede quedar encima de otro, de una puerta, ventana o columna, ni fuera de la pared ─── */
  function piezasFrente(e, p, z) {
    const H = e.techo || ALTOS.techo, Z = RB.bajo.zocalo, out = [];
    const add = (id, nombre, x0, x1, y0, y1, movil) => out.push({ id, nombre, x0, x1, y0, y1, movil });
    for (const b of e.bloques.filter(x => x.p === p.s.id)) {
      const B = BLQ[b.t]; if (!B || B.punto) continue;
      if (b.t === 'horno') { add('b:' + b.id, 'el horno', b.d, b.d + b.w, 0, RB.bajo.zocalo + RB.bajo.alto, false); Object.assign(out[out.length - 1], { soloEsq: true, bid: b.id, t: b.t }); continue; }   // el horno puede ir debajo de la estufa o en una torre: solo cuenta la esquina
      const linea = /^(estufa|lavaplatos)$/.test(b.t);   // van dentro de los módulos: solo chocan con otros elementos fijos
      add('b:' + b.id, (b.t === 'lavaplatos' ? 'el ' : 'la ') + B.n.toLowerCase(), b.d, b.d + b.w, linea ? 0 : b.piso || 0, linea ? RB.bajo.zocalo + RB.bajo.alto + RB.bajo.meson : b.alto ? (b.piso || 0) + b.alto : H, false);
      Object.assign(out[out.length - 1], { blq: SUELO.test(b.t), linea, bid: b.id, t: b.t });
    }
    zonasEsq(e, p).forEach(([a, c], i) => { add('q:' + i, 'la esquina (ahí solo va el esquinero mágico)', a, c, 0, RB.bajo.zocalo + RB.bajo.alto, false); out[out.length - 1].esq = true; });   // en las esquinas solo va el esquinero mágico
    if (e.tipo === 'cocina' && (z.bajos || z.altos)) {
      const lay = cocinaDe(e, p, z); let bi = 0, ai = 0;
      lay.bajos.forEach(m => { if (m.tipo === '_nevera') return; bi++; add('k:' + m.key, (/^torre/.test(m.tipo) ? 'la torre B' : 'B') + bi + ({ lavaplatos: ' (lavaplatos)', estufa: ' (estufa)', horno: ' (horno)' }[m.fijo] || ''), m.x, m.x + m.w, 0, lay.Z + (/^torre/.test(m.tipo) ? H - lay.Z : RB.bajo.alto), false); out[out.length - 1].kb = true; if (/^torre/.test(m.tipo)) out[out.length - 1].torre = true; });
      lay.altos.forEach(m => { ai++; const y0 = m.y0 || lay.alac0; add('k:' + m.key, 'A' + ai, m.x, m.x + m.w, y0, y0 + (m.h || lay.alac1 - lay.alac0), false); });
    }
    if (z.closet) { const lay = closetDe(e, p, z); lay.cuerpos.forEach(c => add('c:' + c.i, 'C' + (c.i + 1), c.x, c.x + c.w, 0, lay.top + lay.maletero, false)); }
    if (e.tipo === 'tv' && z.mueble) {
      const lay = tvDe(e, p, z);
      add('tvm', 'el mueble de TV', lay.x, lay.x + lay.ancho, lay.flotante ? lay.piso : 0, (lay.flotante ? lay.piso : Z) + lay.alto, true);
      lay.verts.forEach(v => add('v:' + v.lado, 'el vertical ' + (v.lado === 'izq' ? 'izquierdo' : 'derecho'), v.x, v.x + v.w, v.flotante ? v.piso : 0, v.piso + v.h, true));
      add('tv', 'el TV', lay.tv.x, lay.tv.x + lay.tv.w, lay.tv.y, lay.tv.y + lay.tv.h, true);
    }
    (z.sueltos || []).forEach((m, i) => add('s:' + m.id, 'S' + (i + 1), m.x, m.x + m.w, m.piso === Z ? 0 : m.piso, m.piso + m.h, true));
    return out;
  }
  function choquesDe(e, p, z) {
    const ps = piezasFrente(e, p, z), L = p.s.l, H = e.techo || ALTOS.techo, out = [];
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.movil && (a.x0 < -1 || a.x1 > L + 1 || a.y0 < -1 || a.y1 > H + 1)) out.push({ a, b: null });
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (a.esq || b.esq) {
          const q = a.esq ? a : b, o = a.esq ? b : a;
          if (o.bid && NO_ESQ.test(o.t) && Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1) out.push({ a: o, b: q });
          continue;
        }
        if (a.soloEsq || b.soloEsq) continue;
        if (a.kb && b.kb) { if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 3) out.push({ a, b }); continue; }   // dos muebles bajos que no caben uno al lado del otro (p. ej. fregadero de 800 y estufa muy pegados)
        if ((a.torre && b.t === 'ventana') || (b.torre && a.t === 'ventana')) { if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1) out.push(a.torre ? { a, b } : { a: b, b: a }); continue; }   // una torre no puede tapar la ventana
        if (!a.movil && !b.movil && !(a.blq && b.blq)) continue;   // dos elementos fijos solo chocan si los dos van en el piso (nevera, lavaplatos…)
        if ((a.linea && !b.blq) || (b.linea && !a.blq)) continue;
        if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1) out.push(a.movil ? { a, b } : { a: b, b: a });
      }
    }
    return out;
  }
  const blqCruzados = e => new Set(choquesEsp(e).flatMap(({ a, b }) => [a, b]).filter(x => x && x.bid).map(x => x.bid));
  const choquesEsp = e => paredes(e).flatMap(p => choquesDe(e, p, zonasDe(e, p.s)).map(c => ({ ...c, p })));
  function svgChoques(e, p, z, Y, u) {
    let s = '';
    for (const { a, b } of choquesDe(e, p, z)) {
      for (const r of [a, b]) if (r) s += `<rect class="cz-choque" x="${r.x0}" y="${Y(r.y1)}" width="${r.x1 - r.x0}" height="${r.y1 - r.y0}"/>`;
      s += `<text class="cz-choqt" x="${(a.x0 + a.x1) / 2}" y="${Y((a.y0 + a.y1) / 2)}" font-size="${u * 2}">⚠ se cruza</text>`;
    }
    return s;
  }
  /* distancia entre elementos fijos vecinos (nevera, estufa, lavaplatos…) cuando quedan cerca */
  const delPiso = (e, p) => e.bloques.filter(b => b.p === p.s.id && BLQ[b.t] && !BLQ[b.t].punto && b.t !== 'ventana');
  function vecinos(e, p) {
    const bs = delPiso(e, p).sort((a, b) => a.d - b.d), out = [];
    for (let i = 1; i < bs.length; i++) { const a = bs[i - 1], b = bs[i], g = b.d - (a.d + a.w); if (g > 0) out.push({ a, b, x0: a.d + a.w, x1: b.d, g }); }
    return out;
  }
  /* espacio a cada lado de un elemento: hasta el vecino o hasta la punta de la pared */
  function ladosDe(e, p, b) {
    const otros = delPiso(e, p).filter(x => x.id !== b.id);
    const izq = otros.filter(x => x.d + x.w <= b.d + 1).sort((x, y) => y.d + y.w - (x.d + x.w))[0], der = otros.filter(x => x.d >= b.d + b.w - 1).sort((x, y) => x.d - y.d)[0];
    return [{ x0: izq ? izq.d + izq.w : 0, x1: b.d, con: izq }, { x0: b.d + b.w, x1: der ? der.d : p.s.l, con: der }].map(v => ({ ...v, g: v.x1 - v.x0 })).filter(v => v.g > 0);
  }
  function svgDistancias(e, p, Y, u, alto0) {
    let s = '';
    const sel = ui.sel && ui.sel.k === 'blq' ? e.bloques.find(b => b.id === ui.sel.id && b.p === p.s.id) : null;
    const lista = sel ? ladosDe(e, p, sel).map(v => ({ ...v, on: true })).concat(vecinos(e, p).filter(v => v.a.id !== sel.id && v.b.id !== sel.id)) : vecinos(e, p);
    for (const v of lista) {
      const y = Y(alto0 + 180), m = (v.x0 + v.x1) / 2;
      s += `<g class="cz-dist ${v.on ? 'on' : ''}"><line x1="${v.x0}" y1="${y}" x2="${v.x1}" y2="${y}" stroke-width="${u * 0.3}"/><line x1="${v.x0}" y1="${y - u}" x2="${v.x0}" y2="${y + u}" stroke-width="${u * 0.3}"/><line x1="${v.x1}" y1="${y - u}" x2="${v.x1}" y2="${y + u}" stroke-width="${u * 0.3}"/>
        <text x="${m}" y="${y - u * 1.2}" font-size="${u * (v.on ? 2.3 : 1.8)}">${fmt(v.g)}</text></g>`;
    }
    return s;
  }
  function errHtml(e, p, z) {
    const cs = choquesDe(e, p, z);
    if (!cs.length) return '<div class="cz-errs"></div>';
    const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
    return `<div class="cz-errs"><p class="cz-error" role="alert">⚠ ${cs.map(({ a, b }) => !b ? `${cap(a.nombre)} se sale de la pared` : b.esq ? `${cap(a.nombre)} no puede ir en la esquina: ahí solo va el esquinero mágico` : `${cap(a.nombre)} se cruza con ${b.nombre}`).join(' · ')}. Muévelo con las flechas: no se puede seguir así.</p></div>`;
  }

  /* módulos sueltos de la pared: cualquier módulo de la biblioteca donde se necesite */
  const SU = () => CHBiblio.SUELTOS;
  function svgSueltos(e, p, z, Y, u) {
    let s = '';
    (z.sueltos || []).forEach((m, i) => {
      if (m.piso === RB.bajo.zocalo && /^(bajo|torre|closet|vertical)$/.test(m.cat)) s += `<rect class="cz-zoc" x="${m.x}" y="${Y(RB.bajo.zocalo)}" width="${m.w}" height="${RB.bajo.zocalo}"/>`;
      s += grupoMod({ ...m, key: m.id }, 'suelto', m.piso, m.h, CHBiblio.moduloSuelto(m), Y, u, CER, 'S' + (i + 1), 'suelto');
    });
    return s;
  }
  function panelSueltos(e, p, z) {
    const ls = z.sueltos || [], sel = ls.find(m => m.id === ui.suelto);
    const filas = `<div class="cz-sul">${ls.map((m, i) => `<button type="button" class="cz-sur ${m.id === ui.suelto ? 'on' : ''}" data-sus="${esc(m.id)}"><i class="cz-tag">S${i + 1}</i> ${esc(SU()[m.cat].n)} · ${esc(SU()[m.cat].tipos[m.tipo] || m.tipo)} · ${fmt(m.w)} × ${fmt(m.h)}</button>`).join('')}</div>`;
    let html = `<div class="cz-su"><div class="cz-clh"><b class="cz-zt ks">S · Módulos sueltos</b></div>${filas}`;
    if (sel) {
      const S = SU()[sel.cat], campo = (k, t) => `<label>${t}<span class="cz-numl"><input class="cz-num" data-suk="${k}" inputmode="numeric" value="${Math.round(sel[k])}"><span>mm</span></span></label>`;
      html += `<div class="cz-sueltof"><div class="cz-blh"><span class="cz-ptit">${esc(S.n)} <small>S${ls.indexOf(sel) + 1}</small></span>${dpad(p, true, 'msu')}</div>
        <label class="cz-clr ks"><span>Color ${muestra(sel.color || (/^(alto|maletero)$/.test(sel.cat) ? color2Esp(actual().e) || colorEsp(actual().e) : colorEsp(actual().e)))}</span><select data-sucol aria-label="Color del módulo suelto"><option value="">Igual que el espacio</option>${ctx.colores().map(x => `<option ${x.nombre === sel.color ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
        <label class="cz-clr ks"><span>Tipo</span><select data-sutipo>${Object.entries(S.tipos).map(([k, n]) => `<option value="${k}" ${k === sel.tipo ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <div class="cz-grid2">${campo('w', 'Ancho')}${campo('h', 'Alto')}${S.fijoF ? '' : campo('f', 'Fondo')}${campo('x', 'Desde la izquierda')}${campo('piso', 'Desde el piso')}</div>
        <div class="cz-acc"><button type="button" class="cz-link" data-sulisto>✓ Listo</button><button type="button" class="cz-link warn" data-suq>Quitar este módulo</button></div></div>`;
    }
    html += ui.suAgregar ? `<div class="cz-addesp">${Object.entries(SU()).map(([k, S]) => `<button class="btn btn-ghost btn-sm" type="button" data-sucat="${k}">${S.n}</button>`).join('')}</div>`
      : `<button class="btn btn-ghost btn-sm" type="button" data-suadd>+ Agregar módulo suelto</button>`;
    return html + '</div>';
  }
  function cambiarSuelto(fn) {
    const r = actual(); if (!r) return;
    const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid); if (!p) return;
    cambiar(e => { const zz = { ...zonasDe(e, p.s) }; zz.sueltos = (zz.sueltos || []).map(m => ({ ...m })); fn(zz.sueltos, p, e); e.paredes[pid] = zz; });
  }
  function moverSuelto(dir) {
    cambiarSuelto((ls, p, e) => {
      const m = ls.find(x => x.id === ui.suelto); if (!m) return;
      const H = e.techo || ALTOS.techo;
      if (dir === 'up' || dir === 'down') m.piso = clamp(m.piso + (dir === 'up' ? PASO : -PASO), 0, Math.max(0, H - m.h));
      else m.x = clamp(m.x + (dir === 'right' ? PASO : -PASO), 0, Math.max(0, p.s.l - m.w));
    });
    const r = actual(), p = paredes(r.e).find(x => x.s.id === ui.pared[r.e.id]), m = (zonasDe(r.e, p.s).sueltos || []).find(x => x.id === ui.suelto);
    if (m) root().querySelectorAll('[data-suk]').forEach(i => { i.value = Math.round(m[i.dataset.suk]); });
    redibujar();
  }
  /* textura de la madera elegida para puertas y frentes (patrón SVG con el recorte del catálogo) */
  function colorEsp(e) { const { c } = rutaQ(); return (e && e.color) || (c && c.color) || ''; }
  function maderaPat(color, id) {
    const i = MUESTRAS.indexOf(color); if (i < 0) return '';
    const T = 700;
    return `<pattern id="${id}" width="${T}" height="${T}" patternUnits="userSpaceOnUse"><image href="img/colores.jpg" x="${-(i % 6) * T}" y="${-Math.floor(i / 6) * T}" width="${6 * T}" height="${6 * T}" preserveAspectRatio="none"/></pattern>`;
  }
  const color2Esp = e => (e && e.color2 && e.color2 !== colorEsp(e) ? e.color2 : '');   // color de arriba (alacenas, maleteros, verticales del TV)
  let MAD = '', MAD2 = '', CER = false;   // MAD: ' mad' si hay textura de madera (abajo) · MAD2: la de arriba · CER: el espacio se ve cerrado (con puertas)
  let MADB = '';
  const ARRIBA_TXT = { cocina: 'Color de arriba (alacenas)', closet: 'Color de los maleteros', tv: 'Color de los verticales, la tabla y los listones', otro: 'Color de arriba (alacenas y maleteros)' };
  function selColor2(e, attr = 'data-color2') {
    return `<label class="cz-clr cz-c2"><span>${ARRIBA_TXT[e.tipo] || ARRIBA_TXT.otro} ${muestra(color2Esp(e) || colorEsp(e))}</span><select ${attr} aria-label="Color de arriba"><option value="">Igual que abajo${colorEsp(e) ? ' (' + esc(colorEsp(e)) + ')' : ''}</option>${ctx.colores().map(x => `<option ${x.nombre === e.color2 ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>`;
  }
  /* despiece separado por color cuando arriba va de otro color */

  /* cocina: módulos de la biblioteca (bajos, alacenas, torres) por pared */
  function esquinasDe(e, p) {
    for (const t of e.tramos) {
      const i = t.segs.findIndex(s => s.id === p.s.id); if (i < 0) continue;
      if (t.isla) return {};
      const conBajos = s => s && zonasDe(e, s).bajos !== false;
      return { ini: i > 0 && conBajos(t.segs[i - 1]), fin: i < t.segs.length - 1 && conBajos(t.segs[i + 1]) };
    }
    return {};
  }
  function cocinaDe(e, p, z) {
    const H = e.techo || ALTOS.techo, mod = z.mod || {};
    const lay = CHBiblio.distribuirCocina(p.s.l, H, e.bloques.filter(b => b.p === p.s.id), mod, esquinasDe(e, p));
    if (!z.altos) lay.altos = [];
    if (!z.bajos) lay.bajos = [];
    return lay;
  }
  const NOMBRE_FIJO = { lavaplatos: 'lavaplatos', estufa: 'estufa', horno: 'horno', nevera: 'nevera', esquina: 'esquina', ventana: 'sobre la ventana' };
  const arribaDe = (zona, m) => zona === 'alto' || zona === 'arriba' || (zona === 'suelto' && /^(alto|maletero)$/.test(m.cat));
  const ledSvg = (xi, wi, yTop, h, u) => `<g class="cz-led"><rect x="${xi + 4}" y="${yTop + 20}" width="${u * 0.45}" height="${Math.max(0, h - 40)}"/><rect x="${xi + wi - 4 - u * 0.45}" y="${yTop + 20}" width="${u * 0.45}" height="${Math.max(0, h - 40)}"/></g>`;
  function grupoMod(m, zona, y0, h, mod, Y, u, conPuertas, num, attr = 'mod') {
    const Gr = RB.grosor, x0 = m.x, xi = x0 + Gr, wi = m.w - 2 * Gr, on = attr === 'mod' ? ui.mod === m.key || ui.marc.s.has(m.key) : attr === 'vert' ? ui.marc.s.has('v' + m.key) : ui.suelto === m.key;
    const kz = zona === 'alto' ? 'ka' : zona === 'suelto' ? 'ks' : 'kb';
    const MAD = m.color && MUESTRAS.includes(m.color) ? ' mc' + MUESTRAS.indexOf(m.color) : arribaDe(zona, m) ? MAD2 : MADB;   // color propio del módulo, o el de abajo / arriba
    let s = `<g class="cz-modg ${kz} ${on ? 'sel' : ''}" data-${attr}="${m.key}">`;
    const cajaY0 = y0, cajaH = h;
    if (m.tipo !== 'ninguna') s += `<rect class="cz-mod${conPuertas ? MAD : ''}" x="${x0}" y="${Y(cajaY0 + cajaH)}" width="${m.w}" height="${cajaH}"/>`;
    if (conPuertas && m.tipo !== 'ninguna') s += `<rect class="cz-hueco" x="${xi}" y="${Y(cajaY0 + cajaH - Gr)}" width="${wi}" height="${Math.max(0, cajaH - 2 * Gr)}"/>`;   // abierto o con vidrio: se ve el hueco, no una puerta de madera
    const tapado = d => mod.it.some(x => x.k === 'puerta' && d.y >= x.y - 1 && d.y <= x.y + x.h + 1);   // detrás de una puerta de madera
    for (const it of mod.it) {
      const yb = y0 + it.y;
      if (conPuertas && tapado(it) && /^(ent|cubiertero|escurridor|canasta|basura|magic|tubo|zapato|pantalon|cajon|led)$/.test(it.k) && !(it.k === 'cajon' && !m.cat)) continue;   // cerrado: no se ve el interior
      if (it.k === 'led') s += ledSvg(xi, wi, Y(yb + it.h), it.h, u);
      if (conPuertas && it.k === 'cubiertero') continue;
      if (it.k === 'ent') s += `<rect class="cz-ent ${wi > RB.reengrueseDesde ? 'rg' : ''}" x="${xi}" y="${Y(yb + Gr)}" width="${wi}" height="${Gr}"/>`;
      if (it.k === 'cajon') s += `<rect class="cz-caj${CER ? MAD : ''}" x="${x0 + 1.5}" y="${Y(yb + it.h - 1.5)}" width="${m.w - 3}" height="${it.h - 3}"/><line class="cz-gola" x1="${x0 + 20}" y1="${Y(yb + it.h - 22)}" x2="${x0 + m.w - 20}" y2="${Y(yb + it.h - 22)}" stroke-width="${u * 0.3}"/>`;
      if (it.k === 'cubiertero') s += `<rect class="cz-cub" x="${xi + 20}" y="${Y(yb + it.h)}" width="${wi - 40}" height="${it.h}"/>`;
      if (it.k === 'puerta' || it.k === 'vidrio') {
        const px = x0 + (it.x || 0), pw = it.w || m.w;
        s += `<rect class="${it.k === 'vidrio' ? 'cz-vid' : conPuertas ? 'cz-pta' + MAD : 'cz-ptal'}" x="${px + RB.luz / 2}" y="${Y(yb + it.h - RB.luz / 2)}" width="${pw - RB.luz}" height="${it.h - RB.luz}"/>`;
      }
      if (it.k === 'horno' || it.k === 'micro') s += `<rect class="cz-horno" x="${xi + 10}" y="${Y(yb + it.h)}" width="${wi - 20}" height="${it.h}"/><rect class="cz-hvid" x="${xi + wi * 0.18}" y="${Y(yb + it.h * 0.78)}" width="${wi * 0.64}" height="${it.h * 0.5}"/>`;
      if (it.k === 'canasta') for (let k = 1; k <= 3; k++) s += `<rect class="cz-rej" x="${xi + 25}" y="${Y(yb + it.h * k / 3.4 + 60)}" width="${wi - 50}" height="${it.h / 6}"/>`;
      if (it.k === 'basura') s += `<rect class="cz-rej" x="${xi + 20}" y="${Y(yb + it.h * 0.75)}" width="${wi / 2 - 30}" height="${it.h * 0.6}"/><rect class="cz-rej" x="${xi + wi / 2 + 10}" y="${Y(yb + it.h * 0.75)}" width="${wi / 2 - 30}" height="${it.h * 0.6}"/>`;
      if (it.k === 'magic') s += `<path class="cz-rej" d="M${x0 + it.x + 30},${Y(yb + it.h * 0.3)} q${(it.w - 60) / 2},${-it.h * 0.25} ${it.w - 60},0 M${x0 + it.x + 30},${Y(yb + it.h * 0.7)} q${(it.w - 60) / 2},${-it.h * 0.25} ${it.w - 60},0"/>`;
      if (it.k === 'escurridor') { s += `<line class="cz-esc" x1="${xi + 20}" y1="${Y(yb)}" x2="${xi + wi - 20}" y2="${Y(yb)}" stroke-width="${u * 0.35}"/>`; for (let x = xi + 50; x < xi + wi - 30; x += 45) s += `<line class="cz-esc" x1="${x}" y1="${Y(yb)}" x2="${x}" y2="${Y(yb + 170)}" stroke-width="${u * 0.2}"/>`; }
      if (it.k === 'tubo') s += `<line class="cz-tubo" x1="${xi + 30}" y1="${Y(yb)}" x2="${xi + wi - 30}" y2="${Y(yb)}" stroke-width="${u * 0.6}"/>`;
      if (it.k === 'zapato') s += `<line class="cz-zap" x1="${xi}" y1="${Y(yb)}" x2="${xi + wi}" y2="${Y(yb + 70)}" stroke-width="${Gr}"/>`;
      if (it.k === 'pantalon') for (let x = xi + 40; x < xi + wi - 30; x += 60) s += `<line class="cz-tubo" x1="${x}" y1="${Y(yb + it.h - 40)}" x2="${x}" y2="${Y(yb + 100)}" stroke-width="${u * 0.3}"/>`;
      if (it.k === 'pasacables') s += `<circle class="cz-pas" cx="${x0 + m.w / 2}" cy="${Y(y0 + h - 60)}" r="30"/>`;
      if (it.k === 'oculto') s += `<rect class="cz-ocul" x="${x0 + it.x}" y="${Y(yb + it.h)}" width="${it.w}" height="${it.h}"/><text class="cz-ztit" x="${x0 + it.x + it.w / 2}" y="${Y(yb + it.h / 2)}" font-size="${u * 1.5}" style="text-anchor:middle">${it.txt}</text>`;
      if (it.k === 'entfijo') s += `<rect class="cz-ent" x="${xi}" y="${Y(yb + Gr)}" width="${wi}" height="${Gr}"/>`;
      if (it.k === 'campanaEmp') s += `<rect class="cz-campe" x="${x0 + (m.w - it.w) / 2}" y="${Y(yb + it.h)}" width="${it.w}" height="${it.h}"/><text class="cz-campt" x="${x0 + m.w / 2}" y="${Y(yb) + u * 2.2}" font-size="${u * 1.5}">campana ${(it.nom || it.w) / 10} cm</text>`;
      if (it.k === 'campana') s += `<path class="cz-camp" d="M${x0 + m.w * 0.1},${Y(yb + it.h * 0.05)} L${x0 + m.w * 0.9},${Y(yb + it.h * 0.05)} L${x0 + m.w * 0.62},${Y(yb + it.h * 0.45)} L${x0 + m.w * 0.62},${Y(yb + it.h)} L${x0 + m.w * 0.38},${Y(yb + it.h)} L${x0 + m.w * 0.38},${Y(yb + it.h * 0.45)} Z"/>`;
    }
    s += `<text class="cz-cnum ${kz}" x="${x0 + m.w / 2}" y="${Y(y0 + h) + u * 1.8}" font-size="${u * 1.6}">${num}</text></g>`;
    return s;
  }
  function svgCocina(e, p, z, Y, u, H) {
    const lay = cocinaDe(e, p, z), cfg = z.mod || {}, esq = esquinasDe(e, p);
    let s = '', bi = 0, ai = 0;
    if (esq.ini) {   // los muebles de la otra pared, vistos de lado
      if (z.bajos) s += `<rect class="cz-zoc" x="0" y="${Y(lay.Z)}" width="${RB.bajo.fondo}" height="${lay.Z}"/><rect class="cz-lado${CER ? MAD : ''}" x="0" y="${Y(lay.top0)}" width="${RB.bajo.fondo}" height="${RB.bajo.alto}"/><rect class="cz-meson" x="0" y="${Y(lay.meson)}" width="${RB.bajo.fondo + 20}" height="${lay.meson - lay.top0}"/><text class="cz-ztit" x="${RB.bajo.fondo / 2}" y="${Y(lay.Z + RB.bajo.alto / 2)}" font-size="${u * 1.5}" style="text-anchor:middle">esquinero</text>`;
      if (z.altos && lay.alac1 > lay.alac0) s += `<rect class="cz-lado${CER ? MAD : ''}" x="0" y="${Y(lay.alac1)}" width="${RB.alacena.fondo}" height="${lay.alac1 - lay.alac0}"/><text class="cz-ztit" x="${RB.alacena.fondo / 2}" y="${Y((lay.alac0 + lay.alac1) / 2)}" font-size="${u * 1.4}" style="text-anchor:middle">esquinera</text>`;
    }
    for (const m of lay.bajos) {
      if (m.tipo === '_nevera') {
        s += `<rect class="cz-mod" x="${m.x}" y="${Y(H)}" width="${RB.grosor}" height="${H - lay.Z}"/><rect class="cz-mod" x="${m.x + m.w - RB.grosor}" y="${Y(H)}" width="${RB.grosor}" height="${H - lay.Z}"/>`;
        continue;
      }
      bi++;
      const torre = /^torre/.test(m.tipo), h = torre ? H - lay.Z : RB.bajo.alto;
      s += `<rect class="cz-zoc" x="${m.x}" y="${Y(lay.Z)}" width="${m.w}" height="${lay.Z}"/>`;
      s += grupoMod({ ...m, color: (cfg.col || {})[m.key] }, 'bajo', lay.Z, h, CHBiblio.moduloCocina(m.tipo, 'bajo', m.w, h), Y, u, CER, 'B' + bi);
      if (!torre) s += `<rect class="cz-meson" x="${m.x}" y="${Y(lay.meson)}" width="${m.w}" height="${lay.meson - lay.top0}"/>`;
    }
    for (const m of lay.altos) {
      ai++;
      const y0 = m.y0 || lay.alac0, h = m.h || lay.alac1 - lay.alac0;
      s += grupoMod({ ...m, color: (cfg.col || {})[m.key] }, 'alto', y0, h, CHBiblio.moduloCocina(m.tipo, 'alto', m.w, h, { campana: lay.campana }), Y, u, CER, 'A' + ai);
    }
    if (e.led !== false) for (const m of lay.altos) if (!/^(campana|sobre-nevera|ninguna)$/.test(m.tipo) && !m.y0) s += `<rect class="cz-ledb" x="${m.x}" y="${Y(lay.alac0)}" width="${m.w}" height="${u * 0.45}"/>`;   // luz bajo las alacenas
    for (const r of lay.rellenos) {
      const y0 = r.zona === 'alto' ? lay.alac0 : lay.Z, h = r.zona === 'alto' ? lay.alac1 - lay.alac0 : RB.bajo.alto;
      if (r.zona === 'alto' && !z.altos) continue;
      s += `<rect class="cz-rell" x="${r.x}" y="${Y(y0 + h)}" width="${r.w}" height="${h}"/>`;
    }
    return s;
  }
  function panelCocina(e, p, z) {
    const lay = cocinaDe(e, p, z), cfg = z.mod || {};
    const bajos = lay.bajos.filter(m => m.tipo !== '_nevera');
    if (!bajos.length && !lay.altos.length) return {};
    const opt = (dic, sel) => Object.entries(dic).map(([k, n]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${n}</option>`).join('');
    const col = cfg.col || {}, base = colorEsp(e), arriba = color2Esp(e) || base;
    const fila = (m, num, dic, attr) => `<div class="cz-clr cz-fila ${attr} ${ui.mod === m.key ? 'on' : ''}">${casilla({ k: m.key, cod: num })}<span><i class="cz-tag">${num}</i> ${fmt(m.w)} mm${m.fijo ? ' · ' + NOMBRE_FIJO[m.fijo] : ''}${col[m.key] ? ' ' + muestra(col[m.key]) : ''}</span><select data-${attr}="${m.key}" aria-label="Módulo ${num}">${opt(dic, m.tipo)}</select></div>`;
    const cuenta = {}; bajos.forEach(m => { if (m.tramo != null) cuenta[m.tramo] = (cuenta[m.tramo] || 0) + 1; });
    const mods = bajos.map(m => CHBiblio.moduloCocina(m.tipo, 'bajo', m.w, /^torre/.test(m.tipo) ? (e.techo || ALTOS.techo) - lay.Z : RB.bajo.alto))
      .concat(lay.altos.map(m => CHBiblio.moduloCocina(m.tipo, 'alto', m.w, m.h || lay.alac1 - lay.alac0, { campana: lay.campana })));
    const n = k => mods.reduce((a, m) => a + m.it.filter(x => x.k === k).length, 0);
    const M = { colores: listaColores(e, p) };
    if (bajos.length) M.bajos = `<div class="cz-cl" data-v="bajos">
      ${lay.libres.map(([a, b], ti) => `<div class="cz-clh cz-tramo"><span>Espacio libre ${ti + 1} · ${fmt(b - a)} mm</span><div class="wz-cnt"><button type="button" data-kn="${ti}" data-kd="-1" aria-label="Menos módulos">−</button><b>${cuenta[ti] || 0}</b><button type="button" data-kn="${ti}" data-kd="1" aria-label="Más módulos">+</button></div></div>`).join('')}
      ${bajos.map((m, i) => fila(m, 'B' + (i + 1), CHBiblio.BAJOS, 'kb')).join('')}${barraColor()}</div>`;
    let html = '';
    if (lay.altos.length) html += `${lay.altos.map((m, i) => fila(m, 'A' + (i + 1), CHBiblio.ALTAS, 'ka')).join('')}`;
    if (lay.altos.some(m => m.tipo === 'campana')) {
      const C = RB.campana, cp = lay.campana, o = (arr, v) => arr.map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${x / 10} cm</option>`).join('');
      html += `<div class="cz-grid2 cz-campf"><label class="cz-clr ka"><span>Campana empotrada · ancho</span><select data-kcamp="w" aria-label="Ancho de la campana">${o(C.anchos, cp.w)}</select></label><label class="cz-clr ka"><span>Alto de la campana</span><select data-kcamp="h" aria-label="Alto de la campana">${o(C.altos, cp.h)}</select></label></div>
        <p class="cz-hint">El mueble de la campana no lleva piso: laterales, techo y un entrepaño que sostiene la campana.</p>`;
    }
    if (html) M.altos = `<div class="cz-cl" data-v="altos">${html}${barraColor()}</div>`;
    html = `<p class="cz-hint cz-clres">${bajos.length} bajos · ${lay.altos.length} alacenas · ${n('cajon')} cajones · ${n('puerta') + n('vidrio')} puertas · ${n('ent')} entrepaños${n('escurridor') ? ' · platero' : ''} · mesón a ${fmt(lay.meson)} mm</p>`;
    M.resumen = `<div class="cz-cl" data-v="resumen">${html}</div>`;
    return M;
  }
  /* despiece de una pared por color (lo usa la cotización dentro de Proyectos: operacion.js) */
  /* todo lo que se fabrica en una pared, mueble por mueble, con su color y su despiece. De aquí salen los colores por módulo, el despiece,
     el presupuesto (propuestas.js) y los planos del taller (planos.js). k = clave para guardar su color; n = cuánto cuenta como módulo */
  function partesPared(e, p) {
    const z = zonasDe(e, p.s), base = colorEsp(e), arriba = color2Esp(e) || base, out = [], H = e.techo || ALTOS.techo;
    const col = e.tipo === 'cocina' ? (z.mod || {}).col : e.tipo === 'tv' ? (z.tv || {}).col : (z.cl || {}).col, C = col || {};
    const add = (k, cod, grupo, nombre, def, d, mas = {}) => out.push({ k, cod, grupo, nombre, def, color: (k && C[k]) || def, propio: !!(k && C[k]), d, n: 1, ...mas });
    if (e.tipo === 'cocina' && (z.bajos || z.altos)) {
      const lay = cocinaDe(e, p, z), nada = { ...lay, bajos: [], altos: [], rellenos: [] }, D = x => CHBiblio.despieceCocina({ ...nada, ...x }, H); let b = 0, a = 0;
      for (const m of lay.bajos) m.tipo === '_nevera' ? add('', '', 'bajos', 'Laterales de la nevera', base, D({ bajos: [m] }), { n: 0, m }) : add(m.key, 'B' + (++b), 'bajos', CHBiblio.BAJOS[m.tipo] || 'Mueble bajo', base, D({ bajos: [m] }), { m, torre: /^torre/.test(m.tipo) });
      for (const m of lay.altos) { a++; if (m.tipo !== 'ninguna') add(m.key, 'A' + a, 'alacenas', CHBiblio.ALTAS[m.tipo] || 'Alacena', arriba, D({ altos: [m] }), { m }); }
      for (const q of lay.rellenos) add('', '', q.zona === 'alto' ? 'alacenas' : 'bajos', 'Relleno', q.zona === 'alto' ? arriba : base, D({ rellenos: [q] }), { n: 0 });
    }
    if (z.closet) {
      const lay = closetDe(e, p, z), tp = (z.cl || {}).tipoP, corr = tp === 'corredizas', walk = tp === 'walkin', M = CHBiblio.MODULOS;
      for (const c of lay.cuerpos) add('c' + c.i, 'C' + (c.i + 1), 'cuerpos', CHBiblio.DIST[c.dist], base, M.closet.despiece({ w: c.w, h: lay.alto, f: lay.fondo, dist: c.dist, puertas: !corr && !walk, opt: c.opt }), { m: c });
      if (lay.maletero) for (const c of lay.cuerpos) add('m' + c.i, 'MA' + (c.i + 1), 'maleteros', 'Maletero', arriba, CHBiblio.despieceMaletero({ w: c.w, h: lay.maletero, f: lay.fondo, puertas: !walk }), { n: 0.5, m: c });
      if (corr && lay.cuerpos.length) { const a = lay.cuerpos[0].x, b = lay.cuerpos[lay.cuerpos.length - 1]; add('pc', 'PC', 'puertas', 'Puertas corredizas', base, CHBiblio.corredizas(b.x + b.w - a, lay.alto), { n: 0 }); }
      bajosVentana(e, p, z).forEach((v, i) => add('bv' + i, 'BV' + (i + 1), 'bajo la ventana', CHBiblio.BAJO_VENTANA[v.tipo], base, CHBiblio.moduloBajoVentana(v.tipo, v.w, v.h, lay.fondo), { m: v }));
    }
    if (e.tipo === 'tv' && z.mueble) {
      const lay = tvDe(e, p, z), nada = { ...lay, mods: [], verts: [], tabla: null, rec: null };
      for (const m of lay.mods) add('m' + m.i, 'M' + (m.i + 1), 'mueble', CHBiblio.TVTIPOS[m.tipo], base, CHBiblio.moduloTV(m.tipo, m.w, lay.alto, lay.fondo), { m });
      add('', '', 'mueble', lay.flotante ? 'Anclaje del mueble' : 'Zócalo', base, CHBiblio.despieceTV(nada, 'abajo'), { n: 0 });
      lay.verts.forEach((v, i) => add('v' + v.lado, 'V' + (i + 1), 'verticales', CHBiblio.VERTICAL[v.tipo], arriba, CHBiblio.moduloVertical(v.tipo, v.w, v.h, v.f, v.apoyo), { m: v }));
      if (lay.tabla) add('tabla', 'T', 'tabla', 'Tabla detrás del TV', arriba, CHBiblio.despieceTV({ ...nada, tabla: lay.tabla }, 'arriba'), { n: 0.5 });
      if (lay.rec) add('rec', 'L', 'listones', 'Recubrimiento con listones', arriba, CHBiblio.despieceTV({ ...nada, rec: lay.rec }, 'arriba'), { n: 2 });
    }
    (z.sueltos || []).forEach((m, i) => { const S = SU()[m.cat], def = /^(alto|maletero)$/.test(m.cat) ? arriba : base; out.push({ k: '', cod: 'S' + (i + 1), grupo: 'sueltos', nombre: `${S.n}: ${S.tipos[m.tipo] || m.tipo}`, def, color: m.color || def, propio: !!m.color, d: CHBiblio.moduloSuelto(m), n: 1, m }); });
    return out;
  }
  const claseDe = (e, p, k, def) => { const c = colorDe(e, p, k, ''); return MUESTRAS.includes(c) ? ' mc' + MUESTRAS.indexOf(c) : def; };
  const colorDe = (e, p, k, def) => { const z = zonasDe(e, p.s), c = ((e.tipo === 'cocina' ? z.mod : e.tipo === 'tv' ? z.tv : z.cl) || {}).col || {}; return c[k] || def; };
  /* despiece de una pared separado por color (se ve en Proyectos) */
  function despiecePared(e, p) {
    const por = new Map(); partesPared(e, p).forEach(x => { if (!por.has(x.color)) por.set(x.color, []); por.get(x.color).push(x); });
    return [...por].map(([c, xs]) => (por.size > 1 ? `<h4 class="cz-dcol">${muestra(c)} ${esc(c || 'Color por definir')} · ${[...new Set(xs.map(x => x.grupo))].join(' y ')}</h4>` : '') + tablaDespiece(CHBiblio.juntar(xs.map(x => x.d)))).join('');
  }

  /* cambiar el color de varios módulos a la vez: se marcan con la casilla (o tocándolos en el dibujo desde la tarjeta Colores) y se escoge el color */
  const marcados = () => { const r = actual(), k = r ? r.e.id + '/' + ui.pared[r.e.id] : ''; if (ui.marc.de !== k) ui.marc = { de: k, s: new Set() }; return ui.marc.s; };
  const casilla = x => `<label class="cz-mk"><input type="checkbox" data-marc="${esc(x.k)}" ${marcados().has(x.k) ? 'checked' : ''} aria-label="Marcar ${x.cod} para cambiarle el color"></label>`;
  function barraColor() {
    const n = marcados().size; if (!n) return '';
    return `<div class="cz-aplica" role="group" aria-label="Color de los módulos marcados"><b>${n === 1 ? '1 marcado' : n + ' marcados'}</b><select data-mcolor aria-label="Color para los marcados"><option value="" selected disabled>Escoge el color…</option><option value="-">Quitar color propio</option>${ctx.colores().map(x => `<option value="${esc(x.nombre)}">${esc(x.nombre)}</option>`).join('')}</select><button type="button" class="cz-link" data-mnada>Desmarcar</button></div>`;
  }
  const TIT_G = { bajos: 'Muebles de abajo', alacenas: 'Alacenas', cuerpos: 'Cuerpos', maleteros: 'Maleteros', puertas: 'Puertas corredizas', 'bajo la ventana': 'Bajo la ventana', mueble: 'Módulos del mueble', verticales: 'Verticales', tabla: 'Tabla del TV', listones: 'Listones' };
  function listaColores(e, p) {
    const L = partesPared(e, p).filter(x => x.k), gs = [...new Set(L.map(x => x.grupo))], s = marcados();
    return `${gs.map(g => { const xs = L.filter(x => x.grupo === g), todos = xs.every(x => s.has(x.k)); return `<div class="cz-mg"><div class="cz-clh"><b>${TIT_G[g] || g}</b>${xs.length > 1 ? `<button type="button" class="cz-link" data-mgrupo="${esc(xs.map(x => x.k).join('|'))}">${todos ? 'Desmarcar' : 'Marcar todos'}</button>` : ''}</div>
      <div class="cz-mks">${xs.map(x => `<label class="cz-mch ${s.has(x.k) ? 'on' : ''}"><input type="checkbox" data-marc="${esc(x.k)}" ${s.has(x.k) ? 'checked' : ''}><span>${x.cod}</span>${muestra(x.color)}</label>`).join('')}</div></div>`; }).join('')}${barraColor()}
      <p class="cz-hint">Marca uno o varios módulos (aquí o tocándolos en el dibujo) y escoge su color.</p>`;
  }
  function tablaDespiece(d) {
    return `<div class="cz-desp"><table><thead><tr><th>Pieza</th><th>Cant.</th><th>Largo × ancho</th><th>Gr.</th><th>Cantos</th></tr></thead><tbody>${
      d.piezas.map(x => `<tr><td>${esc(x.nombre)}${x.detalle ? `<small>${esc(x.detalle)}</small>` : ''}</td><td>${x.cant}</td><td>${fmt(x.largo)} × ${fmt(x.ancho)}</td><td>${x.grosor}</td><td>${esc(x.cantos)}</td></tr>`).join('')}</tbody></table>
      <p class="cz-hint"><b>Herrajes:</b> ${d.herrajes.map(h => `${h.unidad === 'm' ? String(h.cant).replace('.', ',') : h.cant} ${esc(h.nombre)}`).join(' · ') || 'ninguno'}</p>
      <p class="cz-hint">Por proyecto: ${RB.porProyecto.map(h => `${h.cant} ${esc(h.nombre.toLowerCase())}`).join(' · ')} (va una vez en la cotización, no por módulo).</p></div>`;
  }

  /* mueble de TV: módulos (dos con puertas y uno vacío), altura en la pared, TV y recubrimiento con listones */
  const tvDe = (e, p, z) => CHBiblio.distribuirTV(p.s.l, e.techo || ALTOS.techo, z.tv || {});
  function svgTV(e, p, z, Y, u, H) {
    const lay = tvDe(e, p, z), cfg = z.tv || {}, Gr = RB.grosor;
    let s = '';
    if (lay.rec) {
      const r = lay.rec;
      s += '<g class="cz-tvsel" data-tvfoco="rec">';
      if (r.fondo) s += `<rect class="cz-recf" x="${r.x}" y="${Y(r.y + r.h)}" width="${r.w}" height="${r.h}"/>`;
      for (let k = 0; k < r.n; k++) s += `<rect class="cz-lis${claseDe(e, p, 'rec', MAD2)}" x="${r.x0 + k * (r.la + r.sep)}" y="${Y(r.y + r.h)}" width="${r.la}" height="${r.h}"/>`;
      s += '</g>';
    }
    const luzQ = e.led !== false && (lay.tabla || lay.rec); if (luzQ) s += `<g class="cz-led"><rect x="${luzQ.x - u * 0.7}" y="${Y(luzQ.y + luzQ.h)}" width="${u * 0.6}" height="${luzQ.h}"/><rect x="${luzQ.x + luzQ.w + u * 0.1}" y="${Y(luzQ.y + luzQ.h)}" width="${u * 0.6}" height="${luzQ.h}"/></g>`;   // luz detrás del panel
    if (lay.tabla) s += `<g class="cz-tvsel" data-tvfoco="tabla"><rect class="cz-tabla${claseDe(e, p, 'tabla', MAD2)}" x="${lay.tabla.x}" y="${Y(lay.tabla.y + lay.tabla.h)}" width="${lay.tabla.w}" height="${lay.tabla.h}"/></g>`;
    s += `<g class="cz-tvsel" data-tvfoco="tv"><rect class="cz-tvp" x="${lay.tv.x}" y="${Y(lay.tv.y + lay.tv.h)}" width="${lay.tv.w}" height="${lay.tv.h}" rx="12"/><text class="cz-tvt" x="${lay.tv.x + lay.tv.w / 2}" y="${Y(lay.tv.y + lay.tv.h / 2)}" font-size="${u * 2.2}">TV ${cfg.tvW ? fmt(lay.tv.w) + ' × ' + fmt(lay.tv.h) : (cfg.pulg || 55) + '"'}</text></g>`;
    if (!lay.flotante) s += `<rect class="cz-zoc" x="${lay.x}" y="${Y(RB.bajo.zocalo)}" width="${lay.ancho}" height="${RB.bajo.zocalo}"/>`;
    const y0 = lay.flotante ? lay.piso : RB.bajo.zocalo;
    for (const m of lay.mods) {
      const mod = CHBiblio.moduloTV(m.tipo, m.w, lay.alto, lay.fondo), on = ui.cuerpo === m.i || ui.marc.s.has('m' + m.i), MT = claseDe(e, p, 'm' + m.i, MAD), xi = m.x + Gr, wi = m.w - 2 * Gr;
      s += `<g class="cz-modg kb ${on ? 'sel' : ''}" data-tvm="${m.i}"><rect class="cz-mod${CER ? MT : ''}" x="${m.x}" y="${Y(y0 + lay.alto)}" width="${m.w}" height="${lay.alto}"/>`;
      if (CER) s += `<rect class="cz-hueco" x="${xi}" y="${Y(y0 + lay.alto - Gr)}" width="${wi}" height="${lay.alto - 2 * Gr}"/>`;
      for (const it of mod.it) {
        const yb = y0 + it.y;
        if (CER && it.k === 'ent' && mod.it.some(x => x.k === 'puerta')) continue;
        if (it.k === 'led') s += ledSvg(xi, wi, Y(yb + it.h), it.h, u);
        if (it.k === 'ent') s += `<rect class="cz-ent" x="${xi}" y="${Y(yb + Gr)}" width="${wi}" height="${Gr}"/>`;
        if (it.k === 'cajon') s += `<rect class="cz-caj${CER ? MT : ''}" x="${m.x + 1.5}" y="${Y(yb + it.h - 1.5)}" width="${m.w - 3}" height="${it.h - 3}"/><line class="cz-gola" x1="${m.x + 20}" y1="${Y(yb + it.h - 22)}" x2="${m.x + m.w - 20}" y2="${Y(yb + it.h - 22)}" stroke-width="${u * 0.3}"/>`;
        if (it.k === 'puerta') s += `<rect class="${CER ? 'cz-pta' + MT : 'cz-ptal'}" x="${m.x + (it.x || 0) + RB.luz / 2}" y="${Y(yb + it.h - RB.luz / 2)}" width="${(it.w || m.w) - RB.luz}" height="${it.h - RB.luz}"/>`;
        if (it.k === 'pasacables') s += `<circle class="cz-pas" cx="${m.x + m.w / 2}" cy="${Y(y0 + lay.alto - 60)}" r="30"/>`;
      }
      s += `<text class="cz-cnum kb" x="${m.x + m.w / 2}" y="${Y(y0) + u * 2}" font-size="${u * 1.6}">M${m.i + 1}</text></g>`;
    }
    lay.verts.forEach((v, i) => {
      if (v.apoyo === 'piso') s += `<rect class="cz-zoc" x="${v.x}" y="${Y(RB.bajo.zocalo)}" width="${v.w}" height="${RB.bajo.zocalo}"/>`;
      s += grupoMod({ x: v.x, w: v.w, tipo: v.tipo, key: v.lado, color: colorDe(e, p, 'v' + v.lado, '') }, 'arriba', v.piso, v.h, CHBiblio.moduloVertical(v.tipo, v.w, v.h, v.f, v.apoyo), Y, u, CER, 'V' + (i + 1), 'vert');
    });
    if (lay.flotante) s += `<line class="cz-cota" x1="${lay.x - u * 2}" y1="${Y(0)}" x2="${lay.x - u * 2}" y2="${Y(lay.piso)}" stroke-width="${u * 0.25}"/><text class="cz-ztit" x="${lay.x - u * 2.6}" y="${Y(lay.piso / 2)}" font-size="${u * 1.6}" style="text-anchor:end">${fmt(lay.piso)}</text>`;
    return s;
  }
  function panelTV(e, p, z) {
    const lay = tvDe(e, p, z), cfg = z.tv || {};
    const campo = (k, t, v, unidad = 'mm') => `<label>${t}<span class="cz-numl"><input class="cz-num" data-tvk="${k}" inputmode="numeric" value="${v}"><span>${unidad}</span></span></label>`;
    const opts = sel => Object.entries(CHBiblio.TVTIPOS).map(([k, n]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${n}</option>`).join('');
    const mod = lay.mods.map(m => CHBiblio.moduloTV(m.tipo, m.w, lay.alto, lay.fondo));
    const n = k => mod.reduce((a, m) => a + m.it.filter(x => x.k === k).length, 0);
    return { colores: listaColores(e, p),
      mueble: `<div class="cz-tv"><div class="cz-tvb" data-foco="mueble"><div class="cz-blh"><span class="cz-ptit">Mueble de TV <small>${lay.flotante ? 'flotante' : 'sobre zócalo'}</small></span>${dpad(p, true, 'mt')}</div>
      <div class="cz-grid2">${campo('ancho', 'Ancho del mueble', lay.ancho)}${campo('piso', 'Desde el piso (0 = zócalo)', lay.piso)}${campo('x', 'Desde la izquierda', Math.round(lay.x))}${campo('alto', 'Alto', lay.alto)}${campo('fondo', 'Fondo', lay.fondo)}</div></div></div>`,
      mods: `<div class="cz-cl" data-v="mods"><div class="cz-clh"><b class="cz-zt kb">Módulos del mueble</b><div class="wz-cnt"><button type="button" data-tvn="-1" aria-label="Menos módulos">−</button><b>${lay.mods.length}</b><button type="button" data-tvn="1" aria-label="Más módulos">+</button></div></div>
      ${lay.mods.map(m => `<label class="cz-clr kb ${ui.cuerpo === m.i ? 'on' : ''}"><span><i class="cz-tag">M${m.i + 1}</i> ${fmt(m.w)} mm</span><select data-tvdist="${m.i}" aria-label="Módulo ${m.i + 1}">${opts(m.tipo)}</select></label>`).join('')}</div>`,
      tv: `<div class="cz-tv"><div class="cz-tvb" data-foco="tv"><div class="cz-blh"><span class="cz-ptit">TV <small>muévelo con las flechas</small></span>${dpad(p, true, 'mp')}</div>
        <div class="cz-grid2">${campo('pulg', 'Tamaño del TV', cfg.pulg || 55, 'pulgadas')}${campo('tvW', 'Ancho del TV', lay.tv.w)}${campo('tvH', 'Alto del TV', lay.tv.h)}</div>
        <label class="cz-sw"><input type="checkbox" data-tvtabla ${lay.tabla ? 'checked' : ''}><span>Tabla detrás del TV (${RB.tv.tablaExtra / 10} cm más por cada lado)${lay.tabla ? ` · ${fmt(lay.tabla.w)} × ${fmt(lay.tabla.h)} mm` : ''}</span></label></div></div>`,
      vert: `<div class="cz-tv"><label class="cz-clr"><span>Mueble vertical</span><select data-tvsel="vLado" aria-label="Mueble vertical"><option value="">No lleva</option>${[['izq', 'A la izquierda'], ['der', 'A la derecha'], ['ambos', 'A los dos lados']].map(([k, n]) => `<option value="${k}" ${cfg.vLado === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      ${cfg.vLado ? lay.verts.map(v => `<div class="cz-tvb" data-foco="v:${v.lado}"><div class="cz-blh"><span class="cz-ptit">Vertical ${v.lado === 'izq' ? 'izquierdo' : 'derecho'} <small data-vpos="${v.lado}">${posVert(v, lay)}</small></span>${dpad(p, true, v.lado === 'izq' ? 'mvi' : 'mvd')}</div></div>`).join('') : ''}
      ${cfg.vLado ? `<label class="cz-clr"><span>Tipo de vertical</span><select data-tvsel="vTipo">${Object.entries(CHBiblio.VERTICAL).map(([k, n]) => `<option value="${k}" ${(cfg.vTipo || 'mixto') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <div class="cz-grid2">${campo('vAncho', 'Ancho del vertical', lay.verts[0].w)}${campo('vAlto', 'Alto del vertical', lay.verts[0].h)}${campo('vPiso', `Desde el piso (${fmt((lay.flotante ? lay.piso : RB.bajo.zocalo) + lay.alto)} = sobre el mueble)`, lay.verts[0].piso)}${campo('vFondo', 'Fondo del vertical', lay.verts[0].f)}</div>` : ''}</div>`,
      rec: `<div class="cz-tv"><label class="cz-sw"><input type="checkbox" data-tvrec ${cfg.rec ? 'checked' : ''}><span>Recubrimiento de pared con listones</span></label>
      ${cfg.rec ? `<div class="cz-tvb" data-foco="rec"><div class="cz-blh"><span class="cz-ptit">Recubrimiento <small>muévelo con las flechas</small></span>${dpad(p, true, 'mr')}</div>
        <div class="cz-grid2">${campo('recAncho', 'Ancho a cubrir', lay.rec.w)}${campo('recAlto', 'Alto a cubrir', lay.rec.h)}${campo('recX', 'Desde la izquierda', Math.round(lay.rec.x))}${campo('recDesde', 'Desde el piso', lay.rec.y)}${campo('lisAncho', 'Ancho del listón', lay.rec.la)}${campo('lisSep', 'Separación entre listones', lay.rec.sep)}</div>
        <label class="cz-sw"><input type="checkbox" data-tvfondo ${lay.rec.fondo ? 'checked' : ''}><span>Con tablero de fondo detrás de los listones</span></label></div>` : ''}</div>`,
      resumen: `<div class="cz-cl" data-v="resumen"><p class="cz-hint cz-clres">${lay.mods.length} módulos de ${fmt(lay.alto)} × ${fmt(lay.fondo)} · ${n('puerta')} puertas · ${n('cajon')} cajones · TV de ${fmt(lay.tv.w)} × ${fmt(lay.tv.h)} mm${lay.rec ? ` · ${lay.rec.n} listones de ${lay.rec.la} mm cada ${lay.rec.sep} mm` : ''}</p></div>` };
  }
  const posVert = (v, lay) => `${fmt(v.x)} desde la izquierda · ${v.apoyo === 'mueble' ? 'sobre el mueble' : fmt(v.piso) + ' del piso'}`;
  function cambiarTV(fn) {
    const r = actual(); if (!r) return;
    const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid); if (!p) return;
    const lay0 = tvDe(r.e, p, zonasDe(r.e, p.s));
    cambiar(e => { const zz = { ...zonasDe(e, p.s) }, tv = { ...(zz.tv || {}) }; fn(tv, lay0, p); zz.tv = tv; e.paredes[pid] = zz; });
  }
  function moverPantalla(dir) {
    cambiarTV((tv, lay) => {
      if (dir === 'up' || dir === 'down') tv.tvY = Math.max(0, lay.tv.y + (dir === 'up' ? PASO : -PASO));
      else tv.tvX = Math.max(0, lay.tv.x + (dir === 'right' ? PASO : -PASO));
    });
    redibujar();
  }
  function moverVertical(lado, dir) {
    cambiarTV((tv, lay) => {
      const v = lay.verts.find(x => x.lado === lado); if (!v) return;
      if (dir === 'up' || dir === 'down') tv.vP = { ...(tv.vP || {}), [lado]: Math.max(0, v.piso + (dir === 'up' ? PASO : -PASO)) };
      else tv.vX = { ...(tv.vX || {}), [lado]: Math.max(0, v.x + (dir === 'right' ? PASO : -PASO)) };
    });
    const r = actual(), p = paredes(r.e).find(x => x.s.id === ui.pared[r.e.id]), v = tvDe(r.e, p, zonasDe(r.e, p.s)).verts.find(x => x.lado === lado);
    const t = root().querySelector(`[data-vpos="${lado}"]`); if (t && v) t.textContent = posVert(v);
    redibujar();
  }
  function moverRec(dir) {
    cambiarTV((tv, lay) => {
      if (!lay.rec) return;
      if (dir === 'up' || dir === 'down') tv.recDesde = Math.max(0, lay.rec.y + (dir === 'up' ? PASO : -PASO));
      else tv.recX = Math.max(0, lay.rec.x + (dir === 'right' ? PASO : -PASO));
    });
    const r = actual(), p = paredes(r.e).find(x => x.s.id === ui.pared[r.e.id]), lay = tvDe(r.e, p, zonasDe(r.e, p.s));
    if (lay.rec) { root().querySelectorAll('[data-tvk="recX"]').forEach(i => { i.value = Math.round(lay.rec.x); }); root().querySelectorAll('[data-tvk="recDesde"]').forEach(i => { i.value = lay.rec.y; }); }
    redibujar();
  }
  function moverTV(dir) {
    cambiarTV((tv, lay) => {
      if (dir === 'up' || dir === 'down') tv.piso = Math.max(0, lay.piso + (dir === 'up' ? PASO : -PASO));
      else tv.x = Math.max(0, lay.x + (dir === 'right' ? PASO : -PASO));
    });
    const r = actual(), p = paredes(r.e).find(x => x.s.id === ui.pared[r.e.id]), lay = tvDe(r.e, p, zonasDe(r.e, p.s));
    root().querySelectorAll('[data-tvk="piso"]').forEach(i => { i.value = lay.piso; });
    root().querySelectorAll('[data-tvk="x"]').forEach(i => { i.value = Math.round(lay.x); });
    redibujar();
  }

  /* closet: cuerpos (módulos de la biblioteca) con su distribución interior */
  /* espacio para cuerpos de closet: sin puertas, ventanas ni columnas; en L o en U la segunda pared arranca después del fondo de la primera */
  function libresCloset(e, p) {
    const H = e.techo || ALTOS.techo, t = p.t, i = t.segs.indexOf(p.s), previo = i > 0 && zonasDe(e, t.segs[i - 1]).closet !== false;
    const ini = previo ? RB.closet.fondo + 20 : 0;
    return libresEn(e, p.s, b => { const B = BLQ[b.t]; return !B.punto && (B.ocupa || b.piso < H); }).map(([a, b]) => [Math.max(a, ini), b]).filter(([a, b]) => b - a >= 1);
  }
  function closetDe(e, p, z) {
    const H = e.techo || ALTOS.techo;
    return CHBiblio.distribuirCloset(p.s.l, H, libresCloset(e, p), z.cl || {});
  }
  function despieceDe(lay, tipoP, parte, bvs = []) {
    const M = CHBiblio.MODULOS, ds = [], corr = tipoP === 'corredizas', walk = tipoP === 'walkin';
    for (const c of lay.cuerpos) {
      if (parte !== 'arriba') ds.push(M.closet.despiece({ w: c.w, h: lay.alto, f: lay.fondo, dist: c.dist, puertas: !corr && !walk, opt: c.opt }));
      if (lay.maletero && parte !== 'abajo') ds.push(CHBiblio.despieceMaletero({ w: c.w, h: lay.maletero, f: lay.fondo, puertas: !walk }));
    }
    if (parte !== 'arriba') {
      if (corr && lay.cuerpos.length) { const a = lay.cuerpos[0].x, b = lay.cuerpos[lay.cuerpos.length - 1]; ds.push(CHBiblio.corredizas(b.x + b.w - a, lay.alto)); }
      for (const v of bvs) ds.push(CHBiblio.moduloBajoVentana(v.tipo, v.w, v.h, lay.fondo));
    }
    return CHBiblio.juntar(ds);
  }
  /* ventanas del closet: debajo se puede poner un mueblecito (cajones o puertas) */
  function ventanasCl(e, p) { const Z = RB.bajo.zocalo; return e.bloques.filter(b => b.p === p.s.id && b.t === 'ventana' && b.piso - Z - 30 >= 250); }
  function bajosVentana(e, p, z) {
    const bv = (z.cl || {}).bv || {}, Z = RB.bajo.zocalo;
    return ventanasCl(e, p).filter(b => bv[b.id]).map(b => ({ b, x: Math.max(0, b.d), w: Math.min(b.w, p.s.l - Math.max(0, b.d)), h: b.piso - Z - 30, tipo: bv[b.id], key: 'bv-' + b.id }));
  }
  function panelCloset(e, p, z) {
    const lay = closetDe(e, p, z), cl = z.cl || {}, cs = lay.cuerpos;
    if (!cs.length) return {};
    const un = libresCloset(e, p).filter(([a, b]) => b - a - 2 * RB.relleno >= RB.bajo.anchoMin).length === 1;
    const planes = cs.map(c => CHBiblio.planCloset(c.dist, lay.alto - 2 * RB.grosor, c.opt)), det = planes.map(x => x.it);
    const cuenta = k => det.reduce((n, d) => n + d.filter(x => x.k === k).length, 0);
    const corr = cl.tipoP === 'corredizas', walk = cl.tipoP === 'walkin', bvs = bajosVentana(e, p, z);
    const hojas = corr ? CHBiblio.corredizas(cs[cs.length - 1].x + cs[cs.length - 1].w - cs[0].x, lay.alto).n : 0;
    const puertas = walk ? 0 : corr ? hojas + (lay.maletero ? cs.reduce((n, c) => n + c.nd, 0) : 0) : cs.reduce((n, c) => n + c.nd * (lay.maletero ? 2 : 1), 0);
    const BV = CHBiblio.BAJO_VENTANA;
    const opts = sel => Object.entries(CHBiblio.DIST).map(([k, n]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${n}</option>`).join('');
    const act = cs.some(c => c.i === ui.cuerpo) ? ui.cuerpo : cs[0].i, M = { colores: listaColores(e, p) };
    M.cuerpos = `<div class="cz-cl" data-v="cuerpos"><div class="cz-clh"><b>Cuerpos del closet</b>${un ? `<div class="wz-cnt"><button type="button" data-cln="-1" aria-label="Menos cuerpos">−</button><b>${cs.length}</b><button type="button" data-cln="1" aria-label="Más cuerpos">+</button></div>` : ''}</div>
      <label class="cz-clr"><span>Puertas</span><select data-clt aria-label="Tipo de puertas"><option value="batientes">Batientes (con bisagra)</option><option value="corredizas" ${corr ? 'selected' : ''}>Corredizas (riel abajo)</option><option value="walkin" ${walk ? 'selected' : ''}>Walking closet (sin puertas)</option></select></label>
      ${ventanasCl(e, p).map((b, k) => `<label class="cz-clr"><span>Debajo de la ventana${ventanasCl(e, p).length > 1 ? ' ' + (k + 1) : ''} <small>${fmt(b.w)} × ${fmt(b.piso - RB.bajo.zocalo - 30)} mm</small></span><select data-clbv="${esc(b.id)}" aria-label="Mueble debajo de la ventana"><option value="">Nada</option>${Object.entries(BV).map(([kk, n]) => `<option value="${kk}" ${(cl.bv || {})[b.id] === kk ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`).join('')}</div>`;
    M.dentro = `<div class="cz-cl" data-v="dentro">${cs.length > 1 ? `<div class="cz-cver" role="group" aria-label="Cuerpo">${cs.map(c => `<button type="button" class="chip ${c.i === act ? 'on' : ''}" data-cver="${c.i}">C${c.i + 1}</button>`).join('')}</div>` : ''}
      ${cs.map((c, k) => { const pl = planes[k], cnt = (attr, n, max, t) => `<span class="cz-ccnt"><small>${t}</small><span class="wz-cnt"><button type="button" data-${attr}="${c.i}" data-cd="-1" aria-label="Menos ${t.toLowerCase()} en C${c.i + 1}" ${n ? '' : 'disabled'}>−</button><b>${n}</b><button type="button" data-${attr}="${c.i}" data-cd="1" aria-label="Más ${t.toLowerCase()} en C${c.i + 1}" ${n < max ? '' : 'disabled'}>+</button></span></span>`;
        return `<div class="cz-clc ${ui.cuerpo === c.i ? 'on' : ''} ${c.i === act ? 'act' : ''}" data-foco="c${c.i}"><label class="cz-clr ${ui.cuerpo === c.i ? 'on' : ''}"><span>C${c.i + 1} · ${fmt(c.w)} mm${corr || walk ? '' : ` · ${c.nd} ${c.nd > 1 ? 'puertas' : 'puerta'}`}</span><select data-cdist="${c.i}" aria-label="Distribución del cuerpo ${c.i + 1}">${opts(c.dist)}</select></label>
          ${pl.maxCaj || pl.maxEnt || pl.nCaj || pl.nEnt ? `<div class="cz-cccnt">${pl.maxCaj || pl.nCaj ? cnt('ccj', pl.nCaj, pl.maxCaj, 'Cajones') : ''}${pl.maxEnt || pl.nEnt ? cnt('cen', pl.nEnt, pl.maxEnt, 'Entrepaños') : ''}</div>` : ''}
          ${pl.nCaj && pl.yMax >= 50 ? `<div class="cz-cccnt cz-cy"><span class="cz-ccnt"><small>Altura de los cajones</small><span class="wz-cnt"><button type="button" data-ccy="${c.i}" data-cd="-1" aria-label="Bajar los cajones de C${c.i + 1}" ${pl.y0 > 0 ? '' : 'disabled'}>▼</button><b>${Math.round(pl.y0 / 10)}–${Math.round((pl.y0 + pl.nCaj * pl.hf) / 10)} cm</b><button type="button" data-ccy="${c.i}" data-cd="1" aria-label="Subir los cajones de C${c.i + 1}" ${pl.y0 < pl.yMax ? '' : 'disabled'}>▲</button></span></span></div>` : ''}</div>`; }).join('')}
      <details class="cz-cons"><summary>Consideraciones</summary><p class="cz-hint">Cajones: máximo ${RB.cajonesMax} en un grupo de hasta ${RB.cajoneraMax / 10} cm, cada uno con mínimo ${RB.cajonMinUtil / 10} cm útiles. El borde de arriba no pasa de ${RB.cajoneraMax / 10} cm. Entrepaños: mínimo ${RB.entrepanoMinLibre / 10} cm libres entre ellos.</p></details></div>`;
    let html = `<p class="cz-hint cz-clres">${cs.length} ${cs.length > 1 ? 'cuerpos' : 'cuerpo'} de ${fmt(lay.alto)} mm${lay.maletero ? ` + ${cs.length} ${cs.length > 1 ? 'maleteros' : 'maletero'} de ${fmt(lay.maletero)} mm` : ''} · ${walk ? 'walking closet, sin puertas' : puertas + ' puertas'}${corr ? ` (${hojas} hojas corredizas)` : ''}${bvs.length ? ` · ${bvs.length} ${bvs.length > 1 ? 'muebles' : 'mueble'} bajo ventana` : ''} · ${cuenta('cajon')} cajones · ${cuenta('entrepano')} entrepaños · ${cuenta('tubo')} tubos · fondo ${fmt(lay.fondo)} mm</p>`;
    M.resumen = `<div class="cz-cl" data-v="resumen">${html}</div>`;
    return M;
  }
  function svgCloset(e, p, z, Y, u) {
    const lay = closetDe(e, p, z), Gr = RB.grosor, cl = z.cl || {}, walk = cl.tipoP === 'walkin', verInt = !CER || walk;
    let s = '';
    bajosVentana(e, p, z).forEach((v, k) => {
      s += `<rect class="cz-zoc" x="${v.x}" y="${Y(lay.Z)}" width="${v.w}" height="${lay.Z}"/>`;
      s += grupoMod({ x: v.x, w: v.w, tipo: v.tipo, key: v.key, color: colorDe(e, p, 'bv' + k, '') }, 'bajo', lay.Z, v.h, CHBiblio.moduloBajoVentana(v.tipo, v.w, v.h, lay.fondo), Y, u, CER, 'V' + (k + 1), 'bv');
    });
    for (const c of lay.cuerpos) {
      const x0 = c.x, x1 = c.x + c.w, on = ui.cuerpo === c.i || ui.marc.s.has('c' + c.i), MC = claseDe(e, p, 'c' + c.i, MAD), MM = claseDe(e, p, 'm' + c.i, MAD2), mm = ui.marc.s.has('m' + c.i) ? ' mk' : '';
      s += `<g class="cz-cuerpo ${on ? 'sel' : ''}" data-cuerpo="${c.i}">`;
      s += `<rect class="cz-zoc" x="${x0}" y="${Y(lay.Z)}" width="${c.w}" height="${lay.Z}"/>`;
      s += `<rect class="cz-mod${CER ? MC : ''}" x="${x0}" y="${Y(lay.top)}" width="${c.w}" height="${lay.alto}"/>`;
      const base = lay.Z + Gr, xi = x0 + Gr, wi = c.w - 2 * Gr;
      if (CER && walk) s += `<rect class="cz-hueco" x="${xi}" y="${Y(lay.top - Gr)}" width="${wi}" height="${lay.alto - 2 * Gr}"/>`;
      for (const d of verInt ? CHBiblio.interior(c.dist, lay.alto - 2 * Gr, c.opt) : []) {   // cerrado: no se ve el interior (en walking closet sí)
        if (d.k === 'entrepano') s += `<rect class="cz-ent ${wi > RB.reengrueseDesde ? 'rg' : ''}" x="${xi}" y="${Y(base + d.y + Gr)}" width="${wi}" height="${Gr * (wi > RB.reengrueseDesde ? 2 : 1)}"/>`;
        if (d.k === 'tubo') s += `<line class="cz-tubo" x1="${xi + 30}" y1="${Y(base + d.y)}" x2="${xi + wi - 30}" y2="${Y(base + d.y)}" stroke-width="${u * 0.6}"/><path class="cz-gancho" d="M${xi + wi / 2},${Y(base + d.y)} l0,${u * 2.2}" stroke-width="${u * 0.25}"/>`;
        if (d.k === 'cajon') s += `<rect class="cz-caj${CER ? MC : ''}" x="${xi + 1.5}" y="${Y(base + d.y + d.h - 1.5)}" width="${wi - 3}" height="${d.h - 3}"/><line class="cz-tir" x1="${xi + wi / 2 - wi * 0.12}" y1="${Y(base + d.y + d.h - 40)}" x2="${xi + wi / 2 + wi * 0.12}" y2="${Y(base + d.y + d.h - 40)}" stroke-width="${u * 0.35}"/>`;
        if (d.k === 'zapato') s += `<line class="cz-zap" x1="${xi}" y1="${Y(base + d.y)}" x2="${xi + wi}" y2="${Y(base + d.y + 70)}" stroke-width="${Gr}"/>`;
        if (d.k === 'pantalon') for (let x = xi + 40; x < xi + wi - 30; x += 60) s += `<line class="cz-tubo" x1="${x}" y1="${Y(base + d.y + d.h - 40)}" x2="${x}" y2="${Y(base + d.y + 100)}" stroke-width="${u * 0.3}"/>`;
      }
      if (e.led !== false && verInt) s += ledSvg(xi, wi, Y(lay.top - Gr), lay.alto - 2 * Gr, u);   // luz en los dos laterales
      if (lay.maletero) s += `<rect class="cz-mod male${mm}${CER ? MM : ''}" data-mal="${c.i}" x="${x0}" y="${Y(lay.top + lay.maletero)}" width="${c.w}" height="${lay.maletero}"/>`;
      if (lay.maletero && CER && walk) s += `<rect class="cz-hueco" x="${xi}" y="${Y(lay.top + lay.maletero - Gr)}" width="${wi}" height="${lay.maletero - 2 * Gr}"/>`;
      const hojas = (yb, h, M, mal) => { let t = ''; for (let k = 0; k < c.nd; k++) { const pw = c.w / c.nd; t += `<rect class="${CER ? 'cz-pta' + M : 'cz-ptal'}" ${mal != null ? `data-mal="${mal}"` : ''} x="${x0 + k * pw + RB.luz / 2}" y="${Y(yb + h - RB.luz / 2)}" width="${pw - RB.luz}" height="${h - RB.luz}"/>`; } return t; };
      if (cl.tipoP !== 'corredizas' && !walk) s += hojas(lay.Z, lay.alto, MC);
      if (lay.maletero && !walk) s += hojas(lay.top, lay.maletero, MM, c.i);
      s += `<text class="cz-cnum" x="${(x0 + x1) / 2}" y="${Y(lay.Z / 2)}" font-size="${u * 1.7}">C${c.i + 1} · ${fmt(c.w)}</text></g>`;
    }
    if (cl.tipoP === 'corredizas' && lay.cuerpos.length) {
      const a = lay.cuerpos[0].x, W = lay.cuerpos[lay.cuerpos.length - 1].x + lay.cuerpos[lay.cuerpos.length - 1].w - a, c = CHBiblio.corredizas(W, lay.alto);
      for (let k = 0; k < c.n; k++) s += `<rect class="${CER ? 'cz-pta' + claseDe(e, p, 'pc', MAD) : 'cz-ptal'} ${k % 2 ? 'atras' : ''}" x="${a + k * (c.hw - 30)}" y="${Y(lay.top - RB.luz / 2)}" width="${c.hw}" height="${lay.alto - RB.luz}"/>`;
    }
    return s;
  }
  function svgFrente(e, p, z) {
    const L = p.s.l, H = e.techo || ALTOS.techo, pad = Math.max(L, H) * 0.12, u = Math.max(L + 2 * pad, H + 2 * pad) / 100;
    const ct = ui.cotas ? CHCotas.de(CHPropuestas.escena(e).marcos[p.n - 1], H, { cerrado: e.cerrado }) : null, mg = ct ? CHCotas.margen(u) : { izq: pad, der: pad, arriba: pad, abajo: pad };
    const VW = L + mg.izq + mg.der, VH = H + mg.arriba + mg.abajo;
    const Y = h => H - h;   // y del dibujo desde la altura sobre el piso
    const p1 = maderaPat(colorEsp(e), 'cz-madera'), p2 = maderaPat(color2Esp(e), 'cz-madera2');
    const otros = [...new Set(Object.values((z.mod || {}).col || {}).concat(Object.values((z.cl || {}).col || {}), Object.values((z.tv || {}).col || {}),(z.sueltos || []).map(m => m.color)).filter(c => MUESTRAS.includes(c)))];   // módulos con color propio
    const px = otros.map(c => maderaPat(c, 'cz-mc-' + MUESTRAS.indexOf(c))).join(''), st = otros.length ? `<style>${otros.map(c => `.cz-svg .mc${MUESTRAS.indexOf(c)}{fill:url(#cz-mc-${MUESTRAS.indexOf(c)}) !important}`).join('')}</style>` : '';
    const defs = p1 || p2 || px ? `<defs>${p1}${p2}${px}${st}</defs>` : '';
    MAD = MADB = p1 ? ' mad' : ''; MAD2 = p2 ? ' mad2' : MAD; CER = !!e.cerrado || (!ui.cotas && ui.card[e.id + ':frente'] === 'colores');   // en la tarjeta Colores se ven pintados
    let s = `<svg id="cz-svgf" class="cz-svg cz-fr" viewBox="${-mg.izq} ${-mg.arriba} ${VW} ${VH}" style="aspect-ratio:${Math.round(VW)} / ${Math.round(VH)}" role="img" aria-label="Frente de la pared${ct ? ' con medidas' : ''}">${defs}
      <rect class="cz-muro" x="0" y="0" width="${L}" height="${H}"/>`;
    const blqs = e.bloques.filter(b => b.p === p.s.id).sort((a, b) => (/^(estufa|lavaplatos|horno)$/.test(a.t) ? 1 : 0) - (/^(estufa|lavaplatos|horno)$/.test(b.t) ? 1 : 0));   // la línea del mesón va encima
    const zona = (y0, y1, cls, txt, bloquea) => {
      const libres = libresEn(e, p.s, bloquea);
      for (const [a, b] of libres) {
        s += `<rect class="cz-zona ${cls}" x="${a}" y="${Y(y1)}" width="${b - a}" height="${y1 - y0}"/>`;
        if (b - a >= 250) s += `<text class="cz-libt" x="${(a + b) / 2}" y="${Y((y0 + y1) / 2)}" font-size="${u * 2}">${fmt(b - a)}</text>`;
      }
      tits += `<text class="cz-ztit" x="${u}" y="${Y(y1) + u * 2.6}" font-size="${u * 1.8}">${txt}</text>`;
    };
    let tits = '';
    const A = ALTOS, alto0 = A.zocalo + A.bajo + A.meson, alac0 = alto0 + A.sep, alac1 = H;   // alacenas hasta el techo (48)
    const solapa = (b, y0, y1) => { const B = BLQ[b.t]; if (B.punto) return false; if (B.ocupa && !B.hueco) return true; const a = b.piso, top = b.alto ? b.piso + b.alto : H; return a < y1 && top > y0; };
    const cocina = e.tipo === 'cocina';
    if (cocina && (z.bajos || z.altos)) s += svgCocina(e, p, z, Y, u, H);
    else {
      if (z.bajos) zona(0, alto0, 'bajo', 'Bajos', b => b.t !== 'ventana' && solapa(b, 0, alto0));
      if (z.altos && alac1 > alac0) zona(alac0, alac1, 'alto', 'Alacenas', b => BLQ[b.t].campana || b.t === 'nevera' || solapa(b, alac0, alac1));
    }
    if (z.closet) s += svgCloset(e, p, z, Y, u);
    if (z.mueble && e.tipo === 'tv') s += svgTV(e, p, z, Y, u, H);
    else if (z.mueble) zona(0, A.mueble, 'bajo', 'Mueble', b => solapa(b, 0, A.mueble));
    for (const b of blqs) {
      const B = BLQ[b.t], top = B.punto ? b.piso + b.alto : b.alto ? b.piso + b.alto : H, x0 = clamp(b.d, 0, L), x1 = clamp(b.d + b.w, 0, L);
      const on = ui.sel && ui.sel.k === 'blq' && ui.sel.id === b.id;
      if (b.t === 'estufa' || b.t === 'lavaplatos' || b.t === 'horno') {   // de frente solo se ve una línea sobre el mesón (debajo van los módulos)
        if (b.t === 'horno' && cocina && z.bajos) continue;
        s += `<g class="cz-bl linea ${b.t} ${on ? 'sel' : ''}" data-blq="${esc(b.id)}"><rect x="${x0}" y="${Y(alto0 + 30)}" width="${Math.max(x1 - x0, 1)}" height="30"/>
          <text x="${(x0 + x1) / 2}" y="${Y(alto0 + 30) - u * 1.6}" font-size="${u * 1.8}">${esc(B.n)}</text></g>`;
        continue;
      }
      s += `<g class="cz-bl ${b.t} ${on ? 'sel' : ''}" data-blq="${esc(b.id)}"><rect x="${x0}" y="${Y(Math.min(top, H))}" width="${Math.max(x1 - x0, 1)}" height="${Math.min(top, H) - b.piso}"/>
        <text x="${(x0 + x1) / 2}" y="${Y((b.piso + Math.min(top, H)) / 2)}" font-size="${u * 1.9}">${esc(B.n)}</text></g>`;
    }
    s += svgSueltos(e, p, z, Y, u);
    if (!ct) s += svgDistancias(e, p, Y, u, alto0);
    s += svgChoques(e, p, z, Y, u);
    s += tits + `<line class="cz-piso" x1="${-pad * 0.6}" y1="${H}" x2="${L + pad * 0.6}" y2="${H}" stroke-width="${u * 0.8}"/>`;
    if (ct) return s + CHCotas.svg(ct, { Y, u, H }) + '</svg>';
    s += `<text class="cz-med" x="${L / 2}" y="${H + pad * 0.62}" font-size="${u * 2.6}">${p.s.ok ? fmt(L) : '¿' + fmt(L) + '?'} mm</text>
      <text class="cz-med" x="${-pad * 0.55}" y="${H / 2}" font-size="${u * 2.4}" transform="rotate(-90 ${-pad * 0.55} ${H / 2})">techo ${fmt(H)}</text></svg>`;
    return s;
  }

  /* redibuja solo el dibujo (y lo que depende de él) sin tocar el campo donde se está escribiendo */
  function redibujar() {
    const r = actual(), lz = document.querySelector('#t-cotizar .cz-lienzo'); if (!r || !lz) return;
    const paso = pasoDe(r.e);
    if (paso === 'planta') {
      lz.innerHTML = svgPlanta(r.e);
      const lib = document.querySelector('#t-cotizar .cz-libres'), tmp = document.createElement('div');
      tmp.innerHTML = vPlanta(r.e); const nl = tmp.querySelector('.cz-libres');
      if (lib && nl) lib.replaceWith(nl);
    } else if (paso === 'frente') {
      const P = paredes(r.e), p = P.find(x => x.s.id === ui.pared[r.e.id]); if (!p) return;
      lz.innerHTML = svgFrente(r.e, p, zonasDe(r.e, p.s));
      const tmp = document.createElement('div'); tmp.innerHTML = vFrente(r.e);
      document.querySelectorAll('#t-cotizar .cz-cl[data-v]').forEach(v => { const n = tmp.querySelector(`.cz-cl[data-v="${v.dataset.v}"]`); if (n) v.replaceWith(n); });
      for (const sel of ['.cz-chips', '.cz-sul', '.cz-errs']) {   // (closet, cocina, TV, sueltos y choques)   // pestañas de paredes y resumen del closet (sin tocar los campos)
        const viejo = document.querySelector('#t-cotizar ' + sel), nuevo = tmp.querySelector(sel);
        if (viejo && nuevo) viejo.replaceWith(nuevo);
      }
    }
    montarSvg();
  }

  /* ─── acciones ─── */
  function actual() { const r = rutaQ(); return r.c && r.e ? r : null; }
  function cambiar(fn) { const r = actual(); if (!r) return; fn(r.e, r.c); r.c.espacios = r.c.espacios.map(x => (x.id === r.e.id ? r.e : x)); guardar(r.c); }
  function siguienteSinMedir(e, desde) {
    const P = paredes(e), i = P.findIndex(p => p.s.id === desde);
    return P.slice(i + 1).concat(P.slice(0, Math.max(i, 0))).find(p => !p.s.ok);
  }
  function focoMedida() { const i = $('cz-l'); if (i) { i.focus(); try { i.select(); } catch (x) { /* ignore */ } } }
  function selSeg(id) { ui.sel = id ? { k: 'seg', id } : null; ui.colocar = null; render(); focoMedida(); }
  function aplicarMedida() {
    const r = actual(); if (!r || !ui.sel || ui.sel.k !== 'seg') return;
    const inp = $('cz-l'), raw = inp.value.trim(), v = raw ? num(raw) : NaN;
    const P = paredes(r.e), p = P.find(x => x.s.id === ui.sel.id); if (!p) return;
    if (!raw && !p.s.ok) { ctx.toast('Escribe la medida en milímetros'); inp.focus(); return; }
    if (raw && (!(v >= 50) || v > 20000)) { ctx.toast('Medida no válida: escribe entre 50 y 20.000 mm'); inp.focus(); return; }
    conMedida(e => { const s = paredes(e).find(x => x.s.id === p.s.id).s; if (raw) s.l = v; s.ok = true; e.medido = false; });
    const sig = siguienteSinMedir(actual().e, p.s.id);
    if (sig) selSeg(sig.s.id);
    else { ui.sel = null; render(); ctx.toast('Todas las paredes tienen medida ✓'); }
  }
  /* muebles al otro lado: la pared se recorre al revés, así el frente siempre se ve de izquierda a derecha parado frente a ella (igual que en el 3D) */
  function invertirTramo(e, t) {
    const pts = puntos(t), fin = pts[pts.length - 1]; t.x = fin.x; t.y = fin.y; t.lado = 1;
    t.segs = t.segs.slice().reverse().map(s => ({ ...s, a: (s.a + 180) % 360 }));
    t.segs.forEach(s => { e.bloques.forEach(b => { if (b.p === s.id) b.d = Math.max(0, s.l - b.d - b.w); }); const z = e.paredes[s.id]; if (z && z.sueltos) z.sueltos.forEach(m => { m.x = Math.max(0, s.l - m.x - m.w); }); });
  }
  /* cambia una medida y, si el espacio salió de un diseño listo y nadie lo ha cambiado, lo vuelve a acomodar */
  function conMedida(fn) {
    let no = null;
    cambiar(e => { const antes = e.preset ? CHPresets.huella(e) : ''; fn(e); if (e.forma === 'paralela' && e.tramos[1] && e.tramos[1].segs.length === 1 && e.tramos[1].segs[0].a === 180) e.tramos[1].x = e.tramos[1].segs[0].l; if (e.preset) no = CHPresets.reacomodar(e, antes); });
    avisoNoCupo(no);
  }
  const avisoNoCupo = no => { if (no && no.length) ctx.toast(`Con esta medida no cabe: ${no.map(t => BLQ[t].n.toLowerCase()).join(', ')}`); };
  function agregarSeg(tramoId, a) {
    const nuevo = { id: nid('s'), a, l: 1000, ok: false };
    cambiar(e => { const t = e.tramos.find(x => x.id === tramoId); if (t) t.segs.push(nuevo); e.medido = false; });
    selSeg(nuevo.id);
  }
  function colocarBloque(segId, pt) {
    const r = actual(); if (!r) return;
    const p = paredes(r.e).find(x => x.s.id === segId); if (!p) return;
    const B = BLQ[ui.colocar], proy = (pt.x - p.a.x) * p.dx + (pt.y - p.a.y) * p.dy;
    const w = Math.min(B.w, p.s.l), d = Math.round(clamp(proy - w / 2, 0, p.s.l - w) / 10) * 10;
    const b = { id: nid('b'), t: ui.colocar, p: segId, d, w, piso: B.piso, alto: ui.colocar === 'ventana' && r.e.tipo === 'cocina' ? 1000 : B.alto };   // en cocinas la ventana va entre los bajos y las alacenas
    if (enEsquina(r.e, b)) {   // en la esquina no: se corre al lado más cercano fuera de ella
      const ok = d2 => d2 >= 0 && d2 + w <= p.s.l && !enEsquina(r.e, { ...b, d: d2 });
      const cand = zonasEsq(r.e, p).flatMap(([a, c]) => [c, a - w]).filter(ok).sort((x, y) => Math.abs(x - d) - Math.abs(y - d));
      if (!cand.length) { ctx.toast(AVISO_ESQ); ui.colocar = null; render(); return; }
      b.d = Math.round(cand[0]); ctx.toast('En la esquina solo va el esquinero mágico: lo puse al lado');
    }
    cambiar(e => { e.bloques.push(b); e.medido = false; });
    ui.colocar = null; ui.sel = { k: 'blq', id: b.id }; render();
  }
  let rechazoEsq = 0;   // si al salir del campo se rechazó (esquina), el ✓ no cierra el panel
  function guardarBloque(form) {
    const id = form.dataset.b, b0 = actual().e.bloques.find(x => x.id === id), antes = b0 ? { d: b0.d, w: b0.w } : null;
    let mal = false, esq = false;
    cambiar(e => {
      const b = e.bloques.find(x => x.id === id); if (!b) return;
      const s = paredes(e).find(x => x.s.id === b.p).s;
      form.querySelectorAll('[data-k]').forEach(i => {
        const v = num(i.value);
        if (!(v >= 0) || v > 20000) { mal = true; return; }
        b[i.dataset.k] = v;
      });
      b.w = clamp(b.w, 10, s.l); b.d = clamp(b.d, 0, Math.max(0, s.l - b.w));
      if (antes && enEsquina(e, b)) { Object.assign(b, antes); esq = true; }   // en la esquina solo va el esquinero mágico
    });
    if (esq) { rechazoEsq = Date.now(); ctx.toast(AVISO_ESQ); const b = actual().e.bloques.find(x => x.id === id); if (b) form.querySelectorAll('[data-k]').forEach(i => { i.value = b[i.dataset.k]; }); return false; }
    if (mal) ctx.toast('Revisa las medidas: solo números en mm');
    return true;
  }

  /* flechas del elemento fijo: en la planta lo corren a lo largo de la pared; en el frente, a los lados y arriba/abajo */
  function mover(dir) {
    const r = actual(); if (!r || !ui.sel || ui.sel.k !== 'blq') return;
    const enFrente = pasoDe(r.e) === 'frente', v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
    let movio = false, tope = false;
    cambiar(e => {
      const b = e.bloques.find(x => x.id === ui.sel.id); if (!b) return;
      const p = paredes(e).find(x => x.s.id === b.p); if (!p) return;
      const antes = b.d + '|' + b.piso;
      if (enFrente && !v[0]) b.piso = clamp((b.piso || 0) - v[1] * PASO, 0, Math.max(0, (e.techo || ALTOS.techo) - (b.alto || 0)));
      else {
        const dot = enFrente ? v[0] : v[0] * p.dx + v[1] * p.dy;
        if (Math.abs(dot) >= 0.5) { const d0 = b.d; b.d = clamp(b.d + Math.sign(dot) * PASO, 0, Math.max(0, p.s.l - b.w)); if (enEsquina(e, b) && !enEsquina(e, { ...b, d: d0 })) { b.d = d0; tope = true; } }   // no entra a la esquina
      }
      movio = antes !== b.d + '|' + b.piso;
    });
    const b = actual().e.bloques.find(x => x.id === ui.sel.id), f = $('cz-blf');
    if (f && b) { f.querySelectorAll('[data-k]').forEach(i => { i.value = b[i.dataset.k]; }); const d = f.querySelector('.cz-bdist'), p = paredes(actual().e).find(x => x.s.id === b.p); if (d && p) d.outerHTML = distBloque(b, p); }
    if (tope && !avisoEsq) { ctx.toast(AVISO_ESQ); avisoEsq = true; setTimeout(() => { avisoEsq = false; }, 2500); }
    if (movio) redibujar();
  }
  let avisoEsq = false;
  let tMover = null;
  const pararMover = () => { clearTimeout(tMover); clearInterval(tMover); tMover = null; };

  /* dibujo con dedo o lápiz */
  let traz = null;
  function svgPunto(svg, ev) {
    const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    const m = svg.getScreenCTM(); return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
  }
  function enganche(e, pt) {   // final de una pared cercana o punto de la cuadrícula
    const u = 400;
    for (const t of e.tramos) { if (t.isla || !t.segs.length) continue; const p = puntos(t), f = p[p.length - 1]; if (Math.hypot(f.x - pt.x, f.y - pt.y) < u) return { x: f.x, y: f.y, tramo: t.id }; }
    return { x: Math.round(pt.x / 250) * 250, y: Math.round(pt.y / 250) * 250, tramo: null };
  }
  function finTrazo(ini, pt) {
    const dx = pt.x - ini.x, dy = pt.y - ini.y;
    const a = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 0 : 180) : (dy >= 0 ? 90 : 270);
    const l = Math.round(Math.abs(a % 180 === 0 ? dx : dy) / 50) * 50;
    return { a, l, x: ini.x + Math.cos(a * RAD) * l, y: ini.y + Math.sin(a * RAD) * l };
  }
  /* lleva a los controles del elemento tocado en el dibujo y los resalta un momento */
  function irA(foco, el) {
    el = el || root().querySelector(`[data-foco="${foco}"]`); if (!el) return;
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) { el.scrollIntoView(); }
    el.classList.remove('cz-flash'); void el.offsetWidth; el.classList.add('cz-flash');
    setTimeout(() => el.classList.remove('cz-flash'), 1600);
  }
  function montarSvg() {
    const fr = $('cz-svgf');
    if (fr) fr.addEventListener('click', ev => {
      const su = ev.target.closest('[data-suelto]');
      const E = actual().e;
      if (ui.card[cardKey(E)] === 'colores') {   // en Colores, tocar un mueble lo marca o lo desmarca
        const q = x => ev.target.closest('[data-' + x + ']'), g = q('mal') || q('cuerpo') || q('tvm') || q('vert') || q('tvfoco') || q('mod'), d = g && g.dataset;
        const k = !d ? '' : d.mal != null ? 'm' + d.mal : d.cuerpo != null ? 'c' + d.cuerpo : d.tvm != null ? 'm' + d.tvm : d.vert != null ? 'v' + d.vert : d.tvfoco != null ? (/^(tabla|rec)$/.test(d.tvfoco) ? d.tvfoco : '') : d.mod;
        if (k) { const m = marcados(); if (m.has(k)) m.delete(k); else m.add(k); redibujar(); } return;
      }
      if (su) { ui.sel = null; ponerCard(E, 'sueltos'); ui.suelto = su.dataset.suelto; render(); const f = root().querySelector('.cz-sueltof'); if (f) f.scrollIntoView({ block: 'nearest' }); return; }
      const vt = ev.target.closest('[data-vert]'), tf = ev.target.closest('[data-tvfoco]');
      if (vt || tf) { ui.sel = null; ponerCard(E, vt ? 'vert' : tf.dataset.tvfoco === 'tabla' ? 'tv' : tf.dataset.tvfoco); render(); irA(vt ? 'v:' + vt.dataset.vert : tf.dataset.tvfoco === 'tabla' ? 'tv' : tf.dataset.tvfoco); return; }
      const b = ev.target.closest('[data-blq]'), c = ev.target.closest('[data-cuerpo],[data-tvm]'), m = ev.target.closest('[data-mod]');
      ui.sel = b ? { k: 'blq', id: b.dataset.blq } : null;
      if (!b && c) ponerCard(E, c.dataset.tvm !== undefined ? 'mods' : 'dentro');
      if (!b && !c && m) ponerCard(E, m.classList.contains('ka') ? 'altos' : 'bajos');
      ui.cuerpo = !b && c ? +(c.dataset.cuerpo || c.dataset.tvm) : null;
      ui.mod = !b && m ? m.dataset.mod : null;
      render();
      if (ui.cuerpo != null) {
        const s = root().querySelector(`[data-cdist="${ui.cuerpo}"],[data-tvdist="${ui.cuerpo}"]`); if (s) s.focus();
        if (c && c.dataset.tvm !== undefined) irA('m' + ui.cuerpo, s && s.closest('label')); else if (c) irA('c' + ui.cuerpo);
      }
      if (ui.mod) { const s = root().querySelector(`[data-kb="${ui.mod}"],[data-ka="${ui.mod}"]`); if (s) { s.focus(); s.scrollIntoView({ block: 'nearest' }); } }
    });
    const svg = $('cz-svg'); if (!svg) return;
    svg.addEventListener('pointerdown', ev => {
      const r = actual(); if (!r) return;
      const arrow = ev.target.closest('[data-arrow]');
      if (arrow) { ev.preventDefault(); const [t, a] = arrow.dataset.arrow.split(':'); agregarSeg(t, +a); return; }
      const blq = ev.target.closest('[data-blq]');
      const hit = ev.target.closest('[data-seg]');
      if (ui.colocar) { if (hit) { ev.preventDefault(); colocarBloque(hit.dataset.seg, svgPunto(svg, ev)); } return; }
      if (ui.modo === 'dibujar' || ev.pointerType === 'pen') {
        if (blq || (hit && ui.modo !== 'dibujar')) { /* con el lápiz también se puede tocar */ } else {
          ev.preventDefault();
          traz = { ini: enganche(r.e, svgPunto(svg, ev)), id: ev.pointerId };
          try { svg.setPointerCapture(ev.pointerId); } catch (x) { /* ignore */ }
          return;
        }
      }
      if (blq) { ui.sel = { k: 'blq', id: blq.dataset.blq }; render(); return; }
      if (hit) { selSeg(hit.dataset.seg); return; }
      if (ui.sel) { ui.sel = null; render(); }
    });
    svg.addEventListener('pointermove', ev => {
      if (!traz || ev.pointerId !== traz.id) return;
      const f = finTrazo(traz.ini, svgPunto(svg, ev)), ln = $('cz-prev'), tx = $('cz-prevt');
      ln.setAttribute('x1', traz.ini.x); ln.setAttribute('y1', traz.ini.y); ln.setAttribute('x2', f.x); ln.setAttribute('y2', f.y); ln.setAttribute('visibility', 'visible');
      tx.setAttribute('x', (traz.ini.x + f.x) / 2); tx.setAttribute('y', (traz.ini.y + f.y) / 2 - (+svg.dataset.u) * 2.5); tx.textContent = fmt(f.l); tx.setAttribute('visibility', 'visible');
    });
    const fin = ev => {
      if (!traz || ev.pointerId !== traz.id) return;
      const ini = traz.ini; traz = null;
      const f = finTrazo(ini, svgPunto(svg, ev));
      if (f.l < 200) { const ln = $('cz-prev'); if (ln) ln.setAttribute('visibility', 'hidden'); const tx = $('cz-prevt'); if (tx) tx.setAttribute('visibility', 'hidden'); return; }
      const seg = { id: nid('s'), a: f.a, l: f.l, ok: false };
      cambiar(e => {
        const t = ini.tramo && e.tramos.find(x => x.id === ini.tramo);
        if (t) t.segs.push(seg); else e.tramos.push({ id: nid('t'), x: ini.x, y: ini.y, lado: 1, segs: [seg] });
        if (!e.forma) e.forma = 'libre';
        e.medido = false;
      });
      selSeg(seg.id);
    };
    svg.addEventListener('pointerup', fin);
    svg.addEventListener('pointercancel', () => { traz = null; });
  }

  function montar() {
    const el = root();
    montarSvg();
    const lista = $('cz-busca');
    if (lista) lista.addEventListener('input', () => { ui.busca = lista.value; $('cz-lista').innerHTML = listaHtml(); });
    const cb = $('wz-cbusca');
    if (cb) cb.addEventListener('input', () => { ui.wz.cbusca = cb.value; const pos = cb.selectionStart; render(); const n = $('wz-cbusca'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { /* ignore */ } });
    if (!el.dataset.on) {
      el.addEventListener('pointerdown', ev => {
        const b = ev.target.closest('[data-mv],[data-mt],[data-mr],[data-msu],[data-mp],[data-mvi],[data-mvd]'); if (!b || b.disabled) return;
        const D = b.dataset;
        const fn = D.mt ? moverTV : D.mr ? moverRec : D.msu ? moverSuelto : D.mp ? moverPantalla : D.mvi ? (x => moverVertical('izq', x)) : D.mvd ? (x => moverVertical('der', x)) : mover;
        const dir = D.mt || D.mr || D.msu || D.mp || D.mvi || D.mvd || D.mv;
        ev.preventDefault(); pararMover(); fn(dir);
        tMover = setTimeout(() => { tMover = setInterval(() => fn(dir), 110); }, 420);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, pararMover));
    }
    if (!el.dataset.on) { el.dataset.on = '1'; el.addEventListener('click', clic); el.addEventListener('submit', enviar); el.addEventListener('change', cambio); el.addEventListener('input', escribir); el.addEventListener('toggle', ev => { if (ev.target.dataset.libres !== undefined) ui.libres = ev.target.open; }, true); }
  }
  const dePropuestas = ev => !!(ev.target.closest && ev.target.closest('.pz') && !ev.target.closest('[data-ir]'));   // esos botones los maneja propuestas.js
  function clic(ev) {
    if (dePropuestas(ev)) return;
    const b = ev.target.closest('button, a'); if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.mv || d.mt || d.mr || d.msu || d.mp || d.mvi || d.mvd) return;   // flechas: se manejan con pointerdown (mantener = repetir)
    if (d.ir) { location.hash = d.ir; return; }
    if (b.id === 'cz-nueva') { ui.wz = null; location.hash = 'cotizar-nueva'; return; }
    if (d.cot) { location.hash = "q-" + d.cot; return; }
    if (d.delcot) { ui.confirm = 'del:' + d.delcot; render(); return; }
    if (d.delno !== undefined) { ui.confirm = null; render(); return; }
    if (d.delsi) { borrarCot(d.delsi); return; }
    /* asistente */
    if (b.id === 'wz-atras') { wzTomar(); ui.wz.paso--; render(); const i = $('wz-in'); if (i) i.focus(); return; }
    if (d.wt || d.wp || d.wm) {
      const w = ui.wz, t = d.wt || d.wp || d.wm;
      w.n[t] = d.wm ? Math.max(0, w.n[t] - 1) : d.wp ? Math.min(12, w.n[t] + 1) : (w.n[t] ? 0 : 1);
      render(); return;
    }
    if (d.wc !== undefined) { ui.wz.color = d.wc; ui.verColor = false; render(); const t = root().querySelector('.cz-colsel'); if (t) t.scrollIntoView({ block: 'nearest' }); return; }
    if (d.vercolor !== undefined) { ui.verColor = !ui.verColor; render(); return; }
    const r = rutaQ();
    /* cotización */
    if (b.id === 'cz-editar') { ui.editar = true; render(); return; }
    if (b.id === 'qe-cancel') { ui.editar = false; render(); return; }
    if (b.id === 'cz-addesp') { ui.otroTipo = true; render(); return; }
    if (d.addesp && r.c) {
      const n = { cocina: 0, closet: 0, tv: 0, otro: 0 }; n[d.addesp] = 1;
      const [e] = nombresEsp(n);
      const mismos = r.c.espacios.filter(x => x.tipo === d.addesp).length;
      if (mismos) e.nombre = d.addesp === 'closet' ? 'Closet cuarto ' + (mismos + 1) : TIPOS[d.addesp].n + ' ' + (mismos + 1);
      r.c.espacios.push(e); guardar(r.c); ui.otroTipo = false; location.hash = 'q-' + r.c.id + '/' + e.id; return;
    }
    if (d.esp && r.c) { location.hash = 'q-' + r.c.id + '/' + d.esp; return; }
    if (b.id === 'cz-borrar' && r.c) {
      if (ui.confirm !== 'cot') { ui.confirm = 'cot'; render(); return; }
      borrarCot(r.c.id); return;
    }
    /* espacio */
    if (!r.e) return;
    if (d.paso) { ui.paso[r.e.id] = d.paso; ui.sel = null; ui.colocar = null; ui.confirm = null; render(); if (d.paso === 'planta' && !paredes(r.e).every(p => p.s.ok)) { /* sin foco automático al cambiar de paso */ } return; }
    if (d.card) { ui.sel = null; ponerCard(r.e, d.card); render(); return; }
    if (d.sig !== undefined || d.atr !== undefined) {
      const q = destino(r.e, d.sig !== undefined ? 1 : -1); if (!q) return;
      ui.sel = null; ui.colocar = null; ui.confirm = null; if (d.sig !== undefined) ui.modo = 'tocar';
      q.ir(); render();
      const t = root().querySelector('.cz-prog'); if (t && (t.getBoundingClientRect().top < 0 || t.getBoundingClientRect().top > innerHeight - 160)) root().querySelector('.cz-pasos').scrollIntoView({ block: 'start' });
      return;
    }
    if (d.todo !== undefined) { verTodo = !verTodo; try { localStorage.setItem(LS_TODO, verTodo ? '1' : '0'); } catch (x) { /* solo esta vez */ } render(); return; }
    if (d.cver !== undefined) { ui.cuerpo = +d.cver; render(); return; }
    if (d.preset) {
      const hay = r.e.bloques.length || Object.keys(r.e.paredes).length;
      if (hay && ui.confirm !== 'pre:' + d.preset) { ui.confirm = 'pre:' + d.preset; render(); return; }
      ui.confirm = null; delete ui.pre[r.e.id]; let no = [];
      cambiar(e => { no = CHPresets.aplicar(e, d.preset, plantilla); });
      const e = actual().e, P = paredes(e); ui.modo = 'tocar'; ui.pared[e.id] = P[0].s.id;
      if (P.length === 1 && e.tipo !== 'cocina') { ui.paso[e.id] = 'frente'; ui.sel = null; render(); const i = $('qf-l'); if (i) i.focus(); }
      else { ui.paso[e.id] = 'planta'; const falta = P.find(q => !q.s.ok); if (falta) selSeg(falta.s.id); else { ui.sel = null; render(); } }
      if (no.length) avisoNoCupo(no); else ctx.toast(P.every(q => q.s.ok) ? 'Diseño listo con tus medidas' : 'Diseño listo: escribe las medidas y se acomoda solo');
      return;
    }
    if (d.v3d !== undefined) { CHPropuestas.abrir3D(r.c, r.e, true); return; }
    if (d.forma) {
      const f = d.forma, hay = r.e.tramos.length && r.e.tramos.some(t => t.segs.length);
      if (hay && ui.confirm !== 'forma:' + f) { ui.confirm = 'forma:' + f; render(); return; }
      ui.confirm = null;
      cambiar(e => { e.forma = f; e.tramos = plantilla(e.tipo, f); e.bloques = []; e.paredes = {}; e.medido = false; e.preset = null; e.huella = null; });
      const e = actual().e, P = paredes(e);
      ui.modo = f === 'libre' ? 'dibujar' : 'tocar';
      if (P.length === 1 && e.tipo !== 'cocina') { ui.paso[e.id] = 'frente'; ui.pared[e.id] = P[0].s.id; ui.sel = null; render(); const i = $('qf-l'); if (i) i.focus(); return; }
      ui.paso[e.id] = 'planta';
      if (P.length) selSeg(P[0].s.id); else { ui.sel = null; render(); }
      return;
    }
    if (b.id === 'cz-delesp') {
      if (ui.confirm !== 'esp') { ui.confirm = 'esp'; render(); return; }
      r.c.espacios = r.c.espacios.filter(x => x.id !== r.e.id); guardar(r.c); ui.confirm = null; location.hash = 'q-' + r.c.id; return;
    }
    if (d.modo) { ui.modo = d.modo; ui.colocar = null; render(); return; }
    if (d.add) { ui.colocar = ui.colocar === d.add ? null : d.add; ui.sel = null; render(); return; }
    if (d.cancelar !== undefined) { ui.colocar = null; render(); return; }
    if (d.siguiente !== undefined) { const s = siguienteSinMedir(r.e, null); if (s) selSeg(s.s.id); return; }
    if (d.acc && ui.sel && ui.sel.k === 'seg') {
      const id = ui.sel.id;
      if (d.acc === 'lado') { cambiar(e => { const t = e.tramos.find(x => x.segs.some(s => s.id === id)); if (t) invertirTramo(e, t); }); render(); return; }
      if (d.acc === 'frente') { ui.paso[r.e.id] = 'frente'; ui.pared[r.e.id] = id; ui.sel = null; ponerCard(r.e, 'pared'); render(); return; }
      if (d.acc === 'borrar') {
        cambiar(e => {
          e.tramos.forEach(t => { t.segs = t.segs.filter(s => s.id !== id); });
          e.tramos = e.tramos.filter(t => t.segs.length);
          e.bloques = e.bloques.filter(x => x.p !== id); delete e.paredes[id]; e.medido = false;
        });
        ui.sel = null; render(); return;
      }
    }
    if (d.borrarb !== undefined && ui.sel && ui.sel.k === 'blq') { const id = ui.sel.id; cambiar(e => { e.bloques = e.bloques.filter(x => x.id !== id); }); ui.sel = null; render(); return; }
    if (d.pared) { ui.pared[r.e.id] = d.pared; ui.sel = null; ui.cuerpo = null; ui.mod = null; ui.suelto = null; ui.suAgregar = false; ponerCard(r.e, 'pared'); render(); return; }
    if (d.cln) {
      const pid = ui.pared[r.e.id], P = paredes(r.e), p = P.find(x => x.s.id === pid); if (!p) return;
      const z = zonasDe(r.e, p.s), n = closetDe(r.e, p, z).cuerpos.length + Number(d.cln);
      const libre = libresCloset(r.e, p).reduce((m, [a, c]) => Math.max(m, c - a), 0) - 2 * RB.relleno;
      if (n < 1) return;
      if (libre / n < RB.bajo.anchoMin) { ctx.toast('No caben más cuerpos: cada uno debe medir al menos ' + RB.bajo.anchoMin + ' mm'); return; }
      cambiar(e => { const zz = { ...zonasDe(e, p.s) }; zz.cl = { ...(zz.cl || {}), n }; e.paredes[pid] = zz; });
      render(); return;
    }
    if (d.ccj !== undefined || d.cen !== undefined) {
      const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid); if (!p) return;
      const caj = d.ccj !== undefined, i = +(caj ? d.ccj : d.cen), lay = closetDe(r.e, p, zonasDe(r.e, p.s)), c = lay.cuerpos.find(x => x.i === i); if (!c) return;
      const pl = CHBiblio.planCloset(c.dist, lay.alto - 2 * RB.grosor, c.opt), n = (caj ? pl.nCaj : pl.nEnt) + Number(d.cd), max = caj ? pl.maxCaj : pl.maxEnt;
      if (n < 0) return;
      if (n > max) { ctx.toast(caj ? `No caben más cajones: máximo ${RB.cajonesMax} en ${RB.cajoneraMax / 10} cm, cada uno con ${RB.cajonMinUtil / 10} cm útiles` : `No cabe otro entrepaño: deben quedar mínimo ${RB.entrepanoMinLibre / 10} cm libres`); return; }
      const k = caj ? 'cj' : 'en';
      cambiar(e => { const zz = { ...zonasDe(e, p.s) }, cl = { ...(zz.cl || {}) }; cl[k] = (cl[k] || []).slice(); cl[k][i] = n; if (caj && cl.en) { cl.en = cl.en.slice(); cl.en[i] = null; } if (caj && cl.cy) { cl.cy = cl.cy.slice(); cl.cy[i] = null; } zz.cl = cl; e.paredes[pid] = zz; });
      ui.cuerpo = i; redibujar(); return;
    }
    if (d.ccy !== undefined) {   // subir o bajar el grupo de cajones, de a 5 cm
      const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid); if (!p) return;
      const i = +d.ccy, lay = closetDe(r.e, p, zonasDe(r.e, p.s)), c = lay.cuerpos.find(x => x.i === i); if (!c) return;
      const pl = CHBiblio.planCloset(c.dist, lay.alto - 2 * RB.grosor, c.opt), sube = Number(d.cd) > 0, y = Math.max(0, Math.min(pl.yMax, sube ? pl.y0 + 50 : pl.y0 >= pl.yMax && pl.yMax % 50 ? pl.yMax - pl.yMax % 50 : pl.y0 - 50));
      if (y === pl.y0) { ctx.toast(sube ? `Hasta ahí: el borde de arriba no pasa de ${RB.cajoneraMax / 10} cm` : 'Ya está en el piso del cuerpo'); return; }
      cambiar(e => { const zz = { ...zonasDe(e, p.s) }, cl = { ...(zz.cl || {}) }; cl.cy = (cl.cy || []).slice(); cl.cy[i] = y; zz.cl = cl; e.paredes[pid] = zz; });
      ui.cuerpo = i; redibujar(); return;
    }
    if (d.mgrupo !== undefined) { const m = marcados(), ks = d.mgrupo.split('|'), todos = ks.every(k => m.has(k)); ks.forEach(k => (todos ? m.delete(k) : m.add(k))); redibujar(); return; }
    if (d.mnada !== undefined) { marcados().clear(); redibujar(); return; }
    if (d.suadd !== undefined) { ui.suAgregar = true; render(); return; }
    if (d.sucat) {
      const S = SU()[d.sucat], id = nid('m');
      cambiarSuelto((ls, p) => { ls.push({ id, cat: d.sucat, tipo: Object.keys(S.tipos)[0], w: Math.min(S.w, p.s.l), h: S.h, f: S.f, piso: S.piso, x: Math.max(0, Math.round((p.s.l - S.w) / 2)) }); });
      ui.suAgregar = false; ui.suelto = id; render();
      const f = root().querySelector('.cz-sueltof'); if (f) f.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (d.sus) { ui.suelto = ui.suelto === d.sus ? null : d.sus; render(); return; }
    if (d.sulisto !== undefined) { ui.suelto = null; render(); return; }
    if (d.suq !== undefined) { const id = ui.suelto; cambiarSuelto(ls => { const i = ls.findIndex(m => m.id === id); if (i >= 0) ls.splice(i, 1); }); ui.suelto = null; render(); return; }
    if (d.tvn) { cambiarTV((tv, lay) => { const n = Math.max(1, Math.min(8, lay.mods.length + Number(d.tvn))); if (lay.ancho / n < RB.bajo.anchoMin) return; tv.n = n; tv.dist = null; }); render(); return; }
    if (d.kn !== undefined) {
      const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid); if (!p) return;
      const z0 = zonasDe(r.e, p.s), lay = cocinaDe(r.e, p, z0), ti = +d.kn;
      const actual = lay.bajos.filter(m => m.tramo === ti).length, W = (lay.libres[ti] || [0, 0])[1] - (lay.libres[ti] || [0, 0])[0], n = actual + Number(d.kd);
      if (n < 1) return;
      if (W / n < RB.bajo.anchoMin) { ctx.toast('No caben más módulos: cada uno debe medir al menos ' + RB.bajo.anchoMin + ' mm'); return; }
      if (W / n > RB.bajo.anchoMax) { ctx.toast('Con menos módulos quedarían de más de ' + fmt(RB.bajo.anchoMax) + ' mm'); return; }
      cambiar(e => { const zz = { ...zonasDe(e, p.s) }, mod = { ...(zz.mod || {}) }; mod.n = { ...(mod.n || {}), [ti]: n }; mod.b = {}; mod.a = {}; zz.mod = mod; e.paredes[pid] = zz; });
      render(); return;
    }
    if (b.id === 'cz-medido' && !r.e.medido) {
      const ch = choquesEsp(r.e);
      if (ch.length) { ctx.toast('Hay muebles que se cruzan en la pared ' + ch[0].p.n + ': corrígelo antes de seguir'); ui.paso[r.e.id] = 'frente'; ui.pared[r.e.id] = ch[0].p.s.id; render(); return; }
    }
    if (b.id === 'cz-medido') {
      const P = paredes(r.e), sin = P.filter(p => !p.s.ok).length;
      if (!r.e.medido && !P.length) { ctx.toast('Primero dibuja o elige la forma'); return; }
      if (!r.e.medido && sin) { ctx.toast(`Falta${sin > 1 ? 'n' : ''} ${sin} ${sin > 1 ? 'medidas' : 'medida'}`); ui.paso[r.e.id] = 'planta'; selSeg(siguienteSinMedir(r.e, null).s.id); return; }
      const ya = !r.e.medido;
      cambiar(e => { e.medido = ya; });
      if (ya) { ctx.toast(r.e.nombre + ' medido ✓'); location.hash = 'q-' + r.c.id; } else render();
    }
  }
  function enviar(ev) {
    ev.preventDefault();
    const f = ev.target;
    if (f.id === 'wz') { wzSiguiente(); return; }
    if (f.id === 'cz-med-f') { aplicarMedida(); return; }
    if (f.id === 'cz-blf') { if (guardarBloque(f) && Date.now() - rechazoEsq > 600) ui.sel = null; render(); return; }
    if (f.id === 'cz-edit') {
      const r = rutaQ(); if (!r.c) return;
      const cl = $('qe-cliente').value.trim(); if (!cl) { ctx.toast('Falta el nombre del cliente'); return; }
      r.c.cliente = cl.slice(0, 80); r.c.ubicacion = $('qe-ubi').value.trim().slice(0, 120); r.c.telefono = $('qe-tel').value.trim().slice(0, 30); r.c.color = $('qe-color').value;
      guardar(r.c); ui.editar = false; render(); ctx.retitular();
    }
  }
  function cambio(ev) {
    if (dePropuestas(ev)) return;
    const t = ev.target, r = rutaQ();
    if (t.closest('#cz-blf')) { guardarBloque(t.closest('#cz-blf')); redibujar(); return; }
    if (!r.e) return;
    if (t.id === 'qf-nombre') { const v = t.value.trim(); if (v) { cambiar(e => { e.nombre = v.slice(0, 60); }); ctx.retitular(); } return; }
    if (t.dataset.cotas !== undefined) { ui.cotas = t.checked; render(); return; }
    if (t.id === 'cz-pre') { ui.pre[r.e.id] = t.value; ui.confirm = null; render(); return; }
    if (t.id === 'qf-color') { cambiar(e => { e.color = t.value; }); return; }
    if (t.dataset.color1 !== undefined) { cambiar(e => { e.color = t.value; }); render(); return; }
    if (t.id === 'qf-color2' || t.dataset.color2 !== undefined) { cambiar(e => { e.color2 = t.value; }); render(); return; }
    if (t.id === 'qf-l' || t.id === 'qf-techo') {
      const v = num(t.value); if (!t.value.trim()) return;
      if (!(v >= 50) || v > 20000) { ctx.toast('Medida no válida'); return; }
      const pid = ui.pared[r.e.id];
      conMedida(e => { if (t.id === 'qf-techo') e.techo = v; else { const s = paredes(e).find(p => p.s.id === pid).s; s.l = v; s.ok = true; } e.medido = false; });
      redibujar(); return;
    }
    if (t.dataset.suk) {
      const v = num(t.value); if (!t.value.trim() || !(v >= 0) || v > 20000) { ctx.toast('Medida no válida'); return; }
      cambiarSuelto(ls => { const m = ls.find(x => x.id === ui.suelto); if (m) m[t.dataset.suk] = t.dataset.suk === 'w' || t.dataset.suk === 'h' ? Math.max(RB.bajo.anchoMin / 2, v) : v; });
      redibujar(); return;
    }
    if (t.dataset.sucol !== undefined) { cambiarSuelto(ls => { const m = ls.find(x => x.id === ui.suelto); if (m) m.color = t.value; }); render(); return; }
    if (t.dataset.sutipo !== undefined) { cambiarSuelto(ls => { const m = ls.find(x => x.id === ui.suelto); if (m) m.tipo = t.value; }); render(); return; }
    if (t.dataset.tvsel) { cambiarTV(tv => { tv[t.dataset.tvsel] = t.value; if (t.dataset.tvsel === 'vLado') { tv.vX = null; tv.vP = null; } }); render(); return; }
    if (t.dataset.tvk) {
      const v = num(t.value); if (!t.value.trim() || !(v >= 0) || v > 20000) { ctx.toast('Medida no válida'); return; }
      const k = t.dataset.tvk;
      cambiarTV((tv, lay) => {
        tv[k] = k === 'pulg' ? Math.max(20, Math.min(120, parseInt(t.value, 10) || 55)) : v;
        if (k === 'vPiso') tv.vP = null;
        if (k === 'pulg') { tv.tvW = null; tv.tvH = null; }   // pulgadas: vuelve a la medida estándar
        if (k === 'tvW' || k === 'tvH') { tv[k] = Math.max(200, v); if (!tv.tvW) tv.tvW = lay.tv.w; if (!tv.tvH) tv.tvH = lay.tv.h; }
      });
      if (k === 'pulg' || k === 'tvW' || k === 'tvH') { const pr = paredes(r.e).find(x => x.s.id === ui.pared[r.e.id]), ly = tvDe(actual().e, pr, zonasDe(actual().e, pr.s)); root().querySelectorAll('[data-tvk="tvW"],[data-tvk="tvH"]').forEach(i => { if (i !== t) i.value = i.dataset.tvk === 'tvW' ? ly.tv.w : ly.tv.h; }); }
      redibujar(); return;
    }
    if (t.dataset.tvrec !== undefined || t.dataset.tvfondo !== undefined || t.dataset.tvp !== undefined || t.dataset.tvdist !== undefined || t.dataset.tvtabla !== undefined) {
      cambiarTV((tv, lay) => {
        if (t.dataset.tvtabla !== undefined) tv.tabla = t.checked;
        else if (t.dataset.tvrec !== undefined) tv.rec = t.checked;
        else if (t.dataset.tvfondo !== undefined) tv.recFondo = t.checked;
        else if (t.dataset.tvp !== undefined) actual().e.cerrado = t.checked;
        else { tv.dist = lay.mods.map(m => m.tipo); tv.dist[+t.dataset.tvdist] = t.value; ui.cuerpo = +t.dataset.tvdist; }
      });
      render(); return;
    }
    if (t.dataset.marc !== undefined) { const m = marcados(); if (t.checked) m.add(t.dataset.marc); else m.delete(t.dataset.marc); redibujar(); const f = root().querySelector(`.cz-sec.on [data-marc="${t.dataset.marc}"]`); if (f) f.focus({ preventScroll: true }); return; }
    if (t.dataset.mcolor !== undefined) {
      const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid), ks = [...marcados()], v = t.value === '-' ? '' : t.value; if (!p || !ks.length) return;
      const donde = r.e.tipo === 'cocina' ? 'mod' : r.e.tipo === 'tv' ? 'tv' : 'cl';
      cambiar(e => { const zz = { ...zonasDe(e, p.s) }, q = { ...(zz[donde] || {}) }, col = { ...(q.col || {}) }; ks.forEach(k => { if (v) col[k] = v; else delete col[k]; }); q.col = col; zz[donde] = q; e.paredes[pid] = zz; });
      marcados().clear(); render(); ctx.toast(v ? `${v} en ${ks.length === 1 ? '1 módulo' : ks.length + ' módulos'}` : 'Vuelve al color del espacio'); return;
    }
    if (t.dataset.kcamp) {
      const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid); if (!p) return;
      cambiar(e => { const zz = { ...zonasDe(e, p.s) }, mod = { ...(zz.mod || {}) }; mod.campana = { w: 600, h: 100, ...(mod.campana || {}), [t.dataset.kcamp]: +t.value }; zz.mod = mod; e.paredes[pid] = zz; });
      render(); return;
    }
    if (t.dataset.kb !== undefined || t.dataset.ka !== undefined || t.dataset.kp !== undefined) {
      const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid); if (!p) return;
      cambiar(e => {
        const zz = { ...zonasDe(e, p.s) }, mod = { ...(zz.mod || {}) };
        if (t.dataset.kp !== undefined) e.cerrado = t.checked;
        else if (t.dataset.kb !== undefined) { mod.b = { ...(mod.b || {}), [t.dataset.kb]: t.value }; ui.mod = t.dataset.kb; }
        else { mod.a = { ...(mod.a || {}), [t.dataset.ka]: t.value }; ui.mod = t.dataset.ka; }
        zz.mod = mod; e.paredes[pid] = zz;
      });
      render(); return;
    }
    if (t.dataset.clbv !== undefined) {
      const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid); if (!p) return;
      cambiar(e => { const zz = { ...zonasDe(e, p.s) }; zz.cl = { ...(zz.cl || {}), bv: { ...((zz.cl || {}).bv || {}), [t.dataset.clbv]: t.value } }; e.paredes[pid] = zz; });
      render(); return;
    }
    if (t.dataset.clt !== undefined) {
      const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid); if (!p) return;
      cambiar(e => { const zz = { ...zonasDe(e, p.s) }; zz.cl = { ...(zz.cl || {}), tipoP: t.value }; e.paredes[pid] = zz; });
      render(); return;
    }
    if (t.dataset.cdist !== undefined || t.dataset.clp !== undefined) {
      const pid = ui.pared[r.e.id], p = paredes(r.e).find(x => x.s.id === pid); if (!p) return;
      const actuales = closetDe(r.e, p, zonasDe(r.e, p.s)).cuerpos.map(c => c.dist);
      cambiar(e => {
        const zz = { ...zonasDe(e, p.s) }, cl = { ...(zz.cl || {}) };
        if (t.dataset.clp !== undefined) e.cerrado = t.checked;
        else {
          const i = +t.dataset.cdist; cl.dist = actuales.slice(); cl.dist[i] = t.value; ui.cuerpo = i;
          if (cl.cj) { cl.cj = cl.cj.slice(); cl.cj[i] = null; } if (cl.en) { cl.en = cl.en.slice(); cl.en[i] = null; } if (cl.cy) { cl.cy = cl.cy.slice(); cl.cy[i] = null; }   // otra distribución: vuelve a su número de cajones y entrepaños
        }
        zz.cl = cl; e.paredes[pid] = zz;
      });
      render(); return;
    }
    if (t.dataset.zona) { const pid = ui.pared[r.e.id]; cambiar(e => { const z = { ...zonasDe(e, { id: pid }) }; z[t.dataset.zona] = t.checked; e.paredes[pid] = z; }); render(); }
  }
  let tNotas = null;
  function escribir(ev) {
    if (ev.target.id !== 'cz-notas') return;
    const v = ev.target.value;
    clearTimeout(tNotas); tNotas = setTimeout(() => cambiar(e => { e.notas = v.slice(0, 1000); }), 500);
  }
  document.addEventListener('keydown', ev => {   // Enter en los campos del frente = guardar
    if (ev.key !== 'Enter') return;
    const t = ev.target; if (!t || !/^(qf-l|qf-techo|qf-nombre)$/.test(t.id)) return;
    ev.preventDefault(); t.blur();
  });

  window.CHCotizar = { iniciar, mostrar, titulo, listo: () => !!ctx, MUESTRAS, _num: num, _libres: libresEn,
    int: { TIPOS, BLQ, plantilla, ALTOS, paredes, zonasDe, zonasEsq, cocinaDe, closetDe, tvDe, bajosVentana, colorEsp, color2Esp, despieceDe, svgFrente, waLink, despiecePared, partesPared, colorDe, muestra, esc, fmt, num, guardar, choquesEsp, ui, root, render,
      cot: id => cots[id], borrar: id => borrarCot(id, true), todas: () => Object.values(cots).filter(c => !c.borrada), hace, cotAbierta: () => rutaQ().c } };
})();
