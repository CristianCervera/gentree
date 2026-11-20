# Auditoría de diseño y rediseño de GenTree

Auditoría de la interfaz según los principios de las **Human Interface Guidelines (HIG) de Apple**
—claridad, deferencia y profundidad— y resumen del rediseño aplicado.

> GenTree es una app web: se toma la HIG como referencia de calidad (jerarquía, controles, accesibilidad,
> movimiento), no como copia. No se usan recursos con licencia de Apple (SF Symbols, fuentes SF descargadas):
> la tipografía es la del sistema del dispositivo y los iconos son propios.

![Logo](design/logo.png)

## 1. Hallazgos de la auditoría (versión anterior)

| # | Área HIG | Problema detectado | Gravedad |
|---|---|---|---|
| 1 | Jerarquía | Títulos de página pequeños (26 px) y secciones con el mismo peso visual; la acción principal compite con el contenido. | Media |
| 2 | Navegación | En móvil convivían cabecera **y** barra inferior. En el editor sumaban ~120 px de barras y el título se truncaba («Familia Ga…»). | Alta |
| 3 | Iconografía | Mezcla de emojis y caracteres Unicode (🌳 ⤢ ✎ ★ ⇄ 🗑 ⚙) que cambian de aspecto según el sistema y no escalan con el texto. | Media |
| 4 | Controles | Áreas táctiles de 30–38 px (cerrar, quitar relación, zoom de Vue Flow). La HIG pide **44 × 44 pt**. | Alta |
| 5 | Acciones destructivas | Confirmación con `window.confirm()` (diálogo del navegador, fuera de estilo y poco claro en iOS/PWA). «Eliminar» estaba pegado a «Editar». | Alta |
| 6 | Profundidad / materiales | Barras opacas y planas; sin capas ni materiales translúcidos que den contexto al desplazarse por el árbol. | Baja |
| 7 | Color | Paleta cálida beige/verde poco coherente con modo oscuro; texto terciario por debajo de AA. Estado «persona raíz» indicado solo con color de borde. | Media |
| 8 | Formularios | Campos con borde independiente; en acceso el formulario no se agrupaba como en iOS. Sin estado deshabilitado del botón hasta que los datos son válidos. | Baja |
| 9 | Accesibilidad | Sin foco visible en varios botones propios; sin soporte de «Reducir movimiento»; avatares de color aleatorio con contraste variable. | Media |
| 10 | Estados | Cargas con texto «Cargando…» y estados vacíos solo de texto. | Baja |
| 11 | Logo | Marca poco distintiva (glifo de líneas rectas) que se perdía a 16–28 px. | Media |

## 2. Rediseño aplicado

### Marca
- **Logo nuevo:** copa de árbol formada por **nodos conectados** (el árbol genealógico) sobre un icono con
  degradado esmeralda y esquinas de app. Legible de 16 px a 1024 px, en claro y oscuro.
- Iconos de app regenerados: estándar, *maskable* (Android) y `apple-touch-icon` a sangre (iOS).

### Sistema de diseño (`src/styles/main.css`)
- **Colores semánticos** al estilo del sistema (fondo agrupado, superficie, *fills*, *label* primario/secundario/terciario,
  separadores) con variantes completas para **modo oscuro** (negro puro y superficies elevadas).
- **Escala tipográfica de iOS** (Large Title 34, Title 2 22, Headline 17, Body 17 en móvil, Footnote 13) con la fuente del sistema.
- **Materiales translúcidos** (`backdrop-filter`) en barra lateral, barra de pestañas, barra del editor, inspector, alertas y avisos.
- **Controles de 44 px** en dispositivos táctiles; botones *filled*, *tinted*, *gray* y *plain*; controles segmentados; listas agrupadas.
- **Foco visible** solo con teclado (`:focus-visible`) y soporte de **`prefers-reduced-motion`**.
- **Monogramas** en gris degradado (como Contactos) en lugar de colores aleatorios.

### Navegación
- **Escritorio:** barra lateral translúcida (Árboles, Mensajes, Ajustes) con menú de cuenta, idioma y tema.
- **Móvil:** barra de pestañas inferior translúcida; desaparece en el editor y dentro de un chat para ganar espacio.
  Sin cabecera duplicada.

### Pantallas
| Pantalla | Cambios principales |
|---|---|
| Acceso / registro | Columna centrada con el icono, título grande, **campos agrupados** estilo iOS, botón píldora que se activa al completar los datos. |
| Mis árboles | Título grande, tarjetas con **portada en degradado** (color estable por árbol, sin repetir entre vecinas), tarjeta «Nuevo árbol», **esqueletos de carga** y estado vacío ilustrado. |
| Editor | **Lienzo a pantalla completa** con barra de navegación flotante (volver ‹ Árboles, título y subtítulo centrados, acciones con icono). Controles de zoom propios de 44 px. Pista de ayuda que se oculta sola. |
| Ficha de persona | **Inspector flotante** en escritorio y **hoja inferior** en móvil. Acciones rápidas (Editar, Hacer raíz, Relacionar), lista agrupada «Añadir familiar» con iconos de color y explicación cuando una opción no está disponible, familia agrupada por relación y la acción destructiva separada al final. La persona raíz se marca con **icono de estrella**, no solo con color. |
| Diálogos | **Hojas** centradas (escritorio) o ancladas abajo con tirador (móvil); el foco vuelve al elemento que las abrió. |
| Confirmaciones | **Alerta propia** al estilo del sistema (título, explicación, «Cancelar» con el foco por defecto y acción destructiva en rojo). Sustituye a todos los `window.confirm()`. |
| Mensajes | Estilo mensajería: lista con indicador de no leído, burbujas con «cola», hora integrada, recibo «Leído/Enviado», indicador de escritura animado y barra de escritura con botón circular. |
| Ajustes | Avatar grande, nombre editable en línea, preferencias (idioma y apariencia), enlaces legales y cerrar sesión en listas agrupadas. |

## 3. Verificación

- **Contraste WCAG 2.1** (texto pequeño ≥ 4,5:1):

  | Par | Claro | Oscuro |
  |---|---|---|
  | Texto principal | 15,5 | 19,3 |
  | Texto secundario sobre tarjeta | 5,1 | 6,6 |
  | Texto terciario sobre tarjeta | 4,5 | 5,2 |
  | Botón primario | 5,4 | 9,4 |
  | Enlace / acento sobre fondo | 4,9 | 10,6 |
  | Rojo destructivo | 5,4 | 6,0 |

- Pruebas en navegador (escritorio 1440 px e iPhone 15, claro y oscuro): registro, crear árbol, añadir familiares
  con foto, borrar con la alerta nueva, compartir, mensajes y ajustes. Sin errores de consola y sin desplazamiento horizontal.
- Navegación con teclado: el primer `Tab` muestra el anillo de foco.

## 4. Comparativa

**Mis árboles (escritorio)**
![Mis árboles](design/arboles-escritorio.png)

**Editor y ficha (escritorio)**
![Editor](design/editor-escritorio.png)

**Ficha de persona (móvil, oscuro)**
![Ficha móvil](design/ficha-movil-oscuro.png)

**Chat (móvil)**
![Chat móvil](design/chat-movil.png)

**Acceso (oscuro)**
![Acceso](design/acceso-oscuro.png)

## 5. Mejoras implementadas tras la auditoría

| Propuesta | Implementación |
|---|---|
| Hoja de la ficha arrastrable en móvil | La ficha tiene dos tamaños (mediano y grande). Se arrastra desde el tirador: hacia arriba la agranda, hacia abajo la reduce o la cierra; también responde a gestos rápidos. Un toque en el tirador alterna el tamaño. |
| Menús contextuales | Clic derecho (escritorio) o pulsación larga (táctil, con vibración breve) sobre una persona: ver ficha, editar, añadir progenitor/pareja/hijo/hermano, relacionar, hacer raíz y eliminar. En móvil se muestra como hoja de acciones. Navegable con flechas y Esc. |
| Atajos de teclado | `⌘/Ctrl F` o `/` buscar · flechas para moverse por la familia (↑ progenitor, ↓ hijo, ← → misma generación) · `N` nueva persona · `E` editar · `R` hacer raíz · `L` relacionar · `Supr`/`⌫` eliminar (con confirmación) · `+` `−` `0` zoom · `Esc` cerrar · `?` ayuda. Se desactivan mientras se escribe o hay un diálogo abierto. |
| Buscador en el árbol | Botón de lupa en la barra del editor. Busca por nombre, apellidos y descripción sin distinguir tildes ni mayúsculas, se maneja con teclado y centra a la persona elegida. |

Además, cada persona tiene ahora **nombre, primer apellido y segundo apellido**, con herencia automática
al crear familiares (ver el README).
