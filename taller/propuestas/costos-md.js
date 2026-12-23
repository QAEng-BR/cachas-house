/* costos.md: la lista de precios completa en un solo archivo de texto. Sale de la app (solo jefes) con lo que se esté usando en ese momento;
   para cambiar los precios de fábrica se corre «node herramientas/costos.mjs ruta/costos.md» en tests/, que vuelve a escribir precios-base.js. */
import { estado } from './estado.js';
import { P } from './base.js';
import { deBase, porConfirmar } from './precios.js';
import { FACTURA, PRIVADAS } from './precios-base.js';

const origen = k => {
  const v = estado.precios[k];
  if (PRIVADAS.includes(k)) return 'Privado';
  if (v == null) return 'Sin precio';
  if (porConfirmar(k)) return 'Por confirmar: ' + porConfirmar(k);
  if (v !== deBase(k)) return 'Cambiado en la app';
  return FACTURA.includes(k) ? 'Factura' : 'Lista del taller';
};
export function costosMd() {
  const { PARTIDAS, CATS } = P(),
    limpio = t => String(t).replace(/\|/g, '/').trim(),
    tabla = L =>
      ['| Clave | Producto | Precio | Unidad | Origen |', '|---|---|---:|---|---|']
        .concat(
          L.map(
            ([k, n, , u]) =>
              `| ${k} | ${limpio(n)} | ${estado.precios[k] == null ? '' : Math.round(estado.precios[k]).toLocaleString('es-CO')} | ${u} | ${limpio(origen(k))} |`,
          ),
        )
        .join('\n'),
    priv = PARTIDAS.filter(p => PRIVADAS.includes(p[0]));
  return (
    `# Costos de Cachas House\n\nActualizado: ${new Date().toLocaleDateString('sv-SE')}\n\n` +
    'Precios en pesos, con descuento e IVA. Para cambiar uno, corrige la columna Precio y pásale este archivo a Claude. ' +
    'No cambies la columna Clave. No lo pongas en el repositorio: el último grupo es privado.\n\n' +
    CATS.map(([c, n]) => [n, PARTIDAS.filter(p => p[2] === c && !PRIVADAS.includes(p[0]))])
      .filter(([, L]) => L.length)
      .map(([n, L]) => `## ${n}\n\n${tabla(L)}\n\n`)
      .join('') +
    `## Privado: mano de obra y costos fijos\n\nViven solo en la app (Firebase, solo jefes). Nunca van en el código.\n\n${tabla(priv)}\n`
  );
}
