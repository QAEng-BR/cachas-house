/* ─── Cachas Taller · configuración de Firebase ─────────────────────
   Copia de js/cachas-firebase.js del sitio, para que la carpeta /taller sea
   independiente. Si cambias la configuración o los admins, cambia los dos archivos.
   Cargar DESPUÉS de los SDK compat 9.22.0 (app + database [+ auth]).
   La apiKey es pública por diseño: la seguridad está en las reglas
   (firebase/database.rules.json). */
(function () {
  const firebaseConfig = {
    apiKey: 'AIzaSyAm6GOYzAZoA200g1mVpdZWnyEE855cFHo',
    authDomain: 'cachashouse-322a2.firebaseapp.com',
    databaseURL: 'https://cachashouse-322a2-default-rtdb.firebaseio.com',
    projectId: 'cachashouse-322a2',
    storageBucket: 'cachashouse-322a2.firebasestorage.app',
    messagingSenderId: '1074127981450',
    appId: '1:1074127981450:web:e6d4f28771f6affff65673',
  };
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

  /* Admins con todos los permisos. Si cambias esta lista, cambia también
     la función isAdmin de firebase/database.rules.json. */
  const ADMIN_EMAILS = ['cachashouse@gmail.com', 'brahianrinconsanchez01@gmail.com'];

  /* Taller de quien entró. Cachas House es '' y usa los nodos de siempre; los demás viven en talleres/{id}/… (firebase/talleres.mjs) */
  let taller = '';
  window.CH = {
    get taller() {
      return taller;
    },
    entrarTaller(id) {
      taller = /^[a-z0-9-]{3,30}$/.test(id || '') ? id : '';
    },
    /* base de datos vista desde el taller: las rutas se escriben igual para todos. "users" y ".info" son comunes */
    baseDe: db => ({
      ref: ruta =>
        !ruta
          ? taller
            ? db.ref('talleres/' + taller)
            : db.ref()
          : /^(\.info|users)(\/|$)/.test(ruta)
            ? db.ref(ruta)
            : db.ref((taller ? 'talleres/' + taller + '/' : '') + ruta),
    }),
    /* lo guardado en el equipo también va por taller: dos talleres en el mismo iPad no se mezclan */
    enEquipo: clave => (taller ? clave + ':' + taller : clave),
    firebaseConfig,
    /* Partes de la app. Cada una sirve sola: con false desaparece su pestaña y las demás siguen funcionando.
         proyectos  → etapas, módulos, tiempos, comentarios y materiales por recibir
         inventario → sobrantes de melamina y otros elementos
         costos     → valor, abonos y gastos por proyecto
         cotizar    → cotizador: medidas, 3D, presupuesto, despiece y link del cliente */
    MODULOS: { proyectos: true, inventario: true, costos: true, cotizar: true },
    /* Datos de la empresa que salen en mensajes, PDF y link del cliente (dirección, correo y observaciones se cambian en la app: Costos → Lista de precios). */
    MARCA: {
      nombre: 'Cachas House',
      oficio: 'Carpintería arquitectónica',
      telefono: '+57 301 2476888',
      web: 'www.cachashouse.com',
      lema: 'it´s not a place, it´s a life.',
      logo: '../images/logo/logo-light.png',
      app: 'Cachas Taller',
    },
    TEAM_EMAIL_DOMAIN: 'constructores.cachashouse.com', // usuario → usuario@constructores.cachashouse.com
    db: firebase.database(),
    auth: typeof firebase.auth === 'function' ? firebase.auth() : null,
    SITE_URL: 'https://cachashouse.com',
    ADMIN_EMAILS,
    STAGES: [
      'Material en corte',
      'Material en el taller',
      'Ensamble en taller',
      'Control de calidad',
      'Alistamiento para instalación',
      'Instalación en sitio',
      'Entrega final',
    ],
    isAdminUser(user) {
      return !!user && user.emailVerified === true && ADMIN_EMAILS.includes(String(user.email || '').toLowerCase());
    },
    /* código del proyecto que recibe el cliente (seguimiento.html). Con él se lee el estado sin iniciar sesión, así que no debe poderse adivinar:
       3 letras y 5 caracteres al azar (unas 390.000 millones de combinaciones). Los códigos viejos, ABC-123, siguen sirviendo. */
    codigoNuevo(usados) {
      const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ',
        M = L + '23456789',
        al = (t, n) => [...crypto.getRandomValues(new Uint32Array(n))].map(x => t[x % t.length]).join('');
      let c;
      do {
        c = al(L, 3) + '-' + al(M, 5);
      } while (usados && usados[c]);
      return c;
    },
    esc(s) {
      return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;');
    },
  };
})();
