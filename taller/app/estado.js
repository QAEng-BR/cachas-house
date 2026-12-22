/* Datos y pantalla de la app que se escriben desde varios archivos. */
export const estado = {
  /** @type {Usuario | null} quién entró */
  me: null,
  /** @type {Record<string, Proyecto>} */
  projects: {},
  /** @type {Record<string, Avance>} */
  avance: {},
  /** @type {Record<string, any>} */
  comentarios: {},
  /** @type {Record<string, Elemento>} */
  inventario: {},
  /** @type {Record<string, Movimiento>} */
  movs: {},
  /** @type {Record<string, Costo>} */
  costos: {},
  /** @type {Record<string, any>} */
  privados: {},
  /** @type {Record<string, any>} */
  config: {},
  /** @type {Record<string, any>} quién terminó cada módulo y comentarios solucionados (ver avance.js) */
  marcas: {},
  /** @type {Record<string, any>} */
  materiales: {},
  /** @type {Record<string, boolean>} qué ya llegó de Firebase */
  loaded: { projects: false, avance: false, inventario: false, movs: false, costos: false },
  offs: [],
  tab: 'proyectos',
  current: null,
  editEq: false, // editando el estimado del equipo
  pFilter: 'activos',
  hFilter: 'todos',
  cFilter: 'activos',
  cView: 'proyectos',
  gCat: '',
  costCode: null,
  avisoEtapa: null,
  avisadoHasta: Date.now(),
  multi: false,
  filas: [],
  matTab: 'pieza',
  matFiltro: 'todo',
  matEdit: null,
  matVista: 'recepcion',
  matBusca: '',
  matPrev: null,
  planos: { code: null, d: null },
};
