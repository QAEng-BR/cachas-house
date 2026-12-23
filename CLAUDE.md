# CLAUDE.md — Cachas House (cachashouse.com)

Contexto para seguir editando y desplegando el sitio. Léelo antes de tocar código y actualízalo cuando cambie la estructura.
Última revisión: 2026-09-28 · commit `2871e5d`.

## 1. Resumen

- **Negocio**: Cachas House, carpintería arquitectónica en Colombia: cocinas integrales, closets y vestieres, muebles de TV y baño, centros de entretenimiento (melamina RH).
- **Sitio**: estático y sin build. Cada página lleva su HTML, CSS y JS *inline*. Idioma: español (`lang="es"`).
- **Hosting**: GitHub Pages desde `main` (raíz) con dominio `cachashouse.com` (archivo `CNAME`; el DNS apunta a las IPs de GitHub Pages). Repo: `github.com/QAEng-BR/cachas-house`.
- **Backend**: Firebase plan **Spark (gratis, sin tarjeta — decisión: sin costos ni servicios extra)**, proyecto `cachashouse-322a2`: Realtime Database + Authentication (Google para admins). Sin Storage ni Functions (requieren Blaze).
- **Contacto del negocio**: WhatsApp/tel `+57 301 2476888` · `cachashouse@gmail.com`.

## 2. Estructura del repo

| Ruta | Qué es | Notas |
|---|---|---|
| `index.html` | Landing (~2.375 líneas) | CSS L19–1121 · HTML L1123–1496 · JS L1498–2373 |
| `seguimiento.html` | Seguimiento para clientes (solo vista cliente) | `noindex` |
| `admin.html` | Panel admin (login con Google) | `noindex`. Tabla de proyectos, crear/editar/eliminar, WhatsApp, migrar teléfonos |
| `js/cachas-firebase.js` | Config de Firebase, `STAGES`, `ADMIN_EMAILS`, `esc`, `isAdminUser` | lo cargan admin.html (y futuras páginas) |
| `firebase/database.rules.json` | Reglas de la RTDB | se publican **a mano** en Firebase Console → Realtime Database → Reglas |
| `fotos/` | 67 JPG del portafolio (`IMG_XXXX.jpg`) | 4032×3024, ~2,4 MB c/u (164 MB). Sin GPS en EXIF |
| `images/logo/logo.png` | Logo oscuro | nav con scroll y seguimiento.html |
| `images/logo/logo-light.png` | Logo claro | nav sobre el hero |
| `images/LOGO-VERSION1(4).png` | Logo blanco del footer | el nombre lleva paréntesis: no renombrar sin actualizar las 2 páginas |
| `images/Fondo.png` | Fondo del hero (parallax) | 1,8 MB |
| `images/galeria/` | Galería vieja por categorías | **no se usa** (61 MB) |
| `brand-guide/page_01–11.png`, `CachasHouse-entrega final.pdf` | Manual de marca (11 págs.) | se publican en el sitio: todo lo que no esté excluido en `_config.yml` queda público |
| `CNAME` | `cachashouse.com` | no borrar |
| `_config.yml` | Lista de archivos que Jekyll NO publica | GitHub Pages corre Jekyll (no hay `.nojekyll`) y convertiría los `.md` en páginas |
| `docs/` | Planes técnicos | excluido del sitio |
| `.vscode/` | Solo colores (Peacock) | sin versionar |

## 3. Deploy y forma de trabajo

- **Publicar**: commit + push a `main`. GitHub Pages redespliega en ~1 min. No hay staging: lo que llega a `main` sale en vivo. Hay ~10 min de caché, así que verifica con recarga forzada (Cmd+Shift+R).
- **Probar en local**: desde la raíz, `python3 -m http.server 8000` y abrir `http://localhost:8000` (o Live Server). Firebase funciona desde localhost.
- **No hay** build: lo que está en el repo es lo que se publica. **Sí hay pruebas automáticas** (Playwright) en `tests/`, formato (`npm run formato`, Prettier) y revisión de tipos (`npm run tipos`); ver "Pruebas" abajo.
- **Reglas publicadas por última vez**: con el cambio de Materiales del proyecto, Cotizaciones y Precios (2026-12-21: nodos `taller/materiales`, `taller-cotizaciones`, `taller-precios`, `taller-ver` (link del 3D) y `taller/planos` (planos por módulo), y movimientos `traslado` con `origen`/`destino`). Hasta que Brahian las publique en la consola, la sección de materiales no guarda y las cotizaciones se quedan en el equipo (no se suben).
- **No tocar Firebase (acordado con Brahian)**: los cambios de la app deben funcionar con las reglas ya publicadas; no cambies `firebase/database.rules.json` salvo que él lo pida. Las pruebas aplican esas reglas reales (`tests/support/reglas.js`) y `09-reglas-firebase` falla si el archivo de reglas cambia (huella en `tests/support/reglas-publicadas.sha256`). Si necesitas guardar algo nuevo, busca un nodo ya permitido (como `taller/modulos`).
- **Entrega de cambios (acordado con Brahian)**: los cambios del día se acumulan en commits locales. **No entregues patches por cada cambio**: pregunta antes y genera **un solo patch** con todo cuando él lo pida. **Antes de cada patch corre toda la suite** (`cd tests && npm test`) y entrégalo solo si pasa completa.
- **Pruebas** (`tests/`, excluida del sitio): Playwright Test. `cd tests && npm run instalar` la primera vez; `npm test` (todo en Chrome), `npm run rapido` (sin 3D ni pantallas), `npm run safari` (WebKit, el motor del iPhone), `npm run ver` (informe con traza de lo que falle). `WORKERS=2 npm test` corre archivos a la vez. Los `.mjs` usan `describe/it/before/after` de `tests/support/prueba.mjs`. Cada archivo levanta un servidor que cambia el SDK de Firebase por `tests/support/mock-firebase.js` (memoria, nunca toca la base real) y **aplica las reglas reales** del repo. `tests/ci/pruebas.yml` es el flujo de GitHub Actions listo para pegar.
- **Prueba de carga** (`tests/23-carga.test.mjs`): varios navegadores sobre una misma base simulada con las reglas reales (`support/compartida.mjs`). `CARGA=25 npx playwright test 23 --project=chrome` (25 personas: probado el 2026-12-23). No mide los límites del plan Spark: 100 conexiones a la vez y 10 GB de descarga al mes.
- **Commits** en inglés, en imperativo y descriptivos, como en el historial (`Add delivery date + on-track/delay status to client card…`).
- **Regla de trabajo**: al extender algo, conserva la lógica que ya funciona y agrega las mejoras encima. No reescribas secciones enteras sin necesidad.
- **Checklist antes de push**: abrir las dos páginas, consola sin errores, vista móvil (375 px), buscar un código real en seguimiento y probar el formulario → WhatsApp.
- **Desde Cowork** (carpeta conectada, sin permiso de borrar): usa `git --no-optional-locks status`. Si queda un `.git/index.lock` huérfano, renómbralo (`mv`) o bórralo.

## 4. Marca y sistema visual

Tokens CSS en `:root`. Están duplicados en las dos páginas, así que cualquier cambio va en ambas.

| Token | Hex | Uso |
|---|---|---|
| `--bg` | `#F0EDE6` | fondo |
| `--surf` / `--surf2` | `#F8F5EF` / `#E4DED4` | superficies |
| `--dark` | `#3D3935` | secciones oscuras |
| `--text` | `#544F4B` | texto (color de marca) |
| `--muted` | `#968372` | texto secundario (marca) |
| `--faint` | `#BAB2A8` | detalles |
| `--accent` | `#EBB478` | ámbar (en el manual: `#EBB476`) |
| `--accentdk` | `#A8672F` | ámbar oscuro (marca) |
| `--blue` | `#738595` | azul (marca; solo en index) |
| `--cream` | `#EBE7DF` | crema (marca) |

- **Tipografía de marca**: la primaria es *Smooth Circulars* (solo minúsculas, la del logo) y la secundaria *Gilroy*. En la web se usa **Poppins** (Google Fonts) como sustituto.
- **Estilo**:
  - etiquetas en minúsculas (`.s-label`);
  - títulos `.s-title` con acento en `<em>` (itálica ámbar);
  - animación de entrada `.rev` con `data-d="1…6"` para el retraso;
  - cursor propio en index (`#cur`, `#cur-ring`, `body{cursor:none}`).
- **Breakpoints**: index `1100 / 768 / 480 px`; seguimiento `600 px`.

## 5. Mapa de `index.html`

> **Actualizado 2026-10-19 (rediseño del inicio):** CSS y JS compartidos ahora viven en `css/site.css` y `js/site.js` (los usan `index.html`, `galeria.html` y `proceso.html`).
> Inicio = portada (foto `images/inicio/taller-nicolas.jpg`) → cinta → "Lo que hago" (3 tarjetas) → "Quién está detrás" (Nicolás, Instagram @lacachashouse, cita, carrete `images/testimonios/testimonio-N.jpg`) → contadores → contacto.
> Galería (carrusel + animación 3D) y Proceso son páginas propias. Seguimiento, Proceso y Galería solo se llegan desde el menú. La tabla de abajo describe la versión anterior.

| Ancla / bloque | Contenido | Datos / JS |
|---|---|---|
| `nav#nav` + `#mob` | Links, CTA "cotizar", menú móvil (burger) | `.nav.on` pasados 60 px de scroll (logo claro → oscuro) |
| `section#inicio` | Hero con fondo `Fondo.png` y parallax, texto, 2 CTAs, slideshow a la derecha | `HERO_IMGS` (6 fotos, cambia cada 5 s) |
| `.marquee` | Cinta de servicios | la lista va duplicada para el loop |
| `.intro` | "Cachas House es tu casa…" | — |
| `section#galeria` | 1) intro 3D (cocina armándose) 2) carrusel del portafolio + lightbox `#lb` | Three.js 0.158 (jsDelivr) se carga al entrar o al hacer clic en "galería"; `ITEMS` (67 fotos, auto 5 s, swipe) |
| `section#nosotros` | "Quiénes somos", 2 fotos, badge "3+ años" | `IMG_8172`, `IMG_7593` |
| `.stats` | Contadores 200+ / 3+ / 90 % | `.cnt[data-t]` |
| `section#proceso` | 4 pasos del proceso | — |
| `section#contacto` | Datos + formulario | `#contact-form` → abre `wa.me/573012476888` con el mensaje formateado |
| `section#seguimiento` | Teaser → `seguimiento.html` | — |
| `footer` | Logo blanco, ©, links | año fijo "© 2025" |

**Bloques JS**. Para ubicarlos, busca el comentario marcador `/* ─── NOMBRE`:

- `GALLERY DATA`
- `HERO IMAGE SHOWCASE`
- `HERO PARALLAX`
- `GALLERY CAROUSEL`
- `REVEAL`
- `COUNTERS`
- `CURSOR`
- `NAV`
- `MOBILE MENU`
- `LIGHTBOX`
- `PROJECT TRACKING`: **código muerto**. Empieza con `return;`; la lógica real vive en `seguimiento.html`.
- `FORM → WHATSAPP`
- `KITCHEN ASSEMBLY ANIMATION`

## 6. Mapa de `seguimiento.html`

**Cliente**
- Input `#trk-input` (formato `ABC-123`) y botón `#trk-search-btn`. Si la URL trae `?code=ABC-123`, lo rellena y busca solo.
- `searchProject()` lee `cachas-projects/{CODE}` con `.get()` y llama a `renderCard(p)`. La tarjeta muestra:
  - nombre y cliente;
  - stepper de 7 etapas con barra de progreso y etapa actual;
  - fecha de actualización;
  - entrega estimada con el chip "seguimos on track" o "actualización de plazo" más la razón.

**Admin** (`#trk-admin-toggle` abre el panel)
- **Login**: `tryLogin()` compara el SHA-256 de la contraseña con `ADMIN_HASH` dentro del navegador. No es autenticación real (ver §8).
- **Tabla en vivo**: `startLiveTable()` escucha `cachas-projects` completo (`on('value')`) y `renderTable()` re-dibuja la tabla en cada cambio.
- **Edición inline**: los inputs de texto, teléfono y fecha guardan en `blur` (`set` del campo). El `<select>` de etapa guarda `status` + `updatedAt`.
- **WhatsApp**: arma el mensaje y abre `wa.me/<teléfono>`. En móvil usa emojis con `String.fromCodePoint()`; en desktop usa `*negrita*` / `~tachado~`.
- **eliminar** (con `confirm`) y **+ agregar proyecto** (modal `#trk-modal-overlay` → `createProject()` con `genCode()`).

**Funciones clave**:
- `hashInput`
- `searchProject`
- `renderCard`
- `tryLogin`
- `genCode`
- `startLiveTable`
- `renderTable`
- `esc`
- `openModal` / `closeModal` / `createProject`

## 7. Datos: Firebase Realtime Database

- URL: `https://cachashouse-322a2-default-rtdb.firebaseio.com/`. SDK **compat 9.22.0** vía `<script>` (app + database). Todos los scripts de Firebase deben usar la misma versión.
- Init: `firebase.initializeApp({ databaseURL }, 'cachas-tracking')`. Es una app con nombre que solo trae `databaseURL`; para Auth o Storage hace falta la config completa.
- Nodo: `cachas-projects/{CODE}`

| Campo | Tipo | Ejemplo | Notas |
|---|---|---|---|
| `client` | string | `Juan García` | |
| `project` | string | `Cocina integral` | |
| `phone` | string | `+57 300 000 0000` | se usa para el WhatsApp |
| `status` | number 0–6 | `2` | índice dentro de `STAGES` |
| `deliveryDate` | string | `2026-10-15` | formato `YYYY-MM-DD`. Se parsea con `'T12:00:00'` para que la zona horaria no corra el día |
| `delayReason` | string | `''` | si tiene texto, el cliente ve "actualización de plazo" |
| `updatedAt` | string ISO | `2026-06-01T15:04:05.000Z` | solo cambia al cambiar la etapa |

- **`STAGES`**. Lo que se guarda es el índice, así que **no reordenes ni insertes etapas en medio** sin migrar los datos:
  - 0 Material en corte
  - 1 Material en el taller
  - 2 Ensamble en taller
  - 3 Control de calidad
  - 4 Alistamiento para instalación
  - 5 Instalación en sitio
  - 6 Entrega final
- **Código de proyecto**: `CH.codigoNuevo(usados)` (en `taller/config.js` y `js/cachas-firebase.js`): 3 letras + `-` + 5 caracteres al azar (`ABC-4K7M9`), porque con el código se lee el estado sin iniciar sesión. Los viejos `ABC-123` siguen sirviendo.

## 8. Seguridad (Fase 1 aplicada 2026-09-28)

- Admin entra en `admin.html` con **Google**; solo `cachashouse@gmail.com` y `brahianrinconsanchez01@gmail.com` (lista en `js/cachas-firebase.js` **y** en las reglas: cambiar ambas).
- Reglas (`firebase/database.rules.json`): el cliente solo puede leer `cachas-projects/{CODE}` sabiendo el código; listar, escribir y leer `cachas-private` (teléfonos) requiere ser admin. Verificado: sin sesión → listar 401, escribir 401, leer un código 200.
- Los teléfonos viven en `cachas-private/{CODE}/phone` (migrados).
- `X-Frame-Options`/`X-Content-Type-Options` en `<meta>` no tienen efecto (GitHub Pages no permite headers).
- XSS: usar `esc()` o `textContent` al insertar datos.

## 9. Deuda técnica y mejoras rápidas

- [ ] El mensaje de WhatsApp enlaza a `https://qaeng-br.github.io/cachas-house/seguimiento.html?code=`. Debe ser `https://cachashouse.com/seguimiento.html?code=`.
- [ ] `index.html` carga el SDK de Firebase y tiene el bloque `PROJECT TRACKING` muerto. Hay que eliminar ambos.
- [ ] Quedan restos sin su HTML: handlers de `.filt` (los filtros de la galería ya no existen), `.g-item` y `.trk-code-chip` en index.
- [ ] `images/galeria/` (61 MB) no se usa: borrarla.
- [ ] `fotos/` está en resolución completa (164 MB). Exportar a ~2000 px y ~300–400 KB (JPG o WebP) haría que carguen mucho más rápido.
- [ ] No hay favicon ni etiquetas Open Graph, así que el link compartido por WhatsApp sale sin vista previa.
- [ ] El año del footer está fijo ("© 2025") en las dos páginas.
- [ ] `STAGES`, los tokens CSS y la config de Firebase están duplicados entre páginas.
- [ ] En el panel, `renderTable()` re-dibuja todo con cada cambio. Si otra persona edita al mismo tiempo, el campo que estás editando pierde el foco.

## 10. Recetas

- **Agregar una foto al portafolio**: cópiala a `fotos/` y agrega `{ cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/NOMBRE.jpg', ratio:'4/3' }` en `ITEMS` (index, bloque `GALLERY DATA`). Para que salga en el hero, agrégala también a `HERO_IMGS`.
- **Cambiar textos**: búscalos por el ancla de la sección (tabla del §5).
- **Cambiar el número de WhatsApp**: en `FORM → WHATSAPP` (`wa.me/573012476888`) y en el texto visible de `#contacto`.
- **Cambiar etapas**: edita `STAGES` en `seguimiento.html` (y en el bloque muerto de index, si sigue ahí). Renombrar es seguro; reordenar o insertar obliga a migrar `status`.
- **Cambiar la contraseña admin** (mientras siga el esquema actual): `echo -n 'nueva' | shasum -a 256` y pega el resultado en `ADMIN_HASH`.
- **Emojis en JS**: usa `String.fromCodePoint(0x…)`. Nunca pegues el emoji literal: ya hubo problemas de encoding con eso.
- **Publicar un archivo nuevo que no debe verse en el sitio**: agrégalo a `exclude` en `_config.yml`.

## 10b. App Cachas Taller (carpeta `taller/`)

- App instalable del taller, en su propia carpeta: **cachashouse.com/taller/**. Es una web app (PWA): se instala desde el navegador en Android y iPhone ("Agregar a pantalla de inicio"), sin tiendas.
  - `taller/index.html` (página y estilos), `taller/inicio.js` (une los módulos; ver «Cómo está organizado»), `taller/config.js` (copia de `js/cachas-firebase.js`: si cambias la config o los admins, cambia los dos), `taller/manifest.webmanifest`, `taller/sw.js` (service worker; `CACHE` va en `cachas-taller-v9`), `taller/xlsx.js` (genera Excel), `taller/version.json`, `taller/img/` (íconos; el logo se toma de `images/logo/logo-light.png`).
  - **Cómo está organizado** (módulos ES del navegador, sin build): cada carpeta es una parte y su `indice.js` la une. `app/` (proyectos, inventario, costos, sesión), `cotizar/` (toma de medidas), `biblioteca/` (reglas y despiece), `propuestas/` (variantes, presupuesto, visor, PDF), `planos/`, `tres/` (3D, también lo usa `ver/`). Sueltos: `presets.js`, `operacion.js`, `recordatorios.js`, `compartir.js`. Siguen como scripts normales, sin dependencias: `config.js`, `materiales.js`, `presupuesto.js`, `cotas.js`, `cotizacion-pdf.js`, `xlsx*.js`, `catalogo-madecentro.js`.
    - Lo que se escribe desde varios archivos vive en el `estado.js` de cada carpeta; lo demás es privado de su archivo.
    - De Cotizar, afuera solo se usa **`cotizar/publico.js`** (`import * as Cotizar`). `window.CHCotizar` es solo para las pruebas.
    - Toques y cambios: `cotizar/clics.js`, `clics-mueble.js` y `cambios.js`; cada función atiende lo suyo y devuelve `true` si era para ella. Un botón nuevo va en la función de su tema.
    - Tipos en `taller/tipos.d.ts` (Cotizacion, Espacio, Pared, Parte, Despiece…), con JSDoc en las funciones. No se cargan en la app.
    - `tests/21-codigo` no deja pasar archivos de más de 500 renglones, renglones de más de 200 letras, uso de lo interno de Cotizar, módulos sueltos, archivos que falten en `sw.js` ni errores de tipos.
  - No crear `taller.html` en la raíz: GitHub Pages lo sirve en vez de `taller/index.html`.
  - Rutas por hash: `#proyectos`, `#inventario`, `#historial` (el historial vive dentro de Inventario: selector Tablas | Historial; ya no es pestaña aparte), `#costos`, `#p-CODIGO`, `#cotizar` (y `#cotizar-nueva`, `#q-…`).
- **Actualizaciones**: `sw.js` carga primero de la red (siempre la última versión publicada) y guarda copia para abrir sin señal. **Al publicar un cambio de la app, sube el número en `taller/version.json`**: quien la tenga abierta ve "Hay una versión nueva · Actualizar"; quien la abra de nuevo ya la ve nueva. Si agregas o quitas archivos de la app, actualiza `CODIGO` en `sw.js` y cambia `CACHE` (p. ej. `cachas-taller-v2`).
- **Proyectos que se ven**: solo los creados en la app (los que tienen `taller/avance/{code}`). Los proyectos viejos de `cachas-projects` siguen ahí para el seguimiento del cliente, pero no aparecen en el taller ni en Costos.
- **Avisos de comentarios**: contador de comentarios nuevos (pestaña Proyectos y tarjeta; lo leído se guarda en `localStorage` de cada celular), aviso dentro de la app y notificación del celular si dieron permiso y la app sigue abierta o en segundo plano (`sw.js` abre el proyecto al tocarla). Con la app cerrada no llegan: haría falta FCM + Cloud Functions (plan Blaze). Después de comentar salen botones de WhatsApp: al grupo y, si quien comenta no es jefe, directo al revisor (`config/reviewerName` y `reviewerPhone`).
- **Datos**: todo en Firebase, en vivo para todos. Sin señal la app abre y muestra "Sin conexión"; lo que se registre se envía al volver la conexión (mientras la app siga abierta).
- Entrada: usuario + PIN del equipo (mismos usuarios del portal) o Google para admins. Usa una app de Firebase con nombre `taller`, así su sesión no se cruza con el portal ni con el panel admin.
- **Jefes del taller** = usuarios con rol **★ jefe** (supervisor) en el panel admin, más los admins con Google: crean/editan proyectos (nombre, número de módulos y estimado de días de Nico), agregan módulos, marcan entregado, cambian la etapa y ven **Costos** (la regla de `taller-costos` también pide rol supervisor).
- **Editar / eliminar proyecto** (jefes): botón "✏️ Editar proyecto" centrado debajo del nombre; dentro de la hoja de edición, "🗑 Eliminar este proyecto" (con confirmación) borra `taller/avance`, `taller/comentarios`, `taller-costos`, el WhatsApp (`cachas-private/{code}/phone`) y sus marcas en `taller/modulos`; así sale del taller. El registro de seguimiento del cliente (`cachas-projects/{code}`) con las reglas publicadas solo lo borra un admin con Google (si eliminas como admin, se borra también). El historial del inventario se conserva.
- **Quién terminó cada módulo**: al tocar "+ Terminamos un módulo" sale una hoja con opciones fijas `QUIEN_FIJOS` (Tomás, Wilmer, Nicolás) + "Otro" (escribe el nombre); viene marcado quien inició sesión si está en la lista; se pueden marcar varios. Se ve en el detalle y sale en el CSV; quitar un módulo borra su registro.
- **Nodo `taller/modulos` (reusado, sin tocar las reglas)**: era el nodo de módulos de la primera versión y las reglas publicadas lo permiten al equipo (`name`, `done`, `order`, `updatedBy`, `updatedAt`, …). Ahora guarda: `term_{code}/{id}` = quién terminó cada módulo (`name` = nombres, `order` = número de módulo, `updatedBy` = quién registró) y `ok_{code}/{idComentario}` = comentario solucionado (`updatedBy` = quién dio Ok). `terminadosDe()` y `resueltoDe()` los leen.
- **Comentarios**: campo de una línea que crece; botón **Ok** en cada comentario para marcarlo solucionado (cualquiera del equipo; se guarda en `taller/modulos/ok_{code}`; se puede volver a pendiente). El encabezado muestra cuántos quedan pendientes y el CSV trae el estado.
- **Estimado del equipo**: se puede editar (✏️ Editar) mientras el armado está en curso; en proyectos terminados solo los jefes.
- **Resto del equipo**: marca módulos hechos (+ / −), pone el estimado del equipo al tocar "Iniciar armado", comenta y maneja el inventario.
- **Tiempos** (`taller/avance/{code}`: `total, hechos, diasNico, diasEquipo, inicio, fin`): días hábiles lunes a sábado contando el día de inicio. `inicio` = cuando el equipo inicia (o al marcar el primer módulo); `fin` = cuando hechos llega al total. La lista de proyectos muestra métricas de Nico vs equipo vs real en los proyectos terminados. (El nodo `taller/modulos` de la versión anterior ya no se usa.)
- **Historial**: cada movimiento dice quién fue ("👤 Wilmer sacó 2 tablas para Cocina…", con el nombre del usuario que inició sesión; `quienHizo()`).
- **Materiales del proyecto** (sección "Materiales" en el detalle; `taller/materiales.js` interpreta, `taller/xlsx-leer.js` lee el .xlsx en el navegador con `DecompressionStream`): un jefe sube el **Excel de cortes** (formato en `docs/formato-excel-cortes.md`; en el futuro lo generará un flujo automático) → vista previa → se guarda en `taller/materiales/{code}` (`info`, `items` agrupados por color + grosor + medida, `log`). Subir otro Excel reemplaza la lista y conserva las marcas de las líneas iguales.
  - **Recepción** (desde la etapa `ETAPA_RECEPCION` = "Material en el taller"; antes solo se ve): cada línea con botones grandes **✓ Llegaron N** / **✕ Falta** (cuántas llegaron, "4 de 6", + comentario opcional); se puede **Cambiar** en otra revisión. Pestañas Madera / Herrajes y otros, filtros Por revisar / Faltan / Llegaron, y "marcar todo lo pendiente". Lo marca todo el equipo; la lista la suben los jefes (reglas).
  - **Faltantes con sobrantes**: si falta madera y en sobrantes hay una tabla del mismo color (y grosor) que alcanza (`sobranteParaMat()`, misma lógica de `cercania()`), aviso en el proyecto con **Usar esta tabla** (sale de sobrantes con el proyecto y cubre el faltante: `deSobrantes`, `usoSobrante`) y **WhatsApp** al revisor (`config/reviewerPhone`).
  - **Inventario del proyecto**: lo recibido (`recibido − aSobrantes`), aparte del inventario de sobrantes, con buscador por color o medida. **→ Sobrantes** pasa madera al inventario del taller (cada tabla con su ID consecutivo, o sin ID juntas) y deja un movimiento `tipo: 'traslado'` con `origen` / `destino` / quién en `taller/movimientos` (el historial dice "👤 Tomás pasó 1 tabla de Proyecto X → Sobrantes del taller").
- **Inventario**: selector **Tablas | Otros | Historial** (`#inventario`, `#otros`, `#historial`). **Tablas**: melamina RH. Color (lista `CATALOGO` de Madecentro, con buscador que filtra el desplegable; si no está, pasa a "Otro color"), alto y ancho en mm (vacíos al crear), grosor opcional en mm (`grosor`, admite decimales; misma medida con distinto grosor es otra tabla) y cantidad. La lista se agrupa por color; al tocar un color se despliegan todas sus medidas. Cada cambio de cantidad usa transacción y deja registro en el historial.
- **Tablas en 0**: no se muestran ni cuentan. Al llegar a 0 (sacar o corregir) la tabla se borra de `taller/inventario` (el movimiento queda con la nota "Se acabó"); si era la última de su color queda guardada en 0 y oculta, para que el color siga en la lista como "agotado" con su "+ Otra medida" (una tabla nueva igual se suma a esa). No salen en el Excel.
- **ID de la tabla** (opcional): **número + letras del color** (2 letras; Cartagena 3: CTG), sin repetir. Las letras salen del color con `codigoColor()`: cada color del catálogo tiene sus 2 letras propias en la tabla fija `CODIGO_COLOR` (no cambiarla: los IDs guardados dependen de ella; dos palabras → iniciales, una palabra → 2 primeras letras, y si chocaba, primera letra + siguiente letra libre: Capri CA / Cartagena **CTG** (3 letras, pedido del taller) / Cannolo CN, Gales GA / Galápagos GL, Macadamia MA / Mamba MB, Nácar NA / Náutico NU). Un color nuevo del catálogo se agrega a esa tabla con letras que no estén usadas; los colores escritos a mano reciben letras libres automáticamente. `formatoId()`: "02", "2" o "02TAUPE" → 02TA; sin número no es válido. Debajo del campo se ve "Quedará: 02TA" y se sugiere el siguiente libre (`siguienteId()`). No deja guardar un ID que ya tiene otra tabla (mismo ID + misma medida se suma). Va en `material = 'Melamina|ID'` (sin tocar las reglas); `idDe()` lo lee. Se ve en el recuadro verde (`.tid`), se busca, sale en la hoja de sacar, el historial y el Excel. **`corregirIds()`**: la primera vez que un jefe abre la app en la sesión, los IDs guardados con otro formato o repetidos se pasan al formato (conservando su número si se puede; si no, el siguiente libre) y queda "ID corregido: X → Y" en el historial.
- **Buscador de Tablas con modo** (`#i-modo`): **🎨 Por color** (texto: color, marca o ID; también entiende "2222x345") o **📏 Por medida** (casillas alto × ancho + selector de color opcional `#i-mcolor` con los colores que tienen tablas: muestra solo las más cercanas de ese color; sin medida muestra ese color).
- **Orden**: dentro de cada color las tablas van por número de ID (01, 02, 10…; `numId()`), las sin ID al final por medida. El Excel usa el mismo orden.
- **ID puesto de una vez**: al crear una tabla el campo ID trae el siguiente libre del color (`tidAuto`); cambia con el color mientras no lo toques, se selecciona al tocarlo para reemplazarlo y se puede borrar (sigue siendo opcional). Al editar no se le pone ID a una que no tenía.
- **Varias tablas en una pantalla** (casilla "Varias tablas", solo al crear): filas con ID (consecutivos automáticos que se corren para no chocar con los escritos a mano), cantidad, alto y ancho; el grosor es común. Filas vacías se ignoran; los errores dicen qué tabla. `guardarVarias()` / `guardarNueva()`.
- **Buscar por medida** (buscador de Tablas): "2222x345" (también ×, *, "por", al revés o con color: "nogal 2222x345") muestra todas las tablas con cantidad de la más cercana a la más lejana (distancia entre medidas, contando la tabla girada) y si alcanza y cuánto sobra; un solo número ("2440") busca la medida más parecida en alto o ancho. `buscaMedida()`, `cercania()`, `cercanasHtml()`.
- **Otros elementos** (herrajes, cantos, tornillería, pegantes, herramientas, otros; `CATS_INV`, unidades en `UNIDADES`): sin tocar las reglas publicadas se guardan en `taller/inventario` con `material = 'Categoría|unidad'`, `color` = nombre, `marca`, `tipo = 'estandar'`, `largo = ancho = 1` (no se usan). `esMadera()` separa tablas (`material = 'Melamina'`) de otros. Se sacan / entran con la misma hoja y quedan en el mismo historial; un elemento igual (nombre, marca, categoría y unidad) se suma.
- **Descargar inventario en Excel** (todo el equipo; botón en Tablas y en Otros): abre una ventana con casillas en árbol (Todo › Madera › cada color, cada categoría de otros › cada elemento, e Historial). Cada categoría marcada sale en su **propia hoja** del .xlsx (Madera: color, marca, alto, ancho, grosor, cantidad, estado y total; otras: elemento, marca, cantidad, unidad, estado; Historial: solo los movimientos de lo marcado, o todos si está todo). El .xlsx se arma en el navegador con `taller/xlsx.js` (ZIP sin compresión, sin librerías); en el celular se comparte. Pruebas: `tests/support/xlsx-leer.mjs` lo lee.
- **Aviso al cliente por WhatsApp**: el proyecto guarda cliente (`cachas-projects/{code}/client`) y su WhatsApp (`cachas-private/{code}/phone`, solo jefes). Al cambiar la etapa o marcar entregado, la app ofrece "Avisar por WhatsApp" con el mensaje listo (etapa + link de seguimiento) o "No avisar": solo se envía si el jefe quiere. Sin número, pide agregarlo en Editar proyecto.
- **Panel admin → equipo**: crear, nuevo PIN, ★ jefe, desactivar y **borrar** (borra la cuenta de acceso usando el PIN guardado en `team-private`; si no hay PIN, solo quita el perfil y el usuario queda en Firebase → Authentication).
- **Cotizaciones · toma de medidas** (pestaña **Cotizar**, solo jefes; `taller/cotizar/` + `taller/cotizar.css` + `taller/biblioteca/`; rutas `#cotizar`, `#cotizar-nueva`, `#q-{id}`, `#q-{id}/{espacio}`). Pensado para iPad con lápiz y celular.
  - **5 preguntas** (`vWizard`): cliente, ubicación, qué incluye (cocina, closets con contador de cuartos, mueble de TV, otro), color de la madera (catálogo) y teléfono opcional (link de WhatsApp). Crea un espacio por cada cosa: Cocina, Closet principal, Closet cuarto 2…
  - **Por espacio**: **1 Forma** (plantillas por tipo: lineal/una pared, L, U, paralela, isla, dibujar libre; `plantilla()`), **2 Planta** (vista desde arriba en SVG: escribir la medida de cada pared y Enter pasa a la siguiente; flechas al final para seguir la pared; ✏️ Dibujar con dedo o lápiz, que siempre dibuja; elementos fijos `BLQ` — nevera, estufa, lavaplatos, horno, ventana, puerta, columna, punto de agua, toma — se tocan y se ponen en la pared con ancho y "desde el inicio"; franja de muebles con el fondo del tipo; espacio libre por pared `libresEn()`), **3 Frente** (cada pared: largo, alto del techo, zonas bajos/alacenas/closet/mueble, ventanas y puertas con altura). Closet/TV de una pared van directo al frente. "Listo · espacio medido ✓" exige todas las medidas.
  - **Biblioteca de módulos** (`taller/biblioteca/`, `CHBiblio`): reglas del taller del cuestionario de Nicolás (`R`, resumidas en `docs/biblioteca-modulos.md` con los pendientes por confirmar) y módulos tipo lego con despiece (`MODULOS.closet`, `MODULOS.maletero`; siguen los de cocina uno por uno). Los altos y fondos de la toma de medidas salen de ahí (bajo 800 + zócalo 100 + mesón = 920, alacenas a 600 del mesón y hasta el techo, closet fondo 600).
  - **Frente de cocina** (`svgCocina`, `panelCocina`): cada pared se reparte en módulos de la biblioteca (`distribuirCocina`): bajos, alacenas y torres con su interior (cajones con cubiertero, entrepaños, platero, horno, canastas, magic corner); se cambia el tipo de cada módulo y cuántos van en cada espacio libre; "Ver con puertas" y "Ver despiece de esta pared". La estufa, el lavaplatos y el horno se ven de frente solo como una línea sobre el mesón. Se guarda en `paredes[id].mod = { n, b, a, puertas }`.
  - **Mueble de TV** (`svgTV`, `panelTV`, `distribuirTV`): módulos (por defecto 3: dos con puertas y uno vacío; puertas, vacío, abatible, cajón, 2 cajones, abierto), ancho / alto / fondo, altura desde el piso (0 = sobre zócalo; flotante lleva listón con chaflán y soportes) y posición con las flechas (`moverTV`), tamaño del TV en pulgadas, y recubrimiento de pared con listones (ancho y alto a cubrir, desde el piso, ancho del listón, separación en mm, tablero de fondo). Se guarda en `paredes[id].tv`.
  - **TV**: el recubrimiento se corre con sus propias flechas (`moverRec`, `recX` / `recDesde`) y se puede agregar un **mueble vertical** a la izquierda, derecha o a los dos lados (`vLado`, `vTipo`, `vAncho`, `vAlto`, `vPiso`, `vFondo`; `CHBiblio.VERTICAL`, `moduloVertical`).
  - **Módulos sueltos** en cualquier pared (`paredes[id].sueltos`, `CHBiblio.SUELTOS` / `moduloSuelto`): bajo, alacena, torre, cuerpo de closet, maletero, módulo de TV o mueble vertical; tipo, medidas, posición con flechas (`moverSuelto`) y despiece propio. Se ven en verde (S).
  - **Color con más detalle**: al elegir un color se ve la muestra grande y "Ver más detalle" abre la foto de la textura y un ejemplo del catálogo (`taller/catalogo-madecentro.js`, desde el CDN de Madecentro; sin internet dice que la foto se ve con internet) con enlace al producto.
  - **Todo lo que se mueve tiene flechas**: elementos fijos, mueble de TV, el TV (`moverPantalla`, `tvX` / `tvY`), cada mueble vertical (`moverVertical`, `vX` / `vP` por lado), recubrimiento y módulos sueltos. Los módulos de cocina y closet se reparten solos (no se arrastran).
  - **Choques** (`piezasFrente`, `choquesDe`, `choquesEsp`): si algo que se mueve queda encima de otro mueble, de una puerta / ventana / columna o fuera de la pared, se pinta en rojo con "⚠ se cruza", sale el error en el panel, el espacio dice "⚠ Muebles cruzados" y no deja marcarlo medido hasta corregirlo. Los elementos fijos del piso (`SUELO`: nevera, estufa, lavaplatos, columna, puerta) tampoco se pueden superponer entre sí: en rojo en la planta (`.cruce`, `errPlanta`) y en el frente (el horno no cuenta: puede ir bajo la estufa).
  - **Medidas entre elementos cercanos**: en la planta se ven también los espacios de menos de 250 mm (`.cz-libt.corto`), en el frente los espacios entre elementos fijos del piso (`svgDistancias`), y el panel del elemento dice cuánto hay hasta el vecino de cada lado (`distBloque`).
  - **Campana empotrada** (alacena `campana`): ancho 60 / 70 / 80 cm y alto 8 / 9 / 10 cm (`paredes[id].mod.campana = { w, h }`, `R.campana`); el mueble no lleva piso: laterales, techo y un entrepaño que sostiene la campana, con puertas arriba.
  - **Closet: cajones y entrepaños por cuerpo** (`planCloset`, contadores `data-ccj` / `data-cen`, `paredes[id].cl.cj[i]` / `cl.en[i]`): máx. 4 cajones en un grupo de hasta 900 mm, cada uno con 80 mm útiles; entrepaños con mínimo 300 mm libres, hasta que no caben. Cambiar la distribución vuelve a los valores de esa distribución.
  - **TV**: flotante por defecto a 350 mm (35–40 cm); los verticales descansan sobre el mueble (sin zócalo, `apoyo: 'mueble'`); tabla detrás del TV 200 mm más grande por cada lado (`tabla`, se puede quitar) y medida del TV en mm editable (`tvW` / `tvH`; las pulgadas vuelven a la estándar). Tocar un módulo, vertical, el TV o el recubrimiento en el dibujo lleva a sus controles y los resalta (`irA`, `data-foco`).
  - **Unión**: no se cuentan minifix, tornillos ni tapatornillos; por proyecto va un pegante (`R.porProyecto`, se muestra en la cotización y bajo cada despiece).
  - **Dos colores** (`e.color2`, "Color de arriba" en la forma y en el panel de cada pared; `color2Esp`, `selColor2`): arriba = alacenas (cocina), maleteros (closet), verticales + tabla + listones (TV), y sueltos alacena/maletero. Patrón SVG `#cz-madera2` / clase `.mad2` (`MAD2`; `MADB` = abajo; `arribaDe(zona, m)` en `grupoMod`). El despiece se parte por color (en cocina por cada color usado; en closet y TV "Abajo · color" y "Arriba · color", `despPorColor`; `despieceTV(lay, 'abajo'|'arriba')`).
  - **Ventanas**: en cocina la ventana nueva va por defecto entre los bajos y las alacenas (piso 1000, alto 1000); donde está no van muebles, y si encima caben 30 cm va una alacena corta "sobre la ventana" (`sobreVentana` en `distribuirCocina`). En closets, debajo de cada ventana se puede poner un mueble (`paredes[id].cl.bv[idVentana]` = tipo de `BAJO_VENTANA`; `moduloBajoVentana`: bajo con techo en vez de amarres).
  - **Esquinas de cocina en L / U**: ahí solo va el esquinero mágico (`zonasEsq`: `ESQ_ANCHO` = 1000 mm al final de la pared que llega, fondo del bajo + 20 al inicio de la otra; marcada con línea roja punteada en la planta, `.cz-esqz`). Nevera, lavaplatos, estufa y horno (`NO_ESQ`) no se dejan poner ahí: al colocarlos se corren al lado, si se escribe la medida se rechaza (`enEsquina` en `guardarBloque`) y las flechas no entran. Si algo queda en la esquina (p. ej. se agregó una pared después) sale en rojo y no deja seguir (pieza `esq` en `piezasFrente`).
  - **Color por módulo**: en la cocina cada bajo o alacena puede tener su color (🎨 en la fila o tocarlo en el dibujo; `paredes[id].mod.col[key]`), y cada módulo suelto también (`sueltos[i].color`). Patrones `#cz-mc-N` / clase `.mcN` (N = índice en `MUESTRAS`). El despiece de la cocina sale separado por cada color.
  - **Walking closet** (`cl.tipoP = 'walkin'`): sin puertas ni bisagras (maleteros tampoco), se ve el interior aunque esté "con el color".
  - **Abiertos y vitrinas**: en "Ver con puertas" se ve el hueco (`.cz-hueco`), no una puerta de madera; solo se esconde lo que queda detrás de una puerta de madera. Nichos, vitrinas y partes abiertas (cocina, TV, verticales) llevan **cinta LED en los 2 laterales** (`led()` en biblioteca, herraje en metros, `.cz-led`).
  - **Medidas al mover**: con un elemento seleccionado se ven cotas a cada lado (hasta el vecino o la punta de la pared) en la planta y en el frente (`ladosDe`, `.cz-dist.on`); en el frente siempre se ven los espacios entre elementos del piso (`vecinos`).
  - **Ver con puertas** es del espacio (`e.cerrado`, todas sus paredes): puertas, frentes y cajas con la textura de la madera elegida (patrón SVG `#cz-madera` con `img/colores.jpg`) y sin el interior.
  - **Esquinas de cocina**: la pared que llega a la esquina va hasta el final con esquinero magic corner abajo y alacena esquinera arriba (la parte tapada se marca "esquina"); la otra pared muestra el lado del esquinero.
  - Bajos (B) y alacenas (A) se distinguen por color en la lista y en el dibujo (`.kb` / `.ka`).
  - **Borrar cotización**: 🗑 en cada tarjeta de la lista y en el encabezado de la cotización, con confirmación (`borrarCot`).
  - **Colores con muestra**: `img/colores.jpg` (6 × 6 recortes de las fotos de textura del catálogo de Madecentro, en el orden de `MUESTRAS` en cotizar/datos.js); `muestra(nombre)`.
  - **Frente de closet**: la pared se reparte en cuerpos (`distribuirCloset`: rellenos de 40 mm, cuerpos iguales de máx. 1000 mm, maletero arriba, siempre una cajonera) y se dibuja cada uno con entrepaños, cajones y tubos (`interior()`); se cambia el número de cuerpos, la distribución de cada uno y sus cajones y entrepaños, "Ver con puertas" y "Ver despiece de esta pared". Puertas batientes o corredizas. Se guarda en `paredes[id].cl = { n, dist, puertas, tipoP, cj, en, bv }`.
  - **Elementos fijos con flechas** (`dpad`/`mover`, 50 mm por toque, mantener = repetir): en la planta a lo largo de la pared, en el frente también arriba/abajo (altura desde el piso).
  - El paso de color no muestra cuántas tablas hay en el taller.
  - **Sin internet**: todo se guarda primero en el equipo (`localStorage` `ch-cotizaciones-v1`, con `pend`) y se sube a `taller-cotizaciones/{id}` (`datos` = JSON del objeto, más `cliente`, `ubicacion`, `estado`, `actualizado`, `por`) cuando `.info/connected` está en true. Gana la versión más reciente (`actualizado`); si otro equipo la borra, se borra aquí. Indicador "Sin internet / Subiendo / Todo sincronizado ✓".
  - **Entrar sin internet**: el perfil del usuario (`users/{uid}`) se guarda en el equipo (`ch-perfil-{uid}`); si `get()` falla por red se usa ese (la sesión de Firebase Auth ya queda guardada).
  - **Diseños listos** (`taller/presets.js`, `CHPresets`; galería en el paso Forma): 15 puntos de partida (cocina, closet, TV) que son reglas, no dibujos: ponen elementos y módulos según las medidas reales. Mientras nadie cambie el diseño a mano (`e.preset`, `e.huella`), escribir otra medida lo reacomoda (`conMedida` → `reacomodar`). Fotos en `taller/img/presets/`, hechas con el mismo 3D: `cd tests && node herramientas/presets.mjs [id]`. La prueba `13` los recorre todos con muchas medidas: sin choques ni módulos cruzados.
  - **Lo que ve el cliente**: la pestaña Cotizar se muestra en la visita, así que **ahí nunca van precios, costos, láminas ni despiece** (lo revisa `tests/15`). Todo eso está en Proyectos.
  - **Por tarjetas**: planta (Medidas, Fijos) y frente (Pared, Muebles, Colores, Sueltos, Resumen…) se llenan con Atrás / Siguiente (`tarjetas`, `destino`, `clavesFrente`, `seccionesFrente`); en closet «Por dentro» va un cuerpo a la vez; tocar el dibujo abre su tarjeta; «Ver todo junto» queda en `ch-cz-todo`.
  - **Medidas**: casilla en el frente → `taller/cotas.js` (`CHCotas`) acota el marco de `escena(e)` como un plano; en el 3D el botón Medidas muestra solo lo general.
  - **Propuestas** (`taller/propuestas/`, ruta `#q-{id}/propuestas`, con todo medido): 3 variantes por espacio (`variantes(e)`: A la del jefe, B y C cambian módulos, nunca medidas ni elementos fijos); `e.var` guarda la elegida. **«Cotización finalizada»** (`finalizar`) deja `estado: pendiente`, crea el link del 3D y baja el PDF.
  - **En Proyectos** (`taller/operacion.js`, `CHOperacion`, ruta `#c-{id}`, solo jefes): «Cotización creada» con Resumen, Costos, Despiece y Planos. No se escribe en `cachas-projects` (se lee con el código). «Pasar a proyecto en progreso» crea en una sola escritura proyecto, módulos, días, materiales por recibir, valor (`taller-costos`) y WhatsApp (`crearProyecto` en app.js); queda `estado: aceptada` y `c.codigo`.
  - **Planos de taller** (`taller/planos/`, `CHPlanos`): una sola hoja por módulo, completa (si no cabe se ensancha la columna y luego baja la letra), como las láminas de LayOut: armado sin puertas con el nombre de cada pieza (`armado.js`: cajas en mm → dibujo en perspectiva), «Dónde va» (`ubicacion.js`: el espacio en líneas con ese mueble en rojo), cajones aparte, frente por dentro, puertas, corte lateral, piezas, herrajes y notas. Los módulos iguales van en una sola hoja (`juntas`). El PDF empieza con el 3D del espacio y el plano de cada pared. Si se agrega una pieza a la caja, agregarla en `piezasDe`; `tests/19` revisa que el dibujo y la lista coincidan.
  - **Excel de cortes** (`taller/cortes.js`, `CHCortes`; botón en Despiece): el formato exacto de la empresa de corte (hojas `cortes` y `Herrajeria`, ver `docs/formato-excel-cortes.md`), con ranurados, reengruese y chaflán en SERVICIOS ESPECIALES. `CHMateriales` lo lee igual.
  - **Reglas de despiece sacadas de proyectos reales**: tabla en `docs/biblioteca-modulos.md`; `tests/22` compara módulos con lo que ya se cortó. No cambiarlas sin un caso real.
  - **Colores por módulo**: casilla en cada módulo o tocándolo en la tarjeta Colores (`ui.marc`, `barraColor`); se guarda en `z.mod.col`, `z.cl.col` (`c0` cuerpo, `m0` maletero, `pc` corredizas) o `z.tv.col` (`m0`, `vizq`, `tabla`, `rec`).
  - **Cajones del closet**: `cl.cy[i]` = altura del grupo (`lugarCajones` en biblioteca): borde de arriba máximo 90 cm; con pocos empieza arriba.
  - **Link del 3D** (`taller/compartir.js` + `ver/`): `taller-ver/{clave de 22}` = `{ datos, creado, vence }`, unos 7 KB sin precios ni datos personales; se lee solo con la clave y vence a los 90 días. `ver/` reutiliza `taller/tres.js`.
  - **Recordatorios** (`taller/recordatorios.js`): cotizaciones sin cambios a los 5, 10, 15, 30 y 60 días (luego cada 30), en Proyectos. `c.movido` = último cambio real; «Seguir esperando» solo apunta `c.rec`.
  - **3D** (`taller/tres.js`, `CHTres`; three.js r160 en `taller/vendor/`, se carga al abrirlo): `escena(e)` arma la escena con las MISMAS funciones del 2D (`cocinaDe`, `closetDe`, `tvDe`, `moduloX().it`) y los mismos colores; no hay un modelo aparte. Tocar abre y cierra puertas y cajones; botones Abrir puertas, Luces, Noche, P1…, Guardar foto. "Ver en 3D" también en Planta y Frente. Luz bajo alacenas y dentro del closet por defecto (`e.led = false` la quita; cuenta en el presupuesto). Texturas: recorte de `img/colores.jpg` y, con internet, la foto del catálogo.
  - **Presupuesto** (`taller/presupuesto.js`, `CHPresu`; días = 1,5 × láminas; bisagras click on o inox; mesón en piedra como opción aparte del total): despiece → láminas por color (media lámina, 15 % desperdicio), cantos y pegado por metro, herrajes, LED, trabajadores. Total = (costo + imprevistos 5 % + herramientas 2 %) / (1 − ganancia 25 %), editable por cotización (`c.presu`). Días sugeridos: 3 h por módulo.
  - **PDF del cliente**: `propuestas/pdf-cotizacion.js` (encabezado, hojas, presupuesto) y `propuestas/pdf-espacio.js` (cada espacio prueba tamaños hasta llenar el alto que le toca y nunca se parte). Los renders van con `papel` (`CHTres.foto`): sin fondo ni pared, sobre el color de la hoja y recortados. `cotizacion-pdf.js` solo tiene la base (jsPDF, letra, frentes).
  - **Lista de precios** (`#cotizar-precios`): **no se sube ningún archivo**. Los precios de proveedor vienen en `taller/propuestas/precios-base.js` (público, autorizado), que sale de **`costos.md`** (en la raíz del repo, público y **sin** mano de obra ni costos fijos; el completo está en los docs del proyecto de Claude y en lo que descarga la app, y ese **nunca va al repo**): cuando Brahian pase uno nuevo, `cd tests && node herramientas/costos.mjs ruta/costos.md` (reescribe `precios-base.js` y el `costos.md` público), subir `version.json` y correr las pruebas. Mano de obra, costos fijos y administrativos (`PRIVADAS`) se escriben una vez en la app y viven solo en Firebase; sin ellos (`faltaBase`) no hay totales ni PDF. En `taller-precios` se guarda solo lo que difiere de la base (`{precios, empresa, base}`), con transacción que mezcla lo de cada jefe. Lo guardado sin `base` viene del Excel viejo: de ahí solo se toma lo privado.
  - **PDF** (`taller/cotizacion-pdf.js`, `CHPdf`; jsPDF y Poppins en `taller/vendor/`): formato del Cotizador de Cachas House más renders del 3D (cerrado y por dentro), acabados, dibujo con medidas y cuadro de aceptación. No lleva costos ni ganancia. Baja al tocar «Cotización finalizada» o desde Proyectos; lleva el link del 3D.
  - **De izquierda a derecha**: toda pared se mide parado frente a ella. "Muebles al otro lado" recorre la pared al revés (`invertirTramo`) y la paralela va a 180°, así el frente 2D coincide con el 3D. En closets en L / U la segunda pared arranca después del fondo de la primera (`libresCloset`); la isla no lleva alacenas.
- **Talleres separados**: quien no tiene campo `taller` en `users/{uid}` es de Cachas House (Nicolás, Ale, Brahian, Tomás, Wilmer) y usa los nodos de siempre; quien lo tiene solo lee y escribe en `talleres/{id}/…`, con las mismas reglas (`node firebase/talleres.mjs` las copia: córrelo después de cambiar cualquier regla de la raíz y actualiza `tests/support/reglas-publicadas.sha256`). En la app, `CH.baseDe(db)` pone el prefijo y `CH.enEquipo(clave)` separa lo guardado en el equipo. Se crean en admin.html (Crear usuario → Taller → «+ Taller nuevo»). Pruebas en `tests/20`.
- **Desactivar y borrar** (admin.html): desactivar a una persona (`users/{uid}/active = false`) o a un taller (`talleres/{id}/info/activo = false`) cierra el acceso por reglas y la app saca a quien esté adentro (`vigilarAcceso` en `app/sesion.js`); no borra nada. Borrar un taller elimina cuentas, PIN y `talleres/{id}` en una sola escritura, escribiendo el nombre para confirmar. Borrar a la última persona de un taller borra el taller. En Cachas House borrar a alguien nunca borra proyectos. El admin no puede leer los datos de otro taller, solo su `info`, y borrarlo completo.
- **Qué se descarga**: la lista de proyectos y el avance van completos (pesan poco); comentarios y módulos terminados solo de los proyectos en curso o entregados hace menos de 60 días; materiales y planos, solo del proyecto abierto (`app/descargas.js`).
- **Partes y marca** (`taller/config.js`): `MODULOS` enciende o apaga proyectos, inventario, costos y cotizar (cada una funciona sola, `tests/18`); `MARCA` tiene nombre, teléfono, web, lema y logo.
- **Seguridad**: `taller/index.html` y `ver/index.html` llevan Content-Security-Policy (nada de scripts en línea; si se agrega un servidor nuevo hay que ponerlo ahí). Todo texto va con `esc()` (`tests/17` mete HTML en todos los datos y recorre la app). Al salir, `olvidarEquipo()` borra del equipo clientes y precios ya subidos.
- **Costos** (`taller-costos/{code}`: `valor`, `abonos/{id}`, `gastos/{id}` con `monto, cat, fecha, nota, autor`): reparto fijo `REPARTO` = 60 % materiales y gastos, 20 % mano de obra, 20 % ganancia. Categorías de gasto en `CATS` (madera, materiales, transporte, mano, otros; solo `mano` cuenta como mano de obra). Ganancia real = valor − gastos. En la hoja de costos, las barras de materiales y mano de obra comparan lo gastado con **lo que el cliente ya pagó para esa parte** (`cobMat`, `cobMano`): "Quedan" = cobrado − gastado (se mueve con cada abono y cada gasto), con "falta cobrar" y "pasó el presupuesto" cuando aplica. **Cobros del cliente**: el anticipo esperado es el 60 % (materiales); todo lo que el cliente pague por encima del anticipo se abona primero a la mano de obra (20 %) y después a la ganancia (20 %) (`cobros` en `cuentas()`). Un abono no puede hacer que lo cobrado pase del valor del proyecto, y el valor no puede bajar de lo ya abonado (validado en la app). **CSV por proyecto** (jefes): botón en el detalle del proyecto y en su hoja de costos; `exportarCSV()` arma resumen, tiempos, dinero, reparto, abonos, gastos, tablas usadas y comentarios; separado por `;` con BOM para Excel en español; en el celular usa compartir.

## 11. Roadmap

1. **Portal de constructores**: acceso a los proyectos en curso, fotos y novedades con aprobación del admin. Ver `docs/plan-portal-constructores.md`.
