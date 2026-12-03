/* Datos iniciales de prueba (equipo, proyectos y configuración). Cada prueba parte de una copia. */
const DIA = 864e5;
export const ahora = () => Date.now();

export function equipo() {
  return {
    users: {
      'u-nico': { username: 'nicolas', name: 'Nicolás Rincón', role: 'supervisor', active: true },
      'u-ale': { username: 'ale', name: 'Ale', role: 'supervisor', active: true },
      'u-bra': { username: 'brahian', name: 'Brahian Rincón', role: 'supervisor', active: true },
      'u-tom': { username: 'tomas', name: 'Tomás Sánchez', role: 'constructor', active: true },
      'u-wil': { username: 'wilmer', name: 'Wilmer', role: 'constructor', active: true },
      'u-off': { username: 'inactivo', name: 'Inactivo', role: 'constructor', active: false },
    },
    'team-private': {
      'u-nico': { pin: '123456', phone: '+57 300 111 1111' }, 'u-ale': { pin: '123456' }, 'u-bra': { pin: '123456' },
      'u-tom': { pin: '123456' }, 'u-wil': { pin: '123456' }, 'u-off': { pin: '123456' },
    },
    config: { reviewerName: 'Nicolás', reviewerPhone: '+57 300 111 1111' },
    __auth: {
      nicolas: { uid: 'u-nico', pin: '123456' }, ale: { uid: 'u-ale', pin: '123456' }, brahian: { uid: 'u-bra', pin: '123456' },
      tomas: { uid: 'u-tom', pin: '123456' }, wilmer: { uid: 'u-wil', pin: '123456' }, inactivo: { uid: 'u-off', pin: '123456' },
    },
  };
}

/* Proyecto viejo (solo seguimiento del cliente, sin avance del taller) + proyectos del taller. */
export function conProyectos(extra = {}) {
  const s = equipo();
  const iso = d => new Date(Date.now() + d * DIA).toISOString();
  s['cachas-projects'] = {
    'OLD-001': { project: 'Proyecto viejo de seguimiento', client: 'Cliente antiguo', status: 2, deliveryDate: '', delayReason: '', updatedAt: iso(-1) },
    'KTR-482': { project: 'Cocina Serena del Mar', client: 'Carolina Pérez', status: 2, deliveryDate: '', delayReason: '', updatedAt: iso(0) },
    'MNB-215': { project: 'Closets Crespo', client: 'Andrés Gómez', status: 3, deliveryDate: '', delayReason: '', updatedAt: iso(-1) },
    'HGT-104': { project: 'Baño Bocagrande', client: '', status: 6, deliveryDate: '', delayReason: '', updatedAt: iso(-10) },
  };
  s['cachas-private'] = { 'KTR-482': { phone: '+57 310 222 3333' } };
  s.taller = {
    avance: {
      'KTR-482': { total: 8, hechos: 5, diasNico: 6, diasEquipo: 8, inicio: Date.now() - 2 * DIA },
      'MNB-215': { total: 4, hechos: 0, diasNico: 5 },
      // terminado: lunes 2 → sábado 7 nov 2026 = 6 días hábiles
      'HGT-104': { total: 3, hechos: 3, diasNico: 5, diasEquipo: 7, inicio: new Date('2026-11-02T10:00:00').getTime(), fin: new Date('2026-11-07T16:00:00').getTime() },
    },
    comentarios: {
      'KTR-482': { c1: { text: 'Llegaron las bisagras.', authorUid: 'u-wil', authorName: 'Wilmer', createdAt: Date.now() - 3 * DIA } },
    },
  };
  return Object.assign(s, extra);
}
