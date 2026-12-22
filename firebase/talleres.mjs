/* Reglas para varios talleres.  Uso: node firebase/talleres.mjs   (reescribe database.rules.json)
   · Cachas House usa los nodos de siempre (raíz). Sus usuarios no tienen el campo "taller".
   · Cada taller nuevo vive en talleres/{id}/… con los mismos nodos y las mismas validaciones, y solo entran los usuarios con users/{uid}/taller === id.
   Este archivo copia las reglas de la raíz a talleres/$taller para que nunca queden distintas: si cambias una regla, cámbiala en la raíz y corre esto. */
import { readFileSync, writeFileSync } from 'node:fs';
const ARCHIVO = new URL('./database.rules.json', import.meta.url);
export const NODOS = ['cachas-projects', 'cachas-private', 'config', 'taller', 'taller-costos', 'taller-cotizaciones', 'taller-precios', 'taller-ver'];
const ADMIN = "(auth != null && auth.token.email_verified === true && (auth.token.email === 'cachashouse@gmail.com' || auth.token.email === 'brahianrinconsanchez01@gmail.com'))";
const ACTIVO = "root.child('users/' + auth.uid + '/active').val() === true", CAMPO = "root.child('users/' + auth.uid + '/taller').val()";
const DE_CACHAS = ` && ${CAMPO} === null`, DEL_TALLER = ` && ${CAMPO} === $taller`, ABIERTO = " && root.child('talleres/' + $taller + '/info/activo').val() !== false";   // activo: false = taller desactivado: nadie entra y no se borra nada
const JEFE = `(auth != null && root.child('users/' + auth.uid + '/role').val() === 'supervisor' && ${ACTIVO}${DEL_TALLER})`;
const EQUIPO = `(auth != null && (root.child('users/' + auth.uid + '/role').val() === 'constructor' || root.child('users/' + auth.uid + '/role').val() === 'supervisor') && ${ACTIVO}${DEL_TALLER})`;
const recorrer = (o, f) => (typeof o === 'string' ? f(o) : Array.isArray(o) || !o || typeof o !== 'object' ? o : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, recorrer(v, f)])));

export function generar(reglas) {
  const R = { ...reglas.rules }; delete R.talleres;
  for (const k of Object.keys(R)) if (k !== 'users') R[k] = recorrer(R[k], s => s.replaceAll(ACTIVO + DE_CACHAS, ACTIVO).replaceAll(ACTIVO, ACTIVO + DE_CACHAS));
  R.users = { ...R.users, $uid: { ...R.users.$uid, taller: { '.validate': "newData.isString() && newData.val().length >= 3 && newData.val().length <= 30 && newData.val().matches(/^[a-z0-9-]+$/) && newData.val() !== 'cachas'" } } };
  const T = Object.fromEntries(NODOS.map(n => [n, recorrer(R[n], s => s.replaceAll(ACTIVO + DE_CACHAS, ACTIVO + DEL_TALLER + ABIERTO).replaceAll(ADMIN + ' || ', '').replaceAll(ADMIN, 'false'))]));
  const J = JEFE.slice(0, -1) + ABIERTO + ')', Q = EQUIPO.slice(0, -1) + ABIERTO + ')';
  T.config = { '.read': Q, '.write': J }; T['cachas-projects'].$code = { '.write': J }; T['cachas-private']['.write'] = J;   // aquí no hay admin: mandan los jefes del taller. Los proyectos no se leen con el código: la página de seguimiento es solo de Cachas House
  /* el admin no lee los datos de un taller: solo puede ponerle nombre, desactivarlo o borrarlo completo */
  R.talleres = { $taller: { '.write': `${ADMIN} && !newData.exists()`, info: { '.read': `${ADMIN} || ${EQUIPO}`, '.write': ADMIN, '.validate': "newData.hasChildren(['nombre'])", nombre: { '.validate': 'newData.isString() && newData.val().length >= 2 && newData.val().length <= 60' }, creado: { '.validate': 'newData.isNumber()' }, activo: { '.validate': 'newData.isBoolean()' }, $other: { '.validate': false } }, ...T } };
  return { rules: R };
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) { writeFileSync(ARCHIVO, JSON.stringify(generar(JSON.parse(readFileSync(ARCHIVO, 'utf8'))), null, 2) + '\n'); console.log('Reglas listas.'); }
