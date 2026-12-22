/* Lo que cambia mientras se usa Cotizar y se escribe desde varios archivos. */
export const estado = {
  /** @type {Contexto} */
  ctx: null,
  /** @type {Record<string, Cotizacion>} */
  cots: {},
  online: true, // hay internet
  reglasOk: true, // Firebase deja subir
  activa: false, // hay un jefe adentro; al salir no se sube nada más (el siguiente puede ser de otro taller)
  verTodo: false, // ver todo junto en vez de tarjetas
  /* clases de color del dibujo que se está pintando: abajo, arriba, a la vista; CER = puertas cerradas */
  MAD: '',
  MAD2: '',
  CER: false,
  MADB: '',
  tMover: null, // flecha sostenida
};
