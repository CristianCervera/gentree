<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/auth.js';
import PrefsSwitcher from '@/components/PrefsSwitcher.vue';

/** Política de privacidad y condiciones de uso (páginas públicas). */
const route = useRoute();
const { locale } = useI18n();
const auth = useAuthStore();

const CONTACT = import.meta.env.VITE_CONTACT_EMAIL || '';
const UPDATED = '2026-11-20';

const CONTENT = {
  es: {
    privacy: {
      title: 'Política de privacidad',
      sections: [
        ['Qué es GenTree', 'GenTree es una aplicación para crear y compartir árboles genealógicos y enviar mensajes entre sus usuarios.'],
        ['Datos que guardamos', 'Tu nombre de usuario, nombre visible, email (si lo indicas), tu contraseña cifrada (nunca en texto plano) y tus preferencias de idioma y tema. Si entras con Google, recibimos de Google tu nombre, tu email y tu foto de perfil; no accedemos a ningún otro dato de tu cuenta de Google. También guardamos el contenido que creas: árboles, personas (nombre, descripción y foto), con quién los compartes y los mensajes que envías.'],
        ['Para qué los usamos', 'Solo para que la aplicación funcione: identificarte, mostrar tus árboles, compartirlos con quien tú elijas y entregar tus mensajes. No vendemos tus datos, no mostramos publicidad y no los usamos para elaborar perfiles.'],
        ['Quién puede verlos', 'Tus árboles son privados: solo los ven tú y los usuarios con los que los compartes. Tus mensajes solo los ven tú y su destinatario. Otros usuarios pueden encontrarte por tu nombre de usuario o tu nombre visible para escribirte o compartir árboles contigo.'],
        ['Dónde se guardan', 'Usamos proveedores externos para alojar el servicio: Cloudflare (web), Render (servidor), Neon (base de datos) y Cloudinary (fotos). Tratan los datos únicamente para prestarnos ese servicio.'],
        ['Cookies', 'No usamos cookies de seguimiento. Tu sesión, tu idioma y tu tema se guardan en el almacenamiento local de tu navegador. El botón de Google puede usar cookies propias de Google para iniciar sesión.'],
        ['Tus derechos', 'Puedes consultar y modificar tus datos desde la aplicación y pedir que eliminemos tu cuenta y todo su contenido escribiendo al correo de contacto.'],
      ],
    },
    terms: {
      title: 'Condiciones de uso',
      sections: [
        ['Uso del servicio', 'GenTree se ofrece gratuitamente y "tal cual", sin garantías de disponibilidad. El servidor puede tardar hasta un minuto en responder si ha estado inactivo.'],
        ['Tu contenido', 'Eres responsable de lo que publicas. Antes de subir fotos o datos de otras personas, asegúrate de tener su permiso. No publiques contenido ilegal, ofensivo o que vulnere derechos de terceros.'],
        ['Tu cuenta', 'Mantén segura tu contraseña. Podemos suspender cuentas que hagan un uso abusivo del servicio o de la mensajería.'],
        ['Cambios', 'Podemos actualizar estas condiciones; la fecha de la última actualización aparece abajo.'],
      ],
    },
    contact: 'Contacto',
    updated: 'Última actualización',
    back: 'Volver',
    other: { privacy: 'Ver condiciones de uso', terms: 'Ver política de privacidad' },
  },
  en: {
    privacy: {
      title: 'Privacy policy',
      sections: [
        ['What GenTree is', 'GenTree is an application to build and share family trees and send messages between its users.'],
        ['Data we store', 'Your username, display name, email (if you provide it), your password in hashed form (never in plain text) and your language and theme preferences. If you sign in with Google, we receive your name, email and profile picture from Google; we do not access any other data from your Google account. We also store the content you create: trees, people (name, description and photo), who you share them with and the messages you send.'],
        ['How we use it', 'Only to make the app work: to identify you, show your trees, share them with the people you choose and deliver your messages. We do not sell your data, show ads or use it for profiling.'],
        ['Who can see it', 'Your trees are private: only you and the users you share them with can see them. Your messages are only visible to you and their recipient. Other users can find you by your username or display name in order to message you or share trees with you.'],
        ['Where it is stored', 'We use third-party providers to host the service: Cloudflare (website), Render (server), Neon (database) and Cloudinary (photos). They process the data only to provide that service to us.'],
        ['Cookies', 'We do not use tracking cookies. Your session, language and theme are kept in your browser’s local storage. The Google button may use Google’s own cookies to sign you in.'],
        ['Your rights', 'You can view and edit your data in the app, and ask us to delete your account and all its content by writing to the contact email.'],
      ],
    },
    terms: {
      title: 'Terms of use',
      sections: [
        ['Using the service', 'GenTree is provided free of charge and "as is", with no availability guarantees. The server may take up to a minute to respond after being idle.'],
        ['Your content', 'You are responsible for what you post. Before uploading photos or details of other people, make sure you have their permission. Do not post illegal or offensive content or content that infringes the rights of others.'],
        ['Your account', 'Keep your password safe. We may suspend accounts that abuse the service or messaging.'],
        ['Changes', 'We may update these terms; the date of the last update is shown below.'],
      ],
    },
    contact: 'Contact',
    updated: 'Last updated',
    back: 'Back',
    other: { privacy: 'See terms of use', terms: 'See privacy policy' },
  },
};

const kind = computed(() => route.meta.legal);
const c = computed(() => CONTENT[locale.value] || CONTENT.es);
const doc = computed(() => c.value[kind.value]);
const otherRoute = computed(() => (kind.value === 'privacy' ? '/terms' : '/privacy'));
</script>

<template>
  <div class="page legal">
    <div class="row legal__top">
      <RouterLink :to="auth.isAuthenticated ? '/trees' : '/login'" class="btn btn-sm btn-ghost">← {{ c.back }}</RouterLink>
      <span class="spacer" />
      <PrefsSwitcher v-if="!auth.isAuthenticated" compact />
    </div>
    <article class="card legal__card">
      <h1>{{ doc.title }}</h1>
      <section v-for="[title, text] in doc.sections" :key="title">
        <h2>{{ title }}</h2>
        <p>{{ text }}</p>
      </section>
      <section v-if="CONTACT">
        <h2>{{ c.contact }}</h2>
        <p><a :href="`mailto:${CONTACT}`">{{ CONTACT }}</a></p>
      </section>
      <p class="muted legal__meta">{{ c.updated }}: {{ UPDATED }}</p>
      <RouterLink :to="otherRoute">{{ c.other[kind] }}</RouterLink>
    </article>
  </div>
</template>

<style scoped>
.legal {
  max-width: 760px;
}
.legal__top {
  margin-bottom: 12px;
}
.legal__card {
  padding: clamp(20px, 4vw, 36px);
}
.legal__card h2 {
  font-size: 1.05rem;
  margin-top: 22px;
}
.legal__card p {
  color: var(--c-text);
}
.legal__meta {
  margin-top: 24px;
  font-size: 0.85rem;
}
</style>
