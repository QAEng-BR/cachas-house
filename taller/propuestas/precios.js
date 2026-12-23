/* Lista de precios y datos de la empresa: en el equipo y en Firebase (taller-precios, solo jefes). */
import { estado } from './estado.js';
import { $, LSP, P, refrescar } from './base.js';
import { BASE, FACTURA, FECHA, PRIVADAS, REF } from './precios-base.js';

let ctx = null,
  pend = false,
  actualizado = 0,
  por = '',
  permiso = true,
  cambios = null; // lo que falta por subir: { precios: {clave: valor | undefined}, empresa }
/* precios de arranque: solo para Cachas House; otro taller pone los suyos */
const base = () => (CH.taller ? {} : { ...BASE, ...Object.fromEntries(Object.entries(REF).map(([k, v]) => [k, v[0]])) });
export const deBase = k => base()[k];
/* de dónde salió un precio de referencia que nadie ha confirmado todavía */
export const porConfirmar = k => (!CH.taller && REF[k] && !(k in estado.propios) ? REF[k][1] : '');
/* lo que dice la última factura, si la lista del jefe tiene otro precio (más de 5 % de diferencia) */
export const deFactura = k => {
  const v = estado.precios[k];
  return !CH.taller && FACTURA.includes(k) && v != null && Math.abs(v - BASE[k]) > BASE[k] * 0.05 ? BASE[k] : null;
};
export const sinFacturas = () => Object.fromEntries(Object.entries(estado.propios).filter(([k]) => !FACTURA.includes(k)));
export function ponerPropios(p) {
  estado.propios = p;
  estado.precios = Object.fromEntries(Object.entries({ ...base(), ...p }).filter(([, v]) => typeof v === 'number'));
}
/* lo que se guardó antes de costos.md venía de Costos.xlsx (precios de lista): de ahí solo se conserva lo que no está en la base, como la mano
   de obra. Lo que se guarda desde entonces trae la fecha de la base y se respeta completo */
const deGuardado = d => {
  const p = d.precios || {};
  return d.base || CH.taller ? p : Object.fromEntries(Object.entries(p).filter(([k]) => PRIVADAS.includes(k) || base()[k] == null));
};
const DE_BASE = 'base'; // volver al precio de costos.md
const mezclar = (precios, mios) => {
  const o = { ...precios };
  Object.entries(mios).forEach(([k, x]) => {
    if (x === DE_BASE) delete o[k];
    else o[k] = x;
  });
  return o;
};
const guardado = () => ({ precios: estado.propios, empresa: estado.empresa, base: FECHA });
/* una frase con el estado de la lista: se ve en Costos y en la misma lista */
export function resumen() {
  const T = P().PARTIDAS,
    n = T.filter(p => estado.precios[p[0]] != null).length,
    f = actualizado
      ? new Date(actualizado).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
      : '';
  return (
    `${n} de ${T.length} con precio` +
    (actualizado
      ? ` · último cambio ${f}${por ? ' por ' + por : ''}`
      : CH.taller
        ? ''
        : ` · precios de costos.md del ${FECHA.split('-').reverse().join('/')}`) +
    (pend ? ' · falta subirlo, está solo en este equipo' : '')
  );
}
const pintar = () => {
  const x = $('c-lista');
  if (x) x.textContent = resumen();
};
/* datos públicos (los mismos del sitio); el resto (dirección, correo…) lo escribe el jefe en Precios */
const EMP = () => ({
  nombre: CH.MARCA.nombre,
  telefono: CH.MARCA.telefono,
  email: '',
  web: CH.MARCA.web,
  direccion: '',
  observaciones:
    'Todos los materiales son resistentes a la humedad (RH), durables y de fácil mantenimiento.\nBisagras ' +
    'y cajones con cierre lento.\nEl precio no incluye mesón en piedra ni salpicadero: se cotizan ' +
    'aparte.\nGarantía y mantenimiento de 1 año. T&C',
  nota:
    'Las imágenes son una aproximación gráfica del diseño. Cuando confirmes el proyecto ajustamos contigo ' +
    'los detalles finales y, con tu aprobación, pasamos a corte y fabricación.',
  lema: CH.MARCA.lema,
});
export const emp = () => {
  const o = EMP();
  Object.entries(estado.empresa).forEach(([k, v]) => {
    if (v != null) o[k] = v;
  });
  return o;
};
/* ─── precios: equipo + Firebase ─── */
export function iniciar(c) {
  ctx = c;
  permiso = true;
  ponerPropios({});
  estado.empresa = {};
  pend = false;
  actualizado = 0;
  por = '';
  cambios = null;
  try {
    const l = JSON.parse(localStorage.getItem(CH.enEquipo(LSP)) || 'null');
    if (l) {
      ponerPropios(deGuardado(l));
      estado.empresa = l.empresa || {};
      pend = !!l.pend;
      cambios = l.cambios || (pend ? { precios: { ...estado.propios }, empresa: { ...estado.empresa } } : null);
      actualizado = l.actualizado || 0;
      por = l.por || '';
    }
  } catch (e) {
    /* copia dañada */
  }
  pintar();
  const r = ctx.db.ref('taller-precios');
  const h = r.on(
    'value',
    s => {
      const v = s.val();
      if (!v) return;
      try {
        const d = JSON.parse(v.datos);
        /* lo que este equipo tiene sin subir se conserva encima de lo que llegó */
        ponerPropios(pend && cambios ? mezclar(deGuardado(d), cambios.precios) : deGuardado(d));
        estado.empresa = { ...d.empresa, ...(pend && cambios ? cambios.empresa : {}) };
        if (!pend) {
          actualizado = v.actualizado || 0;
          por = v.por || '';
        }
        aLS();
        pintar();
        refrescar();
      } catch (e) {
        /* dañado */
      }
    },
    err => {
      permiso = false;
      console.warn('taller-precios', err && err.code);
    },
  );
  ctx.alSalir(() => r.off('value', h));
  const con = ctx.db.ref('.info/connected'),
    hc = con.on('value', s => {
      if (s.val() && pend) subir();
    });
  ctx.alSalir(() => con.off('value', hc));
}
const aLS = () => {
  try {
    localStorage.setItem(CH.enEquipo(LSP), JSON.stringify({ ...guardado(), pend, actualizado, por, cambios }));
  } catch (e) {
    /* sin espacio */
  }
};
async function subir() {
  const at = actualizado;
  try {
    /* se mezcla con lo que haya en ese momento: si otro jefe cambió otro precio, quedan los dos */
    const mios = cambios || { precios: {}, empresa: {} };
    const r = await ctx.db.ref('taller-precios').transaction(v => {
      let d = { precios: {}, empresa: {} };
      try {
        if (v) d = JSON.parse(v.datos);
      } catch (e) {
        /* dañado: queda lo de este equipo */
      }
      const precios = mezclar(deGuardado(d), mios.precios);
      return {
        datos: JSON.stringify({ precios, empresa: { ...d.empresa, ...mios.empresa }, base: FECHA }),
        actualizado: Math.max(at, ((v && v.actualizado) || 0) + 1),
        por: String(ctx.quien() || '').slice(0, 60),
      };
    });
    if (at === actualizado) {
      const v = r.snapshot.val(),
        d = JSON.parse(v.datos);
      ponerPropios(d.precios || {});
      estado.empresa = d.empresa || {};
      actualizado = v.actualizado;
      pend = false;
      cambios = null;
      aLS();
      pintar();
    }
    permiso = true;
    return true;
  } catch (e) {
    permiso = false;
    console.warn('taller-precios', e.code || e.message);
    return false;
  }
}
/* guarda la lista nueva: anota qué cambió frente a lo que se estaba viendo */
export function guardarPrecios(precios, empresa = estado.empresa) {
  const antes = estado.propios,
    c = cambios || { precios: {}, empresa: {} };
  new Set([...Object.keys(antes), ...Object.keys(precios)]).forEach(k => {
    if (precios[k] !== antes[k]) c.precios[k] = k in precios ? precios[k] : DE_BASE;
  });
  Object.keys(empresa).forEach(k => {
    if (empresa[k] !== estado.empresa[k]) c.empresa[k] = empresa[k];
  });
  cambios = c;
  ponerPropios(precios);
  estado.empresa = empresa;
  actualizado = Date.now();
  pend = true;
  por = String(ctx.quien() || '').slice(0, 60);
  aLS();
  pintar();
  return subir();
}
export { ctx, permiso };
