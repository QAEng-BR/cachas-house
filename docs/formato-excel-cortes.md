# Formato del Excel de cortes (lo que se envía a la empresa de corte)

Este es el formato que Cachas House usa hoy para pedir el corte y canteado de la madera y la herrajería de cada proyecto.
La app del taller lo lee al subirlo (`taller/xlsx-leer.js` + `taller/materiales.js`) y con él arma la lista de materiales y la recepción.
**Si se genera automáticamente (por ejemplo, con IA), debe seguir exactamente esta estructura.**

## Hoja 1: `cortes` (piezas de madera)

- Puede haber filas vacías arriba; la cabecera es la fila que tiene `COLOR` y `CANTIDAD`.
- Columnas, en este orden (11):

| Col | Cabecera | Contenido |
|---|---|---|
| A | `COLOR` | Color del tablero, con grosor y a veces marca. **Solo en la primera fila de cada grupo**; las filas de abajo lo heredan (celda vacía). |
| B | `CANTIDAD` | Número de piezas iguales (entero). |
| C | `LARGO` o `ALTO` | Medida en mm (la dirección de la veta si aplica). |
| D | `ANCHO` | Medida en mm. |
| E | `DESCRIPCION` | Para qué es la pieza: "laterales", "PUERTA CLOSET 1", "entrepaños mod 4"… |
| F | `BETA` | Veta (casi siempre vacía). |
| G, H | `LARGO`/`ALTO`, `LARGO`/`ALTO` | Canto en cada lado largo: `1` = canto delgado (19 mm), `2` = canto grueso / 2 mm; vacío = sin canto. |
| I, J | `ANCHO`, `ANCHO` | Canto en cada lado ancho (igual). |
| K | `SERVICIOS ESPECIALES` | Texto libre: ranurado para fondo ("RANURADO DE 6MM A 8MM DE PROFUNDO Y 15MM DEL BORDE (POR UN LADO ALTO)"), chaflán, reengruese/sánduche, "cortar 2 tiras de 60mm"… |

- **Color**: ejemplos reales: `TAUPE`, `FRESNO EUROPEO`, `CAPRI - PELÍKANO`, `POSITANO 15MM`, `Cartagena 36mm`, `Cartagena de 15 mm`, `FRESNO DE 36`.
  - Grosor: `15MM`, `36mm`, `de 15 mm`, `DE 36` (si no se escribe, se asume el estándar del tablero).
  - Marca opcional después de un guion: `- PELÍKANO`.
  - Los nombres deben ser los del catálogo Madecentro (`CATALOGO` en `taller/app/catalogo.js`); la app empareja "FRESNO" con "Fresno Europeo".
- **Fondos** (MDF/melamina de 6 mm) van como grupo aparte al final: `FONDO 6 MM CAPRI`, `FONDO DE 6 MM`, `Positano de 6mm`. Normalmente sin cantos.
- Las piezas de 36 mm (puertas gruesas) van en su propio grupo de color: `FRESNO DE 36`.
- Orden habitual dentro de un color: de la pieza más larga a la más corta.
- Separar grupos de color con una fila vacía es opcional.

## Hoja 2: `Herrajeria` (herrajes y otros materiales)

- Cabecera con `cantidad` (y `medida`; a veces `Nombre` o `ITEM`). El nombre va en la columna B (o en la columna con cabecera `Nombre`/`ITEM`).
- Columnas: **nombre** | **medida o referencia** | **cantidad**.
  - Medida: `45cm`, `35 CM`, `19mm`, `3mts`; o la referencia del proveedor: `HSL302-00`, `HBP855-00`.
  - Cantidad: número; para cantos y empaques puede llevar unidad: `10mts`, `60mts`.
- Ejemplos reales: rieles cierre lento montaje bajo (35/40/45/50 cm, push), rieles telescópicos, bisagras cierre lento (clip on / acero inox), Bonuit Air (pistones), bisagras omega 855, chapas 598, tornillos (5/8, 1", 1 1/2", 2"), tapa tornillos del color, canto del color (19 y 44 mm, en metros), patas niveladoras, perfiles de aluminio para puertas de vidrio, platinas, empaques, condimentero.
- Algunos proyectos no tienen esta hoja (solo madera).

## Cómo lo usa la app

- Agrupa las piezas iguales (mismo color, grosor y medida) en una sola línea y junta sus descripciones; así la recepción se marca rápido ("Taupe 15 mm · 600 × 400 · llegaron 9 de 9").
- Herrajes iguales (mismo nombre, medida y unidad) se suman.
- Filas sin cantidad se cuentan como 1 y se marcan para revisar.
- Se guarda en Firebase en `taller/materiales/{código}` (`info`, `items`, `log`).
