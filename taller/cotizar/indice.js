/* ─── Cachas Taller · Cotizaciones: toma de medidas (taller/index.html, pestaña Cotizar) ───────────
   Solo jefes. Pensado para iPad con lápiz y también para el celular.

   Flujo: 5 preguntas (cliente, ubicación, qué incluye, color, teléfono) → lista de espacios
   (cocina, closets de varios cuartos, mueble de TV, otro) → por espacio: forma → planta → frente.
   Las propuestas (3 variantes 2D) y el 3D final se lanzan después con un botón (fase siguiente).

   Sin internet: todo se guarda primero en el equipo (localStorage) y se sube a Firebase
   (taller-cotizaciones/{id}) cuando hay señal. Si dos equipos cambian la misma cotización, queda la más reciente.

   Datos de una cotización (en Firebase va como texto JSON en "datos", más cliente/ubicación/estado para listar):
     { id, cliente, ubicacion, telefono, color, estado: 'medicion', creado, actualizado, por,
       espacios: [{ id, tipo: cocina|closet|tv|otro, nombre, color?, forma, techo, medido, notas,
                    tramos: [{ id, x, y, lado: 1|-1, isla?, segs: [{ id, a: ángulo (0 → derecha, 90 ↓), l: mm, ok }] }],
                    bloques: [{ id, t: nevera|estufa|…, p: id de la pared, d: desde el inicio (mm), w: ancho, piso, alto }],
                    paredes: { [idPared]: { bajos, altos, closet, mueble } } }] }
   Medidas en milímetros. Altos, fondos y módulos salen de las reglas del taller en taller/biblioteca/. */
/* Une las partes de Cotizar. window.CHCotizar es solo para las pruebas: el código de la app importa de publico.js. */
import * as publico from './publico.js';
import { MUESTRAS } from './datos.js';
import { libresEn } from './geometria.js';

window.CHCotizar = {
  iniciar: publico.iniciar,
  mostrar: publico.mostrar,
  titulo: publico.titulo,
  listo: publico.listo,
  MUESTRAS,
  _num: publico.num,
  _libres: libresEn,
  int: publico,
};
