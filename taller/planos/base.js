/* Medidas fijas y nombres. */

export const G = 15,
  FONDO = 6,
  BORDE = 15,
  esc = s => CH.esc(s == null ? '' : s),
  fmt = n => Math.round(n).toLocaleString('es-CO');
/* en la hoja la ranura ya se explica en las notas */
export const corto = det => String(det || '').replace(/^ranura fondo[^;]*/, 'ranurado para el fondo');
export const r1 = n => Math.round(n * 10) / 10;
export const NOM_IT = {
  horno: 'horno',
  micro: 'microondas',
  canasta: 'canasta extraíble',
  basura: 'basurero',
  magic: 'magic corner',
  escurridor: 'escurridor',
  pantalon: 'pantalonero',
  campanaEmp: 'campana',
  oculto: 'esquina',
};
