import { http } from './http.js';

const data = (p) => p.then((r) => r.data);

/** Construye un FormData si hay foto; si no, envía JSON. */
function personPayload(fields) {
  const { photo, ...rest } = fields;
  if (!photo) return rest;
  const fd = new FormData();
  for (const [k, v] of Object.entries(rest)) if (v !== undefined && v !== null) fd.append(k, v);
  fd.append('photo', photo);
  return fd;
}

export const authApi = {
  config: () => data(http.get('/config')),
  login: (body) => data(http.post('/auth/login', body)),
  register: (body) => data(http.post('/auth/register', body)),
  google: (credential, prefs = {}) => data(http.post('/auth/google', { credential, ...prefs })),
  me: () => data(http.get('/auth/me')),
  updateMe: (body) => data(http.patch('/auth/me', body)),
};

export const usersApi = {
  search: (q) => data(http.get('/users', { params: { q } })),
  get: (id) => data(http.get(`/users/${id}`)),
};

export const treesApi = {
  list: () => data(http.get('/trees')),
  create: (body) => data(http.post('/trees', body)),
  get: (id) => data(http.get(`/trees/${id}`)),
  update: (id, body) => data(http.patch(`/trees/${id}`, body)),
  remove: (id) => http.delete(`/trees/${id}`),

  shares: (id) => data(http.get(`/trees/${id}/shares`)),
  share: (id, userId, role) => data(http.post(`/trees/${id}/shares`, { userId, role })),
  unshare: (id, userId) => http.delete(`/trees/${id}/shares/${userId}`),

  addPerson: (id, fields) => data(http.post(`/trees/${id}/persons`, personPayload(fields))),
  updatePerson: (id, personId, fields) => data(http.patch(`/trees/${id}/persons/${personId}`, personPayload(fields))),
  removePerson: (id, personId) => http.delete(`/trees/${id}/persons/${personId}`),

  addRelationship: (id, body) => data(http.post(`/trees/${id}/relationships`, body)),
  removeRelationship: (id, relId) => http.delete(`/trees/${id}/relationships/${relId}`),
};

export const messagesApi = {
  conversations: () => data(http.get('/messages/conversations')),
  unreadCount: () => data(http.get('/messages/unread-count')),
  history: (userId, params) => data(http.get(`/messages/${userId}`, { params })),
  send: (userId, body) => data(http.post(`/messages/${userId}`, { body })),
  markRead: (userId) => data(http.post(`/messages/${userId}/read`)),
};
