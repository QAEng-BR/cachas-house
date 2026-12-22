/* Entrar y salir. Al entrar se escuchan los datos del taller; al salir no queda nada de clientes en el equipo. */
import * as Cotizar from '../cotizar/publico.js';
import { estado } from './estado.js';
import { $, auth, db, hay, isJefe, quien, toast } from './nucleo.js';
import { coloresCatalogo } from './catalogo.js';
import { norm, plural } from './formato.js';
import { listen, seguirProyectos, soltarProyectos } from './descargas.js';
import { route } from './navegacion.js';
import { renderProjects } from './proyectos.js';
import { renderDetail } from './detalle.js';
import { cargarVisto } from './comentarios.js';
import { crearProyecto } from './proyecto-editar.js';
import { renderCostos } from './costos.js';
import { renderCostSheet } from './costo-proyecto.js';
import { fillProjSelects } from './gastos.js';
import { renderInv } from './inventario.js';
import { corregirIds } from './inventario-ids.js';
import { renderHist } from './historial.js';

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
    $('login-err').textContent = [
      'auth/wrong-password',
      'auth/user-not-found',
      'auth/invalid-login-credentials',
      'auth/invalid-credential',
      'auth/invalid-email',
    ].includes(err.code)
      ? 'Usuario o PIN incorrecto.'
      : err.code === 'auth/too-many-requests'
        ? 'Demasiados intentos. Espera unos minutos.'
        : err.code === 'auth/user-disabled'
          ? 'Tu acceso está desactivado. Habla con el administrador.'
          : 'No se pudo entrar. Revisa tu conexión.';
  } finally {
    $('login-btn').disabled = false;
  }
});
$('login-google').addEventListener('click', async () => {
  const provider = new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await auth.signInWithPopup(provider);
  } catch (err) {
    if (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')
      auth.signInWithRedirect(provider);
    else if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request')
      $('login-err').textContent = 'No se pudo entrar con Google.';
  }
});
$('btn-logout').addEventListener('click', () => {
  const n = isJefe() ? Cotizar.todas().filter(c => c.pend).length : 0;
  if (
    confirm(
      '¿Salir de ' +
        CH.MARCA.app +
        '?' +
        (n
          ? `\n` +
            `\n${plural(n, 'cotización sigue', 'cotizaciones siguen')} sin subir: ` +
            `${n === 1 ? 'queda guardada' : 'quedan guardadas'} en este equipo hasta que un jefe vuelva a entrar con internet.`
          : ''),
    )
  )
    auth.signOut();
});
/* nombre y logo de lo que ve cada taller; sin nombre vuelve a Cachas House */
const MARCA0 = { ...CH.MARCA };
function ponerMarca(nombre) {
  Object.assign(CH.MARCA, nombre ? { nombre, oficio: '', telefono: '', web: '', lema: '', logo: '', app: nombre } : MARCA0);
  document.querySelectorAll('[data-logo]').forEach(i => {
    i.hidden = !CH.MARCA.logo;
    if (CH.MARCA.logo && i.getAttribute('src') !== CH.MARCA.logo) i.src = CH.MARCA.logo;
    i.alt = CH.MARCA.nombre;
  });
}
/* al salir no quedan en el equipo ni clientes, ni teléfonos, ni precios (lo que falta por subir sí se conserva) */
function olvidarEquipo() {
  try {
    Object.keys(localStorage)
      .filter(k => k.startsWith('ch-perfil-'))
      .forEach(k => localStorage.removeItem(k));
    Object.keys(localStorage)
      .filter(k => /^ch-cotizaciones-v1(:|$)/.test(k))
      .forEach(k => {
        const quedan = Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(k) || '{}') || {}).filter(([, c]) => c && c.pend));
        if (Object.keys(quedan).length) localStorage.setItem(k, JSON.stringify(quedan));
        else localStorage.removeItem(k);
      });
    Object.keys(localStorage)
      .filter(k => /^ch-precios-v1(:|$)/.test(k))
      .forEach(k => {
        const pr = JSON.parse(localStorage.getItem(k) || 'null');
        if (!pr || !pr.pend) localStorage.removeItem(k);
      });
  } catch (e) {
    /* sin almacenamiento */
  }
  estado.projects = {};
  estado.avance = {};
  estado.comentarios = {};
  estado.costos = {};
  estado.privados = {};
  estado.materiales = {};
  estado.inventario = {};
  estado.movs = {};
  estado.marcas = {};
  estado.loaded = {};
  ['p-list', 'p-recs', 'p-metrics', 'c-list', 'c-sum', 'g-list', 'g-sum', 't-cotizar'].forEach(id => {
    if ($(id)) $(id).innerHTML = '';
  });
}
/* cuenta borrada: de un taller aparte no queda nada en el equipo, ni lo que faltaba por subir */
function borrarTallerDelEquipo(id) {
  if (!id) return;
  try {
    Object.keys(localStorage)
      .filter(k => k.endsWith(':' + id))
      .forEach(k => localStorage.removeItem(k));
  } catch (e) {
    /* sin almacenamiento */
  }
}
/* saca a quien ya no tiene permiso y le dice por qué */
async function echar(motivo, borrar) {
  const id = CH.taller;
  await auth.signOut();
  if (borrar) borrarTallerDelEquipo(id);
  $('login-err').textContent = motivo;
}
const DESACTIVADA = 'Tu acceso está desactivado. Habla con el administrador.';
const TALLER_CERRADO = 'Tu taller está desactivado. Habla con el administrador.';
const BORRADA = 'Tu cuenta fue borrada.';
/* con la app abierta: si el admin desactiva o borra la cuenta (o el taller), sale al instante */
function vigilarAcceso(uid) {
  const taller = CH.taller;
  listen(db.ref('users/' + uid), v => {
    if (!v) echar(BORRADA, true);
    else if (v.active !== true) echar(DESACTIVADA);
    else if ((v.taller || '') !== taller) location.reload();
  });
  if (taller)
    listen(db.ref('info/activo'), v => {
      if (v === false) echar(TALLER_CERRADO);
    });
}
auth.onAuthStateChanged(async user => {
  estado.offs.forEach(f => f());
  estado.offs = [];
  soltarProyectos();
  estado.me = null;
  CH.entrarTaller('');
  ponerMarca(null);
  if (!user) {
    olvidarEquipo();
    $('v-app').classList.add('hidden');
    $('v-login').classList.remove('hidden');
    return;
  }
  if (CH.isAdminUser(user)) {
    estado.me = { uid: user.uid, name: user.displayName || 'Admin', username: '', role: 'admin' };
  } else {
    /* el perfil se guarda en el equipo: sin internet se entra con el último perfil leído (la sesión de Firebase sigue abierta) */
    const PERFIL = 'ch-perfil-' + user.uid;
    let sinRed = false;
    try {
      let p,
        antes = null;
      try {
        antes = JSON.parse(localStorage.getItem(PERFIL) || 'null');
      } catch (x) {
        /* copia dañada */
      }
      try {
        p = (
          await Promise.race([db.ref('users/' + user.uid).get(), new Promise((_, no) => setTimeout(() => no(new Error('sin-red')), 8000))])
        ).val();
        try {
          localStorage.setItem(PERFIL, JSON.stringify(p));
        } catch (x) {
          /* sin espacio */
        }
      } catch (e) {
        if (/permission/i.test(String(e.code || e.message))) throw e;
        sinRed = true;
        try {
          p = JSON.parse(localStorage.getItem(PERFIL) || 'null');
        } catch (x) {
          p = null;
        }
      }
      if (!p && antes) {
        CH.entrarTaller(antes.taller);
        await echar(BORRADA, true);
        return;
      }
      if (p && p.active === false) {
        await echar(DESACTIVADA);
        return;
      }
      if (!p || p.active !== true || (p.role !== 'constructor' && p.role !== 'supervisor')) throw new Error('sin-perfil');
      CH.entrarTaller(p.taller);
      if (p.taller && !CH.taller) throw new Error('sin-perfil');
      if (CH.taller) {
        // otro taller: su nombre en lugar del de Cachas House
        const K = 'ch-perfil-taller:' + CH.taller;
        let info = null;
        try {
          info = sinRed ? null : (await db.ref('info').get()).val();
          if (info) localStorage.setItem(K, JSON.stringify(info));
        } catch (e) {
          console.warn('info del taller', e.code || e.message);
        }
        if (!info)
          try {
            info = JSON.parse(localStorage.getItem(K) || 'null');
          } catch (e) {
            info = null;
          }
        if (info && info.activo === false) {
          await echar(TALLER_CERRADO);
          return;
        }
        ponerMarca((info && info.nombre) || 'Mi taller');
      }
      estado.me = { uid: user.uid, name: p.name || p.username, username: p.username || '', role: p.role };
    } catch (e) {
      await auth.signOut();
      $('login-err').textContent = sinRed
        ? 'Sin internet. Entra una vez con internet en este equipo.'
        : 'Tu cuenta no tiene acceso al taller. Habla con el administrador.';
      return;
    }
  }
  document.querySelectorAll('.mgr').forEach(el => el.classList.toggle('hidden', !isJefe()));
  $('p-add').classList.toggle('hidden', !isJefe());
  const partes = ['proyectos', 'inventario', 'costos', 'cotizar'].filter(hay);
  document.querySelectorAll('.tabbar [data-tab]').forEach(b => b.classList.toggle('hidden', !partes.includes(b.dataset.tab)));
  document.querySelector('.tabbar').style.gridTemplateColumns = `repeat(${partes.length || 1}, 1fr)`;
  document.querySelector('.tabbar').classList.toggle('four', partes.length === 4);
  document.querySelector('.tabbar').classList.toggle('hidden', partes.length < 2);
  $('c-nuevo').classList.toggle('hidden', hay('proyectos'));
  $('c-precios').classList.toggle('hidden', !hay('cotizar'));
  $('m-proj-f').hidden = !hay('proyectos');
  $('v-login').classList.add('hidden');
  $('v-app').classList.remove('hidden');
  if (estado.me.role !== 'admin') vigilarAcceso(user.uid);
  cargarVisto();
  estado.avisadoHasta = Date.now();
  listen(db.ref('cachas-projects'), v => {
    estado.projects = v || {};
    estado.loaded.projects = true;
    seguirProyectos();
    renderProjects();
    if (estado.current) renderDetail();
    fillProjSelects();
    renderCostos();
  });
  listen(db.ref('taller/avance'), v => {
    estado.avance = v || {};
    estado.loaded.avance = true;
    seguirProyectos();
    renderProjects();
    if (estado.current) renderDetail();
    fillProjSelects();
    renderCostos();
  });
  listen(db.ref('taller/inventario'), v => {
    estado.inventario = v || {};
    estado.loaded.inventario = true;
    renderInv();
    corregirIds().catch(err => console.warn('ids', err));
  });
  listen(db.ref('taller/movimientos').orderByChild('createdAt').limitToLast(300), v => {
    estado.movs = v || {};
    estado.loaded.movs = true;
    renderHist();
  });
  /* aviso de conexión: sin señal se puede seguir registrando y se envía al volver */
  const con = db.ref('.info/connected');
  let conTimer;
  const hc = con.on('value', s => {
    clearTimeout(conTimer);
    if (s.val()) $('offline').hidden = true;
    else
      conTimer = setTimeout(() => {
        $('offline').hidden = false;
      }, 2500);
  });
  estado.offs.push(() => con.off('value', hc));
  listen(db.ref('config'), v => {
    estado.config = v || {};
  });
  if (isJefe())
    listen(db.ref('cachas-private'), v => {
      estado.privados = v || {};
      if (estado.current) renderDetail();
    });
  if (isJefe())
    listen(db.ref('taller-costos'), v => {
      estado.costos = v || {};
      estado.loaded.costos = true;
      renderCostos();
      if (estado.costCode) renderCostSheet();
    });
  if (hay('cotizar'))
    Cotizar.iniciar({
      db,
      toast,
      norm,
      quien,
      alSalir: f => estado.offs.push(f),
      colores: coloresCatalogo,
      retitular: () => {
        if (!$('t-cotizar').classList.contains('hidden')) $('top-title').textContent = Cotizar.titulo();
      },
      alCambiar: renderProjects,
      crearProyecto,
      hay,
    });
  route();
});
