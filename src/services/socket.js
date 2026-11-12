import { io } from 'socket.io-client';
import { API_URL } from '@/api/http.js';

let socket = null;
const listeners = new Map(); // evento -> Set<handler>

/** Abre la conexión en tiempo real. Los handlers registrados con onSocket sobreviven a reconexiones. */
export function connectSocket(token) {
  disconnectSocket();
  socket = io(API_URL || undefined, { auth: { token } });
  socket.onAny((event, ...args) => {
    listeners.get(event)?.forEach((fn) => fn(...args));
  });
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

export function emitSocket(event, payload) {
  socket?.emit(event, payload);
}

/** Suscribe un handler a un evento del servidor y devuelve la función para desuscribirlo. */
export function onSocket(event, handler) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(handler);
  return () => listeners.get(event)?.delete(handler);
}
