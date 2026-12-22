/* Visor 3D para el cliente. La dirección es /ver/#clave: con la clave se lee el diseño (solo medidas y colores, sin precios) y el celular lo dibuja.
   Los datos se crean en taller/compartir.js. Los textos siempre entran con textContent. */
(function () {
  const $ = id => document.getElementById(id),
    msg = t => {
      const p = document.createElement('p');
      p.id = 'msg';
      p.setAttribute('role', 'status');
      p.textContent = t;
      $('lienzo').replaceChildren(p);
      $('barra').hidden = true;
    };
  const DB = document.querySelector('meta[name=ch-datos]').content; // la misma base de taller/config.js
  let datos = null,
    ctl = null,
    turno = 0;
  async function leer(clave) {
    const m = /^(?:([a-z0-9-]{3,30})~)?([A-Za-z0-9]{20,40})$/.exec(clave);
    if (!m) return null; // taller~clave (Cachas House va sin taller)
    const r = await fetch(`${DB}/${m[1] ? 'talleres/' + m[1] + '/' : ''}taller-ver/${m[2]}.json`, {
      cache: 'no-store',
      credentials: 'omit',
    });
    if (r.status === 401 || r.status === 403 || r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const v = await r.json(),
      d = v && JSON.parse(v.datos);
    return d && Array.isArray(d.espacios) && d.espacios.length ? d : null;
  }
  const marca = (k, si) => document.querySelector(`[data-v="${k}"]`).setAttribute('aria-pressed', String(si));
  const pintar = () => {
    if (!ctl) return;
    const e = ctl.estado(),
      a = ctl.algunoAbierto(),
      b = document.querySelector('[data-v=abrir]');
    marca('abrir', a);
    b.textContent = a ? 'Cerrar puertas' : 'Abrir puertas';
    b.hidden = !ctl.puertas;
    marca('luces', e.luces);
    document.querySelector('[data-v=luces]').hidden = !ctl.luz;
    marca('noche', e.noche);
    marca('medidas', e.medidas);
  };
  async function mostrar(i) {
    const yo = ++turno;
    if (ctl) {
      ctl.cerrar();
      ctl = null;
    }
    [...$('espacios').children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    msg('Armando tu diseño…');
    try {
      const c = await CHTres.montar($('lienzo'), datos.espacios[i].e, { alTocar: () => pintar() });
      if (yo !== turno) {
        c.cerrar();
        return;
      }
      ctl = c;
      window.__ver = c;
      $('barra').hidden = false;
      pintar();
    } catch (e) {
      console.warn('3D', e.message);
      if (yo === turno) msg('Este equipo no puede mostrar el 3D. Prueba abrir el link en otro celular o en un computador.');
    }
  }
  $('barra').addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b || !ctl) return;
    const e = ctl.estado(),
      k = b.dataset.v;
    if (k === 'abrir') ctl.abrir(!ctl.algunoAbierto());
    else ctl[k](!e[k]);
    pintar();
  });
  async function iniciar() {
    turno++;
    if (ctl) {
      ctl.cerrar();
      ctl = null;
    }
    $('espacios').hidden = true;
    $('wa').hidden = true;
    msg('Armando tu diseño…');
    try {
      datos = await leer(location.hash.slice(1));
    } catch (e) {
      console.warn('ver', e.message);
      msg('No se pudo cargar. Revisa tu conexión y vuelve a abrir el link.');
      return;
    }
    if (!datos) {
      $('hola').textContent = 'Tu diseño en 3D';
      msg('Este link ya no está disponible. Escríbenos y te enviamos uno nuevo.');
      return;
    }
    $('hola').textContent = datos.hola ? `${datos.hola}, así quedaría tu espacio` : 'Así quedaría tu espacio';
    const marca = String(datos.marca || 'Cachas House').slice(0, 60),
      propia = marca === 'Cachas House';
    $('logo').hidden = !propia;
    document.title = 'Tu diseño en 3D · ' + marca;
    if (/^\d{10,15}$/.test(datos.wa || '')) {
      $('wa').href = 'https://wa.me/' + datos.wa + '?text=' + encodeURIComponent('Hola, ya vi mi diseño en 3D.');
      $('wa').textContent = 'Escribirle a ' + marca.slice(0, 40);
      $('wa').hidden = false;
    }
    $('espacios').replaceChildren(
      ...datos.espacios.map((e, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = String(e.n || 'Espacio ' + (i + 1));
        b.addEventListener('click', () => mostrar(i));
        return b;
      }),
    );
    $('espacios').hidden = datos.espacios.length < 2;
    mostrar(0);
  }
  window.addEventListener('hashchange', iniciar);
  iniciar();
})();
