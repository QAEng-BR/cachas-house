/* Motor de reglas de Firebase Realtime Database para el simulador de pruebas.
   Evalúa las reglas reales (firebase/database.rules.json) igual que Firebase, en lo que usa este proyecto:
   · .read / .write: se concede si alguna regla en la ruta o en un nivel superior da true (no se miran reglas más profundas).
   · .validate: se evalúa en la ruta escrita, en sus niveles superiores y en todos los hijos del valor nuevo (no en borrados).
   · comodines $variable, root / data / newData con child(), val(), exists(), hasChild(ren), isString/Number/Boolean, parent().
   Si una escritura no pasa, se rechaza con PERMISSION_DENIED como en Firebase. */
(function () {
  const parts = p => String(p || '').split('/').filter(Boolean);
  const getIn = (obj, ks) => ks.reduce((o, k) => (o == null || typeof o !== 'object' ? undefined : o[k]), obj);
  function Snap(store, ks) {
    const v = getIn(store, ks);
    return {
      val: () => (v === undefined ? null : v),
      exists: () => v !== undefined && v !== null,
      child: p => Snap(store, ks.concat(parts(p))),
      parent: () => Snap(store, ks.slice(0, -1)),
      hasChild: k => Snap(store, ks.concat(parts(k))).exists(),
      hasChildren: arr => v != null && typeof v === 'object' && (arr ? arr.every(k => v[k] !== undefined && v[k] !== null) : Object.keys(v).length > 0),
      isString: () => typeof v === 'string',
      isNumber: () => typeof v === 'number',
      isBoolean: () => typeof v === 'boolean',
      getPriority: () => null,
    };
  }
  const cache = {};
  if (!String.prototype.matches) Object.defineProperty(String.prototype, 'matches', { value(re) { return re.test(String(this)); } });   // texto.matches(/…/) de las reglas
  function evalRule(expr, ctx) {
    if (typeof expr === 'boolean') return expr;
    const names = Object.keys(ctx.vars);
    const key = names.join(',') + '|' + expr;
    const fn = cache[key] || (cache[key] = new Function('auth', 'root', 'data', 'newData', 'now', ...names, 'return (' + expr + ');'));
    try { return fn(ctx.auth, ctx.root, ctx.data, ctx.newData, Date.now(), ...names.map(n => ctx.vars[n])) === true; }
    catch (e) { return false; }   // en Firebase un error al evaluar = regla falsa
  }
  /* nodo de reglas para un hijo: nombre exacto o comodín $x */
  function hijo(node, k, vars) {
    if (!node || typeof node !== 'object') return null;
    if (Object.prototype.hasOwnProperty.call(node, k) && !k.startsWith('.')) return node[k];
    const w = Object.keys(node).find(x => x.startsWith('$'));
    if (w) { vars[w] = k; return node[w]; }
    return null;
  }
  /* niveles de reglas desde la raíz hasta la ruta: [{ node, ks, vars }] */
  function niveles(rules, ks) {
    const out = []; let node = rules, vars = {};
    out.push({ node, ks: [], vars: { ...vars } });
    for (let i = 0; i < ks.length; i++) {
      node = hijo(node, ks[i], vars);
      if (node == null) break;
      out.push({ node, ks: ks.slice(0, i + 1), vars: { ...vars } });
    }
    return out;
  }
  function puedeLeer(rules, auth, oldData, path) {
    const ks = parts(path), root = Snap(oldData, []);
    return niveles(rules, ks).some(l => l.node['.read'] !== undefined && evalRule(l.node['.read'], { auth, root, data: Snap(oldData, l.ks), newData: Snap(oldData, l.ks), vars: l.vars }));
  }
  function validar(node, ks, vars, ctx) {
    const nd = Snap(ctx.newData, ks);
    if (!nd.exists()) return true;
    if (node['.validate'] !== undefined && !evalRule(node['.validate'], { ...ctx.base, data: Snap(ctx.oldData, ks), newData: nd, vars })) return 'validate ' + ks.join('/');
    const v = nd.val();
    if (v && typeof v === 'object') for (const k of Object.keys(v)) {
      const vv = { ...vars }, n = hijo(node, k, vv);
      if (n == null) continue;
      const r = validar(n, ks.concat(k), vv, ctx); if (r !== true) return r;
    }
    return true;
  }
  /* revisa una escritura en `path` dado el estado anterior y el nuevo (ya con todos los cambios aplicados) */
  function puedeEscribir(rules, auth, oldData, newData, path) {
    const ks = parts(path), root = Snap(oldData, []);
    const lv = niveles(rules, ks);
    const ok = lv.some(l => l.node['.write'] !== undefined && evalRule(l.node['.write'], { auth, root, data: Snap(oldData, l.ks), newData: Snap(newData, l.ks), vars: l.vars }));
    if (!ok) return 'write ' + path;
    const ctx = { base: { auth, root }, oldData, newData };
    // niveles superiores (sin bajar a sus otros hijos) y luego el valor escrito completo
    for (const l of lv.filter(x => x.ks.length < ks.length)) {
      const nd = Snap(newData, l.ks);
      if (nd.exists() && l.node['.validate'] !== undefined && !evalRule(l.node['.validate'], { auth, root, data: Snap(oldData, l.ks), newData: nd, vars: l.vars })) return 'validate ' + l.ks.join('/');
    }
    const ult = lv[lv.length - 1];
    if (ult.ks.length === ks.length) return validar(ult.node, ks, ult.vars, ctx);
    return true;   // sin reglas para esa ruta: no hay validación
  }
  window.__CH_REGLAS__ = { puedeLeer, puedeEscribir };
})();
