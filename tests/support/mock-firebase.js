/* Firebase simulado (API compat 9.x) SOLO para las pruebas automáticas.
   · Datos iniciales: window.__CH_SEED__ (se copia; nunca se toca la base real).
   · Cuentas del equipo: seed.__auth = { usuario: { uid, pin } }  (correo usuario@constructores.cachashouse.com).
   · Admin con Google: window.__CH_GOOGLE__ = { uid, email, emailVerified, displayName }.
   · Las pruebas leen y escriben la base con window.__mockDB.get(ruta) / .set(ruta, valor) / .push(ruta, valor)
     y simulan la señal con window.__mockDB.conectado(false | true); con .sinRed(true) las lecturas con get() fallan como sin internet.
   · Aplica las reglas reales de firebase/database.rules.json (support/reglas.js): lo que Firebase rechazaría,
     aquí también falla con PERMISSION_DENIED. Así las pruebas detectan si la app necesita cambiar las reglas.
     window.__mockDB.* escribe directo (sin reglas), para preparar escenarios. */
(function () {
  const TS = { '.sv': 'timestamp' };
  const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const seed = clone(window.__CH_SEED__ || {}) || {};
  const cuentas = seed.__auth || {}; delete seed.__auth;
  let data = seed;
  const listeners = [];
  const parts = p => String(p || '').split('/').filter(Boolean);
  let conectado = true, sinRed = false;
  const getAt = p => (p === '.info/connected' ? conectado : parts(p).reduce((o, k) => (o == null ? undefined : o[k]), data));
  const resolve = v => {
    if (v && typeof v === 'object') {
      if (v['.sv'] === 'timestamp') return Date.now();
      const o = Array.isArray(v) ? [] : {};
      for (const k in v) { const r = resolve(v[k]); if (r !== null && r !== undefined) o[k] = r; }
      return o;
    }
    return v;
  };
  function limpiar(o) {           // borra objetos que quedaron vacíos, como hace Firebase
    if (!o || typeof o !== 'object') return o;
    for (const k of Object.keys(o)) { limpiar(o[k]); if (o[k] && typeof o[k] === 'object' && !Object.keys(o[k]).length) delete o[k]; }
    return o;
  }
  function aplicar(base, p, v) {   // pone v en la ruta p dentro de base (lo modifica)
    const ks = parts(p); v = resolve(v);
    if (!ks.length) return v || {};
    let o = base;
    for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    if (v === null || v === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v;
    return limpiar(base);
  }
  function setAt(p, v) { data = aplicar(data, p, v); }
  /* escritura con reglas: cambios = { ruta: valor } (varias rutas = update atómico) */
  const RULES = window.__CH_RULES__ && window.__CH_RULES__.rules, R = window.__CH_REGLAS__;
  const denegado = (donde) => { const e = new Error('PERMISSION_DENIED: Permission denied (' + donde + ')'); e.code = 'PERMISSION_DENIED'; return e; };
  const authDe = getAuth => { const u = getAuth && getAuth(); return u ? { uid: u.uid, token: { email: u.email || null, email_verified: !!u.emailVerified } } : null; };
  window.__mockDB_rechazos = [];
  /* base compartida (support/compartida.mjs): la escritura se ve aquí de una vez y la decide el servidor; si la rechaza, se devuelve */
  const COMP = !!window.__CH_COMPARTIDA__;
  const relacion = (a, b) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/') || !a || !b;
  const avisarA = rutas => setTimeout(() => listeners.slice().forEach(l => { if (rutas.some(p => relacion(parts(p).join('/'), parts(l.path).join('/')))) l.cb(snap(l.path, l.q)); }), 0);
  const listo = COMP ? window.__base({ tipo: 'todo' }).then(d => { data = d || {}; }) : null;
  async function remota(cambios, getAuth) {
    const antes = Object.fromEntries(Object.keys(cambios).map(p => [p, clone(getAt(p))]));
    for (const p in cambios) setAt(p, clone(cambios[p])); avisarA(Object.keys(cambios));
    const r = await window.__base({ tipo: 'escribir', cambios: clone(cambios), auth: authDe(getAuth) });
    if (r.mal) { for (const p in antes) setAt(p, antes[p]); avisarA(Object.keys(antes)); window.__mockDB_rechazos.push(r.mal); console.warn('[reglas] rechazado:', r.mal); throw denegado(r.mal); }
  }
  async function transaccion(path, fn, getAuth) {
    let cur = clone(getAt(path));
    for (let i = 0; i < 25; i++) {   // Firebase también se rinde a los 25 intentos
      const nv = fn(clone(cur)); if (nv === undefined) return { committed: false, snapshot: snap(path) };
      const r = await window.__base({ tipo: 'cas', path, antes: cur, cambios: { [path]: clone(nv) }, auth: authDe(getAuth) });
      if (r.choca) { cur = r.cur; continue; }
      if (r.mal) { window.__mockDB_rechazos.push(r.mal); console.warn('[reglas] rechazado:', r.mal); throw denegado(r.mal); }
      const v = resolve(clone(nv)); return { committed: true, snapshot: { val: () => clone(v), exists: () => v !== null, key: parts(path).pop() } };
    }
    throw new Error('maxretry');
  }
  function escribir(cambios, getAuth) {
    if (COMP) return remota(cambios, getAuth);
    let nuevo = clone(data) || {};
    for (const p in cambios) nuevo = aplicar(nuevo, p, cambios[p]);
    if (RULES && R) {
      const auth = authDe(getAuth);
      for (const p in cambios) {
        const r = R.puedeEscribir(RULES, auth, data, nuevo, p);
        if (r !== true) { window.__mockDB_rechazos.push(r); console.warn('[reglas] rechazado:', r); throw denegado(r); }
      }
    }
    data = nuevo; fire();
  }
  function puedeLeer(path, getAuth) { return !(RULES && R) || path === '.info/connected' || R.puedeLeer(RULES, authDe(getAuth), data, path); }
  function snap(path, q) {
    let v = clone(getAt(path));
    if (q && v && typeof v === 'object') {
      let e = Object.entries(v);
      if (q.child) e.sort((a, b) => ((a[1] || {})[q.child] || 0) - ((b[1] || {})[q.child] || 0));
      if (q.equalTo !== undefined) e = e.filter(([, x]) => (x || {})[q.child] === q.equalTo);
      if (q.limit) e = e.slice(-q.limit);
      v = Object.fromEntries(e);
    }
    return { val: () => v, exists: () => v !== null && v !== undefined, key: parts(path).pop() || null };
  }
  const fire = () => setTimeout(() => listeners.slice().forEach(l => l.cb(snap(l.path, l.q))), 0);
  let pushN = 0;
  const SUF = COMP ? Math.random().toString(36).slice(2, 7) : '';
  const pushKey = () => '-T' + Date.now().toString(36) + String(pushN++).padStart(4, '0') + SUF;
  const unir = (a, b) => (a ? a + '/' : '') + b;
  function ref(path = '', q, getAuth) {
    const leerONo = () => { if (!puedeLeer(path, getAuth)) throw denegado('read ' + path); };
    const r = {
      key: parts(path).pop() || null,
      toString: () => 'mock://' + path,
      child: c => ref(unir(path, c), undefined, getAuth),
      orderByChild: child => ref(path, { ...(q || {}), child }, getAuth),
      equalTo: val => ref(path, { ...(q || {}), equalTo: val }, getAuth),
      limitToLast: limit => ref(path, { ...(q || {}), limit }, getAuth),
      on(ev, cb, errCb) {
        if (listo && !r.lista) { r.lista = true; listo.then(() => r.on(ev, cb, errCb)); return cb; }
        if (!puedeLeer(path, getAuth)) { setTimeout(() => errCb && errCb(denegado('read ' + path)), 20); return cb; }
        const l = { path, q, cb }; listeners.push(l); setTimeout(() => cb(snap(path, q)), 20); return cb;
      },
      off(ev, cb) { const i = listeners.findIndex(l => l.cb === cb); if (i >= 0) listeners.splice(i, 1); },
      once: async () => { await listo; leerONo(); return snap(path, q); },
      get: async () => { if (sinRed) throw new Error('Error: Client is offline.'); await listo; leerONo(); return snap(path, q); },
      set: async v => { await escribir({ [path]: v }, getAuth); },
      update: async o => { const c = {}; for (const k in o) c[unir(path, k)] = o[k]; await escribir(c, getAuth); },
      remove: async () => { await escribir({ [path]: null }, getAuth); },
      push(v) {
        const c = ref(unir(path, pushKey()), undefined, getAuth);
        if (v !== undefined) { const p = c.set(v); c.then = p.then.bind(p); c.catch = p.catch.bind(p); }
        return c;
      },
      async transaction(fn) {
        if (COMP) return transaccion(path, fn, getAuth);
        const nv = fn(clone(getAt(path)));
        if (nv === undefined) return { committed: false, snapshot: snap(path) };
        escribir({ [path]: nv }, getAuth);
        return { committed: true, snapshot: snap(path) };
      },
    };
    return r;
  }
  const dominio = '@constructores.cachashouse.com';
  function crearAuth() {
    let user = null; const cbs = [];
    const setUser = u => { user = u; cbs.slice().forEach(cb => cb(u)); };
    const usuario = (email, uid) => ({
      uid, email, emailVerified: false,
      updatePassword: async pin => { const k = email.replace(dominio, ''); if (cuentas[k]) cuentas[k].pin = pin; },
      delete: async () => { const k = email.replace(dominio, ''); delete cuentas[k]; },
    });
    const err = code => { const e = new Error(code); e.code = code; return e; };
    return {
      get currentUser() { return user; },
      onAuthStateChanged(cb) { cbs.push(cb); setTimeout(() => cb(user), 5); return () => {}; },
      async signInWithEmailAndPassword(email, pin) {
        const c = cuentas[String(email).replace(dominio, '')];
        if (!c) throw err('auth/invalid-credential');
        if (c.pin !== pin) throw err('auth/invalid-credential');
        const u = usuario(email, c.uid); setUser(u); return { user: u };
      },
      async createUserWithEmailAndPassword(email, pin) {
        const k = String(email).replace(dominio, '');
        if (cuentas[k]) throw err('auth/email-already-in-use');
        cuentas[k] = { uid: 'u-' + k, pin }; const u = usuario(email, cuentas[k].uid); setUser(u); return { user: u };
      },
      async signInWithPopup() {
        const g = window.__CH_GOOGLE__; if (!g) throw err('auth/popup-closed-by-user');
        const u = { ...g }; setUser(u); return { user: u };
      },
      async signInWithRedirect() { return this.signInWithPopup(); },
      async getRedirectResult() { return { user: null }; },
      async setPersistence() {},
      async signOut() { setUser(null); },
    };
  }
  const apps = [];
  function initializeApp(cfg, name = '[DEFAULT]') {
    const ex = apps.find(a => a.name === name); if (ex) return ex;
    const a = { name, options: cfg, _auth: crearAuth(), auth() { return this._auth; } };
    a.database = () => ({ ref: p => ref(p || '', undefined, () => a._auth.currentUser) });
    apps.push(a); return a;
  }
  const defApp = () => apps.find(a => a.name === '[DEFAULT]') || initializeApp({});
  function GoogleAuthProvider() { this.setCustomParameters = () => {}; this.addScope = () => {}; }
  window.firebase = {
    apps,
    initializeApp,
    app: (n = '[DEFAULT]') => apps.find(a => a.name === n),
    database: Object.assign(app => (app || defApp()).database(), { ServerValue: { TIMESTAMP: TS } }),
    auth: Object.assign(app => (app || defApp()).auth(), { GoogleAuthProvider, Auth: { Persistence: { NONE: 'none', LOCAL: 'local', SESSION: 'session' } } }),
  };
  window.__mockDB = {
    remoto: c => { for (const p in c) setAt(p, c[p]); avisarA(Object.keys(c)); },   // llegó un cambio de otra persona (o el propio, ya confirmado)
    get: p => clone(getAt(p)),
    set: (p, v) => { setAt(p, v); fire(); },
    push: (p, v) => { const k = pushKey(); setAt(p + '/' + k, v); fire(); return k; },
    cuentas: () => clone(cuentas),
    rechazos: () => window.__mockDB_rechazos.slice(),   // escrituras que las reglas habrían rechazado
    conectado: v => { conectado = !!v; fire(); },   // simula perder / recuperar la señal
    sinRed: v => { sinRed = !!v; },                  // get() falla como sin internet
  };
})();
