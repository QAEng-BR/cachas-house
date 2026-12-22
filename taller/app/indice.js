/* ─── Cachas Taller · proyectos, inventario y costos (taller/index.html) ────────
   App instalable del taller (carpeta /taller del sitio), pensada para el celular. Usa el mismo Firebase
   y los mismos usuarios (usuario + PIN), así que se puede juntar con el portal.

   Quién hace qué:
     · Jefes del taller (rol ★ jefe en el panel admin) y admins con Google: crean y editan
       proyectos, cambian la etapa y ven la pestaña Costos.
     · Todo el equipo: marca módulos hechos, pone su estimado de días, comenta y maneja el inventario.

   Cotizaciones (pestaña Cotizar, solo jefes): toma de medidas en taller/cotizar/ → taller-cotizaciones/{id}.

   Datos (reglas en firebase/database.rules.json → nodos "taller", "taller-costos" y "taller-cotizaciones"):
     cachas-projects/{code}          proyectos (compartido con el portal y el seguimiento del cliente)
     taller/avance/{code}            { total, hechos, diasNico, diasEquipo, inicio, fin, updatedAt, updatedBy }
     taller/comentarios/{code}/{id}  { text, authorUid, authorName, createdAt }
     taller/inventario/{id}          { material: 'Melamina', marca, color, tipo: 'rh', largo (alto), ancho, cantidad, updatedAt, updatedBy }
     taller/movimientos/{id}         { itemId, tipo, delta, cantidad, desc, nota, proyecto, authorUid, authorName, createdAt }
     taller-costos/{code}            { valor, updatedAt, updatedBy,
                                       abonos/{id}: { monto, nota, fecha, autor },
                                       gastos/{id}: { monto, cat, fecha, nota, autor } }
   Medidas en milímetros; dinero en pesos; tiempos en días hábiles (lunes a sábado). */
/* Une las partes de la app. El orden importa: primero lo que otros usan al cargar. */
import './nucleo.js';
import './catalogo.js';
import './formato.js';
import './sesion.js';
import './descargas.js';
import './navegacion.js';
import './proyectos.js';
import './detalle.js';
import './avance.js';
import './avisos.js';
import './comentarios.js';
import './proyecto-editar.js';
import './costos.js';
import './costo-proyecto.js';
import './csv.js';
import './gastos.js';
import './inventario.js';
import './inventario-ids.js';
import './inventario-mover.js';
import './tabla.js';
import './tablas-varias.js';
import './tablas-guardar.js';
import './otros.js';
import './materiales.js';
import './planos-proyecto.js';
import './materiales-lista.js';
import './sobrantes.js';
import './historial.js';
import './exportar.js';
import './version.js';
