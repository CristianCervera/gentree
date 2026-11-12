# gentree

Frontend de **GenTree**, un generador de árboles genealógicos colaborativo.
La API vive en el repositorio [`gentree-back`](https://github.com/CristianCervera/gentree-back).

## Funcionalidades

- **Cuentas**: registro con usuario y contraseña o acceso con Google.
- **Árboles genealógicos**: cada usuario puede crear varios árboles, empezando por sí mismo
  o por cualquier otra persona. Son privados por defecto.
- **Personas como nodos**: nombre (obligatorio), breve descripción y foto opcional.
  Desde la ficha de una persona se añaden progenitores, parejas, hijos y hermanos en cualquier
  momento, o se relaciona con alguien que ya está en el árbol.
- **Visualización automática** con [Vue Flow](https://vueflow.dev) + [dagre](https://github.com/dagrejs/dagre):
  las parejas se unen con un punto naranja del que cuelgan sus hijos; zoom, desplazamiento y minimapa.
- **Compartir** árboles con otros usuarios en modo *solo lectura* o *puede editar*.
  Los cambios se ven en tiempo real.
- **Mensajes** directos entre usuarios en tiempo real (Socket.IO), con no leídos,
  confirmación de lectura e indicador de "escribiendo…".

## Stack

Vue 3 (`<script setup>`) · Vite · Vue Router · Pinia · Axios · Socket.IO client · Vue Flow · dagre · Vitest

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

El **login con Google** no necesita configuración aquí: el frontend pide el client ID a
`GET /api/config`. Basta con definir `GOOGLE_CLIENT_ID` en el backend.

## Estructura

```
src/
├── api/            # cliente HTTP (axios) y llamadas a la API
├── components/     # componentes reutilizables (modales, avatar, buscador de usuarios…)
│   └── tree/       # nodo de persona, ficha lateral, diálogos del editor de árboles
├── router/         # rutas y guardas de autenticación
├── services/       # conexión Socket.IO
├── stores/         # Pinia: auth, mensajes, notificaciones
├── utils/family.js # cálculo del layout del árbol y de los familiares
└── views/          # páginas: login, registro, árboles, editor, mensajes, perfil
```

Tests: `npm test`.
