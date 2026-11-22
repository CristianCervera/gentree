import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth.js';

const routes = [
  { path: '/', redirect: '/trees' },
  { path: '/login', name: 'login', component: () => import('@/views/LoginView.vue'), meta: { guest: true } },
  { path: '/register', name: 'register', component: () => import('@/views/RegisterView.vue'), meta: { guest: true } },
  { path: '/trees', name: 'trees', component: () => import('@/views/TreesView.vue'), meta: { auth: true } },
  { path: '/trees/:id', name: 'tree', component: () => import('@/views/TreeEditorView.vue'), meta: { auth: true, fullscreen: true } },
  { path: '/messages/:userId?', name: 'messages', component: () => import('@/views/MessagesView.vue'), meta: { auth: true, fullscreen: true } },
  // Páginas legales públicas (enlazadas desde la pantalla de consentimiento de Google)
  { path: '/privacy', alias: '/privacidad', name: 'privacy', component: () => import('@/views/LegalView.vue'), meta: { legal: 'privacy' } },
  { path: '/terms', alias: '/condiciones', name: 'terms', component: () => import('@/views/LegalView.vue'), meta: { legal: 'terms' } },
  { path: '/invite/:token', alias: '/invitacion/:token', name: 'invite', component: () => import('@/views/InviteView.vue') },
  { path: '/status', alias: '/estado', name: 'status', component: () => import('@/views/StatusView.vue') },
  { path: '/admin/:section(users|trees|activity)?', name: 'admin', component: () => import('@/views/AdminView.vue'), meta: { auth: true, admin: true } },
  { path: '/profile', name: 'profile', component: () => import('@/views/ProfileView.vue'), meta: { auth: true } },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue') },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  await auth.init();
  if (to.meta.auth && !auth.isAuthenticated) return { name: 'login', query: { redirect: to.fullPath } };
  if (to.meta.guest && auth.isAuthenticated) return { name: 'trees' };
  if (to.meta.admin && !auth.isAdmin) return { name: 'trees' };
});
