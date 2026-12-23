/* Qué se descarga de cada proyecto y cuándo. */
import { estado } from './estado.js';
import { db, toast } from './nucleo.js';
import { delTaller, stageOf } from './formato.js';
import { renderProjects } from './proyectos.js';
import { renderDetail } from './detalle.js';
import { avisarComentarios } from './comentarios.js';

export function listen(ref, cb) {
  const h = ref.on(
    'value',
    s => estado.me && cb(s.val()),
    err => {
      console.warn(ref.toString(), err.code);
      if (err.code === 'PERMISSION_DENIED') toast('Sin permiso para leer datos del taller.');
    },
  );
  estado.offs.push(() => ref.off('value', h));
}
/* ─── QUÉ SE DESCARGA DE CADA PROYECTO ───
   La lista (nombre, etapa y módulos) pesa muy poco y se baja completa. Lo demás se pide solo cuando hace falta:
     comentarios y quién terminó cada módulo → proyectos en curso, los entregados hace menos de 60 días y el que está abierto
     materiales (lo más pesado) y planos     → solo el proyecto abierto */
const RECIENTE = 60 * 864e5,
  seguidos = {};
const reciente = p => stageOf(p) < 6 || Date.now() - (Date.parse(p.updatedAt) || 0) < RECIENTE;
export function escuchar(ruta, cb) {
  const ref = db.ref(ruta),
    h = ref.on(
      'value',
      s => estado.me && cb(s.val()),
      err => console.warn(ruta, err && err.code),
    );
  return () => ref.off('value', h);
}
/* los comentarios llegan proyecto por proyecto: se espera un momento y la lista se dibuja una sola vez para todos */
let tLista = 0;
const listaPronto = () => {
  if (tLista) return;
  tLista = setTimeout(() => {
    tLista = 0;
    if (!estado.me) return;
    avisarComentarios();
    renderProjects();
  }, 40);
};
const alDia = code => {
  listaPronto();
  if (estado.current === code) renderDetail();
};
export function seguirProyectos() {
  if (!estado.me || !estado.loaded.projects || !estado.loaded.avance) return;
  const quiero = new Set(
    delTaller()
      .filter(([c, p]) => reciente(p) || c === estado.current)
      .map(([c]) => c),
  );
  Object.keys(seguidos).forEach(c => {
    if (!quiero.has(c)) {
      seguidos[c].forEach(f => f());
      delete seguidos[c];
    }
  });
  quiero.forEach(c => {
    if (!seguidos[c])
      seguidos[c] = [
        escuchar('taller/comentarios/' + c, v => {
          estado.comentarios[c] = v || {};
          alDia(c);
        }),
        escuchar('taller/modulos/term_' + c, v => {
          estado.marcas['term_' + c] = v || {};
          if (estado.current === c) renderDetail();
        }),
        escuchar('taller/modulos/ok_' + c, v => {
          estado.marcas['ok_' + c] = v || {};
          if (estado.current === c) renderDetail();
        }),
      ];
  });
  abrirMateriales();
}
let matDe = null,
  matSoltar = null;
function abrirMateriales() {
  if (matDe === estado.current) return;
  if (matSoltar) matSoltar();
  if (matDe) delete estado.materiales[matDe];
  matDe = estado.current;
  matSoltar = null;
  if (!estado.current) return;
  const c = estado.current;
  matSoltar = escuchar('taller/materiales/' + c, v => {
    estado.materiales[c] = v || {};
    if (estado.current === c) renderDetail();
  });
}
export function soltarProyectos() {
  Object.keys(seguidos).forEach(c => {
    seguidos[c].forEach(f => f());
    delete seguidos[c];
  });
  if (matSoltar) matSoltar();
  matDe = matSoltar = null;
  if (estado.planos.soltar) estado.planos.soltar();
  estado.planos = { code: null, d: null };
}
export { seguidos };
