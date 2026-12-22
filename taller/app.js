/* ─── Cachas Taller · proyectos, inventario y costos (taller/index.html) ────────
   App instalable del taller (carpeta /taller del sitio), pensada para el celular. Usa el mismo Firebase
   y los mismos usuarios (usuario + PIN), así que se puede juntar con el portal.

   Quién hace qué:
     · Jefes del taller (rol ★ jefe en el panel admin) y admins con Google: crean y editan
       proyectos, cambian la etapa y ven la pestaña Costos.
     · Todo el equipo: marca módulos hechos, pone su estimado de días, comenta y maneja el inventario.

   Cotizaciones (pestaña Cotizar, solo jefes): toma de medidas en taller/cotizar.js → taller-cotizaciones/{id}.

   Datos (reglas en firebase/database.rules.json → nodos "taller", "taller-costos" y "taller-cotizaciones"):
     cachas-projects/{code}          proyectos (compartido con el portal y el seguimiento del cliente)
     taller/avance/{code}            { total, hechos, diasNico, diasEquipo, inicio, fin, updatedAt, updatedBy }
     taller/comentarios/{code}/{id}  { text, authorUid, authorName, createdAt }
     taller/inventario/{id}          { material: 'Melamina', marca, color, tipo: 'rh', largo (alto), ancho, cantidad, updatedAt, updatedBy }
     taller/movimientos/{id}         { itemId, tipo, delta, cantidad, desc, nota, proyecto, authorUid, authorName, createdAt }
     taller-costos/{code}            { valor, updatedAt, updatedBy,
                                       abonos/{id}: { monto, nota, fecha, autor },
                                       gastos/{id}: { monto, cat, fecha, nota, autor } }
   Medidas en milímetros; dinero en pesos; tiempos en días hábiles (lunes a sábado). */
(function () {
  const { STAGES, esc } = CH;
  const app = firebase.apps.find(x => x.name === 'taller') || firebase.initializeApp(CH.firebaseConfig, 'taller');
  const db = CH.baseDe(app.database()), auth = app.auth();   // solo ve los datos del taller de quien entró
  const TS = firebase.database.ServerValue.TIMESTAMP;
  const $ = id => document.getElementById(id);


  /* Inventario: solo melamina RH. Colores del catálogo de Madecentro (madecentro.com, dic. 2026). */
  const MATERIAL = 'Melamina';
  const CATALOGO = {
    Pelikano: ['Ámbar', 'Artiko', 'Avellana', 'Bardolino', 'Bellota', 'Blanco nevado', 'Burdeos', 'Capri', 'Cartagena', 'Ceniza', 'Duna',
      'Fresno Europeo', 'Gales', 'Galápagos', 'Inox', 'Macadamia', 'Mamba', 'Milán', 'Nácar', 'Niebla', 'Nogal Europeo', 'Onix',
      'Plomo', 'Positano', 'Roble negro', 'Rovere', 'Taupe', 'Tívoli', 'Toquilla'],
    Kronospan: ['Cannolo', 'Cotta', 'Gold', 'Náutico', 'Ristretto'],
    Primadera: ['Blanco'],
  };
  const POCAS = 2;                   // "con 2 o menos" = alerta de pocas tablas

  /* Costos: reparto del valor cobrado. Mano de obra va a su propio presupuesto; el resto de gastos, a materiales. */
  const REPARTO = { ganancia: 0.20, mano: 0.20, materiales: 0.60 };
  const CATS = { madera: 'Madera', materiales: 'Materiales y herrajes', transporte: 'Transporte', mano: 'Mano de obra', otros: 'Otros' };

  let me = null;                     // { uid, name, username, role }
  let projects = {}, avance = {}, comentarios = {}, inventario = {}, movs = {}, costos = {}, privados = {}, config = {}, marcas = {}, materiales = {};
  /* marcas = taller/modulos (nodo de la primera versión, ya permitido en las reglas publicadas; se reusa para no tocar Firebase):
     · term_{code}/{id} = quién terminó cada módulo: { name: nombres, done: true, order: número de módulo, updatedBy: quién registró, updatedAt }
     · ok_{code}/{idComentario} = comentario solucionado: { name: quién, done: true, updatedBy: quién, updatedAt } */
  const terminadosDe = code => Object.entries(marcas['term_' + code] || {}).map(([id, t]) => ({ id, n: t.order || 0, nombres: t.name || '', por: t.updatedBy || '', fecha: t.updatedAt || 0 }));
  const resueltoDe = (code, id) => { const x = (marcas['ok_' + code] || {})[id]; return x ? { por: x.updatedBy || x.name || '', at: x.updatedAt || 0 } : null; };
  let loaded = { projects: false, avance: false, inventario: false, movs: false, costos: false };
  let offs = [];
  let tab = 'proyectos', current = null, editEq = false;   // editEq: editando el estimado del equipo
  let pFilter = 'activos', hFilter = 'todos', cFilter = 'activos', cView = 'proyectos', gCat = '';

  /* partes encendidas en config.js (MODULOS) que además puede ver quien entró */
  const hay = m => CH.MODULOS[m] !== false && ((m !== 'costos' && m !== 'cotizar') || isJefe());
  const inicio = () => ['proyectos', 'cotizar', 'inventario', 'costos'].find(hay) || 'proyectos';
  const isJefe = () => !!me && (me.role === 'admin' || me.role === 'supervisor');   // ★ jefe en el panel admin
  const firstName = () => String(me.name || 'equipo').split(' ')[0];
  const quien = () => String(me.name || '').slice(0, 60);

  /* ─── utilidades ─── */
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  /* Otros elementos del inventario (herrajes, cantos, tornillos…). Las reglas publicadas de Firebase solo tienen los campos
     de las tablas, así que se guardan así (sin tocar las reglas): material = 'Categoría|unidad', color = nombre del elemento,
     marca = marca, tipo = 'estandar', largo = ancho = 1 (no se usan). Las tablas tienen material = 'Melamina'. */
  const CATS_INV = ['Herrajes', 'Cantos', 'Tornillería', 'Pegantes', 'Herramientas', 'Otros'];
  const UNIDADES = { unidades: 'unidad', pares: 'par', cajas: 'caja', paquetes: 'paquete', metros: 'metro', rollos: 'rollo', galones: 'galón', litros: 'litro', kilos: 'kilo' };
  const esMadera = it => !it || !it.material || String(it.material).split('|')[0] === MATERIAL;
  /* ID opcional de cada tabla: las reglas publicadas no tienen ese campo, así que va en material = 'Melamina|ID' */
  const idDe = it => (esMadera(it) && String((it && it.material) || '').split('|')[1]) || '';
  /* Formato del ID: número + 2 letras del color. "02", "2" o "02TAUPE" quedan 02TA. Sin número no hay ID válido.
     Cada color tiene SUS 2 letras, sin repetir entre colores (tabla fija; no cambiarla, los IDs guardados dependen de ella).
     Regla: dos palabras → iniciales (Fresno Europeo → FE); una palabra → sus 2 primeras letras (Taupe → TA). Si eso chocaba
     con otro color: primera letra + la siguiente letra libre del nombre (Galápagos → GL porque Gales ya es GA).
     Excepción pedida por el taller: Cartagena → CTG (3 letras). */
  const CODIGO_COLOR = {
    'Ámbar': 'AM', 'Artiko': 'AR', 'Avellana': 'AV', 'Bardolino': 'BA', 'Bellota': 'BE', 'Blanco nevado': 'BN', 'Burdeos': 'BU',
    'Capri': 'CA', 'Cartagena': 'CTG', 'Ceniza': 'CE', 'Duna': 'DU', 'Fresno Europeo': 'FE', 'Gales': 'GA', 'Galápagos': 'GL',
    'Inox': 'IN', 'Macadamia': 'MA', 'Mamba': 'MB', 'Milán': 'MI', 'Nácar': 'NA', 'Niebla': 'NI', 'Nogal Europeo': 'NE', 'Onix': 'ON',
    'Plomo': 'PL', 'Positano': 'PO', 'Roble negro': 'RN', 'Rovere': 'RO', 'Taupe': 'TA', 'Tívoli': 'TI', 'Toquilla': 'TO',
    'Cannolo': 'CN', 'Cotta': 'CO', 'Gold': 'GO', 'Náutico': 'NU', 'Ristretto': 'RI', 'Blanco': 'BL',
  };
  const CODIGO_N = Object.fromEntries(Object.entries(CODIGO_COLOR).map(([c, k]) => [norm(c), k]));
  const codigoBase = color => { const w = norm(color).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean); return !w.length ? '' : (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase(); };
  function codigoLibre(color, usados) {   // para un color fuera del catálogo: el normal, o primera letra + siguiente letra libre
    const d = codigoBase(color); if (!d || !usados.has(d)) return d;
    const l = norm(color).replace(/[^a-z]/g, ''), f = l[0];
    for (const ch of l.slice(1) + 'abcdefghijklmnopqrstuvwxyz') { const x = (f + ch).toUpperCase(); if (ch !== f && !usados.has(x)) return x; }
    return d;
  }
  function codigoColor(color) {
    const n = norm(color).replace(/\s+/g, ' ').trim();
    if (!n) return '';
    if (CODIGO_N[n]) return CODIGO_N[n];
    // colores escritos a mano ("Otro color"): sin repetir las letras del catálogo ni de otros colores propios (en orden alfabético)
    const usados = new Set(Object.values(CODIGO_COLOR));
    const propios = [...new Set(tablas().map(it => norm(it.color).replace(/\s+/g, ' ').trim()).filter(c => c && !CODIGO_N[c]).concat(n))].sort();
    for (const c of propios) { const k = codigoLibre(c, usados); if (c === n) return k; usados.add(k); }
    return codigoBase(color);
  }
  const formatoId = (txt, color) => { const m = /\d+/.exec(String(txt || '')), cod = codigoColor(color), n = m ? parseInt(m[0], 10) : 0; return n > 0 && cod ? String(n).padStart(2, '0') + cod : null; };
  const numId = it => { const m = /^(\d+)/.exec(idDe(it)); return m ? parseInt(m[1], 10) : Infinity; };   // para ordenar 01, 02, 03…
  const siguienteId = (cod, usados) => {
    const ya = usados || new Set(Object.values(inventario).map(idDe).filter(Boolean));
    let n = 1; while (ya.has(String(n).padStart(2, '0') + cod)) n++;
    return String(n).padStart(2, '0') + cod;
  };
  const catDe = it => String(it.material || '').split('|')[0] || 'Otros';
  const unidadDe = it => String(it.material || '').split('|')[1] || 'unidades';
  const cantTxt = (it, n) => esMadera(it) ? plural(n, 'tabla', 'tablas') : n + ' ' + (n === 1 ? UNIDADES[unidadDe(it)] || unidadDe(it) : unidadDe(it));
  const medidaTabla = it => (it.largo || '?') + ' × ' + (it.ancho || '?') + ' mm' + (it.grosor ? ' · ' + String(it.grosor).replace('.', ',') + ' mm de grosor' : '');
  const medida = it => esMadera(it) ? medidaTabla(it) : unidadDe(it);
  const nombre = it => esMadera(it) ? it.color + ' RH' : it.color;
  const descItem = it => (esMadera(it) ? [nombre(it), it.marca, medida(it), idDe(it) && 'ID ' + idDe(it)] : [nombre(it), it.marca, catDe(it)]).filter(Boolean).join(' · ');
  const fecha = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : '';
  const dia = ts => new Date(ts).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
  const hora = ts => new Date(ts).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  const cuando = ts => dia(ts) + ' · ' + hora(ts);
  const stageOf = p => Math.max(0, Math.min(STAGES.length - 1, parseInt(p && p.status, 10) || 0));
  const projName = code => (projects[code] && projects[code].project) || code;
  /* El taller solo muestra los proyectos creados en la app (los que tienen taller/avance).
     Los proyectos viejos de cachas-projects siguen existiendo para el seguimiento del cliente. */
  const delTaller = () => Object.entries(projects).filter(([c]) => avance[c]);
  const pesos = n => (n < 0 ? '−' : '') + '$' + Math.round(Math.abs(n || 0)).toLocaleString('es-CO');
  const soloNum = s => parseInt(String(s || '').replace(/[^0-9]/g, ''), 10) || 0;
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const hoyISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

  /* días hábiles (lunes a sábado) entre dos fechas, contando el día de inicio */
  function habiles(a, b) {
    const d = new Date(a), end = new Date(b);
    d.setHours(12, 0, 0, 0); end.setHours(12, 0, 0, 0);
    let n = 0, guard = 0;
    while (d <= end && guard++ < 4000) { if (d.getDay() !== 0) n++; d.setDate(d.getDate() + 1); }
    return Math.max(1, n);
  }
  /* tiempos de un proyecto: estimado de Nico, estimado del equipo y tiempo real */
  function tiempos(code) {
    const a = avance[code] || {};
    const base = { nico: a.diasNico || 0, equipo: a.diasEquipo || 0 };
    if (!a.inicio) return { ...base, st: 'espera' };
    const real = habiles(a.inicio, a.fin || Date.now());
    const ref = base.equipo || base.nico;
    return { ...base, st: a.fin ? 'hecho' : 'armando', real, late: !!(ref && real > ref), inicio: a.inicio, fin: a.fin };
  }
  /* comparación con un estimado: en curso dice cuánto queda; terminado dice si sobró o faltó */
  const difTxt = (real, est, terminado) => !est ? ''
    : terminado ? (real === est ? 'justo' : real > est ? '+' + plural(real - est, 'día', 'días') : plural(est - real, 'día', 'días') + ' antes')
    : (real < est ? 'quedan ' + (est - real) : real === est ? 'último día' : 'se pasó ' + plural(real - est, 'día', 'días'));

  /* tono aproximado de cada color (solo para el puntico de la lista) */
  const SWATCH = [
    ['blanco', '#F4F2EE'], ['artiko', '#F1EFEA'], ['nacar', '#ECE6DA'], ['niebla', '#CFCCC6'], ['inox', '#B7B9BA'], ['plomo', '#6D6E70'],
    ['gales', '#8E8B86'], ['onix', '#2E2D2B'], ['mamba', '#4E4A44'], ['roble negro', '#3A322C'], ['taupe', '#8B7D70'], ['ceniza', '#A89F95'],
    ['duna', '#D8C3A0'], ['toquilla', '#D9C29A'], ['positano', '#D7C2A3'], ['macadamia', '#CFB896'], ['milan', '#C4B8A6'], ['capri', '#B9A58C'],
    ['fresno', '#CDB291'], ['ambar', '#C8925A'], ['avellana', '#A9805A'], ['bellota', '#B88A5C'], ['rovere', '#B08A62'], ['tivoli', '#A98563'],
    ['cartagena', '#9C7A5B'], ['bardolino', '#7A5A44'], ['nogal', '#6E4B33'], ['galapagos', '#6F6A5F'], ['burdeos', '#6E2F2F'],
    ['cannolo', '#E6D6BC'], ['cotta', '#B5643F'], ['gold', '#C79B5B'], ['nautico', '#2E4A6B'], ['ristretto', '#5A3E2B'],
  ];
  const swatch = color => { const c = norm(color); const f = SWATCH.find(([k]) => c.includes(k)); return f ? f[1] : '#C9A878'; };

  let toastT;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }
  const fail = err => { console.warn(err); toast(err && /permission/i.test(err.code || err.message || '') ? 'Sin permiso para guardar. Revisa que las reglas de Firebase estén publicadas.' : 'No se pudo guardar. Revisa tu conexión.'); };

  /* ─── LOGIN ─── */
  $('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const user = $('login-user').value.trim().toLowerCase();
    const pin = $('login-pin').value.trim();
    $('login-err').textContent = '';
    if (!user || !pin) return;
    $('login-btn').disabled = true;
    try {
      await auth.signInWithEmailAndPassword(user + '@' + CH.TEAM_EMAIL_DOMAIN, pin);
    } catch (err) {
      $('login-err').textContent = ['auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials', 'auth/invalid-credential', 'auth/invalid-email'].includes(err.code)
        ? 'Usuario o PIN incorrecto.'
        : err.code === 'auth/too-many-requests' ? 'Demasiados intentos. Espera unos minutos.'
        : err.code === 'auth/user-disabled' ? 'Tu acceso está desactivado. Habla con el administrador.'
        : 'No se pudo entrar. Revisa tu conexión.';
    } finally { $('login-btn').disabled = false; }
  });
  $('login-google').addEventListener('click', async () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try { await auth.signInWithPopup(provider); }
    catch (err) {
      if (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment') auth.signInWithRedirect(provider);
      else if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') $('login-err').textContent = 'No se pudo entrar con Google.';
    }
  });
  $('btn-logout').addEventListener('click', () => {
    const n = window.CHCotizar && isJefe() ? CHCotizar.int.todas().filter(c => c.pend).length : 0;
    if (confirm('¿Salir de ' + CH.MARCA.app + '?' + (n ? `\n\n${plural(n, 'cotización sigue', 'cotizaciones siguen')} sin subir: ${n === 1 ? 'queda guardada' : 'quedan guardadas'} en este equipo hasta que un jefe vuelva a entrar con internet.` : ''))) auth.signOut();
  });
  /* nombre y logo de lo que ve cada taller; sin nombre vuelve a Cachas House */
  const MARCA0 = { ...CH.MARCA };
  function ponerMarca(nombre) {
    Object.assign(CH.MARCA, nombre ? { nombre, oficio: '', telefono: '', web: '', lema: '', logo: '', app: nombre } : MARCA0);
    document.querySelectorAll('[data-logo]').forEach(i => { i.hidden = !CH.MARCA.logo; if (CH.MARCA.logo && i.getAttribute('src') !== CH.MARCA.logo) i.src = CH.MARCA.logo; i.alt = CH.MARCA.nombre; });
  }
  /* al salir no quedan en el equipo ni clientes, ni teléfonos, ni precios (lo que falta por subir sí se conserva) */
  function olvidarEquipo() {
    try {
      Object.keys(localStorage).filter(k => k.startsWith('ch-perfil-')).forEach(k => localStorage.removeItem(k));
      Object.keys(localStorage).filter(k => /^ch-cotizaciones-v1(:|$)/.test(k)).forEach(k => {
        const quedan = Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(k) || '{}') || {}).filter(([, c]) => c && c.pend));
        if (Object.keys(quedan).length) localStorage.setItem(k, JSON.stringify(quedan)); else localStorage.removeItem(k);
      });
      Object.keys(localStorage).filter(k => /^ch-precios-v1(:|$)/.test(k)).forEach(k => { const pr = JSON.parse(localStorage.getItem(k) || 'null'); if (!pr || !pr.pend) localStorage.removeItem(k); });
    } catch (e) { /* sin almacenamiento */ }
    projects = {}; avance = {}; comentarios = {}; costos = {}; privados = {}; materiales = {}; inventario = {}; movs = {}; marcas = {}; loaded = {};
    ['p-list', 'p-recs', 'p-metrics', 'c-list', 'c-sum', 'g-list', 'g-sum', 't-cotizar'].forEach(id => { if ($(id)) $(id).innerHTML = ''; });
  }

  auth.onAuthStateChanged(async user => {
    offs.forEach(f => f()); offs = []; soltarProyectos();
    me = null; CH.entrarTaller(''); ponerMarca(null);
    if (!user) { olvidarEquipo(); $('v-app').classList.add('hidden'); $('v-login').classList.remove('hidden'); return; }
    if (CH.isAdminUser(user)) {
      me = { uid: user.uid, name: user.displayName || 'Admin', username: '', role: 'admin' };
    } else {
      /* el perfil se guarda en el equipo: sin internet se entra con el último perfil leído (la sesión de Firebase sigue abierta) */
      const PERFIL = 'ch-perfil-' + user.uid;
      let sinRed = false;
      try {
        let p;
        try {
          p = (await Promise.race([db.ref('users/' + user.uid).get(), new Promise((_, no) => setTimeout(() => no(new Error('sin-red')), 8000))])).val();
          try { localStorage.setItem(PERFIL, JSON.stringify(p)); } catch (x) { /* sin espacio */ }
        } catch (e) {
          if (/permission/i.test(String(e.code || e.message))) throw e;
          sinRed = true;
          try { p = JSON.parse(localStorage.getItem(PERFIL) || 'null'); } catch (x) { p = null; }
        }
        if (!p || p.active !== true || (p.role !== 'constructor' && p.role !== 'supervisor')) throw new Error('sin-perfil');
        CH.entrarTaller(p.taller);
        if (p.taller && !CH.taller) throw new Error('sin-perfil');
        if (CH.taller) {   // otro taller: su nombre en lugar del de Cachas House
          const K = 'ch-perfil-taller:' + CH.taller; let info = null;
          try { info = sinRed ? null : (await db.ref('info').get()).val(); if (info) localStorage.setItem(K, JSON.stringify(info)); } catch (e) { console.warn('info del taller', e.code || e.message); }
          if (!info) try { info = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { info = null; }
          ponerMarca((info && info.nombre) || 'Mi taller');
        }
        me = { uid: user.uid, name: p.name || p.username, username: p.username || '', role: p.role };
      } catch (e) {
        await auth.signOut();
        $('login-err').textContent = sinRed ? 'Sin internet. Entra una vez con internet en este equipo.' : 'Tu cuenta no tiene acceso al taller. Habla con el administrador.';
        return;
      }
    }
    document.querySelectorAll('.mgr').forEach(el => el.classList.toggle('hidden', !isJefe()));
    $('p-add').classList.toggle('hidden', !isJefe());
    const partes = ['proyectos', 'inventario', 'costos', 'cotizar'].filter(hay);
    document.querySelectorAll('.tabbar [data-tab]').forEach(b => b.classList.toggle('hidden', !partes.includes(b.dataset.tab)));
    document.querySelector('.tabbar').style.gridTemplateColumns = `repeat(${partes.length || 1}, 1fr)`; document.querySelector('.tabbar').classList.toggle('four', partes.length === 4);
    document.querySelector('.tabbar').classList.toggle('hidden', partes.length < 2);
    $('c-nuevo').classList.toggle('hidden', hay('proyectos')); $('c-precios').classList.toggle('hidden', !hay('cotizar')); $('m-proj-f').hidden = !hay('proyectos');
    $('v-login').classList.add('hidden'); $('v-app').classList.remove('hidden');
    cargarVisto(); avisadoHasta = Date.now();
    listen(db.ref('cachas-projects'), v => { projects = v || {}; loaded.projects = true; seguirProyectos(); renderProjects(); if (current) renderDetail(); fillProjSelects(); renderCostos(); });
    listen(db.ref('taller/avance'), v => { avance = v || {}; loaded.avance = true; seguirProyectos(); renderProjects(); if (current) renderDetail(); fillProjSelects(); renderCostos(); });
    listen(db.ref('taller/inventario'), v => { inventario = v || {}; loaded.inventario = true; renderInv(); corregirIds().catch(err => console.warn('ids', err)); });
    listen(db.ref('taller/movimientos').orderByChild('createdAt').limitToLast(300), v => { movs = v || {}; loaded.movs = true; renderHist(); });
    /* aviso de conexión: sin señal se puede seguir registrando y se envía al volver */
    const con = db.ref('.info/connected'); let conTimer;
    const hc = con.on('value', s => { clearTimeout(conTimer); if (s.val()) $('offline').hidden = true; else conTimer = setTimeout(() => { $('offline').hidden = false; }, 2500); });
    offs.push(() => con.off('value', hc));
    listen(db.ref('config'), v => { config = v || {}; });
    if (isJefe()) listen(db.ref('cachas-private'), v => { privados = v || {}; if (current) renderDetail(); });
    if (isJefe()) listen(db.ref('taller-costos'), v => { costos = v || {}; loaded.costos = true; renderCostos(); if (costCode) renderCostSheet(); });
    if (hay('cotizar') && window.CHCotizar) CHCotizar.iniciar({ db, toast, norm, quien, alSalir: f => offs.push(f), colores: coloresCatalogo,
      retitular: () => { if (!$('t-cotizar').classList.contains('hidden')) $('top-title').textContent = CHCotizar.titulo(); }, alCambiar: renderProjects, crearProyecto, hay });
    route();
  });

  function listen(ref, cb) {
    const h = ref.on('value', s => cb(s.val()), err => { console.warn(ref.toString(), err.code); if (err.code === 'PERMISSION_DENIED') toast('Sin permiso para leer datos del taller.'); });
    offs.push(() => ref.off('value', h));
  }

  /* ─── QUÉ SE DESCARGA DE CADA PROYECTO ───
     La lista (nombre, etapa y módulos) pesa muy poco y se baja completa. Lo demás se pide solo cuando hace falta:
       comentarios y quién terminó cada módulo → proyectos en curso, los entregados hace menos de 60 días y el que está abierto
       materiales (lo más pesado) y planos     → solo el proyecto abierto */
  const RECIENTE = 60 * 864e5, seguidos = {};
  const reciente = p => stageOf(p) < 6 || Date.now() - (Date.parse(p.updatedAt) || 0) < RECIENTE;
  function escuchar(ruta, cb) { const ref = db.ref(ruta), h = ref.on('value', s => cb(s.val()), err => console.warn(ruta, err && err.code)); return () => ref.off('value', h); }
  const alDia = code => { renderProjects(); if (current === code) renderDetail(); };
  function seguirProyectos() {
    if (!me || !loaded.projects || !loaded.avance) return;
    const quiero = new Set(delTaller().filter(([c, p]) => reciente(p) || c === current).map(([c]) => c));
    Object.keys(seguidos).forEach(c => { if (!quiero.has(c)) { seguidos[c].forEach(f => f()); delete seguidos[c]; } });
    quiero.forEach(c => { if (!seguidos[c]) seguidos[c] = [
      escuchar('taller/comentarios/' + c, v => { comentarios[c] = v || {}; avisarComentarios(); alDia(c); }),
      escuchar('taller/modulos/term_' + c, v => { marcas['term_' + c] = v || {}; if (current === c) renderDetail(); }),
      escuchar('taller/modulos/ok_' + c, v => { marcas['ok_' + c] = v || {}; if (current === c) renderDetail(); })]; });
    abrirMateriales();
  }
  let matDe = null, matSoltar = null;
  function abrirMateriales() {
    if (matDe === current) return;
    if (matSoltar) matSoltar(); if (matDe) delete materiales[matDe];
    matDe = current; matSoltar = null; if (!current) return; const c = current;
    matSoltar = escuchar('taller/materiales/' + c, v => { materiales[c] = v || {}; if (current === c) renderDetail(); });
  }
  function soltarProyectos() { Object.keys(seguidos).forEach(c => { seguidos[c].forEach(f => f()); delete seguidos[c]; }); if (matSoltar) matSoltar(); matDe = matSoltar = null; if (planos.soltar) planos.soltar(); planos = { code: null, d: null }; }

  /* ─── NAVEGACIÓN (con #hash para que el botón atrás del celular funcione) ─── */
  const TITLES = { proyectos: 'Proyectos', inventario: 'Inventario', costos: 'Costos', cotizar: 'Cotizaciones' };
  /* colores del catálogo para cotizar, con cuántas tablas hay en el taller */
  function coloresCatalogo() {
    const hay = {};
    Object.values(inventario).forEach(it => { if (esMadera(it)) hay[norm(it.color)] = (hay[norm(it.color)] || 0) + (Number(it.cantidad) || 0); });
    return Object.entries(CATALOGO).flatMap(([marca, cs]) => cs.map(c => ({ nombre: c, marca, tablas: hay[norm(c)] || 0 })));
  }
  document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { location.hash = b.dataset.tab; }));
  $('p-back').addEventListener('click', () => { if (history.length > 1 && /^#p-/.test(location.hash)) history.back(); else location.hash = 'proyectos'; });
  window.addEventListener('hashchange', route);
  $('i-view').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) location.hash = b.dataset.v; });
  function route() {
    if (!me) return;
    closeSheets();
    const h = decodeURIComponent(location.hash.slice(1));
    current = h.startsWith('p-') && hay('proyectos') ? h.slice(2) : null;
    if (avisoEtapa && avisoEtapa.code !== current) avisoEtapa = null;
    editEq = false;
    if (current !== route.ultimo) { matEdit = null; matVista = 'recepcion'; matFiltro = 'todo'; matTab = 'pieza'; matBusca = ''; route.ultimo = current; }
    const verHist = h === 'historial', verOtros = h === 'otros';   // historial y otros elementos viven dentro de Inventario
    const verOper = /^c-/.test(h) && hay('cotizar');   // una cotización ya creada, dentro de Proyectos
    const verCot = h === 'cotizar-nueva' || h === 'cotizar-precios' || /^q-/.test(h);           // cotizaciones: nueva, una cotización o uno de sus espacios
    tab = current ? 'proyectos' : verHist || verOtros ? 'inventario' : verCot ? 'cotizar' : (TITLES[h] ? h : 'proyectos');
    if (!hay(tab)) { tab = inicio(); current = null; }
    if (verOper && !hay('proyectos')) tab = 'cotizar';
    if (tab !== 'cotizar') document.body.classList.remove('cz-ancho');
    $('t-proyectos').classList.toggle('hidden', tab !== 'proyectos' || !!current || verOper);
    $('t-proyecto').classList.toggle('hidden', !current);
    $('t-inventario').classList.toggle('hidden', tab !== 'inventario');
    $('t-costos').classList.toggle('hidden', tab !== 'costos');
    $('t-cotizar').classList.toggle('hidden', tab !== 'cotizar' && !verOper);
    $('i-tablas').classList.toggle('hidden', verHist || verOtros);
    $('i-otros').classList.toggle('hidden', !verOtros);
    $('i-hist').classList.toggle('hidden', !verHist);
    $('i-view').querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === (verHist ? 'historial' : verOtros ? 'otros' : 'inventario')));
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === (h === 'cotizar-precios' && hay('costos') ? 'costos' : tab)));
    $('top-title').textContent = current ? projName(current) : verOper && window.CHCotizar ? CHCotizar.mostrar(h) : tab === 'cotizar' && window.CHCotizar ? CHCotizar.mostrar(verCot ? h : 'cotizar') : TITLES[tab];
    $('top-sub').textContent = 'Hola, ' + firstName() + (me.role === 'admin' ? ' · admin' : '');
    seguirProyectos();
    if (current) renderDetail(); else if (tab === 'proyectos' && !verOper) renderProjects();
    window.scrollTo(0, 0);
  }


  /* hojas */
  let costCode = null;
  function openSheet(id) { closeSheets(); $('sheet-bg').classList.add('open'); $(id).classList.add('open'); }
  function closeSheets() { costCode = null; $('sheet-bg').classList.remove('open'); document.querySelectorAll('.sheet').forEach(s => s.classList.remove('open')); }
  $('sheet-bg').addEventListener('click', closeSheets);
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheets));

  /* ─── PROYECTOS ─── */
  $('p-filter').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    pFilter = b.dataset.f; $('p-filter').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    renderProjects();
  });
  $('p-search').addEventListener('input', renderProjects);
  const cmtsOf = code => Object.entries(comentarios[code] || {}).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));

  function tiempoChip(code) {
    const t = tiempos(code);
    if (t.st === 'espera') return '<span class="tchip">⏱ sin iniciar</span>';
    if (t.st === 'hecho') return `<span class="tchip ${t.late ? 'late' : 'ok'}">✓ armado en ${plural(t.real, 'día', 'días')}</span>`;
    const ref = t.equipo || t.nico;
    return `<span class="tchip ${t.late ? 'late' : 'ok'}">${t.late ? '⚠' : '⏱'} día ${t.real}${ref ? ' de ' + ref : ''}</span>`;
  }

  /* métricas: Nico vs equipo vs real en proyectos con armado terminado */
  function renderMetrics() {
    const done = delTaller().map(([c]) => tiempos(c)).filter(t => t.st === 'hecho');
    const el = $('p-metrics');
    if (!done.length) { el.innerHTML = ''; return; }
    const avg = arr => arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0;
    const f1 = n => n.toLocaleString('es-CO', { maximumFractionDigits: 1 });
    const nico = done.filter(t => t.nico), eq = done.filter(t => t.equipo);
    const errN = avg(nico.map(t => Math.abs(t.real - t.nico))), errE = avg(eq.map(t => Math.abs(t.real - t.equipo)));
    const quienAcierta = !nico.length || !eq.length ? '' : errN === errE ? 'Nico y el equipo aciertan igual.'
      : (errN < errE ? 'Nico' : 'El equipo') + ' se acerca más al tiempo real.';
    el.innerHTML = `<div class="metrics"><h3>Tiempos de armado · ${plural(done.length, 'proyecto terminado', 'proyectos terminados')}</h3>
      <div class="mgrid">
        <div><span>Nico estimó</span><b>${nico.length ? f1(avg(nico.map(t => t.nico))) : '—'}</b><span>días promedio</span></div>
        <div><span>Equipo estimó</span><b>${eq.length ? f1(avg(eq.map(t => t.equipo))) : '—'}</b><span>días promedio</span></div>
        <div><span>Real</span><b>${f1(avg(done.map(t => t.real)))}</b><span>días promedio</span></div>
      </div>
      <p>Desfase promedio: Nico ${nico.length ? '±' + f1(errN) + ' días' : '—'} · equipo ${eq.length ? '±' + f1(errE) + ' días' : '—'}. ${quienAcierta}</p></div>`;
  }

  function renderProjects() {
    if (!loaded.projects || !loaded.avance) return;
    renderMetrics(); renderAvisosCard(); renderBadge();
    const q = norm($('p-search').value);
    const list = delTaller()
      .filter(([, p]) => pFilter === 'activos' ? stageOf(p) < 6 : stageOf(p) >= 6)
      .filter(([c, p]) => !q || norm([c, p.project, p.client].join(' ')).includes(q))
      .sort((a, b) => String(b[1].updatedAt || '').localeCompare(String(a[1].updatedAt || '')));
    const el = $('p-list'), cots = pFilter === 'activos' && hay('cotizar') && window.CHOperacion && window.CHCotizar && CHCotizar.listo() ? CHOperacion.tarjetas(q) : [];
    const antes = cots.length ? `<div class="h-sec"><h2>Cotizaciones creadas</h2><span>${plural(cots.length, 'espera respuesta', 'esperan respuesta')}</span></div>${cots.join('')}<div class="h-sec"><h2>Proyectos en progreso</h2><span>${list.length}</span></div>` : '';
    if (!list.length) {
      el.innerHTML = antes + `<div class="empty"><b>🪵</b>${q ? 'Ningún proyecto coincide.' : pFilter === 'activos'
        ? 'No hay proyectos en curso.' + (isJefe() ? '<br>Crea el primero con <b style="display:inline;font-size:inherit">+ Nuevo proyecto</b>.' : '')
        : 'Todavía no hay proyectos entregados.'}</div>`;
      return;
    }
    el.innerHTML = antes + list.map(([code, p]) => {
      const a = avance[code] || {}, st = stageOf(p), last = cmtsOf(code)[0];
      return `<button class="pcard" type="button" data-code="${esc(code)}">
        <div class="pcard-top">
          <div class="pcard-name">${esc(p.project || 'Proyecto')}</div>
          ${p.client ? `<div class="pcard-meta">${esc(p.client)}</div>` : ''}
          <span class="stage ${st >= 6 ? 's6' : ''}">${st + 1}/${STAGES.length} · ${esc(STAGES[st])}</span>${a.total ? tiempoChip(code) : ''}
        </div>
        <div class="prog">${a.total
          ? `<div class="bar"><i style="width:${pct(a.hechos || 0, a.total)}%"></i></div><span>${a.hechos || 0} de ${a.total} módulos</span>`
          : '<span>Sin número de módulos</span>'}</div>
        ${last ? `<div class="pcard-note">${nuevos(code) ? `<b class="nuevo">${plural(nuevos(code), 'nuevo', 'nuevos')}</b> ` : '💬 '}${esc(last[1].authorName ? last[1].authorName.split(' ')[0] + ': ' : '')}${esc(last[1].text)}</div>` : ''}
      </button>`;
    }).join('');
  }
  $('p-list').addEventListener('click', e => { const q = e.target.closest('[data-coti]'); if (q) { location.hash = 'c-' + q.dataset.coti; return; } const b = e.target.closest('[data-code]'); if (b) location.hash = 'p-' + encodeURIComponent(b.dataset.code); });

  /* detalle */
  $('d-stage-sel').innerHTML = STAGES.map((s, i) => `<option value="${i}">${i + 1}. ${esc(s)}</option>`).join('');
  function renderDetail() {
    const p = projects[current];
    if (!p || (loaded.avance && !avance[current])) { $('d-name').textContent = loaded.projects && loaded.avance ? 'Este proyecto ya no existe' : 'Cargando proyecto…'; $('d-meta').textContent = current; ['d-avance', 'd-time', 'd-cmts', 'd-steps', 'd-stage'].forEach(id => { $(id).innerHTML = ''; }); return; }
    const st = stageOf(p);
    $('top-title').textContent = p.project || current;
    $('d-name').textContent = p.project || 'Proyecto';
    $('d-meta').textContent = [p.client, current, p.deliveryDate ? 'entrega ' + fecha(p.deliveryDate) : ''].filter(Boolean).join(' · ');
    $('d-steps').innerHTML = STAGES.map((_, i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join('');
    $('d-stage').innerHTML = `Etapa ${st + 1} de ${STAGES.length}: ${esc(STAGES[st])}` + (p.updatedAt ? ` <small>· desde ${esc(new Date(p.updatedAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }))}</small>` : '');
    if (document.activeElement !== $('d-stage-sel')) $('d-stage-sel').value = String(st);
    const ent = st >= STAGES.length - 1;
    $('d-entregar').textContent = ent ? 'Entregado ✓ · tocar para reabrir' : '✓ Marcar como entregado';
    $('d-entregar').classList.toggle('reabrir', ent);
    $('d-entregar').classList.toggle('hidden', !isJefe());
    const cot = hay('cotizar') && window.CHCotizar && CHCotizar.listo() ? CHCotizar.int.todas().find(c => c.codigo === current) : null;
    $('d-coti').classList.toggle('hidden', !cot); if (cot) $('d-coti').dataset.coti = cot.id;

    /* avance de módulos */
    const a = avance[current] || {}, total = a.total || 0, hechos = a.hechos || 0, faltan = Math.max(0, total - hechos);
    $('d-av-hint').textContent = total ? pct(hechos, total) + '% listo' : '';
    const addBtn = isJefe() ? `<button class="av-add" type="button" id="av-add">+ Agregar módulo al proyecto</button>` : '';
    $('d-avance').innerHTML = !total
      ? `<div class="empty" style="padding:1rem">${isJefe() ? 'Este proyecto todavía no tiene módulos.' : 'Nicolás todavía no ha puesto el número de módulos.'}</div>${addBtn}`
      : `<div class="av-top"><div class="av-num">${hechos} <small>de ${total} hechos</small></div>
          <div class="av-left ${faltan ? '' : 'ok'}">${faltan ? 'faltan ' + faltan : '¡todos listos!'}</div></div>
        <div class="bar"><i style="width:${pct(hechos, total)}%"></i></div>
        <div class="av-btns">
          <button class="av-minus" type="button" id="av-minus" aria-label="Quitar un módulo hecho" ${hechos ? '' : 'disabled'}>−</button>
          <button class="btn" type="button" id="av-plus" ${faltan ? '' : 'disabled'}>+ Terminamos un módulo</button>
        </div>${addBtn}${terminadosHtml(current, a)}`;

    /* tiempos */
    const t = tiempos(current), jefe = isJefe();
    const fila = (label, est, real) => `<div class="trow"><span>${label}</span><b>${est ? plural(est, 'día', 'días') : '—'}</b>${real && est
      ? `<span class="diff ${real > est ? 'late' : 'ok'}">${esc(difTxt(real, est, t.st === 'hecho'))}</span>` : '<span></span>'}</div>`;
    let html;
    if (!total) html = '';
    else if (t.st === 'espera') {
      html = `<div class="tcard"><div class="tcard-head"><span class="tbox-ico">⏱</span><div><b>Armado sin iniciar</b>
        <span>${t.equipo ? 'El equipo estimó ' + plural(t.equipo, 'día', 'días') + '.' : 'Antes de empezar, el equipo pone en cuántos días lo arma.'}</span></div></div>
        ${jefe && t.nico ? `<div class="trows">${fila('Estimado de Nico', t.nico)}</div>` : ''}
        <div class="tstart"><div><label for="t-eq">¿En cuántos días lo arma el equipo?</label>
          <input id="t-eq" type="number" inputmode="numeric" min="1" max="365" value="${t.equipo || ''}" placeholder="Días"></div>
          <button class="btn btn-dark" type="button" id="t-start">Iniciar armado</button></div></div>`;
    } else {
      const head = t.st === 'hecho'
        ? `<b>Armado en ${plural(t.real, 'día hábil', 'días hábiles')}</b><span>Del ${esc(dia(t.inicio))} al ${esc(dia(t.fin))}</span>`
        : `<b>${t.late ? 'Atrasado · día ' + t.real : 'Día ' + t.real + ' de armado'}</b><span>Iniciado el ${esc(dia(t.inicio))}</span>`;
      html = `<div class="tcard ${t.late ? 'late' : 'ok'}"><div class="tcard-head"><span class="tbox-ico">${t.st === 'hecho' ? '✓' : t.late ? '⚠' : '⏱'}</span><div>${head}</div></div>
        <div class="trows">
          ${fila('Estimado de Nico', t.nico, t.real)}
          ${editEq ? `<div class="trow teq"><span>Estimado del equipo</span><input id="t-eq2" type="number" inputmode="numeric" min="1" max="365" value="${t.equipo || ''}" aria-label="Días estimados por el equipo">
            <button class="btn btn-dark btn-sm" type="button" id="t-eq-save">Guardar</button></div>`
            : fila('Estimado del equipo' + (t.st !== 'hecho' || jefe ? ' <button class="t-edit" type="button" id="t-eq-edit">✏️ Editar</button>' : ''), t.equipo, t.real)}
          <div class="trow"><span>${t.st === 'hecho' ? 'Tiempo real' : 'Llevan'}</span><b>${plural(t.real, 'día', 'días')}</b><span></span></div>
        </div></div>`;
    }
    $('d-time').innerHTML = html;

    renderAvisoCliente();
    renderMateriales();
    renderPlanos();
    const cm = cmtsOf(current);
    marcarVisto(current);
    const jefeTel = waDigits(config.reviewerPhone), jefeNom = String(config.reviewerName || 'al jefe');
    $('d-cmt-wa').innerHTML = ultimoComentario && ultimoComentario.code === current
      ? `<div class="wa-row">${!isJefe() && jefeTel ? `<a class="btn btn-wa" href="${esc(waJefe(ultimoComentario, jefeTel))}" target="_blank" rel="noopener" data-wa-cmt>Avisar a ${esc(jefeNom)} por WhatsApp</a>` : ''}
          <a class="btn btn-wa" href="${esc(waEquipo(ultimoComentario))}" target="_blank" rel="noopener" data-wa-cmt id="d-cmt-wa-btn">Avisar al grupo por WhatsApp</a></div>` : '';
    const pend = cm.filter(([id]) => !resueltoDe(current, id)).length;
    $('d-cmt-count').textContent = cm.length ? plural(cm.length, 'comentario', 'comentarios') + (pend ? ' · ' + plural(pend, 'pendiente', 'pendientes') : ' · todo ok') : '';
    $('d-cmts').innerHTML = cm.length ? cm.map(([id, c]) => ({ id, c, ok: resueltoDe(current, id) })).map(({ id, c, ok }) => `
      <div class="cmt ${ok ? 'resuelto' : ''}"><div class="cmt-top"><div class="cmt-meta">${esc(c.authorName || '')} · ${esc(cuando(c.createdAt))}</div>
        <button class="cmt-ok ${ok ? 'on' : ''}" type="button" data-ok="${esc(id)}" aria-label="${ok ? 'Marcar como pendiente' : 'Marcar como solucionado'}">${ok ? '✓ Ok' : 'Ok'}</button></div>
      <div class="cmt-text">${esc(c.text)}</div>
      ${ok ? `<div class="cmt-res">✓ Solucionado por ${esc(String(ok.por).split(' ')[0])} · ${esc(cuando(ok.at))}</div>` : ''}</div>`).join('')
      : '<div class="empty" style="padding:1.2rem">Sin comentarios todavía.</div>';
  }

  /* marcar módulos (transacción: dos personas a la vez no se pisan) */
  /* "¿Quién terminó el módulo?": opciones fijas para escoger rápido + "Otro" (escribir el nombre).
     Se marca de una vez a quien inició sesión si es uno de ellos; se pueden marcar varios. */
  const QUIEN_FIJOS = ['Tomás', 'Wilmer', 'Nicolás'];
  let quienSel = new Set();
  function renderQuien() {
    $('q-list').innerHTML = [...QUIEN_FIJOS, 'Otro'].map(n => `<button type="button" class="chip q-chip ${quienSel.has(n) ? 'on' : ''}" data-q="${esc(n)}">${quienSel.has(n) ? '✓ ' : ''}${esc(n)}</button>`).join('');
    $('q-otro-f').classList.toggle('hidden', !quienSel.has('Otro'));
    $('q-save').disabled = !elegidos().length;
  }
  const elegidos = () => [...QUIEN_FIJOS.filter(n => quienSel.has(n)), ...(quienSel.has('Otro') && $('q-otro').value.trim() ? [$('q-otro').value.trim().replace(/\s+/g, ' ').slice(0, 60)] : [])];
  function abrirQuien() {
    const a = avance[current] || {};
    if (!a.total || (a.hechos || 0) >= a.total) return;
    const yo = QUIEN_FIJOS.find(n => norm(n) === norm(String(quien()).split(' ')[0]));
    quienSel = new Set(yo ? [yo] : []);
    $('q-otro').value = '';
    $('q-title').textContent = '¿Quién terminó el módulo ' + ((a.hechos || 0) + 1) + ' de ' + a.total + '?';
    renderQuien();
    openSheet('s-quien');
  }
  $('q-list').addEventListener('click', e => {
    const b = e.target.closest('[data-q]'); if (!b) return;
    const n = b.dataset.q;
    quienSel.has(n) ? quienSel.delete(n) : quienSel.add(n);
    renderQuien();
    if (n === 'Otro' && quienSel.has('Otro')) $('q-otro').focus();
  });
  $('q-otro').addEventListener('input', () => { $('q-save').disabled = !elegidos().length; });
  $('q-save').addEventListener('click', async () => {
    const gente = elegidos();
    if (!gente.length) return;
    $('q-save').disabled = true;
    try { closeSheets(); await cambiarHechos(1, gente); } catch (err) { fail(err); } finally { $('q-save').disabled = false; }
  });
  const nombresTxt = arr => arr.length < 2 ? (arr[0] || '') : arr.slice(0, -1).join(', ') + ' y ' + arr[arr.length - 1];

  async function cambiarHechos(delta, gente) {
    const r = await db.ref('taller/avance/' + current).transaction(cur => {
      if (!cur || !cur.total) return cur;
      const h = Math.max(0, Math.min(cur.total, (cur.hechos || 0) + delta));
      if (h === (cur.hechos || 0)) return;
      const nx = { ...cur, hechos: h, updatedAt: Date.now(), updatedBy: quien() };
      if (!nx.inicio && delta > 0) nx.inicio = Date.now();
      if (h === cur.total) nx.fin = Date.now(); else delete nx.fin;
      return nx;
    });
    if (r.committed) {
      const v = r.snapshot.val() || {};
      const tref = db.ref('taller/modulos/term_' + current);
      if (delta > 0 && gente && gente.length) {
        await tref.push({ name: nombresTxt(gente).slice(0, 80), done: true, order: v.hechos, updatedBy: quien().slice(0, 60), updatedAt: TS });
      } else if (delta < 0) {   // quitar un módulo borra el registro de quién lo terminó
        const up = {};
        terminadosDe(current).forEach(t => { if (t.n > v.hechos) up[t.id] = null; });
        if (Object.keys(up).length) await tref.update(up);
      }
      toast(delta > 0 ? (v.hechos === v.total ? '¡Todos los módulos listos!' : 'Módulo marcado · van ' + v.hechos + ' de ' + v.total) : 'Se quitó un módulo · van ' + v.hechos);
    }
  }
  function terminadosHtml(code, a) {
    const l = terminadosDe(code).filter(t => (t.n || 0) <= (a.hechos || 0)).sort((x, y) => (y.n || 0) - (x.n || 0) || (y.fecha || 0) - (x.fecha || 0));
    if (!l.length) return '';
    return `<div class="term"><h5>Quién terminó cada módulo</h5>${l.map(t => `<div class="term-row"><span class="term-n">${t.n}</span>
      <div><b>${esc(t.nombres || '')}</b><small>${esc(dia(t.fecha || Date.now()))} · ${esc(hora(t.fecha || Date.now()))}${t.por && !norm(t.nombres).includes(norm(String(t.por).split(' ')[0])) ? ' · registró ' + esc(String(t.por).split(' ')[0]) : ''}</small></div></div>`).join('')}</div>`;
  }
  /* jefes: sumar un módulo al total del proyecto */
  async function agregarModulo() {
    if (!isJefe() || !current) return;
    const r = await db.ref('taller/avance/' + current).transaction(cur => {
      const c = cur || { hechos: 0 };
      const total = (c.total || 0) + 1;
      if (total > 500) return;
      const nx = { ...c, total, hechos: c.hechos || 0, updatedAt: Date.now(), updatedBy: quien() };
      if (nx.fin && nx.hechos < total) delete nx.fin;
      return nx;
    });
    if (r.committed) { const v = r.snapshot.val() || {}; toast('Módulo agregado · ahora son ' + v.total); }
  }
  $('d-avance').addEventListener('click', e => {
    if (e.target.closest('#av-add')) { agregarModulo().catch(fail); return; }
    if (e.target.closest('#av-plus')) abrirQuien();
    else if (e.target.closest('#av-minus')) { if (confirm('¿Quitar un módulo de los hechos?')) cambiarHechos(-1).catch(fail); }
  });
  $('d-time').addEventListener('click', e => {
    if (e.target.closest('#t-eq-edit')) { editEq = true; renderDetail(); const i = $('t-eq2'); if (i) { i.focus(); i.select(); } return; }
    if (e.target.closest('#t-eq-save')) {
      const d = parseInt($('t-eq2').value, 10);
      if (!(d >= 1 && d <= 365)) { toast('Escribe en cuántos días lo arma el equipo.'); return; }
      db.ref('taller/avance/' + current).update({ diasEquipo: d, updatedAt: TS, updatedBy: quien() })
        .then(() => { editEq = false; renderDetail(); toast('Estimado del equipo: ' + plural(d, 'día', 'días')); }).catch(fail);
      return;
    }
    if (!e.target.closest('#t-start')) return;
    const d = parseInt($('t-eq').value, 10);
    if (!(d >= 1 && d <= 365)) { toast('Escribe en cuántos días lo arma el equipo.'); return; }
    db.ref('taller/avance/' + current).update({ diasEquipo: d, inicio: TS, updatedAt: TS, updatedBy: quien() })
      .then(() => toast('Armado iniciado: el equipo estima ' + plural(d, 'día', 'días'))).catch(fail);
  });
  $('d-stage-sel').addEventListener('change', e => {
    if (!current || !isJefe()) return;
    const status = parseInt(e.target.value, 10);
    const code = current;
    db.ref('cachas-projects/' + code).update({ status, updatedAt: new Date().toISOString() })
      .then(() => { toast('Etapa actualizada: ' + STAGES[status]); ofrecerAvisoCliente(code, status); }).catch(err => { fail(err); renderDetail(); });
  });
  $('d-entregar').addEventListener('click', () => {
    const p = projects[current]; if (!p || !isJefe()) return;
    const ent = stageOf(p) >= STAGES.length - 1;
    if (!confirm(ent ? '¿Reabrir "' + p.project + '"? Vuelve a la etapa "' + STAGES[STAGES.length - 2] + '".'
      : '¿Marcar "' + p.project + '" como entregado? Pasa a la lista de Entregados.')) return;
    const status = ent ? STAGES.length - 2 : STAGES.length - 1, code = current;
    db.ref('cachas-projects/' + code).update({ status, updatedAt: new Date().toISOString() })
      .then(() => { toast(ent ? 'Proyecto reabierto' : '¡Proyecto entregado!'); ofrecerAvisoCliente(code, status); }).catch(fail);
  });

  /* ─── AVISO AL CLIENTE POR WHATSAPP (solo si el jefe quiere) ───
     Después de cambiar la etapa aparece una tarjeta: "Avisar por WhatsApp" abre WhatsApp con el mensaje
     listo para el cliente (el jefe lo envía); "No avisar" la cierra. El WhatsApp del cliente vive en
     cachas-private/{code}/phone (lo ven solo jefes y admins). */
  let avisoEtapa = null;
  const waDigits = s => String(s || '').replace(/[^0-9]/g, '');
  function ofrecerAvisoCliente(code, status) { avisoEtapa = { code, status }; if (current === code) renderAvisoCliente(); }
  function mensajeEtapa(code, status) {
    const p = projects[code] || {}, nombre = String(p.client || '').trim().split(' ')[0];
    return (nombre ? 'Hola ' + nombre + ' 👋' : 'Hola 👋') + '\n\nActualización de tu proyecto *' + (p.project || code) + '*\n\n*Etapa actual:* ' + STAGES[status] +
      (status >= STAGES.length - 1 ? '\n\n¡Tu proyecto está entregado! Gracias por confiar en ' + CH.MARCA.nombre + '.' : '') +
      (CH.taller ? '' : '\n\nSigue tu proyecto aquí (código ' + code + '):\n' + CH.SITE_URL + '/seguimiento.html?code=' + code) + '\n\n_' + [CH.MARCA.nombre, CH.MARCA.oficio].filter(Boolean).join(' - ') + '_';
  }
  function renderAvisoCliente() {
    const el = $('d-aviso-cliente');
    if (!avisoEtapa || avisoEtapa.code !== current || !isJefe()) { el.innerHTML = ''; return; }
    const { code, status } = avisoEtapa, p = projects[code] || {}, phone = waDigits((privados[code] || {}).phone);
    const quienCli = p.client ? esc(p.client) : 'el cliente';
    el.innerHTML = phone
      ? `<div class="aviso-cli"><p>Etapa cambiada a <b>${esc(STAGES[status])}</b>. ¿Quieres avisarle a ${quienCli} por WhatsApp?</p>
          <div class="row-btns"><button class="btn btn-ghost" type="button" id="aviso-no">No avisar</button>
          <a class="btn btn-wa" id="aviso-si" target="_blank" rel="noopener" href="https://wa.me/${phone}?text=${encodeURIComponent(mensajeEtapa(code, status))}">Avisar por WhatsApp</a></div></div>`
      : `<div class="aviso-cli"><p>Etapa cambiada a <b>${esc(STAGES[status])}</b>. Para avisarle a ${quienCli} por WhatsApp, agrega su número en <b>Editar proyecto</b>.</p>
          <div class="row-btns"><button class="btn btn-ghost" type="button" id="aviso-no">Ahora no</button>
          <button class="btn" type="button" id="aviso-editar">Agregar WhatsApp</button></div></div>`;
  }
  $('d-aviso-cliente').addEventListener('click', e => {
    if (e.target.closest('#aviso-no') || e.target.closest('#aviso-si')) { setTimeout(() => { avisoEtapa = null; renderAvisoCliente(); }, e.target.closest('#aviso-si') ? 600 : 0); }
    else if (e.target.closest('#aviso-editar')) openProj(current);
  });
  const crecer = () => { const t = $('d-cmt-input'); t.style.height = '46px'; t.style.height = Math.min(132, t.scrollHeight + 4) + 'px'; };
  $('d-cmt-input').addEventListener('input', crecer);
  $('d-cmt-form').addEventListener('submit', e => {
    e.preventDefault();
    const text = $('d-cmt-input').value.trim(); if (!text || !current) return;
    const code = current;
    db.ref('taller/comentarios/' + code).push({ text: text.slice(0, 1000), authorUid: me.uid, authorName: quien(), createdAt: TS })
      .then(() => { $('d-cmt-input').value = ''; crecer(); ultimoComentario = { code, text }; renderDetail(); toast('Comentario publicado: el equipo lo verá en la app'); }).catch(fail);
  });
  /* Ok: marcar un comentario como solucionado (o volverlo a pendiente) */
  $('d-cmts').addEventListener('click', e => {
    const b = e.target.closest('[data-ok]'); if (!b || !current) return;
    const id = b.dataset.ok, c = (comentarios[current] || {})[id]; if (!c) return;
    const ref = db.ref('taller/modulos/ok_' + current + '/' + id);
    if (resueltoDe(current, id)) { if (confirm('¿Marcar este comentario como pendiente otra vez?')) ref.remove().catch(fail); return; }
    ref.set({ name: quien().slice(0, 80), done: true, updatedBy: quien().slice(0, 60), updatedAt: TS }).then(() => toast('Comentario marcado como solucionado ✓')).catch(fail);
  });
  $('d-cmt-wa').addEventListener('click', e => { if (e.target.closest('[data-wa-cmt]')) setTimeout(() => { ultimoComentario = null; renderDetail(); }, 500); });

  /* ─── AVISOS DE COMENTARIOS ───
     · Contador de comentarios nuevos (de otras personas) en la pestaña Proyectos y en cada tarjeta.
       Lo leído se guarda en este celular.
     · Con la app abierta o en segundo plano: aviso dentro de la app y, si se dio permiso, notificación del celular.
     · Con la app cerrada no llegan avisos (eso requiere el plan de pago de Firebase); se ven al abrirla.
     · Después de comentar, botón para avisar al grupo por WhatsApp. */
  let visto = null, ultimoComentario = null, avisadoHasta = Date.now();
  const lsKey = () => 'cachas-taller:visto:' + me.uid;
  function cargarVisto() {
    try { visto = JSON.parse(localStorage.getItem(lsKey()) || 'null'); } catch (e) { visto = null; }
    if (!visto || typeof visto !== 'object') { visto = { _desde: Date.now() }; guardarVisto(); }
  }
  function guardarVisto() { try { localStorage.setItem(lsKey(), JSON.stringify(visto)); } catch (e) { /* sin almacenamiento */ } }
  const desde = code => (visto && (visto[code] || visto._desde)) || Date.now();
  const nuevos = code => !visto ? 0 : Object.values(comentarios[code] || {}).filter(c => c.authorUid !== me.uid && (c.createdAt || 0) > desde(code)).length;
  function marcarVisto(code) {
    if (!visto || !comentarios[code] || $('t-proyecto').classList.contains('hidden')) return;
    const ult = Math.max(0, ...Object.values(comentarios[code] || {}).map(c => c.createdAt || 0));
    if (ult > desde(code)) { visto[code] = ult; guardarVisto(); renderBadge(); }
  }
  function renderBadge() {
    const n = delTaller().reduce((s, [c]) => s + nuevos(c), 0) + (hay('cotizar') && window.CHRecordatorios ? CHRecordatorios.cuantos() : 0);
    const b = document.querySelector('[data-tab="proyectos"]');
    let dot = b.querySelector('.tab-badge');
    if (!dot) { dot = document.createElement('span'); dot.className = 'tab-badge'; b.appendChild(dot); }
    dot.textContent = !n ? '' : n > 9 ? '9+' : String(n); dot.hidden = !n;
  }
  function avisarComentarios() {
    if (!me) return;
    const nuevosAhora = [];
    Object.entries(comentarios).forEach(([code, m]) => Object.values(m || {}).forEach(c => {
      if (c.authorUid !== me.uid && (c.createdAt || 0) > avisadoHasta && avance[code]) nuevosAhora.push({ code, ...c });
    }));
    if (!nuevosAhora.length) return;
    avisadoHasta = Math.max(avisadoHasta, ...nuevosAhora.map(c => c.createdAt || 0));
    const c = nuevosAhora.sort((a, b) => b.createdAt - a.createdAt)[0];
    const titulo = '💬 ' + String(c.authorName || 'Equipo').split(' ')[0] + ' · ' + projName(c.code);
    if (!(current === c.code && document.visibilityState === 'visible')) toast(titulo + ': ' + c.text.slice(0, 80));
    if (document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) {
      navigator.serviceWorker.ready.then(reg => reg.showNotification(titulo, { body: c.text.slice(0, 140), tag: 'cmt-' + c.code, icon: 'img/icon-192.png', badge: 'img/icon-192.png', data: { url: './#p-' + c.code } })).catch(() => {});
    }
  }
  const waJefe = (c, tel) => 'https://wa.me/' + tel + '?text=' + encodeURIComponent('💬 Nuevo comentario en *' + projName(c.code) + '*\nDe: ' + quien() + '\n\n' + c.text + '\n\nVer en la app: ' + CH.SITE_URL + '/taller/#p-' + c.code);
  const waEquipo = c => 'https://wa.me/?text=' + encodeURIComponent('💬 ' + projName(c.code) + '\n' + String(quien()).split(' ')[0] + ': ' + c.text + '\n\nVer en la app: ' + CH.SITE_URL + '/taller/#p-' + c.code);
  function renderAvisosCard() {
    const recs = hay('cotizar') && window.CHRecordatorios ? CHRecordatorios.html() : ''; if ($('p-recs').innerHTML !== recs) $('p-recs').innerHTML = recs;
    const el = $('p-avisos'); if (!el) return;
    const puede = 'Notification' in window && 'serviceWorker' in navigator && Notification.permission === 'default';
    el.innerHTML = puede ? '<button class="avisos" type="button" id="avisos-on">🔔 Activar avisos de comentarios en este celular</button>' : '';
  }
  $('p-avisos').addEventListener('click', async e => {
    if (!e.target.closest('#avisos-on')) return;
    try { const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Listo: te avisaremos de comentarios nuevos.' : 'No se activaron los avisos.'); } catch (err) { /* no soportado */ }
    renderAvisosCard();
  });

  /* ─── NUEVO / EDITAR PROYECTO (jefes) ─── */
  let editCode = null;
  const genCode = () => CH.codigoNuevo(projects);
  function openProj(code) {
    const p = code ? projects[code] || {} : {}, a = code ? avance[code] || {} : {};
    $('np-title').textContent = code ? 'Editar proyecto' : 'Nuevo proyecto';
    $('np-save').textContent = code ? 'Guardar cambios' : 'Crear proyecto';
    $('np-name').value = p.project || '';
    $('np-mods').value = a.total || (code ? '' : 1);
    $('np-dias').value = a.diasNico || '';
    $('np-client').value = p.client || '';
    $('np-phone').value = code ? ((privados[code] || {}).phone || '') : '';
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
    const code = editCode; if (!code || !isJefe()) return;
    const p = projects[code] || {}, c = costos[code] || {};
    const nAb = Object.keys(c.abonos || {}).length, nGa = Object.keys(c.gastos || {}).length;
    const dinero = nAb || nGa ? `\n\nTambién se borran ${plural(nAb, 'abono', 'abonos')} y ${plural(nGa, 'gasto', 'gastos')} de Costos.` : '';
    if (!confirm(`¿Eliminar "${p.project || code}" (${code})?\n\nSe borran sus módulos, tiempos y comentarios.${dinero}\n\nNo se puede deshacer.`)) return;
    const up = {};
    ['taller/avance/', 'taller/comentarios/', 'taller-costos/', 'taller/modulos/term_', 'taller/modulos/ok_', 'taller/materiales/', 'taller/planos/'].forEach(r => { up[r + code] = null; });
    if ((privados[code] || {}).phone) up['cachas-private/' + code + '/phone'] = null;
    if (me.role === 'admin') up['cachas-projects/' + code] = null;
    $('np-del').disabled = true;
    try {
      await db.ref().update(up);
      if (window.CHOperacion) CHOperacion.sinProyecto(code);
      closeSheets();
      location.hash = 'proyectos';
      toast('Proyecto eliminado');
    } catch (err) {
      $('np-err').textContent = err && /permission/i.test(err.code || err.message || '') ? 'Sin permiso para eliminar. Revisa que tu usuario esté como ★ jefe.' : 'No se pudo eliminar. Revisa tu conexión.';
    } finally { $('np-del').disabled = false; }
  });
  /* crea el proyecto del taller a partir de una cotización aceptada (operacion.js): todo en una sola escritura.
     En cachas-projects solo va lo que el cliente puede ver con su código; el valor va en taller-costos (jefes). */
  async function crearProyecto(d) {
    const code = genCode(), up = {}, base = 'taller/avance/' + code + '/', phone = String(d.phone || '').trim().slice(0, 30);
    up['cachas-projects/' + code] = { project: String(d.project || 'Proyecto').slice(0, 120), client: String(d.client || '').slice(0, 120), status: 0, deliveryDate: '', delayReason: '', updatedAt: new Date().toISOString() };
    if (waDigits(phone).length >= 10) up['cachas-private/' + code + '/phone'] = phone;
    up[base + 'total'] = d.total; up[base + 'hechos'] = 0; if (d.dias >= 1 && d.dias <= 365) up[base + 'diasNico'] = d.dias; up[base + 'updatedAt'] = TS; up[base + 'updatedBy'] = quien();
    if (d.valor > 0) { up['taller-costos/' + code + '/valor'] = Math.round(d.valor); up['taller-costos/' + code + '/updatedAt'] = TS; up['taller-costos/' + code + '/updatedBy'] = quien(); }
    if (d.items && d.items.length) { const m = listaMat(d.items, {}, d.archivo); up['taller/materiales/' + code + '/info'] = m.info; up['taller/materiales/' + code + '/items'] = m.items; }
    if (d.planos) up['taller/planos/' + code] = { datos: JSON.stringify(d.planos), at: TS, por: quien().slice(0, 60) };
    await db.ref().update(up);
    return code;
  }
  $('p-add').addEventListener('click', () => openProj(null));
  $('p-edit').addEventListener('click', () => openProj(current));
  $('d-coti').addEventListener('click', () => { location.hash = 'c-' + $('d-coti').dataset.coti; });
  $('c-nuevo').addEventListener('click', () => openProj(null));   // Costos solo, sin la parte de Proyectos
  $('c-precios').addEventListener('click', () => { location.hash = 'cotizar-precios'; });
  $('np-form').addEventListener('submit', async e => {
    e.preventDefault();
    const project = $('np-name').value.trim(), total = parseInt($('np-mods').value, 10), dias = parseInt($('np-dias').value, 10);
    const client = $('np-client').value.trim().slice(0, 120), phone = $('np-phone').value.trim().slice(0, 30);
    if (phone && waDigits(phone).length < 10) { $('np-err').textContent = 'Revisa el WhatsApp del cliente (con indicativo, ej. +57 300 000 0000).'; return; }
    if (!project) { $('np-err').textContent = 'Escribe el nombre del proyecto.'; return; }
    if (!(total >= 1 && total <= 500)) { $('np-err').textContent = 'Escribe cuántos módulos son (1 o más).'; return; }
    const a = editCode ? avance[editCode] || {} : {};
    if (total < (a.hechos || 0)) { $('np-err').textContent = 'Ya van ' + a.hechos + ' módulos hechos: el total no puede ser menor.'; return; }
    const code = editCode || genCode(), up = {}, base = 'taller/avance/' + code + '/';
    if (!editCode) up['cachas-projects/' + code] = { project: project.slice(0, 120), client, status: 0, deliveryDate: '', delayReason: '', updatedAt: new Date().toISOString() };
    else { up['cachas-projects/' + code + '/project'] = project.slice(0, 120); up['cachas-projects/' + code + '/client'] = client; }
    if (phone) up['cachas-private/' + code + '/phone'] = phone;
    else if (editCode && (privados[code] || {}).phone) up['cachas-private/' + code + '/phone'] = null;
    up[base + 'total'] = total;
    up[base + 'diasNico'] = dias >= 1 && dias <= 365 ? dias : null;
    if (!editCode) up[base + 'hechos'] = 0;
    else if ((a.hechos || 0) === total && a.inicio && !a.fin) up[base + 'fin'] = TS;
    else if ((a.hechos || 0) < total && a.fin) up[base + 'fin'] = null;
    up[base + 'updatedAt'] = TS;
    up[base + 'updatedBy'] = quien();
    $('np-save').disabled = true; $('np-err').textContent = '';
    try {
      await db.ref().update(up);
      const nuevo = !editCode;
      closeSheets(); toast(nuevo ? 'Proyecto creado' : 'Proyecto actualizado');
      if (nuevo && hay('proyectos')) location.hash = 'p-' + code;
    } catch (err) {
      $('np-err').textContent = err && /permission/i.test(err.code || err.message || '') ? 'Sin permiso para guardar. Revisa que las reglas de Firebase estén publicadas y que tu usuario esté como ★ jefe.' : 'No se pudo guardar. Revisa tu conexión.';
    } finally { $('np-save').disabled = false; }
  });

  /* ─── COSTOS (jefes) ─── */
  $('c-view').addEventListener('click', e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    cView = b.dataset.v; $('c-view').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    $('c-proyectos').classList.toggle('hidden', cView !== 'proyectos');
    $('c-gastos').classList.toggle('hidden', cView !== 'gastos');
    renderCostos();
  });
  $('c-filter').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    cFilter = b.dataset.f; $('c-filter').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    renderCostos();
  });
  $('g-cats').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { gCat = b.dataset.c; renderCostos(); } });

  function cuentas(code) {
    const c = costos[code] || {}, valor = c.valor || 0;
    const recaudado = Object.values(c.abonos || {}).reduce((s, a) => s + (a.monto || 0), 0);
    const gastos = Object.values(c.gastos || {});
    const mano = gastos.filter(g => g.cat === 'mano').reduce((s, g) => s + (g.monto || 0), 0);
    const mat = gastos.filter(g => g.cat !== 'mano').reduce((s, g) => s + (g.monto || 0), 0);
    const gastado = mano + mat;
    /* Cómo se reparte lo que paga el cliente: el anticipo (60%) cubre materiales;
       todo lo que pase del anticipo cuenta como abono a la mano de obra (20%), y lo que pase de ahí, a la ganancia (20%). */
    const antEsp = valor * REPARTO.materiales, manoEsp = valor * REPARTO.mano, ganEsp = valor * REPARTO.ganancia;
    const cobMat = Math.min(recaudado, antEsp), extra = Math.max(0, recaudado - antEsp);
    const cobMano = Math.min(extra, manoEsp), cobGan = Math.min(Math.max(0, extra - manoEsp), ganEsp);
    const cobros = { antEsp, manoEsp, ganEsp, cobMat, cobMano, cobGan, extra, sobra: Math.max(0, recaudado - valor) };
    return {
      cobros,
      valor, recaudado, pendiente: Math.max(0, valor - recaudado), gastado, mano, mat,
      presMano: valor * REPARTO.mano, presMat: valor * REPARTO.materiales, ganEsperada: valor * REPARTO.ganancia,
      ganReal: valor - gastado, caja: recaudado - gastado, tiene: valor > 0, nGastos: gastos.length,
    };
  }
  const enFiltro = p => cFilter === 'todos' || (cFilter === 'activos' ? stageOf(p) < 6 : stageOf(p) >= 6);
  function ganChip(k) {
    if (!k.tiene) return '';
    const r = k.ganReal / k.valor;
    const cls = r >= REPARTO.ganancia - 0.005 ? 'ok' : r > 0 ? 'mid' : 'bad';
    return `<span class="ganchip ${cls}">ganancia ${Math.round(r * 100)}%</span>`;
  }

  function renderCostos() {
    if (!isJefe() || !loaded.costos || !loaded.projects || !loaded.avance) return;
    $('c-reparto').textContent = `Reparto esperado del valor cobrado: ${REPARTO.materiales * 100}% materiales y gastos · ${REPARTO.mano * 100}% mano de obra · ${REPARTO.ganancia * 100}% ganancia.`;
    const list = delTaller().filter(([, p]) => enFiltro(p))
      .map(([code, p]) => ({ code, p, k: cuentas(code) }))
      .sort((a, b) => (b.k.tiene - a.k.tiene) || (b.k.pendiente - a.k.pendiente) || String(a.p.project).localeCompare(String(b.p.project)));
    const t = list.reduce((s, x) => { ['valor', 'recaudado', 'pendiente', 'gastado', 'ganReal', 'ganEsperada'].forEach(k => { s[k] += x.k[k]; }); return s; },
      { valor: 0, recaudado: 0, pendiente: 0, gastado: 0, ganReal: 0, ganEsperada: 0 });
    const sinValor = list.filter(x => !x.k.tiene).length;
    $('c-sum').innerHTML = `
      <div class="money-hero"><span>Pendiente por cobrar</span><b>${pesos(t.pendiente)}</b>
        <div class="bar"><i style="width:${pct(t.recaudado, t.valor)}%"></i></div>
        <small>Recaudado ${pct(t.recaudado, t.valor)}% de ${pesos(t.valor)}${sinValor ? ' · ' + plural(sinValor, 'proyecto sin valor', 'proyectos sin valor') : ''}</small></div>
      <div class="money-grid">
        <div class="money"><span>Valor cobrado</span><b>${pesos(t.valor)}</b></div>
        <div class="money"><span>Recaudado</span><b>${pesos(t.recaudado)}</b></div>
        <div class="money"><span>Gastado</span><b style="color:var(--warn)">${pesos(t.gastado)}</b></div>
        <div class="money g"><span>Ganancia real</span><b style="${t.ganReal < t.ganEsperada ? 'color:var(--warn)' : ''}">${pesos(t.ganReal)}</b><span>esperada (${REPARTO.ganancia * 100}%) ${pesos(t.ganEsperada)}</span></div>
      </div>`;
    $('c-list').innerHTML = list.length ? list.map(({ code, p, k }) => {
      if (!k.tiene) return `
      <button class="crow nov" type="button" data-cost="${esc(code)}">
        <div class="crow-top"><span class="crow-name">${esc(p.project || code)}</span><span class="crow-val" style="color:var(--accentdk)">+ poner valor</span></div>
        ${k.gastado ? `<div class="crow-meta"><span>Gastado ${pesos(k.gastado)}</span></div>` : ''}
      </button>`;
      const pres = k.presMat + k.presMano, over = k.gastado > pres;
      return `
      <button class="crow" type="button" data-cost="${esc(code)}">
        <div class="crow-top"><span class="crow-name">${esc(p.project || code)}</span><span class="crow-val">${pesos(k.valor)}</span></div>
        <div class="crow-meta"><span>Gastado ${pesos(k.gastado)} de ${pesos(pres)}</span>${ganChip(k)}</div>
        <div class="bar"><i style="width:${Math.min(100, pct(k.gastado, pres))}%;${over ? 'background:var(--warn)' : ''}"></i></div>
        <div class="crow-meta"><span>${k.cobros.cobMat < k.cobros.antEsp ? 'Anticipo: falta ' + pesos(k.cobros.antEsp - k.cobros.cobMat)
          : 'Anticipo ✓' + (k.cobros.cobMano ? ' · mano de obra ' + pesos(k.cobros.cobMano) + ' de ' + pesos(k.cobros.manoEsp) : '')}</span><span class="${k.pendiente ? 'due' : ''}">${k.pendiente ? 'debe ' + pesos(k.pendiente) : 'pagado ✓'}</span></div>
      </button>`;
    }).join('') : '<div class="empty">No hay proyectos en este filtro.</div>';

    /* vista de gastos: lista de todos los gastos con totales */
    const gastos = [];
    list.forEach(({ code }) => Object.entries((costos[code] || {}).gastos || {}).forEach(([id, g]) => gastos.push({ id, code, ...g })));
    const porCat = {}; Object.keys(CATS).forEach(c => { porCat[c] = 0; });
    gastos.forEach(g => { porCat[g.cat] = (porCat[g.cat] || 0) + (g.monto || 0); });
    const totalG = gastos.reduce((s, g) => s + (g.monto || 0), 0);
    const hoy = new Date(), ini = new Date(hoy.getFullYear(), hoy.getMonth(), 1).getTime();
    const esteMes = gastos.filter(g => g.fecha >= ini).reduce((s, g) => s + (g.monto || 0), 0);
    $('g-sum').innerHTML = `<div class="money-hero"><span>Total gastado</span><b>${pesos(totalG)}</b>
        <small>${plural(gastos.length, 'gasto', 'gastos')} · este mes ${pesos(esteMes)}</small></div>`;
    $('g-cats').innerHTML = `<button type="button" class="chip ${gCat === '' ? 'on' : ''}" data-c="">Todos</button>` +
      Object.entries(CATS).map(([k, v]) => `<button type="button" class="chip ${gCat === k ? 'on' : ''}" data-c="${k}">${esc(v)} · ${pesos(porCat[k])}</button>`).join('');
    const vis = gastos.filter(g => !gCat || g.cat === gCat).sort((a, b) => (b.fecha || 0) - (a.fecha || 0));
    let prev = '';
    $('g-list').innerHTML = vis.length ? vis.map(g => {
      const k = new Date(g.fecha).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
      const head = k !== prev ? `<div class="day">${esc(k)}</div>` : ''; prev = k;
      return head + `<div class="gasto"><b>${pesos(g.monto)}</b><div><i>${esc(projName(g.code))}${g.nota ? ' · ' + esc(g.nota) : ''}</i>
        ${esc(dia(g.fecha))} · <span class="gchip ${g.cat === 'mano' ? 'mano' : ''}">${esc(CATS[g.cat] || g.cat)}</span> · ${esc(g.autor || '')}</div>
        <button class="mod-x" type="button" data-del-g="${esc(g.code)}|${esc(g.id)}" aria-label="Borrar gasto">×</button></div>`;
    }).join('') : '<div class="empty">Todavía no hay gastos. Toca <b style="display:inline;font-size:inherit">+ Gasto</b> para registrar el primero.</div>';
  }
  $('c-list').addEventListener('click', e => { const b = e.target.closest('[data-cost]'); if (b) openCost(b.dataset.cost); });
  function borrarGasto(code, id) {
    const g = ((costos[code] || {}).gastos || {})[id]; if (!g) return;
    if (confirm('¿Borrar el gasto de ' + pesos(g.monto) + ' (' + (CATS[g.cat] || g.cat) + ')?')) db.ref('taller-costos/' + code + '/gastos/' + id).remove().then(() => toast('Gasto borrado')).catch(fail);
  }
  $('g-list').addEventListener('click', e => { const b = e.target.closest('[data-del-g]'); if (b) { const [c, i] = b.dataset.delG.split('|'); borrarGasto(c, i); } });

  /* hoja de costos de un proyecto */
  const fmtInput = el => { const n = soloNum(el.value); el.value = n ? pesos(n) : ''; };
  ['co-valor', 'co-monto', 'ga-monto'].forEach(id => $(id).addEventListener('blur', () => fmtInput($(id))));
  /* barra de una parte del reparto: lo gastado contra lo que el cliente ya pagó para esa parte.
     "Quedan" = cobrado − gastado, así se mueve con cada abono y con cada gasto. */
  function barra(label, gastado, cobrado, esperado) {
    if (!esperado) return `<div class="rep"><div class="rep-top"><b>${label}</b><span>${pesos(gastado)}</span></div>
      <small>Pon el valor del proyecto para ver el presupuesto.</small></div>`;
    const over = gastado > cobrado, falta = Math.max(0, esperado - cobrado);
    const ancho = cobrado ? Math.min(100, pct(gastado, cobrado)) : gastado ? 100 : 0;
    const extra = [falta ? 'falta cobrar ' + pesos(falta) : '', gastado > esperado ? 'pasó el presupuesto de ' + pesos(esperado) : ''].filter(Boolean).join(' · ');
    return `<div class="rep"><div class="rep-top"><b>${label}</b><span>${pesos(gastado)} de ${pesos(cobrado)} cobrado</span></div>
      <div class="bar"><i class="${over ? 'over' : ''}" style="width:${ancho}%"></i></div>
      <small class="${over ? 'late' : 'ok'}">${over ? 'Te pasaste ' + pesos(gastado - cobrado) : 'Quedan ' + pesos(cobrado - gastado)}${extra ? ' (' + extra + ')' : ''}</small></div>`;
  }
  /* reparto de lo cobrado: anticipo (materiales) → mano de obra → ganancia */
  function cobrosHtml(k) {
    if (!k.valor) return '';
    const c = k.cobros;
    const fila = (label, cob, esp, nota) => `<div class="cob-row"><div class="cob-top"><b>${label}</b><span>${pesos(cob)} de ${pesos(esp)}</span></div>
      <div class="bar"><i style="width:${pct(cob, esp)}%"></i></div><small class="${cob >= esp - 1 ? 'ok' : ''}">${cob >= esp - 1 ? 'Completo ✓' : 'Falta ' + pesos(esp - cob)}${nota || ''}</small></div>`;
    return `<div class="cobros"><h5>Lo que ha pagado el cliente</h5>
      ${fila(`Anticipo · materiales (${REPARTO.materiales * 100}%)`, c.cobMat, c.antEsp)}
      ${fila(`Mano de obra (${REPARTO.mano * 100}%)`, c.cobMano, c.manoEsp, c.cobMano ? ' · abonado con lo que pasó del anticipo' : '')}
      ${fila(`Ganancia (${REPARTO.ganancia * 100}%)`, c.cobGan, c.ganEsp)}
      ${c.sobra ? `<p class="cob-nota">El cliente pagó ${pesos(c.sobra)} más que el valor del proyecto.</p>` : ''}
      <p class="cob-nota">Todo lo que el cliente pague por encima del anticipo se descuenta primero de la mano de obra y después de la ganancia.</p></div>`;
  }
  function aviso(msg) { $('co-max').textContent = msg; $('co-max').classList.add('err'); toast(msg); }
  function renderCostSheet() {
    const c = costos[costCode] || {}, k = cuentas(costCode);
    const falta = Math.max(0, k.valor - k.recaudado);
    $('co-max').classList.remove('err');
    $('co-max').textContent = !k.valor ? 'Pon el valor del proyecto para poder registrar abonos.' : falta ? 'Máximo para este abono: ' + pesos(falta) + ' (lo que falta por cobrar).' : 'El proyecto ya está pagado completo.';
    $('co-add').disabled = !k.valor || !falta;
    const r = k.valor ? k.ganReal / k.valor : 0;
    $('co-reparto').innerHTML = barra(`Materiales y gastos (${REPARTO.materiales * 100}%)`, k.mat, k.cobros.cobMat, k.presMat)
      + barra(`Mano de obra (${REPARTO.mano * 100}%)`, k.mano, k.cobros.cobMano, k.presMano)
      + `<div class="rep"><div class="rep-top"><b>Ganancia (${REPARTO.ganancia * 100}% esperado)</b><span>${pesos(k.ganReal)} de ${pesos(k.ganEsperada)}</span></div>
        <small class="${!k.valor ? '' : r >= REPARTO.ganancia - 0.005 ? 'ok' : 'late'}">${!k.valor ? 'Pon el valor del proyecto para ver la ganancia.'
          : 'Ganancia real hoy: ' + Math.round(r * 100) + '% (valor − gastos). ' + (k.ganReal >= k.ganEsperada ? 'Vas bien.' : 'Faltan ' + pesos(k.ganEsperada - k.ganReal) + ' para el ' + REPARTO.ganancia * 100 + '%.')}</small></div>
      ${cobrosHtml(k)}
      <div class="calc" style="margin-top:.5rem"><div><span>Recaudado</span><b>${pesos(k.recaudado)}</b></div><div><span>Pendiente por cobrar</span><b style="color:var(--warn)">${pesos(k.pendiente)}</b></div>
        <div><span>Caja (recaudado − gastado)</span><b style="${k.caja < 0 ? 'color:var(--warn)' : ''}">${pesos(k.caja)}</b></div><div><span>Gastos registrados</span><b>${k.nGastos}</b></div></div>`;
    const gs = Object.entries(c.gastos || {}).sort((a, b) => (b[1].fecha || 0) - (a[1].fecha || 0));
    $('co-gtot').textContent = pesos(k.gastado);
    $('co-gastos').innerHTML = gs.length ? gs.map(([id, g]) => `
      <div class="gasto"><b>${pesos(g.monto)}</b><div><i>${esc(g.nota || CATS[g.cat] || '')}</i>${esc(dia(g.fecha))} · <span class="gchip ${g.cat === 'mano' ? 'mano' : ''}">${esc(CATS[g.cat] || g.cat)}</span></div>
        <button class="mod-x" type="button" data-del-g="${esc(costCode)}|${esc(id)}" aria-label="Borrar gasto">×</button></div>`).join('')
      : '<div class="empty" style="padding:.8rem">Sin gastos todavía.</div>';
    const ab = Object.entries(c.abonos || {}).sort((a, b) => (b[1].fecha || 0) - (a[1].fecha || 0));
    $('co-atot').textContent = pesos(k.recaudado);
    $('co-abonos').innerHTML = ab.length ? ab.map(([id, a]) => `
      <div class="abono"><b>${pesos(a.monto)}</b><div>${esc(dia(a.fecha))} · ${esc(a.autor || '')}${a.nota ? `<i>${esc(a.nota)}</i>` : ''}</div>
        <button class="mod-x" type="button" data-del-ab="${esc(id)}" aria-label="Borrar abono">×</button></div>`).join('')
      : '<div class="empty" style="padding:.8rem">Todavía no hay abonos.</div>';
  }
  function openCost(code) {
    const p = projects[code] || {}, c = costos[code] || {};
    $('co-title').textContent = p.project || code;
    $('co-sub').textContent = [p.client, code].filter(Boolean).join(' · ');
    $('co-valor').value = c.valor ? pesos(c.valor) : '';
    $('co-monto').value = ''; $('co-nota').value = '';
    openSheet('s-cost');
    costCode = code;
    renderCostSheet();
  }
  $('co-save').addEventListener('click', () => {
    const valor = soloNum($('co-valor').value);
    if (!valor) { toast('Escribe el valor del proyecto.'); return; }
    const ya = cuentas(costCode).recaudado;
    if (valor < ya) { toast('El valor no puede ser menor a lo que el cliente ya abonó (' + pesos(ya) + ').'); return; }
    db.ref('taller-costos/' + costCode).update({ valor, updatedAt: TS, updatedBy: quien() }).then(() => { $('co-valor').value = pesos(valor); toast('Valor guardado'); }).catch(fail);
  });
  /* ningún abono puede hacer que lo cobrado pase del valor del proyecto */
  $('co-add').addEventListener('click', () => {
    const monto = soloNum($('co-monto').value), k = cuentas(costCode);
    if (!k.valor) { aviso('Primero pon y guarda el valor del proyecto.'); return; }
    if (!monto) { aviso('Escribe el monto del abono.'); return; }
    const falta = k.valor - k.recaudado;
    if (falta <= 0) { aviso('Este proyecto ya está pagado completo.'); return; }
    if (monto > falta) { aviso('El abono no puede pasar del total del proyecto. Solo falta por cobrar ' + pesos(falta) + '.'); return; }
    db.ref('taller-costos/' + costCode + '/abonos').push({ monto, nota: $('co-nota').value.trim().slice(0, 200), fecha: TS, autor: quien() })
      .then(() => { $('co-monto').value = ''; $('co-nota').value = ''; toast('Abono de ' + pesos(monto) + ' registrado'); }).catch(fail);
  });
  $('co-abonos').addEventListener('click', e => {
    const b = e.target.closest('[data-del-ab]'); if (!b) return;
    const a = ((costos[costCode] || {}).abonos || {})[b.dataset.delAb]; if (!a) return;
    if (confirm('¿Borrar el abono de ' + pesos(a.monto) + '?')) db.ref('taller-costos/' + costCode + '/abonos/' + b.dataset.delAb).remove().catch(fail);
  });
  $('co-gastos').addEventListener('click', e => { const b = e.target.closest('[data-del-g]'); if (b) { const [c, i] = b.dataset.delG.split('|'); borrarGasto(c, i); } });

  /* ─── CSV DE UN PROYECTO (jefes) ───
     Separado por punto y coma y con BOM, para que Excel en español lo abra con tildes y columnas.
     En el celular se comparte (guardar en Archivos, WhatsApp…); en el computador se descarga. */
  const fechaCSV = ts => ts ? new Date(ts).toLocaleDateString('es-CO', { year: 'numeric', month: '2-digit', day: '2-digit' }) : '';
  const celda = v => {
    if (v === null || v === undefined) return '';
    if (typeof v === 'number') return String(Math.round(v * 100) / 100).replace('.', ',');
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;                       // evita fórmulas al abrir en Excel
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const filaCSV = arr => arr.map(celda).join(';');
  async function exportarCSV(code) {
    if (!isJefe() || !code) return;
    if (!seguidos[code]) {   // entregado hace tiempo: sus comentarios y módulos se piden ahora
      const [cm, te, ok] = await Promise.all(['comentarios/' + code, 'modulos/term_' + code, 'modulos/ok_' + code].map(r => db.ref('taller/' + r).get()));
      comentarios[code] = cm.val() || {}; marcas['term_' + code] = te.val() || {}; marcas['ok_' + code] = ok.val() || {};
    }
    const p = projects[code] || {}, a = avance[code] || {}, k = cuentas(code), c = costos[code] || {}, t = tiempos(code);
    let movsProyecto = [];
    try {
      const todos = (await db.ref('taller/movimientos').get()).val() || {};
      movsProyecto = Object.values(todos).filter(m => m.proyecto === code).sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0));
    } catch (e) { movsProyecto = Object.values(movs).filter(m => m.proyecto === code); }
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
    terminadosDe(code).filter(t => (t.n || 0) <= (a.hechos || 0)).sort((x, y) => (x.n || 0) - (y.n || 0)).forEach(t => L.push(filaCSV([t.n, t.nombres || '', fechaCSV(t.fecha), t.por || ''])));
    L.push('');
    L.push(filaCSV(['ABONOS DEL CLIENTE']));
    L.push(filaCSV(['Fecha', 'Monto', 'Nota', 'Registró']));
    Object.values(c.abonos || {}).sort((x, y) => (x.fecha || 0) - (y.fecha || 0)).forEach(x => L.push(filaCSV([fechaCSV(x.fecha), x.monto, x.nota || '', x.autor || ''])));
    L.push('');
    L.push(filaCSV(['GASTOS']));
    L.push(filaCSV(['Fecha', 'Tipo', 'Monto', 'Detalle', 'Registró']));
    Object.values(c.gastos || {}).sort((x, y) => (x.fecha || 0) - (y.fecha || 0)).forEach(x => L.push(filaCSV([fechaCSV(x.fecha), CATS[x.cat] || x.cat, x.monto, x.nota || '', x.autor || ''])));
    L.push('');
    L.push(filaCSV(['MATERIAL DEL INVENTARIO USADO']));
    L.push(filaCSV(['Fecha', 'Elemento', 'Cantidad', 'Registró', 'Nota']));
    movsProyecto.forEach(m => L.push(filaCSV([fechaCSV(m.createdAt), m.desc || '', Math.abs(m.delta || 0), m.authorName || '', m.nota || ''])));
    L.push('');
    L.push(filaCSV(['COMENTARIOS']));
    L.push(filaCSV(['Fecha', 'Autor', 'Comentario', 'Estado']));
    Object.entries(comentarios[code] || {}).sort(([, x], [, y]) => (x.createdAt || 0) - (y.createdAt || 0)).forEach(([id, x]) => { const ok = resueltoDe(code, id);
      L.push(filaCSV([fechaCSV(x.createdAt), x.authorName || '', x.text || '', ok ? 'Solucionado por ' + ok.por + ' el ' + fechaCSV(ok.at) : 'Pendiente'])); });

    const slug = norm(p.project || 'proyecto').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    const nombreArchivo = 'cachas-taller_' + code + '_' + slug + '_' + hoyISO() + '.csv';
    await entregarCSV(L, nombreArchivo, 'Resumen ' + (p.project || code));
  }
  /* En el celular se comparte (guardar en Archivos, WhatsApp…); en el computador se descarga. */
  async function entregarCSV(L, nombreArchivo, titulo) {
    return entregarArchivo(new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' }), nombreArchivo, titulo);
  }
  async function entregarArchivo(blob, nombreArchivo, titulo) {
    try {
      const file = new File([blob], nombreArchivo, { type: blob.type.split(';')[0] });
      if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: titulo });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = nombreArchivo; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Descargado: ' + nombreArchivo);
  }
  $('co-csv').addEventListener('click', () => exportarCSV(costCode).catch(fail));
  $('d-csv').addEventListener('click', () => exportarCSV(current).catch(fail));

  /* hoja de gasto (desde un proyecto o desde el botón + Gasto) */
  let gaCat = 'madera', gaVolver = null;
  $('ga-cat').innerHTML = Object.entries(CATS).map(([k, v]) => `<button type="button" class="chip" data-c="${k}">${esc(v)}</button>`).join('');
  const pickCat = c => { gaCat = c; $('ga-cat').querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c === c)); };
  $('ga-cat').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) pickCat(b.dataset.c); });
  function openGasto(code) {
    $('ga-proj').value = code || '';
    $('ga-monto').value = ''; $('ga-nota').value = ''; $('ga-err').textContent = '';
    $('ga-fecha').value = hoyISO(); $('ga-fecha').max = hoyISO();
    pickCat(gaCat);
    openSheet('s-gasto');
    gaVolver = code || null;
  }
  $('g-add').addEventListener('click', () => openGasto(null));
  $('co-gadd').addEventListener('click', () => openGasto(costCode));
  $('ga-form').addEventListener('submit', async e => {
    e.preventDefault();
    const code = $('ga-proj').value, monto = soloNum($('ga-monto').value), f = $('ga-fecha').value;
    if (!code) { $('ga-err').textContent = 'Elige el proyecto.'; return; }
    if (!monto) { $('ga-err').textContent = 'Escribe el valor del gasto.'; return; }
    if (!f) { $('ga-err').textContent = 'Elige la fecha.'; return; }
    $('ga-save').disabled = true;
    try {
      await db.ref('taller-costos/' + code + '/gastos').push({ monto, cat: gaCat, fecha: new Date(f + 'T12:00:00').getTime(), nota: $('ga-nota').value.trim().slice(0, 200), autor: quien() });
      toast('Gasto de ' + pesos(monto) + ' registrado');
      if (gaVolver) openCost(gaVolver); else closeSheets();
    } catch (err) { fail(err); } finally { $('ga-save').disabled = false; }
  });

  function fillProjSelects() {
    const all = delTaller().sort((a, b) => ((stageOf(a[1]) >= 6) - (stageOf(b[1]) >= 6)) || String(a[1].project).localeCompare(String(b[1].project)));
    const act = all.filter(([, p]) => stageOf(p) < 6);
    $('m-proj').innerHTML = '<option value="">— Ninguno —</option>' + act.map(([c, p]) => `<option value="${esc(c)}">${esc(p.project || c)}</option>`).join('');
    $('ga-proj').innerHTML = '<option value="">Elige el proyecto…</option>' + all.map(([c, p]) => `<option value="${esc(c)}">${esc(p.project || c)}${stageOf(p) >= 6 ? ' (entregado)' : ''}</option>`).join('');
  }

  /* ─── INVENTARIO (solo melamina RH) ─── */
  $('i-search').addEventListener('input', renderInv);
  let iModo = 'color';
  $('i-modo').addEventListener('click', e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    iModo = b.dataset.m;
    $('i-modo').querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b));
    $('i-search').classList.toggle('hidden', iModo !== 'color');
    $('i-bmed').classList.toggle('hidden', iModo !== 'medida');
    renderInv();
    (iModo === 'medida' ? $('i-alto') : $('i-search')).focus();
  });
  ['i-alto', 'i-ancho'].forEach(id => $(id).addEventListener('input', renderInv));
  $('i-mcolor').addEventListener('change', renderInv);
  const items = () => Object.entries(inventario).map(([id, it]) => ({ id, ...it }));
  const tablas = () => items().filter(esMadera);
  const otros = () => items().filter(it => !esMadera(it));
  /* lista agrupada por color: al tocar un color se despliegan todas sus tablas (medidas y cantidades) */
  const abiertos = new Set();
  const colorDe = it => norm(it.marca) + '|' + norm(it.color);
  function renderInv() {
    if (!loaded.inventario) return;
    renderOtros();
    const todas = tablas(), all = todas.filter(it => (it.cantidad || 0) > 0);   // una tabla en 0 no se muestra
    $('i-total').textContent = all.reduce((s, it) => s + (it.cantidad || 0), 0).toLocaleString('es-CO');
    $('i-refs').textContent = new Set(todas.map(colorDe)).size;
    $('i-low').textContent = all.filter(it => (it.cantidad || 0) <= POCAS).length;
    // colores para el filtro de "Por medida" (los que tienen tablas)
    const sel = $('i-mcolor').value, cols = {};
    all.forEach(it => { cols[colorDe(it)] = cols[colorDe(it)] || it; });
    $('i-mcolor').innerHTML = '<option value="">Todos los colores</option>' + Object.entries(cols).sort((a, b) => String(a[1].color).localeCompare(String(b[1].color)))
      .map(([k, it]) => `<option value="${esc(k)}">${esc(it.color)}${it.marca ? ' · ' + esc(it.marca) : ''}</option>`).join('');
    $('i-mcolor').value = cols[sel] ? sel : '';
    const porMedida = iModo === 'medida', colorSel = porMedida ? $('i-mcolor').value : '';
    const q = porMedida ? '' : norm($('i-search').value);
    const el = $('i-list');
    if (!todas.length) { el.innerHTML = '<div class="empty"><b>📦</b>El inventario está vacío.<br>Toca <b style="display:inline;font-size:inherit">+ Nueva tabla</b> para registrar las tablas del taller.</div>'; return; }
    let bm = porMedida ? null : buscaMedida(q);
    if (porMedida) {
      const a = parseInt($('i-alto').value, 10) || 0, b = parseInt($('i-ancho').value, 10) || 0;
      if (a || b) bm = { a: a || b, b: a && b ? b : null, resto: '', key: colorSel };
      else if (!colorSel) { el.innerHTML = '<div class="empty"><b>📏</b>Escribe el alto y el ancho que necesitas.<br>Te muestro las tablas de la más cercana a la más lejana.</div>'; return; }
    }
    if (bm) { el.innerHTML = cercanasHtml(all, bm); return; }
    const grupos = {};
    todas.filter(it => (!q || norm(it.color + ' ' + (it.marca || '') + ' ' + idDe(it)).includes(q)) && (!colorSel || colorDe(it) === colorSel)).forEach(it => (grupos[colorDe(it)] = grupos[colorDe(it)] || []).push(it));
    const lista = Object.entries(grupos).sort((a, b) => a[1][0].color.localeCompare(b[1][0].color));
    if (!lista.length) { el.innerHTML = '<div class="empty">Ningún color coincide.</div>'; return; }
    const solo = (q || colorSel) && lista.length === 1;   // si la búsqueda deja un solo color, se abre solo
    el.innerHTML = `<div class="group-h" style="margin-top:1rem"><span>Melamina RH · toca un color</span><span>${lista.reduce((s, [, arr]) => s + arr.reduce((t, it) => t + (it.cantidad || 0), 0), 0)} tablas</span></div>` +
      lista.map(([key, arrTodas]) => {
        const f = arrTodas[0], arr = arrTodas.filter(it => (it.cantidad || 0) > 0), tot = arr.reduce((s, it) => s + (it.cantidad || 0), 0), open = solo || abiertos.has(key);
        arr.sort((a, b) => (numId(a) - numId(b)) || (b.largo || 0) - (a.largo || 0) || (b.ancho || 0) - (a.ancho || 0));   // por ID; sin ID al final
        return `<div class="cgroup ${open ? 'open' : ''} ${!tot ? 'zero' : tot <= POCAS ? 'low' : ''}">
          <button class="cg-head" type="button" data-color="${esc(key)}" aria-expanded="${open}">
            <span class="sw" style="background:${swatch(f.color)}"></span>
            <span class="item-main"><span class="item-name">${esc(f.color)}</span>
              <span class="item-dim">${f.marca ? esc(f.marca) + ' · ' : ''}${arr.length ? plural(arr.length, 'medida', 'medidas') : 'agotado'}</span></span>
            <span class="cg-tot">${tot}<small>tablas</small></span><span class="cg-chev" aria-hidden="true">›</span>
          </button>
          ${open ? `<div class="cg-body">${arr.map(it => `
            <div class="item sub ${!it.cantidad ? 'zero' : it.cantidad <= POCAS ? 'low' : ''}">
              <button class="item-main" type="button" data-open="${esc(it.id)}">
                <div class="item-name">${idDe(it) ? `<span class="tid">${esc(idDe(it))}</span> ` : ''}${esc(medida(it))}</div>
              </button>
              <div class="stepper">
                <button type="button" data-q="out" data-id="${esc(it.id)}" aria-label="Sacar">−</button>
                <span class="qty">${it.cantidad || 0}</span>
                <button type="button" class="plus" data-q="in" data-id="${esc(it.id)}" aria-label="Entrar">+</button>
              </div>
            </div>`).join('')}
            <button class="cg-add" type="button" data-addcolor="${esc(key)}">+ Otra medida de ${esc(f.color)}</button></div>` : ''}
        </div>`;
      }).join('');
  }
  /* IDs guardados antes con otro formato (02TAUPE, T-014, 2TA…) o repetidos: se pasan a número + 2 letras del color,
     dejando su número si se puede (si no tienen número o ya está usado, el siguiente libre). Queda en el historial. */
  let idsRevisados = false;
  async function corregirIds() {
    if (idsRevisados || !isJefe() || !loaded.inventario) return;
    idsRevisados = true;
    const conId = tablas().filter(it => idDe(it)).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const usados = new Set(), malos = [];
    conId.forEach(it => { const id = idDe(it); if (formatoId(id, it.color) === id && !usados.has(id)) usados.add(id); else malos.push(it); });
    const cambios = malos.map(it => {
      let nuevo = formatoId(idDe(it), it.color);
      const cod = codigoColor(it.color);
      if (!nuevo || usados.has(nuevo)) nuevo = cod ? siguienteId(cod, usados) : '';
      if (nuevo) usados.add(nuevo);
      return { it, nuevo };
    });
    for (const { it, nuevo } of cambios) {
      const material = nuevo ? MATERIAL + '|' + nuevo : MATERIAL;
      await db.ref('taller/inventario/' + it.id).update({ material, updatedAt: TS, updatedBy: quien() });
      await logMove(it.id, { ...it, material }, 0, 'ajuste', { nota: 'ID corregido: ' + idDe(it) + ' → ' + (nuevo || 'sin ID') });
    }
    if (cambios.length) toast(plural(cambios.length, 'ID corregido', 'IDs corregidos') + ' al formato 02TA (número + letras del color).');
  }

  /* ─── BUSCAR POR MEDIDA: "2222x345" (o 2222 × 345, 2222*345, "nogal 2222x345") o un solo número "2440" ───
     Muestra todas las tablas con cantidad, de la más cercana a la más lejana (se cuenta la tabla girada)
     y dice si alcanza para esa medida. El resto del texto filtra por color, marca o ID. */
  function buscaMedida(q) {
    const m = /(\d{2,5})\s*(?:x|×|\*|por)\s*(\d{2,5})/.exec(q);
    if (m) return { a: +m[1], b: +m[2], resto: q.replace(m[0], ' ').trim() };
    const u = /(?:^|\s)(\d{3,5})(?:\s*mm)?(?=\s|$)/.exec(q);
    if (u) return { a: +u[1], b: null, resto: q.replace(u[0], ' ').trim() };
    return null;
  }
  function cercania(it, bm) {
    const L = it.largo || 0, W = it.ancho || 0;
    if (bm.b === null) {   // un solo número: la medida (alto o ancho) más parecida
      const d = Math.min(Math.abs(L - bm.a), Math.abs(W - bm.a));
      return { d, alcanza: L >= bm.a || W >= bm.a };
    }
    const op = [[L, W], [W, L]].map(([x, y]) => ({ x, y, d: Math.hypot(x - bm.a, y - bm.b), cabe: x >= bm.a && y >= bm.b }));
    const cabe = op.filter(o => o.cabe).sort((p, q2) => p.d - q2.d)[0];
    const mejor = op.sort((p, q2) => p.d - q2.d)[0];
    return { d: mejor.d, alcanza: !!cabe, sobra: cabe ? [cabe.x - bm.a, cabe.y - bm.b] : null };
  }
  function cercanasHtml(all, bm) {
    const lista = all.filter(it => (!bm.resto || norm(it.color + ' ' + (it.marca || '') + ' ' + idDe(it)).includes(bm.resto)) && (!bm.key || colorDe(it) === bm.key))
      .map(it => ({ it, c: cercania(it, bm) })).sort((x, y) => x.c.d - y.c.d || (y.it.cantidad || 0) - (x.it.cantidad || 0));
    const titulo = bm.b === null ? bm.a + ' mm' : bm.a + ' × ' + bm.b + ' mm';
    if (!lista.length) return `<div class="empty">No hay tablas${bm.resto || bm.key ? ' de ese color' : ''} para buscar ${esc(titulo)}.</div>`;
    return `<div class="group-h" style="margin-top:1rem"><span>Más cercanas a ${esc(titulo)}</span><span>${plural(lista.length, 'tabla', 'tablas')}</span></div>` +
      lista.map(({ it, c }) => `
        <div class="item sub cerca ${it.cantidad <= POCAS ? 'low' : ''}">
          <span class="sw" style="background:${swatch(it.color)}"></span>
          <button class="item-main" type="button" data-open="${esc(it.id)}">
            <div class="item-name">${idDe(it) ? `<span class="tid">${esc(idDe(it))}</span> ` : ''}${esc(it.color)} · ${esc(medidaTabla(it))}</div>
            <div class="item-dim ${c.alcanza ? 'fit' : 'nofit'}">${c.alcanza ? '✓ Alcanza' + (c.sobra ? ' · sobra ' + c.sobra[0] + ' × ' + c.sobra[1] + ' mm' : '') : '✕ No alcanza'}${it.marca ? ' · ' + esc(it.marca) : ''}</div>
          </button>
          <div class="stepper">
            <button type="button" data-q="out" data-id="${esc(it.id)}" aria-label="Sacar">−</button>
            <span class="qty">${it.cantidad || 0}</span>
            <button type="button" class="plus" data-q="in" data-id="${esc(it.id)}" aria-label="Entrar">+</button>
          </div>
        </div>`).join('');
  }
  $('i-list').addEventListener('click', e => {
    const q = e.target.closest('[data-q]'); if (q) { openMove(q.dataset.id, q.dataset.q); return; }
    const o = e.target.closest('[data-open]'); if (o) { openMove(o.dataset.open, 'out'); return; }
    const a = e.target.closest('[data-addcolor]');
    if (a) { const it = tablas().find(x => colorDe(x) === a.dataset.addcolor); if (it) openItem(null, { marca: it.marca, color: it.color }); return; }
    const c = e.target.closest('[data-color]');
    if (c) { abiertos.has(c.dataset.color) ? abiertos.delete(c.dataset.color) : abiertos.add(c.dataset.color); renderInv(); }
  });

  /* sacar / entrar tablas */
  let mvId = null, mvMode = 'out';
  function setMode(mode) {
    mvMode = mode;
    document.querySelectorAll('#s-move [data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    $('m-proj-f').classList.toggle('hidden', mode !== 'out');
    $('m-save').textContent = mode === 'out' ? 'Sacar del inventario' : 'Entrar al inventario';
  }
  function openMove(id, mode) {
    const it = inventario[id]; if (!it) return;
    mvId = id;
    $('m-title').textContent = nombre(it);
    $('m-sub').textContent = (esMadera(it) ? [it.marca, medida(it), idDe(it) && 'ID ' + idDe(it)] : [catDe(it), it.marca]).filter(Boolean).join(' · ') + ' · hay ' + cantTxt(it, it.cantidad || 0);
    $('m-qty').value = 1; $('m-note').value = ''; $('m-proj').value = '';
    setMode(mode);
    openSheet('s-move');
  }
  document.querySelectorAll('#s-move [data-m]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.m)));
  const qtyVal = () => Math.max(1, parseInt($('m-qty').value, 10) || 1);
  $('m-minus').addEventListener('click', () => { $('m-qty').value = Math.max(1, qtyVal() - 1); });
  $('m-plus').addEventListener('click', () => { $('m-qty').value = qtyVal() + 1; });
  $('m-edit').addEventListener('click', () => (esMadera(inventario[mvId]) ? openItem(mvId) : openOtro(mvId)));

  /* cambio de cantidad con transacción (dos personas a la vez no se pisan) + registro en el historial */
  async function moveQty(id, delta, tipo, extra) {
    const ref = db.ref('taller/inventario/' + id);
    let short = null, shortIt = null, antes = null, borrada = false;
    const r = await ref.transaction(cur => {
      if (cur === null) return cur;
      const now = (cur.cantidad || 0) + delta;
      if (now < 0) { short = cur.cantidad || 0; shortIt = cur; return; }
      antes = cur; borrada = false;
      if (now === 0 && esMadera(cur) && tablas().some(x => x.id !== id && colorDe(x) === colorDe(cur))) { borrada = true; return null; }
      return { ...cur, cantidad: now, updatedAt: Date.now(), updatedBy: quien() };
    });
    if (!r.committed) { if (short !== null) toast('Solo hay ' + cantTxt(shortIt, short) + '.'); return false; }
    await logMove(id, r.snapshot.val() || { ...antes, cantidad: 0 }, delta, tipo, borrada ? { ...extra, nota: [extra && extra.nota, 'Se acabó: salió del inventario'].filter(Boolean).join(' · ') } : extra);
    if (r.snapshot.val() && esMadera(antes) && !(r.snapshot.val().cantidad > 0)) abiertos.delete(colorDe(antes));
    return true;
  }
  function logMove(id, it, delta, tipo, extra = {}) {
    return db.ref('taller/movimientos').push({
      itemId: id, tipo, delta, cantidad: it ? (it.cantidad || 0) : 0, desc: it ? descItem(it).slice(0, 120) : '',
      nota: (extra.nota || '').slice(0, 300), proyecto: extra.proyecto || '',
      authorUid: me.uid, authorName: quien(), createdAt: TS,
    });
  }
  $('m-save').addEventListener('click', async () => {
    const n = qtyVal(), out = mvMode === 'out';
    $('m-save').disabled = true;
    try {
      const ok = await moveQty(mvId, out ? -n : n, out ? 'salida' : 'entrada', { nota: $('m-note').value.trim(), proyecto: out ? $('m-proj').value : '' });
      if (ok) { const it = inventario[mvId]; closeSheets(); toast((out ? 'Salieron ' : 'Entraron ') + cantTxt(it, n)); }
    } catch (err) { fail(err); } finally { $('m-save').disabled = false; }
  });

  /* nueva / editar tabla: color, alto y ancho */
  let itId = null;
  const colorKey = (marca, color) => (marca || 'otro') + '|' + color;
  /* lista de colores filtrada por lo que se escriba en el buscador (color o marca) */
  function llenarColores(q) {
    const t = norm(q || '');
    const grupos = Object.entries(CATALOGO).map(([marca, cs]) => [marca, cs.filter(c => !t || norm(c).includes(t) || norm(marca).includes(t))]).filter(([, cs]) => cs.length);
    $('it-color').innerHTML = (t ? (grupos.length ? '' : '<option value="">Ningún color coincide</option>') : '<option value="">Elige un color…</option>') +
      grupos.map(([marca, cs]) => `<optgroup label="${esc(marca)}">${cs.map(c => `<option value="${esc(colorKey(marca, c))}">${esc(c)}</option>`).join('')}</optgroup>`).join('') +
      '<option value="otro">Otro color…</option>';
    return grupos;
  }
  llenarColores('');
  /* ID sugerido para la tabla: número + iniciales del color, p. ej. 01FE = tabla 01 de Fresno Europeo (el siguiente libre) */
  const colorForm = () => { const cv = $('it-color').value; return cv === 'otro' ? $('it-color-other').value.trim() : cv ? cv.split('|')[1] : ''; };
  let tidAuto = false;   // true: el ID lo pone la app (siguiente libre); al escribir en el campo pasa a ser del usuario
  function sugerirId() {
    const cod = codigoColor(colorForm());
    if (!cod) { $('it-tid').placeholder = 'Ej. 01FE'; if (tidAuto) $('it-tid').value = ''; verIdHint(); refrescarIdsFilas(); return ''; }
    const sug = siguienteId(cod);
    $('it-tid').placeholder = 'Ej. ' + sug;
    if (tidAuto) $('it-tid').value = sug;
    verIdHint();
    refrescarIdsFilas();
    return sug;
  }
  /* debajo del campo: cómo va a quedar el ID (02 → 02TA, 02TAUPE → 02TA) */
  function verIdHint() {
    const v = $('it-tid').value.trim(), cod = codigoColor(colorForm()), f = formatoId(v, colorForm());
    $('it-tid-hint').textContent = !v ? (cod ? 'Sin ID. Escribe solo el número: las letras ' + cod + ' del color se ponen solas.' : 'Elige el color primero.')
      : f ? (tidAuto && f === v ? 'Siguiente libre: ' + f + ' (puedes cambiarlo o borrarlo)' : 'Quedará: ' + f) : !cod ? 'Elige el color primero.' : 'Escribe el número de la tabla (ej. 02).';
    $('it-tid-hint').classList.toggle('ok', !!(v && f));
  }
  const verOtro = () => { $('it-color-other').classList.toggle('hidden', $('it-color').value !== 'otro'); sugerirId(); };
  $('it-color').addEventListener('change', verOtro);
  $('it-color-other').addEventListener('input', sugerirId);
  $('it-tid').addEventListener('input', () => {   // en mayúsculas y sin espacios, como 01FE
    const t = $('it-tid'), v = t.value.toUpperCase().replace(/[\s|]+/g, '');
    if (v !== t.value) t.value = v;
    tidAuto = false;
    verIdHint();
  });
  // un ID puesto por la app se selecciona al tocarlo: lo que escribas lo reemplaza
  let tidRecien = false;   // al tocar el campo, el clic no debe quitar la selección del ID automático
  $('it-tid').addEventListener('focus', () => { if (tidAuto) { tidRecien = true; $('it-tid').select(); setTimeout(() => { if (tidAuto) $('it-tid').select(); }, 0); } });
  $('it-tid').addEventListener('mouseup', e => { if (tidRecien && tidAuto) { e.preventDefault(); $('it-tid').select(); } tidRecien = false; });
  $('it-color-q').addEventListener('input', () => {
    const q = $('it-color-q').value.trim(), grupos = llenarColores(q);
    if (!q) $('it-color').value = '';
    else if (grupos.length) $('it-color').value = colorKey(grupos[0][0], grupos[0][1][0]);   // elige la primera coincidencia
    else { $('it-color').value = 'otro'; $('it-color-other').value = q; }                  // no está en el catálogo: color propio
    verOtro();
  });

  /* Varias tablas del mismo color en una pantalla: cada fila con su ID (consecutivo), alto, ancho y cantidad. */
  let multi = false, filas = [];
  const filaNueva = prev => ({ tid: '', auto: true, alto: prev ? prev.alto : '', ancho: prev ? prev.ancho : '', qty: '1' });
  function idsFilas() {   // IDs automáticos consecutivos que no choquen con el inventario ni con las otras filas
    const cod = codigoColor(colorForm());
    const usados = new Set(Object.values(inventario).map(idDe).filter(Boolean));
    filas.forEach(f => { if (!f.auto) { const x = formatoId(f.tid, colorForm()); if (x) usados.add(x); } });
    filas.forEach(f => { if (f.auto) { f.tid = cod ? siguienteId(cod, usados) : ''; if (f.tid) usados.add(f.tid); } });
  }
  function renderFilas() {
    if (!multi) return;
    idsFilas();
    $('it-filas').innerHTML = filas.map((f, i) => `
      <div class="fila" data-i="${i}">
        <div class="fila-h"><b>Tabla ${i + 1}</b>${filas.length > 1 ? `<button type="button" class="fila-x" data-x="${i}" aria-label="Quitar tabla ${i + 1}">×</button>` : ''}</div>
        <div class="fila-g"><div><small>ID (opcional)</small><input class="f-tid" data-k="tid" value="${esc(f.tid)}" maxlength="31" autocomplete="off" autocapitalize="characters" aria-label="ID de la tabla ${i + 1}"></div>
          <div><small>Cantidad</small><input data-k="qty" type="number" inputmode="numeric" min="1" value="${esc(f.qty)}" aria-label="Cantidad de la tabla ${i + 1}"></div></div>
        <div class="fila-g med"><input data-k="alto" type="number" inputmode="numeric" min="1" placeholder="Alto (mm)" value="${esc(f.alto)}" aria-label="Alto de la tabla ${i + 1}">
          <span>×</span><input data-k="ancho" type="number" inputmode="numeric" min="1" placeholder="Ancho (mm)" value="${esc(f.ancho)}" aria-label="Ancho de la tabla ${i + 1}"></div>
      </div>`).join('');
  }
  function verMulti() {
    $('it-filas-f').classList.toggle('hidden', !multi);
    ['it-medidas', 'it-tid-f', 'it-qty-f'].forEach(id => $(id).classList.toggle('hidden', multi));
    ['it-alto', 'it-ancho', 'it-qty', 'it-tid'].forEach(id => { $(id).disabled = multi; });   // ocultos: no se validan
    $('it-grosor-l').textContent = multi ? 'Grosor de todas (mm, opcional)' : 'Grosor (mm, opcional)';
    $('it-save').textContent = multi ? 'Agregar ' + plural(filas.length, 'tabla', 'tablas') : itId ? 'Guardar cambios' : 'Agregar al inventario';
    renderFilas();
  }
  $('it-multi').addEventListener('change', () => {
    multi = $('it-multi').checked;
    if (multi && !filas.length) {
      const primera = filaNueva({ alto: $('it-alto').value, ancho: $('it-ancho').value });
      if (!tidAuto && $('it-tid').value.trim()) { primera.tid = $('it-tid').value.trim(); primera.auto = false; }
      primera.qty = $('it-qty').value || '1';
      filas = [primera, filaNueva(primera)];
    }
    verMulti();
  });
  $('it-fila-add').addEventListener('click', () => { filas.push(filaNueva(filas[filas.length - 1])); verMulti(); const ins = $('it-filas').querySelectorAll('[data-k=alto]'); ins[ins.length - 1].focus(); });
  $('it-filas').addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (x) { filas.splice(+x.dataset.x, 1); verMulti(); } });
  $('it-filas').addEventListener('input', e => {
    const inp = e.target.closest('[data-k]'), fila = e.target.closest('[data-i]'); if (!inp || !fila) return;
    const f = filas[+fila.dataset.i], k = inp.dataset.k;
    if (k === 'tid') { const v = inp.value.toUpperCase().replace(/[\s|]+/g, ''); if (v !== inp.value) inp.value = v; f.tid = v; f.auto = false; }
    else f[k] = inp.value;
  });
  $('it-filas').addEventListener('focusin', e => {
    const inp = e.target.closest('[data-k=tid]'), fila = e.target.closest('[data-i]');
    if (inp && fila && filas[+fila.dataset.i] && filas[+fila.dataset.i].auto) setTimeout(() => inp.select(), 0);
  });
  // al cambiar un ID a mano, los automáticos de las demás filas se reacomodan EN SU LUGAR (sin redibujar: no se pierde lo que estás tocando)
  function refrescarIdsFilas() {
    if (!multi) return;
    idsFilas();
    $('it-filas').querySelectorAll('[data-i]').forEach(el => { const f = filas[+el.dataset.i], inp = el.querySelector('[data-k=tid]'); if (f && f.auto && inp && inp.value !== f.tid) inp.value = f.tid; });
  }
  $('it-filas').addEventListener('change', e => { if (e.target.dataset.k === 'tid') refrescarIdsFilas(); });

  function openItem(id, preset) {
    const it = id ? inventario[id] : null;
    $('it-title').textContent = it ? 'Editar tabla' : 'Nueva tabla';
    $('it-sub').textContent = it ? 'Corrige los datos o la cantidad real (por ejemplo, después de contar).' : 'Melamina RH. Si ya existe una igual (color y medidas), se suma a esa.';
    $('it-err').textContent = '';
    const src = it || preset;
    const enCatalogo = src && src.marca && (CATALOGO[src.marca] || []).includes(src.color);
    $('it-color-q').value = ''; llenarColores('');
    $('it-color').value = !src ? '' : enCatalogo ? colorKey(src.marca, src.color) : 'otro';
    $('it-color-other').value = src && !enCatalogo ? src.color : '';
    $('it-color-other').classList.toggle('hidden', $('it-color').value !== 'otro');
    $('it-alto').value = it ? it.largo : '';
    $('it-ancho').value = it ? it.ancho : '';
    $('it-grosor').value = it && it.grosor ? it.grosor : '';
    $('it-tid').value = it ? idDe(it) : '';
    tidAuto = !it;   // tabla nueva: el ID siguiente ya queda puesto
    multi = false; $('it-multi').checked = false; filas = []; verMulti();
    $('it-multi-f').classList.toggle('hidden', !!it);
    sugerirId();
    $('it-qty').value = it ? (it.cantidad || 0) : 1;
    $('it-qty').min = it ? 0 : 1;
    $('it-note').value = '';
    $('it-note-f').classList.toggle('hidden', !it);
    $('it-del').classList.toggle('hidden', !it);
    openSheet('s-item');
    itId = id || null;
    $('it-save').textContent = it ? 'Guardar cambios' : 'Agregar al inventario';
  }
  $('i-add').addEventListener('click', () => openItem(null));

  function readItemForm() {
    const cv = $('it-color').value;
    let marca = '', color = '';
    if (cv === 'otro') color = $('it-color-other').value.trim().replace(/\s+/g, ' ');
    else if (cv) [marca, color] = cv.split('|');
    const largo = parseInt($('it-alto').value, 10), ancho = parseInt($('it-ancho').value, 10);
    const cantidad = parseInt($('it-qty').value, 10);
    const tidTxt = $('it-tid').value.trim(), tid = tidTxt ? formatoId(tidTxt, color) : '';
    const gTxt = $('it-grosor').value.trim(), grosor = gTxt ? Math.round(parseFloat(gTxt.replace(',', '.')) * 10) / 10 : null;
    if (!color) return cv === 'otro' ? 'Escribe el color.' : 'Elige el color.';
    if (!(largo > 0 && largo <= 10000)) return 'Revisa el alto (en milímetros).';
    if (!(ancho > 0 && ancho <= 10000)) return 'Revisa el ancho (en milímetros).';
    if (gTxt && !(grosor >= 0.1 && grosor <= 200)) return 'Revisa el grosor (en milímetros, ej. 15).';
    if (!(cantidad >= (itId ? 0 : 1) && cantidad <= 100000)) return itId ? 'La cantidad no puede ser negativa.' : 'La cantidad debe ser 1 o más.';
    if (tidTxt && !tid) return 'El ID lleva el número de la tabla (ej. 02); las letras del color se ponen solas.';
    return { material: tid ? MATERIAL + '|' + tid : MATERIAL, marca: marca.slice(0, 30), color: color.slice(0, 60), tipo: 'rh', largo, ancho, grosor, cantidad };
  }
  const sameItem = (a, b) => norm(a.color) === norm(b.color) && norm(a.marca) === norm(b.marca) && a.largo === b.largo && a.ancho === b.ancho && (a.grosor || null) === (b.grosor || null) && norm(idDe(a)) === norm(idDe(b));

  /* guarda una tabla nueva: si ya hay una igual (color, medida, grosor e ID) se suma a esa; si no, se crea */
  async function guardarNueva(d) {
    const dup = tablas().find(x => sameItem(x, d));
    if (dup) { await moveQty(dup.id, d.cantidad, 'entrada', { nota: 'Agregada como tabla nueva' }); return dup; }
    const ref = db.ref('taller/inventario').push();
    await ref.set({ ...d, grosor: d.grosor || null, updatedAt: TS, updatedBy: quien() });
    await logMove(ref.key, d, d.cantidad, 'nuevo');
    abiertos.add(colorDe(d));
    return null;
  }
  async function guardarVarias() {
    const cv = $('it-color').value;
    let marca = '', color = '';
    if (cv === 'otro') color = $('it-color-other').value.trim().replace(/\s+/g, ' ');
    else if (cv) [marca, color] = cv.split('|');
    if (!color) return cv === 'otro' ? 'Escribe el color.' : 'Elige el color.';
    const gTxt = $('it-grosor').value.trim(), grosor = gTxt ? Math.round(parseFloat(gTxt.replace(',', '.')) * 10) / 10 : null;
    if (gTxt && !(grosor >= 0.1 && grosor <= 200)) return 'Revisa el grosor (en milímetros, ej. 15).';
    const lista = [], vistos = new Map();
    for (let i = 0; i < filas.length; i++) {
      const f = filas[i], n = 'Tabla ' + (i + 1) + ': ';
      const largo = parseInt(f.alto, 10), ancho = parseInt(f.ancho, 10), cantidad = parseInt(f.qty, 10);
      if (!f.alto && !f.ancho) continue;   // fila vacía: se ignora
      if (!(largo > 0 && largo <= 10000)) return n + 'revisa el alto (en milímetros).';
      if (!(ancho > 0 && ancho <= 10000)) return n + 'revisa el ancho (en milímetros).';
      if (!(cantidad >= 1 && cantidad <= 100000)) return n + 'la cantidad debe ser 1 o más.';
      const tid = f.tid.trim() ? formatoId(f.tid, color) : '';
      if (f.tid.trim() && !tid) return n + 'el ID lleva el número de la tabla (ej. 02).';
      const d = { material: tid ? MATERIAL + '|' + tid : MATERIAL, marca: marca.slice(0, 30), color: color.slice(0, 60), tipo: 'rh', largo, ancho, grosor, cantidad };
      if (tid) {
        if (vistos.has(tid)) return n + 'el ID ' + tid + ' ya está en la tabla ' + vistos.get(tid) + ' de esta lista.';
        vistos.set(tid, i + 1);
        const otra = tablas().find(x => idDe(x) === tid && !sameItem(x, d));
        if (otra) return n + 'el ID ' + tid + ' ya lo tiene otra tabla: ' + otra.color + ' · ' + medidaTabla(otra) + '.';
      }
      lista.push(d);
    }
    if (!lista.length) return 'Escribe el alto y el ancho de al menos una tabla.';
    for (const d of lista) await guardarNueva(d);
    toast(plural(lista.length, 'tabla agregada', 'tablas agregadas') + ' · ' + color);
    return null;
  }

  $('it-form').addEventListener('submit', async e => {
    e.preventDefault();
    $('it-err').textContent = '';
    if (multi && !itId) {
      $('it-save').disabled = true;
      try { const err = await guardarVarias(); if (err) $('it-err').textContent = err; else closeSheets(); }
      catch (err) { fail(err); } finally { $('it-save').disabled = false; }
      return;
    }
    const d = readItemForm();
    if (typeof d === 'string') { $('it-err').textContent = d; return; }
    $('it-save').disabled = true;
    try {
      const ocupado = tid => tid && tablas().find(x => x.id !== itId && idDe(x) === tid && !sameItem(x, d));
      const yaTiene = ocupado(idDe(d));
      if (yaTiene) { $('it-err').textContent = 'El ID ' + idDe(d) + ' ya lo tiene otra tabla: ' + yaTiene.color + ' · ' + medidaTabla(yaTiene) + '. Usa otro número (ej. ' + siguienteId(codigoColor(d.color)) + ').'; return; }
      if (!itId) {
        const sumada = await guardarNueva(d);
        toast(sumada ? 'Ya existía: se sumaron ' + d.cantidad + ' a ' + sumada.color : 'Tabla agregada al inventario');
      } else {
        const old = inventario[itId]; if (!old) throw new Error('no-existe');
        const dup = tablas().find(x => x.id !== itId && sameItem(x, d));
        if (dup) { $('it-err').textContent = 'Ya existe otra tabla igual (' + dup.color + '). Cambia algún dato o ajusta esa.'; return; }
        const { cantidad, ...datos } = d;
        await db.ref('taller/inventario/' + itId).update({ ...datos, grosor: datos.grosor || null, updatedAt: TS, updatedBy: quien() });
        const delta = cantidad - (old.cantidad || 0);
        if (delta) await moveQty(itId, delta, 'ajuste', { nota: $('it-note').value.trim() || 'Corrección de cantidad' });
        toast('Cambios guardados');
      }
      closeSheets();
    } catch (err) { fail(err); } finally { $('it-save').disabled = false; }
  });

  $('it-del').addEventListener('click', async () => {
    const it = inventario[itId]; if (!it) return;
    if (!confirm('¿Eliminar "' + nombre(it) + ' · ' + medida(it) + '" del inventario? Quedará registrado en el historial.')) return;
    try {
      await db.ref('taller/inventario/' + itId).remove();
      await logMove(itId, { ...it, cantidad: 0 }, -(it.cantidad || 0), 'borrado', { nota: 'Referencia eliminada' });
      closeSheets(); toast('Tabla eliminada');
    } catch (err) { fail(err); }
  });

  /* ─── OTROS ELEMENTOS DEL INVENTARIO (herrajes, cantos, tornillos…) ─── */
  $('o-search').addEventListener('input', renderOtros);
  function renderOtros() {
    if (!loaded.inventario) return;
    const all = otros(), q = norm($('o-search').value);
    $('o-total').textContent = all.length;
    $('o-cats').textContent = new Set(all.map(catDe)).size;
    $('o-low').textContent = all.filter(it => (it.cantidad || 0) <= POCAS).length;
    const el = $('o-list');
    if (!all.length) { el.innerHTML = '<div class="empty"><b>🔩</b>Aquí van herrajes, cantos, tornillos, pegantes y demás.<br>Toca <b style="display:inline;font-size:inherit">+ Nuevo elemento</b> para registrar el primero.</div>'; return; }
    const vis = all.filter(it => !q || norm([it.color, it.marca, catDe(it)].join(' ')).includes(q));
    if (!vis.length) { el.innerHTML = '<div class="empty">Ningún elemento coincide.</div>'; return; }
    const orden = c => (CATS_INV.indexOf(c) + 1) || 99;
    const grupos = {};
    vis.forEach(it => (grupos[catDe(it)] = grupos[catDe(it)] || []).push(it));
    el.innerHTML = Object.keys(grupos).sort((a, b) => orden(a) - orden(b) || a.localeCompare(b)).map(cat => {
      const arr = grupos[cat].sort((a, b) => String(a.color).localeCompare(String(b.color)));
      return `<div class="group-h" style="margin-top:1rem"><span>${esc(cat)}</span><span>${plural(arr.length, 'elemento', 'elementos')}</span></div>` + arr.map(it => `
        <div class="item otro ${!it.cantidad ? 'zero' : it.cantidad <= POCAS ? 'low' : ''}">
          <button class="item-main" type="button" data-open="${esc(it.id)}">
            <div class="item-name">${esc(it.color)}</div>
            <div class="item-dim">${it.marca ? esc(it.marca) + ' · ' : ''}${esc(unidadDe(it))}</div>
          </button>
          <div class="stepper">
            <button type="button" data-q="out" data-id="${esc(it.id)}" aria-label="Sacar">−</button>
            <span class="qty">${it.cantidad || 0}</span>
            <button type="button" class="plus" data-q="in" data-id="${esc(it.id)}" aria-label="Entrar">+</button>
          </div>
        </div>`).join('');
    }).join('');
  }
  $('o-list').addEventListener('click', e => {
    const q = e.target.closest('[data-q]'); if (q) { openMove(q.dataset.id, q.dataset.q); return; }
    const o = e.target.closest('[data-open]'); if (o) openMove(o.dataset.open, 'out');
  });

  let otId = null, otCat = 'Herrajes';
  $('ot-unidad').innerHTML = Object.keys(UNIDADES).map(u => `<option value="${u}">${u}</option>`).join('');
  $('ot-cat').innerHTML = CATS_INV.map(c => `<button type="button" class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join('');
  const pickOtCat = c => { otCat = c; $('ot-cat').querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', b.dataset.c === c)); };
  $('ot-cat').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) pickOtCat(b.dataset.c); });
  function openOtro(id) {
    const it = id ? inventario[id] : null;
    $('ot-title').textContent = it ? 'Editar elemento' : 'Nuevo elemento';
    $('ot-sub').textContent = it ? 'Corrige los datos o la cantidad real (por ejemplo, después de contar).' : 'Herrajes, cantos, tornillos, pegantes… Si ya existe uno igual, se suma a ese.';
    $('ot-err').textContent = '';
    pickOtCat(it ? catDe(it) : 'Herrajes');
    $('ot-name').value = it ? it.color : '';
    $('ot-marca').value = it ? it.marca || '' : '';
    $('ot-unidad').value = it ? unidadDe(it) : 'unidades';
    $('ot-qty').value = it ? (it.cantidad || 0) : 1;
    $('ot-qty').min = it ? 0 : 1;
    $('ot-note').value = '';
    $('ot-note-f').classList.toggle('hidden', !it);
    $('ot-del').classList.toggle('hidden', !it);
    $('ot-save').textContent = it ? 'Guardar cambios' : 'Agregar al inventario';
    openSheet('s-otro');
    otId = id || null;
  }
  $('o-add').addEventListener('click', () => openOtro(null));
  const mismoOtro = (a, b) => norm(a.color) === norm(b.color) && norm(a.marca) === norm(b.marca) && norm(a.material) === norm(b.material);
  $('ot-form').addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('ot-name').value.trim().replace(/\s+/g, ' '), marca = $('ot-marca').value.trim().replace(/\s+/g, ' '), cantidad = parseInt($('ot-qty').value, 10);
    if (!name) { $('ot-err').textContent = 'Escribe el nombre del elemento.'; return; }
    if (!(cantidad >= (otId ? 0 : 1) && cantidad <= 100000)) { $('ot-err').textContent = otId ? 'La cantidad no puede ser negativa.' : 'La cantidad debe ser 1 o más.'; return; }
    const d = { material: (otCat + '|' + $('ot-unidad').value).slice(0, 40), marca: marca.slice(0, 30), color: name.slice(0, 60), tipo: 'estandar', largo: 1, ancho: 1, cantidad };
    $('ot-save').disabled = true;
    try {
      if (!otId) {
        const dup = otros().find(x => mismoOtro(x, d));
        if (dup) {
          await moveQty(dup.id, d.cantidad, 'entrada', { nota: 'Agregado como elemento nuevo' });
          toast('Ya existía: se sumaron ' + cantTxt(d, d.cantidad) + ' a ' + dup.color);
        } else {
          const ref = db.ref('taller/inventario').push();
          await ref.set({ ...d, updatedAt: TS, updatedBy: quien() });
          await logMove(ref.key, d, d.cantidad, 'nuevo');
          toast('Elemento agregado al inventario');
        }
      } else {
        const old = inventario[otId]; if (!old) throw new Error('no-existe');
        const dup = otros().find(x => x.id !== otId && mismoOtro(x, d));
        if (dup) { $('ot-err').textContent = 'Ya existe otro elemento igual (' + dup.color + '). Cambia algún dato o ajusta ese.'; return; }
        const { cantidad: cant, ...datos } = d;
        await db.ref('taller/inventario/' + otId).update({ ...datos, updatedAt: TS, updatedBy: quien() });
        const delta = cant - (old.cantidad || 0);
        if (delta) await moveQty(otId, delta, 'ajuste', { nota: $('ot-note').value.trim() || 'Corrección de cantidad' });
        toast('Cambios guardados');
      }
      closeSheets();
    } catch (err) { fail(err); } finally { $('ot-save').disabled = false; }
  });
  $('ot-del').addEventListener('click', async () => {
    const it = inventario[otId]; if (!it) return;
    if (!confirm('¿Eliminar "' + it.color + '" del inventario? Quedará registrado en el historial.')) return;
    try {
      await db.ref('taller/inventario/' + otId).remove();
      await logMove(otId, { ...it, cantidad: 0 }, -(it.cantidad || 0), 'borrado', { nota: 'Elemento eliminado' });
      closeSheets(); toast('Elemento eliminado');
    } catch (err) { fail(err); }
  });

  /* ─── MATERIALES DEL PROYECTO ───
     Lista del Excel de cortes (taller/materiales/{code}: info, items, log), agrupada por color, grosor y medida.
     · Recepción (desde la etapa "Material en el taller"): cada línea con ✓ Llegaron todas / ✕ Falta (cuántas llegaron + comentario).
       Se puede cambiar en cualquier revisión. Lo marca todo el equipo; la lista la suben los jefes.
     · Si falta madera y en sobrantes hay una tabla del mismo color que alcanza: aviso con "Usar esta tabla" y WhatsApp al jefe.
     · Inventario del proyecto: lo recibido; la madera se puede pasar a sobrantes (queda en el historial: de dónde, a dónde y quién). */
  const ETAPA_RECEPCION = 1;   // "Material en el taller"
  let matTab = 'pieza', matFiltro = 'todo', matEdit = null, matEditN = 0, matVista = 'recepcion', matBusca = '', matPrev = null;
  const matItems = code => Object.entries(((materiales[code] || {}).items) || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => (a.orden || 0) - (b.orden || 0));
  const esMadMat = x => x.tipo === 'pieza' || x.tipo === 'fondo';
  const recib = x => (x.recibido || 0) + (x.deSobrantes || 0);
  const estadoMat = x => !x.revisado ? 'pend' : recib(x) >= (x.cantidad || 0) ? 'ok' : 'falta';
  const faltaMat = x => Math.max(0, (x.cantidad || 0) - recib(x));
  const unidadMat = (x, n) => esMadMat(x) ? (n === 1 ? 'pieza' : 'piezas') : x.unidad === 'metros' ? (n === 1 ? 'metro' : 'metros') : n === 1 ? 'unidad' : x.unidad || 'unidades';
  const medMat = x => esMadMat(x) ? x.largo + ' × ' + x.ancho : (x.medida || '');
  /* tabla de sobrantes del mismo color que alcanza para una pieza que falta (la más cercana) */
  function sobranteParaMat(x) {
    if (!hay('inventario')) return null;
    if (!esMadMat(x) || !faltaMat(x) || !x.color) return null;
    const c = norm(x.color);
    return tablas().filter(it => (it.cantidad || 0) > 0 && norm(it.color) === c && (!x.grosor || !it.grosor || it.grosor === x.grosor))
      .map(it => ({ it, c: cercania(it, { a: x.largo, b: x.ancho }) })).filter(o => o.c.alcanza).sort((a, b) => a.c.d - b.c.d)[0] || null;
  }
  const waFaltante = (code, x, s) => 'https://wa.me/' + waDigits(config.reviewerPhone) + '?text=' + encodeURIComponent('⚠️ Falta material en *' + projName(code) + '*\n'
    + faltaMat(x) + ' ' + unidadMat(x, faltaMat(x)) + ' ' + x.nombre + ' · ' + medMat(x) + ' mm'
    + (s ? '\n\n✅ En sobrantes hay ' + (idDe(s.it) ? s.it.color + ' ' + idDe(s.it) : s.it.color) + ' de ' + medidaTabla(s.it) + ' que alcanza.' : '')
    + '\n\nVer en la app: ' + CH.SITE_URL + '/taller/#p-' + code);
  function filaMat(code, x, editable) {
    const est = estadoMat(x), n = x.cantidad || 0, f = faltaMat(x);
    const cant = est === 'pend' ? `${n}<small>${unidadMat(x, n)}</small>` : `${recib(x)}/${n}<small>${est === 'ok' ? 'llegaron' : 'faltan ' + f}</small>`;
    const info = esMadMat(x)
      ? `<b>${esc(x.nombre)}</b><span class="mat-med">${esc(medMat(x))} mm</span><small>${esc([x.detalle, x.cantos && x.cantos !== 'varios' ? 'cantos ' + x.cantos : '', x.servicio].filter(Boolean).join(' · '))}</small>`
      : `<b>${esc(x.nombre)}</b>${x.medida ? `<span class="mat-med">${esc(x.medida)}</span>` : ''}<small>${esc(unidadMat(x, n))}${x.sinCantidad ? ' · sin cantidad en el Excel' : ''}</small>`;
    let acc = '';
    if (matEdit === x.id) {
      acc = `<div class="mat-edit"><label>¿Cuántas llegaron?</label>
        <div class="mat-step"><button type="button" data-mn="-1" aria-label="Menos">−</button><div><span id="mat-n">${matEditN}</span><small>de ${n}</small></div><button type="button" data-mn="1" aria-label="Más">+</button></div>
        <input id="mat-nota" maxlength="300" placeholder="Comentario (opcional)" value="${esc(x.nota || '')}">
        <div class="row-btns"><button class="btn btn-ghost" type="button" data-mcancel>Cancelar</button><button class="btn" type="button" data-mguardar="${esc(x.id)}">Guardar</button></div></div>`;
    } else if (editable && est === 'pend') {
      acc = `<div class="mat-btns"><button type="button" class="mat-si" data-mok="${esc(x.id)}">✓ Llegaron ${n}</button><button type="button" class="mat-no" data-mfalta="${esc(x.id)}">✕ Falta</button></div>`;
    } else if (est !== 'pend') {
      acc = `<div class="mat-est"><span>${est === 'ok' ? '✓ Completo' : '✕ Faltan ' + f}${x.por ? ' · ' + esc(String(x.por).split(' ')[0]) : ''}${x.at ? ' · ' + esc(cuando(x.at)) : ''}${x.deSobrantes ? ' · ' + x.deSobrantes + ' cubierta' + (x.deSobrantes > 1 ? 's' : '') + ' con sobrantes' + (x.usoSobrante ? ' (' + esc(x.usoSobrante) + ')' : '') : ''}</span>${editable ? `<button type="button" data-mcambiar="${esc(x.id)}">Cambiar</button>` : ''}</div>`
        + (x.nota ? `<div class="mat-nota">💬 ${esc(x.nota)}</div>` : '');
      const sug = est === 'falta' && editable ? sobranteParaMat(x) : null;
      if (sug) acc += `<div class="mat-sug">💡 En sobrantes: ${idDe(sug.it) ? `<span class="tid">${esc(idDe(sug.it))}</span> ` : ''}<b>${esc(sug.it.color)} ${esc(medidaTabla(sug.it))}</b> alcanza${sug.c.sobra ? ' (sobra ' + sug.c.sobra[0] + ' × ' + sug.c.sobra[1] + ' mm)' : ''}.
        <div class="row-btns"><button class="btn btn-ok" type="button" data-musar="${esc(x.id)}|${esc(sug.it.id)}">Usar esta tabla</button>${waDigits(config.reviewerPhone).length >= 10 ? `<a class="btn btn-wa" href="${esc(waFaltante(code, x, sug))}" target="_blank" rel="noopener">📲 Avisar</a>` : ''}</div></div>`;
    }
    return `<div class="mat ${est}" data-mid="${esc(x.id)}"><div class="mat-top">${esMadMat(x) ? `<span class="sw" style="background:${swatch(x.color || '')}"></span>` : '<span class="sw" style="background:#D9D2C5">🔩</span>'}
      <div class="mat-info">${info}</div><div class="mat-cant">${cant}</div></div>${acc}</div>`;
  }
  /* planos por módulo (taller/planos/{código}): se leen al abrir el proyecto; los manda la cotización (operacion.js) */
  let planos = { code: null, d: null };
  function renderPlanos() {
    const code = current;
    if (planos.code !== code) {
      if (planos.soltar) planos.soltar();
      planos = { code, d: null }; $('d-planos').innerHTML = ''; $('d-planos-h').classList.add('hidden');
      planos.soltar = escuchar('taller/planos/' + code, v => {
        if (planos.code !== code) return;
        let d = null; try { d = v ? JSON.parse(v.datos) : null; } catch (e) { console.warn('planos', e.message); }
        planos.d = d; $('d-planos-h').classList.toggle('hidden', !d); $('d-planos-hint').textContent = d ? plural(CHPlanos.todas(d).length, 'módulo', 'módulos') : '';
        $('d-planos').innerHTML = d ? `<details class="pl-det"><summary>Ver los módulos</summary>${CHPlanos.lista(d)}</details><button class="btn btn-ghost btn-sm" type="button" data-planospdf>Descargar planos (PDF)</button><p class="muted pl-est" role="status"></p>` : '';
      });
    } else if (planos.d) CHPlanos.lista(planos.d);   // vuelve a ser la lista activa
  }
  CHPlanos.iniciar({ toast, abrir: html => { $('pl-cuerpo').innerHTML = html; if (!$('s-plano').classList.contains('open')) openSheet('s-plano'); $('s-plano').scrollTop = 0; } });

  function renderMateriales() {
    const code = current, cont = $('d-mat'); if (!cont) return;
    const m = materiales[code], items = matItems(code), p = projects[code] || {};
    const editable = stageOf(p) >= ETAPA_RECEPCION;
    $('d-mat-h').classList.toggle('hidden', !items.length && !isJefe());
    if (!m) { $('d-mat-hint').textContent = ''; cont.innerHTML = isJefe() ? '<div class="loading">Cargando…</div>' : ''; return; }
    if (!items.length) {
      $('d-mat-hint').textContent = '';
      cont.innerHTML = isJefe() ? `<div class="mat-card"><p class="mat-note" style="margin:0 0 .7rem">Sube el Excel de cortes del proyecto (hojas "cortes" y "Herrajeria") para revisar lo que llega al taller.</p>
        <button class="btn btn-dark" type="button" data-msubir>📄 Subir lista de materiales</button></div>` : '';
      return;
    }
    const tot = items.length, ok = items.filter(x => estadoMat(x) === 'ok').length, faltan = items.filter(x => estadoMat(x) === 'falta'), pend = items.filter(x => estadoMat(x) === 'pend').length;
    $('d-mat-hint').textContent = (m.info && m.info.archivo) || '';
    const cubribles = faltan.filter(x => sobranteParaMat(x));
    let html = `<div class="mat-card"><div class="mat-res"><b>${ok}<small> de ${tot} completos</small></b>${faltan.length ? `<span class="falta">✕ ${plural(faltan.length, 'faltante', 'faltantes')}</span>` : pend ? `<span>${plural(pend, 'por revisar', 'por revisar')}</span>` : '<span class="ok">✓ Todo llegó</span>'}</div>
      <div class="bar"><i style="width:${pct(ok, tot)}%"></i></div>
      ${editable ? '' : `<p class="mat-note">La recepción se marca cuando el proyecto esté en "${esc(STAGES[ETAPA_RECEPCION])}".</p>`}
      ${editable && cubribles.length ? `<div class="mat-alerta">💡 <b>${plural(cubribles.length, 'faltante se puede', 'faltantes se pueden')} cubrir con sobrantes del taller.</b> Míralos en la lista (Faltan).
        ${waDigits(config.reviewerPhone).length >= 10 ? `<a class="btn btn-wa" href="${esc('https://wa.me/' + waDigits(config.reviewerPhone) + '?text=' + encodeURIComponent('⚠️ Faltantes en *' + projName(code) + '* que se pueden cubrir con sobrantes:\n' + cubribles.map(x => { const s2 = sobranteParaMat(x); return '• ' + faltaMat(x) + ' ' + x.nombre + ' ' + medMat(x) + ' → ' + (idDe(s2.it) || s2.it.color) + ' ' + medidaTabla(s2.it); }).join('\n') + '\n\nVer en la app: ' + CH.SITE_URL + '/taller/#p-' + code))}" target="_blank" rel="noopener">📲 Avisar a ${esc(config.reviewerName || 'los jefes')} por WhatsApp</a>` : ''}</div>` : ''}
      <div class="seg mat-tabs" id="mat-vista"><button type="button" data-mv="recepcion" class="${matVista === 'recepcion' ? 'on' : ''}">📋 Recepción</button><button type="button" data-mv="inventario" class="${matVista === 'inventario' ? 'on' : ''}">📦 Inventario</button></div></div>`;
    if (matVista === 'inventario') html += inventarioProyectoHtml(code, items);
    else {
      const nP = items.filter(esMadMat).length, nH = items.length - nP;
      if (!nH) matTab = 'pieza'; if (!nP) matTab = 'herraje';
      const vis = items.filter(x => (matTab === 'pieza' ? esMadMat(x) : !esMadMat(x)) && (matFiltro === 'todo' || estadoMat(x) === matFiltro));
      html += `<div class="chips" id="mat-tabs">${nP ? `<button type="button" class="chip ${matTab === 'pieza' ? 'on' : ''}" data-mt="pieza">Madera · ${nP}</button>` : ''}${nH ? `<button type="button" class="chip ${matTab === 'herraje' ? 'on' : ''}" data-mt="herraje">Herrajes y otros · ${nH}</button>` : ''}</div>
        <div class="chips" id="mat-filtro">${[['todo', 'Todo'], ['pend', 'Por revisar'], ['falta', 'Faltan'], ['ok', 'Llegaron']].map(([k, t]) => `<button type="button" class="chip ${matFiltro === k ? 'on' : ''}" data-mf="${k}">${t}</button>`).join('')}</div>`
        + (vis.length ? vis.map(x => filaMat(code, x, editable)).join('') : '<div class="empty" style="padding:1rem">Nada en este filtro.</div>')
        + (editable && vis.some(x => estadoMat(x) === 'pend') ? `<div class="mat-acc"><button class="btn btn-ghost" type="button" data-mtodo>✓ Marcar como recibido todo lo que falta revisar aquí</button></div>` : '');
    }
    if (isJefe()) html += `<div class="mat-acc"><button class="btn btn-ghost" type="button" data-msubir>📄 Reemplazar con otro Excel</button></div>`;
    cont.innerHTML = html;
  }
  /* inventario del proyecto: lo que llegó, con buscador (color o medida) y botón para pasar madera a sobrantes */
  function inventarioProyectoHtml(code, items) {
    const disp = x => Math.max(0, (x.recibido || 0) - (x.aSobrantes || 0));
    const q = norm(matBusca), bm = buscaMedida(q);
    let lista = items.filter(x => disp(x) > 0);
    if (q) lista = lista.filter(x => { const t = norm([x.nombre, x.color, x.detalle, x.medida].join(' ')); return bm ? (!bm.resto || t.includes(bm.resto)) : t.includes(q); });
    if (bm) lista = lista.filter(esMadMat).map(x => ({ x, d: cercania(x, bm).d })).sort((a, b) => a.d - b.d).map(o => o.x);
    const vacio = !items.some(x => disp(x) > 0);
    return `<input class="search" id="mat-busca" type="search" placeholder="Buscar color o medida (ej. 600x400)" value="${esc(matBusca)}">`
      + (vacio ? '<div class="empty" style="padding:1rem">Todavía no ha llegado material a este proyecto. Lo que se marque en Recepción aparece aquí.</div>'
        : !lista.length ? '<div class="empty" style="padding:1rem">Nada coincide.</div>'
        : lista.map(x => `<div class="item sub pinv">${esMadMat(x) ? `<span class="sw" style="background:${swatch(x.color || '')}"></span>` : ''}
          <div class="item-main"><div class="item-name">${esc(x.nombre)}${esMadMat(x) ? ' · ' + esc(medMat(x)) + ' mm' : x.medida ? ' · ' + esc(x.medida) : ''}</div>
          <div class="item-dim">${disp(x)} ${esc(unidadMat(x, disp(x)))} en el proyecto${x.aSobrantes ? ' · ' + x.aSobrantes + ' pasadas a sobrantes' : ''}${x.detalle ? ' · ' + esc(x.detalle) : ''}</div></div>
          ${esMadMat(x) ? `<button class="btn btn-ghost btn-sm" type="button" data-masob="${esc(x.id)}">→ Sobrantes</button>` : ''}</div>`).join(''));
  }
  $('d-mat').addEventListener('input', e => { if (e.target.id === 'mat-busca') { matBusca = e.target.value; const pos = e.target.selectionStart; renderMateriales(); const i = $('mat-busca'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } } });
  $('d-mat').addEventListener('click', async e => {
    const t = e.target, code = current, items = Object.fromEntries(matItems(code).map(x => [x.id, x]));
    const b = sel => t.closest(sel);
    if (b('[data-msubir]')) { $('d-mat-file').value = ''; $('d-mat-file').click(); return; }
    if (b('[data-mv]')) { matVista = b('[data-mv]').dataset.mv; matEdit = null; renderMateriales(); return; }
    if (b('[data-mt]')) { matTab = b('[data-mt]').dataset.mt; matEdit = null; renderMateriales(); return; }
    if (b('[data-mf]')) { matFiltro = b('[data-mf]').dataset.mf; matEdit = null; renderMateriales(); return; }
    if (b('[data-mok]')) { const x = items[b('[data-mok]').dataset.mok]; if (x) marcarMat(code, x, x.cantidad || 0, '').catch(fail); return; }
    if (b('[data-mfalta]') || b('[data-mcambiar]')) { const x = items[(b('[data-mfalta]') || b('[data-mcambiar]')).dataset.mfalta || b('[data-mcambiar]').dataset.mcambiar]; if (!x) return;
      matEdit = x.id; matEditN = x.revisado ? (x.recibido || 0) : 0; renderMateriales(); return; }
    if (b('[data-mn]')) { const x = items[matEdit]; if (!x) return; matEditN = Math.max(0, Math.min(x.cantidad || 0, matEditN + parseInt(b('[data-mn]').dataset.mn, 10))); $('mat-n').textContent = matEditN; return; }
    if (b('[data-mcancel]')) { matEdit = null; renderMateriales(); return; }
    if (b('[data-mguardar]')) { const x = items[b('[data-mguardar]').dataset.mguardar]; if (!x) return; const nota = ($('mat-nota').value || '').trim(); matEdit = null; marcarMat(code, x, matEditN, nota).catch(fail); return; }
    if (b('[data-mtodo]')) {
      const pend = matItems(code).filter(x => (matTab === 'pieza' ? esMadMat(x) : !esMadMat(x)) && estadoMat(x) === 'pend' && (matFiltro === 'todo' || matFiltro === 'pend'));
      if (!pend.length || !confirm('¿Marcar ' + plural(pend.length, 'línea', 'líneas') + ' como recibidas completas?')) return;
      const up = {};
      pend.forEach(x => { Object.assign(up, { [x.id + '/recibido']: x.cantidad || 0, [x.id + '/revisado']: true, [x.id + '/por']: quien().slice(0, 60), [x.id + '/at']: TS }); });
      try { await db.ref('taller/materiales/' + code + '/items').update(up); await logMat(code, 'marcó como recibidas ' + plural(pend.length, 'línea', 'líneas') + ' de ' + (matTab === 'pieza' ? 'madera' : 'herrajes')); toast('Recibido ✓'); } catch (err) { fail(err); }
      return;
    }
    if (b('[data-musar]')) {
      const [mid, iid] = b('[data-musar]').dataset.musar.split('|'), x = items[mid], it = inventario[iid]; if (!x || !it) return;
      if (!confirm('¿Sacar 1 ' + it.color + ' ' + medidaTabla(it) + (idDe(it) ? ' (' + idDe(it) + ')' : '') + ' de sobrantes para cubrir ' + faltaMat(x) + ' ' + unidadMat(x, faltaMat(x)) + ' de ' + x.nombre + ' ' + medMat(x) + '?')) return;
      try {
        const ok = await moveQty(iid, -1, 'salida', { proyecto: code, nota: ('Para faltante: ' + x.nombre + ' ' + medMat(x)).slice(0, 300) });
        if (!ok) return;
        await db.ref('taller/materiales/' + code + '/items/' + mid).update({ deSobrantes: (x.deSobrantes || 0) + faltaMat(x), usoSobrante: (idDe(it) || it.color + ' ' + medidaTabla(it)).slice(0, 120), por: quien().slice(0, 60), at: TS });
        await logMat(code, 'cubrió ' + faltaMat(x) + ' ' + x.nombre + ' ' + medMat(x) + ' con ' + (idDe(it) || it.color) + ' de sobrantes');
        toast('Listo: se sacó de sobrantes para este proyecto');
      } catch (err) { fail(err); }
      return;
    }
    if (b('[data-masob]')) { abrirASob(code, items[b('[data-masob]').dataset.masob]); return; }
  });
  const logMat = (code, texto) => db.ref('taller/materiales/' + code + '/log').push({ texto: (quien() + ' ' + texto).slice(0, 300), por: quien().slice(0, 60), at: TS });
  async function marcarMat(code, x, n, nota) {
    await db.ref('taller/materiales/' + code + '/items/' + x.id).update({ recibido: n, revisado: true, nota: nota.slice(0, 300), por: quien().slice(0, 60), at: TS });
    await logMat(code, 'marcó ' + x.nombre + ' ' + medMat(x) + ': llegaron ' + n + ' de ' + (x.cantidad || 0) + (nota ? ' · ' + nota : ''));
  }

  /* subir el Excel de cortes (jefes): leerlo, mostrar la vista previa y guardar; si ya había lista, se conservan las marcas de lo que siga igual */
  const claveMat = x => [x.tipo, norm(x.nombre), x.largo || '', x.ancho || '', norm(x.medida || '')].join('|');
  $('d-mat-file').addEventListener('change', async () => {
    const f = $('d-mat-file').files[0]; if (!f || !current) return;
    try {
      const libro = await CHXlsxLeer.leer(await f.arrayBuffer());
      const catalogo = Object.entries(CATALOGO).flatMap(([marca, cs]) => cs.map(color => ({ marca, color })));
      const r = CHMateriales.interpretar(libro.hojas, catalogo);
      if (!r.items.length) { toast('No encontré piezas ni herrajes en ese Excel (busco las hojas "cortes" y "Herrajeria").'); return; }
      matPrev = { code: current, archivo: f.name.slice(0, 120), ...r };
      const piezas = r.items.filter(esMadMat), herr = r.items.filter(x => !esMadMat(x));
      const porNombre = {}; piezas.forEach(x => { porNombre[x.nombre] = (porNombre[x.nombre] || 0) + x.cantidad; });
      $('mp-title').textContent = f.name;
      $('mp-sub').textContent = plural(piezas.reduce((t, x) => t + x.cantidad, 0), 'pieza', 'piezas') + ' de madera en ' + plural(piezas.length, 'línea', 'líneas') + ' (iguales agrupadas) y ' + plural(herr.length, 'herraje o material', 'herrajes y materiales') + '.'
        + (materiales[current] && materiales[current].items ? ' Reemplaza la lista actual; lo ya marcado se conserva si la línea sigue igual.' : '');
      $('mp-body').innerHTML = (r.avisos.length ? `<div class="mp-avisos">⚠ ${r.avisos.map(esc).join('<br>⚠ ')}</div>` : '')
        + `<div class="mp-prev"><div class="mp-h">Madera</div>${Object.entries(porNombre).map(([n, c]) => `<div class="mp-row"><b>${esc(n)}</b><span>${c} piezas</span></div>`).join('') || '<div class="mp-row"><span>—</span></div>'}
        <div class="mp-h">Herrajes y otros</div>${herr.map(x => `<div class="mp-row"><b>${esc(x.nombre)}${x.medida ? ' · ' + esc(x.medida) : ''}</b><span>${x.cantidad} ${esc(x.unidad)}</span></div>`).join('') || '<div class="mp-row"><span>—</span></div>'}</div>`;
      openSheet('s-matprev');
    } catch (err) { console.warn(err); toast('No pude leer ese archivo. ¿Es el Excel (.xlsx) de cortes?'); }
  });
  function listaMat(lista, antes, archivo) {
    const items = {};
    lista.forEach((x, i) => {
      const it = { tipo: x.tipo, nombre: String(x.nombre).slice(0, 120), cantidad: x.cantidad, unidad: String(x.unidad || '').slice(0, 20), orden: i };
      if (x.color) it.color = x.color.slice(0, 60); if (x.marca) it.marca = x.marca.slice(0, 30); if (x.grosor) it.grosor = x.grosor;
      if (x.largo) it.largo = x.largo; if (x.ancho) it.ancho = x.ancho; if (x.medida) it.medida = x.medida.slice(0, 40);
      if (x.detalle) it.detalle = x.detalle.slice(0, 300); if (x.cantos) it.cantos = x.cantos.slice(0, 40); if (x.servicio) it.servicio = x.servicio.slice(0, 300);
      if (x.sinCantidad) it.sinCantidad = true;
      const prev = antes[claveMat(it)];   // conserva la recepción de lo que no cambió
      if (prev) ['recibido', 'revisado', 'nota', 'por', 'at', 'deSobrantes', 'usoSobrante', 'aSobrantes'].forEach(k => { if (prev[k] !== undefined && prev[k] !== null && prev[k] !== '') it[k] = prev[k]; });
      items['m' + String(i).padStart(4, '0')] = it;
    });
    const mad = lista.filter(esMadMat);
    return { info: { archivo: String(archivo).slice(0, 120), por: quien().slice(0, 60), at: TS, piezas: mad.reduce((t, x) => t + x.cantidad, 0), herrajes: lista.length - mad.length }, items };
  }
  $('mp-save').addEventListener('click', async () => {
    if (!matPrev || !isJefe()) return;
    const code = matPrev.code, antes = Object.fromEntries(matItems(code).map(x => [claveMat(x), x]));
    const m = listaMat(matPrev.items, antes, matPrev.archivo);
    $('mp-save').disabled = true;
    try {
      await db.ref('taller/materiales/' + code).update(m);
      await logMat(code, 'subió la lista de materiales (' + matPrev.archivo + ')');
      matPrev = null; matTab = 'pieza'; matFiltro = 'todo'; matVista = 'recepcion';
      closeSheets(); toast('Lista de materiales guardada');
    } catch (err) { fail(err); } finally { $('mp-save').disabled = false; }
  });

  /* pasar madera del proyecto a sobrantes: cada tabla con su ID consecutivo (o sin ID, todas juntas) */
  let asob = null;
  function abrirASob(code, x) {
    if (!x) return;
    const disp = Math.max(0, (x.recibido || 0) - (x.aSobrantes || 0));
    asob = { code, x, disp, tidAuto: true };
    $('as-sub').textContent = x.nombre + ' · ' + medMat(x) + ' mm · hay ' + disp + ' en el proyecto. Pasan al inventario de sobrantes del taller.';
    $('as-qty').value = 1; $('as-qty').max = disp; $('as-nota').value = ''; $('as-err').textContent = '';
    asobId();
    openSheet('s-asob');
  }
  function asobId() {
    if (!asob) return;
    const cod = codigoColor(asob.x.color || ''), n = parseInt($('as-qty').value, 10) || 1;
    if (asob.tidAuto) $('as-tid').value = cod ? siguienteId(cod) : '';
    const f = $('as-tid').value.trim() ? formatoId($('as-tid').value, asob.x.color || '') : '';
    $('as-tid-hint').textContent = !$('as-tid').value.trim() ? 'Sin ID: entran juntas como una sola línea.' : !f ? 'Escribe el número (ej. 02).' : n > 1 ? 'Cada tabla con su ID: ' + f + ' y las siguientes libres.' : 'Quedará: ' + f;
  }
  $('as-minus').addEventListener('click', () => { $('as-qty').value = Math.max(1, (parseInt($('as-qty').value, 10) || 1) - 1); asobId(); });
  $('as-plus').addEventListener('click', () => { $('as-qty').value = Math.min(asob ? asob.disp : 1, (parseInt($('as-qty').value, 10) || 1) + 1); asobId(); });
  $('as-qty').addEventListener('input', asobId);
  $('as-tid').addEventListener('input', () => { const t = $('as-tid'), v = t.value.toUpperCase().replace(/[\s|]+/g, ''); if (v !== t.value) t.value = v; if (asob) asob.tidAuto = false; asobId(); });
  $('as-save').addEventListener('click', async () => {
    if (!asob) return;
    const { code, x, disp } = asob, n = parseInt($('as-qty').value, 10) || 0, nota = $('as-nota').value.trim();
    if (!(n >= 1 && n <= disp)) { $('as-err').textContent = 'La cantidad va de 1 a ' + disp + '.'; return; }
    const tTxt = $('as-tid').value.trim(), primero = tTxt ? formatoId(tTxt, x.color || '') : '';
    if (tTxt && !primero) { $('as-err').textContent = 'El ID lleva el número de la tabla (ej. 02).'; return; }
    const usados = new Set(Object.values(inventario).map(idDe).filter(Boolean));
    if (primero && usados.has(primero)) { $('as-err').textContent = 'El ID ' + primero + ' ya lo tiene otra tabla.'; return; }
    const cod = codigoColor(x.color || ''), ids = [];
    if (primero) { ids.push(primero); usados.add(primero); for (let i = 1; i < n; i++) { const k = siguienteId(cod, usados); ids.push(k); usados.add(k); } }
    const base = { material: MATERIAL, marca: (x.marca || '').slice(0, 30), color: (x.color || x.nombre).slice(0, 60), tipo: 'rh', largo: x.largo, ancho: x.ancho };
    if (x.grosor) base.grosor = x.grosor;
    const lotes = ids.length ? ids.map(id => ({ ...base, material: MATERIAL + '|' + id, cantidad: 1 })) : [{ ...base, cantidad: n }];
    $('as-save').disabled = true;
    try {
      for (const d of lotes) {
        const dup = tablas().find(t2 => sameItem(t2, d));
        let id, it;
        if (dup) {
          const r = await db.ref('taller/inventario/' + dup.id).transaction(cur => (cur ? { ...cur, cantidad: (cur.cantidad || 0) + d.cantidad, updatedAt: Date.now(), updatedBy: quien() } : cur));
          id = dup.id; it = r.snapshot.val();
        } else {
          const ref = db.ref('taller/inventario').push(); id = ref.key; it = d;
          await ref.set({ ...d, updatedAt: TS, updatedBy: quien() });
        }
        await db.ref('taller/movimientos').push({ itemId: id, tipo: 'traslado', delta: d.cantidad, cantidad: it ? (it.cantidad || 0) : d.cantidad, desc: descItem(d).slice(0, 120),
          nota: nota.slice(0, 300), proyecto: code, origen: ('Proyecto ' + projName(code)).slice(0, 60), destino: 'Sobrantes del taller', authorUid: me.uid, authorName: quien(), createdAt: TS });
      }
      await db.ref('taller/materiales/' + code + '/items/' + x.id).update({ aSobrantes: (x.aSobrantes || 0) + n, por: quien().slice(0, 60), at: TS });
      await logMat(code, 'pasó ' + n + ' ' + x.nombre + ' ' + medMat(x) + ' a sobrantes' + (ids.length ? ' (' + ids.join(', ') + ')' : ''));
      asob = null; closeSheets(); toast(plural(n, 'tabla pasada', 'tablas pasadas') + ' a sobrantes' + (ids.length ? ': ' + ids.join(', ') : ''));
    } catch (err) { fail(err); } finally { $('as-save').disabled = false; }
  });

  /* ─── HISTORIAL ─── */
  $('h-filter').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    hFilter = b.dataset.f; $('h-filter').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    renderHist();
  });
  const TIPO = { entrada: 'Entrada', salida: 'Salida', ajuste: 'Ajuste', nuevo: 'Nueva tabla', borrado: 'Eliminada', traslado: 'Traslado' };

  /* ─── DESCARGAR INVENTARIO EN EXCEL (todo el equipo) ───
     Primero una ventana con casillas en árbol: Todo › Madera › cada color, Herrajes › cada elemento, … e Historial.
     Cada categoría marcada sale en su propia hoja del Excel (taller/xlsx.js). */
  let exSel = new Set(), exAbiertas = new Set();
  function arbolExport() {
    const cats = [];
    const tb = tablas().filter(it => (it.cantidad || 0) > 0), colores = {};
    tb.forEach(it => { const k = colorDe(it); (colores[k] = colores[k] || []).push(it); });
    const hm = Object.entries(colores).sort((a, b) => String(a[1][0].color).localeCompare(String(b[1][0].color)))
      .map(([k, arr]) => ({ key: 'm:' + k, label: arr[0].color + (arr[0].marca ? ' · ' + arr[0].marca : ''), det: plural(arr.reduce((s2, it) => s2 + (it.cantidad || 0), 0), 'tabla', 'tablas'), ids: arr.map(it => it.id) }));
    if (hm.length) cats.push({ key: 'Madera', label: 'Madera', det: plural(tb.reduce((s2, it) => s2 + (it.cantidad || 0), 0), 'tabla', 'tablas'), hijos: hm });
    const porCat = {};
    otros().forEach(it => (porCat[catDe(it)] = porCat[catDe(it)] || []).push(it));
    Object.keys(porCat).sort((a, b) => ((CATS_INV.indexOf(a) + 1) || 99) - ((CATS_INV.indexOf(b) + 1) || 99) || a.localeCompare(b)).forEach(c => {
      const arr = porCat[c].sort((a, b) => String(a.color).localeCompare(String(b.color)));
      cats.push({ key: 'c:' + c, label: c, det: plural(arr.length, 'elemento', 'elementos'),
        hijos: arr.map(it => ({ key: 'o:' + it.id, label: it.color + (it.marca ? ' · ' + it.marca : ''), det: cantTxt(it, it.cantidad || 0), ids: [it.id] })) });
    });
    cats.push({ key: 'hist', label: 'Historial de entradas y salidas', det: 'de lo que marques', hijos: [] });
    return cats;
  }
  const hojasDe = c => (c.hijos.length ? c.hijos.map(h => h.key) : [c.key]);
  function renderExport() {
    const cats = arbolExport(), todas = cats.flatMap(hojasDe);
    const marcados = todas.filter(k => exSel.has(k)).length;
    $('ex-tree').innerHTML = `<label class="ex-row ex-todo"><input type="checkbox" data-todo> <span><b>Todo</b></span></label>` + cats.map(c => {
      const ks = hojasDe(c), n = ks.filter(k => exSel.has(k)).length, abierta = exAbiertas.has(c.key);
      return `<div class="ex-cat ${abierta ? 'open' : ''}">
        <div class="ex-row ex-cat-row"><input type="checkbox" data-cat="${esc(c.key)}" aria-label="${esc(c.label)}">
          ${c.hijos.length ? `<button type="button" class="ex-tg" data-tg="${esc(c.key)}" aria-expanded="${abierta}"><b>${esc(c.label)}</b> <small>${esc(c.det)}${n && n < ks.length ? ' · ' + n + ' de ' + ks.length : ''}</small><span class="cg-chev">›</span></button>`
            : `<span><b>${esc(c.label)}</b> <small>${esc(c.det)}</small></span>`}</div>
        ${c.hijos.length && abierta ? `<div class="ex-hijos">${c.hijos.map(h => `<label class="ex-row"><input type="checkbox" data-k="${esc(h.key)}" ${exSel.has(h.key) ? 'checked' : ''}> <span>${esc(h.label)} <small>${esc(h.det)}</small></span></label>`).join('')}</div>` : ''}
      </div>`;
    }).join('');
    // estados de las casillas de grupo (marcada, sin marcar o a medias)
    const estado = (el, ks) => { const n = ks.filter(k => exSel.has(k)).length; el.checked = n === ks.length && n > 0; el.indeterminate = n > 0 && n < ks.length; };
    estado($('ex-tree').querySelector('[data-todo]'), todas);
    cats.forEach(c => estado($('ex-tree').querySelector(`[data-cat="${CSS.escape(c.key)}"]`), hojasDe(c)));
    $('ex-go').disabled = !cats.some(c => c.key !== 'hist' && hojasDe(c).some(k => exSel.has(k)));
    $('ex-sub').textContent = marcados === todas.length ? 'Todo marcado. Cada categoría sale en su propia hoja de Excel.' : 'Cada categoría marcada sale en su propia hoja de Excel.';
  }
  function abrirExport() {
    exSel = new Set(arbolExport().flatMap(hojasDe));   // por defecto todo
    exAbiertas = new Set();
    renderExport();
    openSheet('s-export');
  }
  $('ex-tree').addEventListener('click', e => {
    const tg = e.target.closest('[data-tg]');
    if (tg) { e.preventDefault(); exAbiertas.has(tg.dataset.tg) ? exAbiertas.delete(tg.dataset.tg) : exAbiertas.add(tg.dataset.tg); renderExport(); }
  });
  $('ex-tree').addEventListener('change', e => {
    const cb = e.target; if (cb.type !== 'checkbox') return;
    const cats = arbolExport();
    const ks = cb.hasAttribute('data-todo') ? cats.flatMap(hojasDe) : cb.dataset.cat ? hojasDe(cats.find(c => c.key === cb.dataset.cat)) : [cb.dataset.k];
    ks.forEach(k => (cb.checked ? exSel.add(k) : exSel.delete(k)));
    renderExport();
  });
  async function descargarInventario() {
    const cats = arbolExport(), hojas = [], ids = new Set();
    const estado = (it, f, p) => (!it.cantidad ? f : it.cantidad <= POCAS ? p : 'Disponible');
    for (const c of cats.filter(c => c.hijos.length)) {
      const elegidos = c.hijos.filter(h => exSel.has(h.key));
      if (!elegidos.length) continue;
      const lista = elegidos.flatMap(h => h.ids).map(id => ({ id, ...inventario[id] })).filter(it => it.color);
      lista.forEach(it => ids.add(it.id));
      if (c.key === 'Madera') {
        lista.sort((a, b) => String(a.color).localeCompare(String(b.color)) || String(a.marca || '').localeCompare(String(b.marca || ''))
          || (numId(a) - numId(b)) || (b.largo || 0) - (a.largo || 0) || (b.ancho || 0) - (a.ancho || 0) || (a.grosor || 0) - (b.grosor || 0));
        hojas.push({ nombre: 'Madera', anchos: [24, 14, 12, 11, 11, 12, 10, 12], filas: [
          ['Color', 'Marca', 'ID', 'Alto (mm)', 'Ancho (mm)', 'Grosor (mm)', 'Cantidad', 'Estado'],
          ...lista.map(it => [it.color, it.marca || '', idDe(it), it.largo || '', it.ancho || '', it.grosor || '', it.cantidad || 0, estado(it, 'Agotada', 'Pocas')]),
          ['TOTAL', '', '', '', '', '', lista.reduce((t, it) => t + (it.cantidad || 0), 0), ''],
        ] });
      } else {
        hojas.push({ nombre: c.label, anchos: [34, 16, 10, 12, 12], filas: [
          ['Elemento', 'Marca', 'Cantidad', 'Unidad', 'Estado'],
          ...lista.map(it => [it.color, it.marca || '', it.cantidad || 0, unidadDe(it), estado(it, 'Agotado', 'Pocos')]),
        ] });
      }
    }
    if (!hojas.length) { toast('Marca al menos una categoría.'); return; }
    if (exSel.has('hist')) {
      let lista = [];
      try { lista = Object.values((await db.ref('taller/movimientos').get()).val() || {}); } catch (e) { lista = Object.values(movs); }
      const todo = cats.flatMap(hojasDe).every(k => exSel.has(k));
      lista = lista.filter(m => todo || ids.has(m.itemId)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      hojas.push({ nombre: 'Historial', anchos: [12, 10, 12, 44, 10, 10, 26, 18, 30], filas: [
        ['Fecha', 'Hora', 'Tipo', 'Elemento', 'Cantidad', 'Quedan', 'Proyecto', 'Quién', 'Nota'],
        ...lista.map(m => [fechaCSV(m.createdAt), m.createdAt ? hora(m.createdAt) : '', TIPO[m.tipo] || m.tipo || '', m.desc || '',
          m.delta || 0, m.cantidad || 0, m.proyecto ? projName(m.proyecto) : '', m.authorName || '', m.nota || '']),
      ] });
    }
    closeSheets();
    await entregarArchivo(CHXlsx.libro(hojas), 'cachas-taller_inventario_' + hoyISO() + '.xlsx', 'Inventario del taller');
  }
  $('ex-go').addEventListener('click', () => descargarInventario().catch(fail));
  $('i-csv').addEventListener('click', abrirExport);
  $('o-csv').addEventListener('click', abrirExport);
  /* "sacó 2 tablas para Cocina…", "entró 6 pares", "ajustó", … (con la unidad del elemento si todavía existe) */
  function quienHizo(x) {
    const n = Math.abs(x.delta || 0), it = inventario[x.itemId];
    const cant = it ? cantTxt(it, n) : / RH( ·|$)/.test(x.desc || '') ? plural(n, 'tabla', 'tablas') : String(n);
    const para = x.proyecto ? ' para ' + projName(x.proyecto) : '';
    if (x.tipo === 'traslado') return 'pasó ' + (/ RH( ·|$)/.test(x.desc || '') || (it && esMadera(it)) ? plural(n, 'tabla', 'tablas') : String(n)) + ' de ' + (x.origen || '?') + ' → ' + (x.destino || '?');
    return x.tipo === 'salida' ? 'sacó ' + cant + para : x.tipo === 'entrada' ? 'entró ' + cant : x.tipo === 'nuevo' ? 'agregó ' + cant
      : x.tipo === 'borrado' ? 'eliminó la referencia' : x.delta ? 'ajustó la cantidad (' + (x.delta > 0 ? '+' : '−') + n + ')' : 'hizo un ajuste';
  }
  function renderHist() {
    if (!loaded.movs) return;
    const list = Object.values(movs).filter(x => hFilter === 'todos' || (hFilter === 'in' ? x.delta > 0 : x.delta < 0))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const el = $('h-list');
    if (!list.length) { el.innerHTML = '<div class="empty"><b>🕑</b>Aquí aparece cada tabla que entra o sale del taller.</div>'; return; }
    const hoy = new Date(); const ayer = new Date(Date.now() - 864e5);
    const dayKey = ts => new Date(ts).toDateString();
    const dayLabel = ts => dayKey(ts) === hoy.toDateString() ? 'Hoy' : dayKey(ts) === ayer.toDateString() ? 'Ayer'
      : new Date(ts).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short' });
    let prev = '';
    el.innerHTML = list.map(x => {
      const k = dayKey(x.createdAt || Date.now()); const head = k !== prev ? `<div class="day">${esc(dayLabel(x.createdAt || Date.now()))}</div>` : ''; prev = k;
      const cls = x.tipo === 'ajuste' ? 'adj' : x.delta > 0 ? 'in' : 'out';
      const n = (x.delta > 0 ? '+' : x.delta < 0 ? '−' : '') + Math.abs(x.delta || 0);
      return head + `<div class="mv"><span class="mv-n ${cls}">${n}</span><div class="mv-main">
        <div class="mv-who">👤 <b>${esc(x.authorName || 'Alguien')}</b> ${esc(quienHizo(x))}</div>
        <div class="mv-desc">${esc(x.desc || 'Tabla')}</div>
        <div class="mv-meta">${esc(TIPO[x.tipo] || x.tipo)} · ${esc(hora(x.createdAt || Date.now()))} · quedan ${x.cantidad || 0}</div>
        ${x.nota ? `<div class="mv-note">${esc(x.nota)}</div>` : ''}</div></div>`;
    }).join('');
  }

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
      if (!versionCargada) { versionCargada = v; $('app-ver').textContent = CH.MARCA.app + ' · versión ' + v; return; }
      if (v && v !== versionCargada) $('update').hidden = false;
    } catch (e) { /* sin internet: se revisa en la próxima */ }
  }
  $('update-btn').addEventListener('click', () => location.reload());
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(err => console.warn('service worker', err));
  }
  revisarVersion();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') revisarVersion(); });
  setInterval(revisarVersion, 15 * 60 * 1000);
})();
