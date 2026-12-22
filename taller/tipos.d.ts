/* Tipos de Cachas Taller. No se cargan en la app: solo los lee el editor y «npm run tipos» (en tests/) para avisar de errores.
   Medidas en milímetros, dinero en pesos, fechas en milisegundos. */

/* ─── Cotizar ─── */
type TipoEspacio = 'cocina' | 'closet' | 'tv' | 'otro';

interface Cotizacion {
  id: string;
  cliente: string;
  ubicacion: string;
  telefono?: string;
  color?: string;
  /** medicion → pendiente (Cotización creada) → aceptada (Proyecto en progreso) */
  estado: string;
  espacios: Espacio[];
  creado?: number;
  actualizado?: number;
  /** último cambio de verdad (para los recordatorios) */
  movido?: number;
  por?: string;
  /** código del proyecto que salió de esta cotización */
  codigo?: string | null;
  presu?: any;
  /** link del 3D para el cliente */
  ver?: { t: string; vence: number } | null;
  rec?: { base: number; n: number };
  /** solo en el equipo: falta subir · ya subió · se borró */
  pend?: boolean;
  sub?: boolean;
  borrada?: boolean;
}

interface Espacio {
  id: string;
  tipo: TipoEspacio;
  nombre: string;
  color?: string;
  /** color de arriba: alacenas, maleteros, verticales */
  color2?: string;
  forma?: string | null;
  techo?: number;
  medido?: boolean;
  notas?: string;
  cerrado?: boolean;
  led?: boolean;
  /** variante elegida en Propuestas */
  var?: 'A' | 'B' | 'C';
  preset?: string | null;
  huella?: string | null;
  tramos: Tramo[];
  bloques: Bloque[];
  /** qué lleva cada pared, por id de segmento */
  paredes: Record<string, Zonas>;
}

/** paredes seguidas que se dibujan de un trazo */
interface Tramo {
  id: string;
  x: number;
  y: number;
  /** de qué lado queda el mueble */
  lado: 1 | -1;
  isla?: boolean;
  segs: Segmento[];
}

/** una pared: a = ángulo (0 →, 90 ↓), l = largo, ok = medida confirmada */
interface Segmento {
  id: string;
  a: number;
  l: number;
  ok?: boolean;
}

/** algo fijo en la pared (nevera, ventana, columna…): d = distancia desde el inicio, w = ancho */
interface Bloque {
  id: string;
  t: string;
  p: string;
  d: number;
  w: number;
  piso?: number;
  alto?: number;
}

/** una pared ya calculada: número, puntas, dirección (dx, dy) y hacia dónde queda el mueble (nx, ny) */
interface Pared {
  n: number;
  t: Tramo;
  s: Segmento;
  a: { x: number; y: number };
  b: { x: number; y: number };
  dx: number;
  dy: number;
  nx: number;
  ny: number;
}

interface Zonas {
  bajos?: boolean;
  altos?: boolean;
  closet?: boolean;
  mueble?: boolean;
  /** cocina · closet · mueble de TV: lo que se cambió a mano */
  mod?: any;
  cl?: any;
  tv?: any;
  sueltos?: any[];
}

/* ─── Biblioteca y despiece ─── */
interface Pieza {
  nombre: string;
  cant: number;
  largo: number;
  ancho: number;
  grosor: number;
  cantos: string;
  detalle: string;
}
interface Herraje {
  nombre: string;
  cant: number;
  unidad: string;
}
interface Despiece {
  piezas: Pieza[];
  herrajes: Herraje[];
  [k: string]: any;
}

/** un mueble de una pared con su color y su despiece (cotizar/despiece.js → partesPared) */
interface Parte {
  /** clave para guardar su color; vacía si no se le puede cambiar */
  k: string;
  /** código que se ve en los dibujos: B1, A2, C3… */
  cod: string;
  grupo: string;
  nombre: string;
  /** color que le toca · color que lleva · si se lo cambiaron a mano */
  def: string;
  color: string;
  propio: boolean;
  d: Despiece;
  /** cuánto cuenta como módulo en el presupuesto */
  n: number;
  m?: any;
  torre?: boolean;
}

/** lo que app/sesion.js le entrega a Cotizar y a Propuestas */
interface Contexto {
  db: any;
  toast(texto: string): void;
  norm(s: any): string;
  quien(): string;
  alSalir(f: () => void): void;
  colores(): { nombre: string; marca: string; tablas: number }[];
  retitular(): void;
  alCambiar(): void;
  crearProyecto: (...a: any[]) => any;
  hay(modulo: string): boolean;
}

/* ─── App: proyectos, inventario y costos ─── */
interface Usuario {
  uid: string;
  name: string;
  username: string;
  role: 'admin' | 'supervisor' | 'constructor';
  taller?: string;
}
interface Proyecto {
  project?: string;
  client?: string;
  status?: number;
  updatedAt?: string;
  [k: string]: any;
}
interface Avance {
  total?: number;
  hechos?: number;
  diasNico?: number;
  diasEquipo?: number;
  inicio?: number;
  fin?: number;
  [k: string]: any;
}
/** tabla: material = 'Melamina|ID' · otro elemento: material = 'Categoría|unidad' y color = nombre */
interface Elemento {
  material: string;
  color: string;
  marca?: string;
  tipo?: string;
  largo?: number;
  ancho?: number;
  grosor?: number;
  cantidad?: number;
  [k: string]: any;
}
interface Movimiento {
  itemId: string;
  tipo: string;
  delta: number;
  cantidad: number;
  desc?: string;
  nota?: string;
  proyecto?: string;
  createdAt: number;
  [k: string]: any;
}
interface Costo {
  valor?: number;
  abonos?: Record<string, any>;
  gastos?: Record<string, any>;
  [k: string]: any;
}
interface Tiempos {
  st: string;
  nico: number;
  equipo: number;
  real?: number;
  late?: boolean;
  inicio?: any;
  fin?: any;
  [k: string]: any;
}

/* ─── Lo que viene de fuera o se publica en window ─── */
declare const firebase: any;
declare const CH: any, CHXlsx: any, CHXlsxLeer: any, CHMateriales: any, CHCatalogo: any, CHCotas: any, CHPresu: any, CHPdf: any;
declare const CHBiblio: any,
  CHTres: any,
  CHPresets: any,
  CHPlanos: any,
  CHCompartir: any,
  CHPropuestas: any,
  CHOperacion: any,
  CHRecordatorios: any;
interface Window {
  [k: string]: any;
}

/* La app busca los elementos por id: aquí no se distingue entre input, botón o div. */
interface Node {
  textContent: any;
}
interface Element {
  value: any;
  dataset: any;
  hidden: any;
  style: any;
  focus(o?: any): void;
  src: any;
}
interface HTMLElement {
  value: any;
  disabled: any;
  checked: any;
  placeholder: any;
  min: any;
  max: any;
  href: any;
  options: any;
  files: any;
  setAttribute(k: string, v: any): void;
  setSelectionRange(a: number, b: number): void;
}
interface EventTarget {
  closest(s: string): any;
  dataset: any;
  id: any;
  value: any;
  type: any;
  open: any;
  checked: any;
  selectionStart: any;
  tagName: any;
  [k: string]: any;
}
