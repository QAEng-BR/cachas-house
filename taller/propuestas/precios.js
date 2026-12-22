/* Lista de precios y datos de la empresa: en el equipo y en Firebase (taller-precios, solo jefes). */
import { estado } from './estado.js';
import { LSP, refrescar } from './base.js';

let ctx = null,
  pend = false,
  actualizado = 0,
  permiso = true;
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
  estado.precios = {};
  estado.empresa = {};
  pend = false;
  actualizado = 0;
  try {
    const l = JSON.parse(localStorage.getItem(CH.enEquipo(LSP)) || 'null');
    if (l) {
      estado.precios = l.precios || {};
      estado.empresa = l.empresa || {};
      pend = !!l.pend;
      actualizado = l.actualizado || 0;
    }
  } catch (e) {
    /* copia dañada */
  }
  const r = ctx.db.ref('taller-precios');
  const h = r.on(
    'value',
    s => {
      const v = s.val();
      if (!v || (pend && actualizado >= (v.actualizado || 0))) return;
      try {
        const d = JSON.parse(v.datos);
        estado.precios = d.precios || {};
        estado.empresa = d.empresa || {};
        actualizado = v.actualizado || 0;
        pend = false;
        aLS();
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
    localStorage.setItem(CH.enEquipo(LSP), JSON.stringify({ precios: estado.precios, empresa: estado.empresa, pend, actualizado }));
  } catch (e) {
    /* sin espacio */
  }
};
async function subir() {
  const at = actualizado;
  try {
    await ctx.db.ref('taller-precios').set({
      datos: JSON.stringify({ precios: estado.precios, empresa: estado.empresa }),
      actualizado: at,
      por: String(ctx.quien() || '').slice(0, 60),
    });
    if (at === actualizado) {
      pend = false;
      aLS();
    }
    permiso = true;
    return true;
  } catch (e) {
    permiso = false;
    console.warn('taller-precios', e.code || e.message);
    return false;
  }
}
export function guardarPrecios() {
  actualizado = Date.now();
  pend = true;
  aLS();
  return subir();
}
export { ctx, permiso };
