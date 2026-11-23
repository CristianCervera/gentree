# gentree

Frontend de **GenTree**, un generador de árboles genealógicos colaborativo.
La API vive en el repositorio [`gentree-back`](https://github.com/CristianCervera/gentree-back).

## Funcionalidades

- **Cuentas**: registro con usuario y contraseña o acceso con Google.
- **Árboles genealógicos**: cada usuario puede crear varios árboles, empezando por sí mismo
  o por cualquier otra persona. Son privados por defecto.
- **Personas como nodos**: nombre y sexo (obligatorios); apellidos, fechas de nacimiento y fallecimiento (exactas o solo el año), breve descripción y foto, opcionales.
  Desde la ficha de una persona se añaden progenitores, parejas, hijos y hermanos en cualquier
  momento, o se relaciona con alguien que ya está en el árbol.
- **Nombre, dos apellidos, sexo, fecha de nacimiento y fallecimiento** por persona (todo opcional salvo el nombre).
  La ficha muestra la edad actual o la edad al fallecer, y las tarjetas el periodo de vida («1920 – 1998»).
  Los apellidos se **heredan** al crear familiares siguiendo la norma española (se pueden cambiar):
  - *hijo/a*: primer apellido de cada progenitor, primero el del padre si se conoce el sexo
    (con botón para intercambiar el orden);
  - *hermano/a*: los mismos apellidos;
  - *progenitor*: el padre recibe el primer apellido y la madre el segundo; sin sexo, el apellido
    que todavía no aporta ningún progenitor;
  - *pareja*: sin herencia.
- **Buscador, menú contextual y atajos de teclado** en el editor (pulsa `?` para verlos), y ficha
  arrastrable en móvil.
- **Visualización automática** con [Vue Flow](https://vueflow.dev) + [dagre](https://github.com/dagrejs/dagre):
  las parejas se unen con un punto naranja del que cuelgan sus hijos; zoom, desplazamiento y minimapa.
- **Compartir** árboles con otros usuarios en modo *solo lectura* o *puede editar*.
  Los cambios se ven en tiempo real.
- **Mensajes** directos entre usuarios en tiempo real (Socket.IO), con no leídos,
  confirmación de lectura e indicador de "escribiendo…".
- **Español e inglés** ([vue-i18n](https://vue-i18n.intlify.dev)). Antes de iniciar sesión se usa el idioma
  del navegador; los errores de la API también llegan traducidos.
- **Tema claro, oscuro o del sistema**, sin parpadeo al cargar.
- El idioma y el tema **se guardan en la cuenta del usuario** y se aplican en todos sus dispositivos
  (se cambian desde el menú de usuario, la página de perfil o la pantalla de acceso).
- **Móvil y escritorio**: en móvil hay barra de navegación inferior, los diálogos se abren como hoja
  inferior y la ficha de la persona ocupa la mitad baja de la pantalla. Es una **PWA instalable**
  (manifest e iconos) y respeta las zonas seguras del notch.

- **Parejas y divorcios:** cada relación de pareja puede ser *Pareja* o *Expareja*, con fecha de boda y de divorcio
  (al añadir la pareja o después, con el lápiz junto a ella en la ficha). Las exparejas se dibujan con línea
  discontinua y la marca «//», y los años aparecen sobre la línea. Las parejas encadenadas (dos divorciados que se
  vuelven a casar) se colocan en fila, cada persona junto a sus parejas y cada hijo bajo sus dos progenitores.
- **Viudos que se vuelven a casar:** basta con añadir la segunda pareja. Cada matrimonio queda a un lado de la
  persona con sus hijos debajo, y en la ficha el primero aparece como «Pareja · boda en 1955 · hasta 1965 (†)».
- **Hijos fuera del matrimonio:** se marcan con «Nacido/a fuera del matrimonio» y su línea se dibuja punteada.
  Si sus progenitores no son pareja, la unión entre ellos también es punteada y se coloca por fuera.
- **Apariencia personalizable** (Ajustes › Apariencia), guardada en la cuenta y aplicada en todos los dispositivos:
  color de acento (9 predefinidos o uno propio; azul por defecto), tono de fondo, transparencia del cristal (de
  transparente a tintado, como en iOS 27), fondo del árbol (puntos, cuadrícula o liso) y tamaño del texto, con vista
  previa. El acento se ajusta solo para cumplir el contraste WCAG AA en claro y en oscuro, y se
  aplica antes de pintar la página (sin parpadeo).
- **Árboles grandes, hacia abajo:** a partir de 16 personas, los hermanos que no tienen descendientes en el árbol se
  apilan en columna bajo sus padres (del mayor al menor, unidos por una línea vertical), y lo mismo ocurre en
  cualquier árbol si una familia tiene 5 o más hijos así. El árbol crece hacia abajo en vez de a lo ancho y cada
  familia queda como un bloque compacto, separado de las demás.
- **Filtro por grado de parentesco** (botón «Filtro» de la barra del árbol): por defecto se ve todo el árbol, pero se
  puede mostrar solo a los parientes de la persona raíz —o de quien se elija— hasta un grado (1.º padres e hijos;
  2.º abuelos, nietos y hermanos; 3.º tíos y sobrinos; 4.º primos hermanos…, hasta el 6.º), contado como en el Código
  Civil. Opcionalmente incluye a la familia política con el mismo grado (pareja, suegros, cuñados…). Se recuerda por
  árbol en el dispositivo; si se busca o se añade a alguien que el filtro oculta, se avisa con la opción «Ver todo».
- **Historial de cambios** (menú «⋯ › Historial de cambios»): quién ha hecho cada cambio en el árbol y qué ha hecho
  («Pedro García añadió a Carlos como hermano/a de Laura»), agrupado por días y del más reciente al más antiguo. Al
  pulsar una entrada se va a esa persona. Los nombres son los de ese momento, así que se lee bien aunque luego se borre a alguien.
- **Árboles combinados:** un árbol puede incluir otros árboles (por ejemplo, la familia de Ana y la de Pedro, aunque
  sea de otra persona y te la hayan compartido). Sus personas se ven siempre al día —si alguien cambia esos árboles,
  el combinado se actualiza al momento— y en él se pueden unir personas de distintos árboles (Pedro y Ana como pareja)
  y añadir a sus hijos, sin tocar los árboles originales. Se crea desde «Nuevo árbol › Combinar árboles» y se gestiona
  en el menú «⋯ › Árboles combinados». Las personas que vienen de otro árbol llevan un eslabón y se editan en su árbol;
  cada usuario solo ve los árboles incluidos a los que tiene acceso.
- **Hermanos sin padres en el árbol:** se pueden añadir hermanos aunque no estén sus padres. Quedan en la misma fila,
  ordenados por edad y unidos por una línea por encima. Si después se añade un progenitor a uno de ellos, se asigna a
  todos y pasan a ser hermanos «normales».
- **Apellidos que cambian en cadena:** al cambiar el apellido de alguien, si otras personas lo llevan por herencia
  (padres, hermanos, hijos, abuelos, tíos, primos…) se pregunta si cambiarlo también en ellas o solo en esa persona.
- **Fechas de nacimiento y fallecimiento exactas o solo el año:** útil para antepasados. Con solo el año, la edad se muestra
  aproximada («~95 años») y en la ficha «Nació en 1931».
- **Parentesco entre dos personas** (botón de la barra o «Parentesco con…» en el menú de cada persona): dice qué es una
  de la otra en los dos sentidos («Luis es tío de Laura · Laura es sobrina de Luis»), el grado de consanguinidad o
  afinidad y el camino que las une, que se puede resaltar en el árbol. Incluye línea directa (padres, abuelos,
  bisabuelos…, hijos, nietos…), hermanos y medio hermanos, tíos y sobrinos (abuelos, nietos, segundos…), primos
  (hermanos, segundos, terceros…), parejas y exparejas, y parentesco político (suegros, yernos, cuñados, padrastros,
  hijastros, hermanastros, consuegros, «tío político»…). En español e inglés («first cousin once removed»).
- **Compartir por enlace:** desde «Compartir» se crea un enlace de invitación con permiso **Solo ver** o **Ver y
  editar** y una caducidad (1, 7 o 30 días, o sin caducidad), que se envía por WhatsApp, correo, el menú de compartir
  del móvil o copiándolo. Quien lo abre ve la invitación; si no tiene cuenta, se registra y vuelve a ella. Los enlaces
  se pueden desactivar y muestran cuántas personas se han unido. También se puede seguir añadiendo a usuarios de
  GenTree por su nombre de usuario, con el mismo permiso, y cambiarlo después.
- **Mover personas en el árbol:** basta con arrastrarlas (en móvil, activando antes el modo «Mover» del panel
  de zoom, para que arrastrar siga desplazando el lienzo). Las líneas siguen a la tarjeta y la posición se guarda en
  el árbol para todos. «Volver a su sitio» (menú contextual) o «Ordenar automáticamente» deshacen los cambios.
- **Panel de administración** (`/admin`, solo para administradores):
  - **Resumen:** métricas clave y gráficas de registros y personas añadidas en los últimos 30 días.
  - **Usuarios:** búsqueda y filtros por rol y estado. Desde la ficha de cada usuario se puede:
    - cambiar su rol;
    - desactivar o reactivar la cuenta;
    - generar una contraseña temporal;
    - eliminar la cuenta.
  - **Árboles:** búsqueda; se pueden abrir en solo lectura o eliminar.
  - **Actividad:** registro de todas las acciones de administración.
  - El contenido de los mensajes privados nunca se muestra.
- **Cambiar o crear contraseña** desde Ajustes (también para cuentas que solo usan Google).

## Diseño

Estilo **«cristal tintado»**, basado en el Liquid Glass de iOS 27: superficies de cristal translúcido con un borde
fino y brillo superior (en lugar de sombras marcadas) sobre un fondo con manchas de color suaves. La barra lateral
(escritorio) y la barra de pestañas (móvil) son paneles de cristal flotantes; en el editor, los botones y el título
flotan en cápsulas de cristal, y cada persona es un avatar redondo de cristal con su tarjeta debajo. La
transparencia se ajusta en Ajustes › Apariencia (`--glass-alpha`); en oscuro el cristal es más luminoso.

Sigue las Human Interface Guidelines de Apple: títulos grandes, listas agrupadas, hojas modales, alertas propias,
iconos propios y controles de 44 px. Colores, cristal, tipografía y materiales están definidos como variables en
`src/styles/main.css` (con tema oscuro bajo `:root[data-theme='dark']`); las utilidades `.glass` y `.glass-btn`
aplican el cristal a cualquier elemento.

La auditoría completa, con capturas de antes y después, está en [`docs/design-audit.md`](docs/design-audit.md).

## Stack

Vue 3 (`<script setup>`) · Vite · Vue Router · Pinia · vue-i18n · Axios · Socket.IO client · Vue Flow · dagre · Vitest

## Puesta en marcha

Requiere Node.js ≥ 20 y el backend (`gentree-back`) arrancado en `http://localhost:3000`.

```bash
npm install
cp .env.example .env    # opcional
npm run dev             # http://localhost:5173
```

En desarrollo Vite hace de proxy de `/api`, `/uploads` y `/socket.io` hacia `VITE_PROXY_TARGET`
(por defecto `http://localhost:3000`), así que no hay problemas de CORS.

Para producción:

```bash
VITE_API_URL=https://api.tudominio.com npm run build   # genera dist/
```

Si el frontend y la API se sirven desde el mismo dominio, deja `VITE_API_URL` vacío.
Recuerda añadir la URL del frontend a `CLIENT_URL` en el backend.

El **login con Google** funciona solo con definir `GOOGLE_CLIENT_ID` en el backend: el frontend lo
pide a `GET /api/config` y lo recuerda en el navegador. Opcionalmente, define también
`VITE_GOOGLE_CLIENT_ID` (mismo valor) en Cloudflare para que el botón aparezca al instante incluso en
la primera visita, aunque el backend gratuito esté dormido.

## Despliegue gratuito (Cloudflare Pages)

1. En Cloudflare: *Workers & Pages → Create → Pages → Connect to Git* y elige este repositorio.
2. *Framework preset*: **Vue** · *Build command*: `npm run build` · *Build output directory*: `dist`.
3. Variable de entorno: `VITE_API_URL` = URL del backend en Render (p. ej. `https://gentree-api.onrender.com`).
4. Pon la URL que te dé Cloudflare (`https://<proyecto>.pages.dev`) en `CLIENT_URL` del backend.

`public/_redirects` hace que todas las rutas sirvan `index.html` (necesario para Vue Router) y
`public/_headers` cachea los archivos de `assets/`. Funciona igual en Netlify.

## Estructura

```
src/
├── api/            # cliente HTTP (axios) y llamadas a la API
├── components/     # componentes reutilizables (logo, iconos, barra lateral y de pestañas, hojas, alertas…)
│   └── tree/       # nodo de persona, ficha lateral, diálogos del editor de árboles
├── i18n/           # traducciones (es.js, en.js) y configuración de vue-i18n
├── router/         # rutas y guardas de autenticación
├── services/       # Socket.IO, diálogo de confirmación, estado del servidor
├── stores/         # Pinia: auth, preferencias (idioma/tema), mensajes, notificaciones
├── utils/family.js # cálculo del layout del árbol y de los familiares
└── views/          # páginas: login, registro, árboles, editor, mensajes, perfil
```

Los colores están definidos como variables CSS en `src/styles/main.css`; el tema oscuro las
redefine bajo `:root[data-theme='dark']`. Para añadir un idioma, crea `src/i18n/<código>.js`,
regístralo en `src/i18n/index.js` y añade el código a `LOCALES` en el backend.

Tests: `npm test`.
