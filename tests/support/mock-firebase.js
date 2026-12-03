/* Firebase simulado (API compat 9.x) SOLO para las pruebas automáticas.
   · Datos iniciales: window.__CH_SEED__ (se copia; nunca se toca la base real).
   · Cuentas del equipo: seed.__auth = { usuario: { uid, pin } }  (correo usuario@constructores.cachashouse.com).
   · Admin con Google: window.__CH_GOOGLE__ = { uid, email, emailVerified, displayName }.
   · Las pruebas leen y escriben la base con window.__mockDB.get(ruta) / .set(ruta, valor) / .push(ruta, valor)
     y simulan la señal con window.__mockDB.conectado(false | true).
   No aplica las reglas de seguridad: esas se revisan aparte. */
(function () {
  const TS = { '.sv': 'timestamp' };
  const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const seed = clone(window.__CH_SEED__ || {}) || {};
  const cuentas = seed.__auth || {}; delete seed.__auth;
  let data = seed;
  const listeners = [];
  const parts = p => String(p || '').split('/').filter(Boolean);
  let conectado = true;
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
  function setAt(p, v) {
    const ks = parts(p); v = resolve(v);
    if (!ks.length) { data = v || {}; return; }
    let o = data;
    for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    if (v === null || v === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v;
    limpiar(data);
  }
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
  const pushKey = () => '-T' + Date.now().toString(36) + String(pushN++).padStart(4, '0');
  function ref(path = '', q) {
    const r = {
      key: parts(path).pop() || null,
      toString: () => 'mock://' + path,
      child: c => ref(path + '/' + c),
      orderByChild: child => ref(path, { ...(q || {}), child }),
      equalTo: val => ref(path, { ...(q || {}), equalTo: val }),
      limitToLast: limit => ref(path, { ...(q || {}), limit }),
      on(ev, cb) { const l = { path, q, cb }; listeners.push(l); setTimeout(() => cb(snap(path, q)), 20); return cb; },
      off(ev, cb) { const i = listeners.findIndex(l => l.cb === cb); if (i >= 0) listeners.splice(i, 1); },
      once: async () => snap(path, q),
      get: async () => snap(path, q),
      set: async v => { setAt(path, v); fire(); },
      update: async o => { for (const k in o) setAt(path + '/' + k, o[k]); fire(); },
      remove: async () => { setAt(path, null); fire(); },
      push(v) {
        const c = ref(path + '/' + pushKey());
        if (v !== undefined) { const p = c.set(v); c.then = p.then.bind(p); c.catch = p.catch.bind(p); }
        return c;
      },
      async transaction(fn) {
        const nv = fn(clone(getAt(path)));
        if (nv === undefined) return { committed: false, snapshot: snap(path) };
        setAt(path, nv); fire();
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
    const a = { name, options: cfg, _auth: crearAuth(), database: () => ({ ref }), auth() { return this._auth; } };
    apps.push(a); return a;
  }
  const defApp = () => apps.find(a => a.name === '[DEFAULT]') || initializeApp({});
  function GoogleAuthProvider() { this.setCustomParameters = () => {}; this.addScope = () => {}; }
  window.firebase = {
    apps,
    initializeApp,
    app: (n = '[DEFAULT]') => apps.find(a => a.name === n),
    database: Object.assign(app => ({ ref }), { ServerValue: { TIMESTAMP: TS } }),
    auth: Object.assign(app => (app || defApp()).auth(), { GoogleAuthProvider, Auth: { Persistence: { NONE: 'none', LOCAL: 'local', SESSION: 'session' } } }),
  };
  window.__mockDB = {
    get: p => clone(getAt(p)),
    set: (p, v) => { setAt(p, v); fire(); },
    push: (p, v) => { const k = pushKey(); setAt(p + '/' + k, v); fire(); return k; },
    cuentas: () => clone(cuentas),
    conectado: v => { conectado = !!v; fire(); },   // simula perder / recuperar la señal
  };
})();
