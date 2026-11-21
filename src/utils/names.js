/**
 * Nombres al estilo español: nombre + primer apellido + segundo apellido.
 */

// Partículas que forman parte del apellido: "de la Fuente", "del Río", "San Martín"…
const PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'i', 'san', 'santa', 'van', 'von', 'da', 'do', 'dos', 'di']);

/**
 * Separa un nombre completo en nombre y dos apellidos (heurística):
 * "Ana García López" → Ana / García / López · "Juan de la Fuente" → Juan / de la Fuente.
 */
export function splitFullName(full) {
  const tokens = String(full ?? '').trim().split(/\s+/).filter(Boolean);
  const take = () => {
    const parts = [tokens.pop()];
    while (tokens.length > 1 && PARTICLES.has(tokens.at(-1).toLowerCase())) parts.unshift(tokens.pop());
    return parts.join(' ');
  };
  if (tokens.length <= 1) return { name: tokens.join(' '), firstSurname: '', secondSurname: '' };
  if (tokens.length === 2) return { name: tokens[0], firstSurname: tokens[1], secondSurname: '' };
  let second = take();
  let first = '';
  if (tokens.length >= 2) first = take();
  else [first, second] = [second, ''];
  return { name: tokens.join(' '), firstSurname: first, secondSurname: second };
}

export const fullName = (p) => [p.name, p.first_surname ?? p.firstSurname, p.second_surname ?? p.secondSurname].filter(Boolean).join(' ');

/**
 * Apellidos sugeridos para una persona nueva según su relación con otra existente
 * (norma española: primer apellido del padre y, después, el de la madre):
 * - hijo/a: primer apellido de cada progenitor; si se sabe quién es el padre y quién la madre,
 *   primero el del padre. Si no, primero el de la persona desde la que se añade.
 * - hermano/a: los mismos apellidos.
 * - progenitor: si es hombre, el primer apellido de la persona; si es mujer, el segundo.
 *   Sin sexo indicado, el apellido que aún no aporte ningún otro progenitor.
 * - pareja: ninguno.
 * Las personas usan las claves firstSurname, secondSurname y sex ('female' | 'male' | 'other').
 */
export function suggestSurnames({ relation, relative, otherParent = null, parents = [], sex = null }) {
  const none = { firstSurname: '', secondSurname: '' };
  if (!relative) return none;
  switch (relation) {
    case 'child': {
      let [first, second] = [relative.firstSurname || '', otherParent?.firstSurname || ''];
      if (otherParent && relative.sex === 'female' && otherParent.sex === 'male') [first, second] = [second, first];
      return { firstSurname: first, secondSurname: second };
    }
    case 'sibling':
      return { firstSurname: relative.firstSurname || '', secondSurname: relative.secondSurname || '' };
    case 'parent': {
      if (sex === 'male' && relative.firstSurname) return { firstSurname: relative.firstSurname, secondSurname: '' };
      if (sex === 'female' && relative.secondSurname) return { firstSurname: relative.secondSurname, secondSurname: '' };
      const used = new Set(parents.map((p) => (p.firstSurname || '').toLowerCase()).filter(Boolean));
      const candidates = [relative.firstSurname, relative.secondSurname].filter(Boolean);
      return { firstSurname: candidates.find((x) => !used.has(x.toLowerCase())) || '', secondSurname: '' };
    }
    default:
      return none;
  }
}

/** Iniciales a partir de nombre y primer apellido (o de un nombre completo). */
export function personInitials(p) {
  const first = (p?.name || '').trim().split(/\s+/)[0] || '';
  const last = (p?.firstSurname || '').trim().split(/\s+/).find((w) => !PARTICLES.has(w.toLowerCase())) || '';
  return ((first[0] || '') + (last[0] || '')).toUpperCase() || '?';
}

/** Normaliza para buscar sin tildes ni mayúsculas. */
export const normalize = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Fecha de nacimiento legible ("12 de marzo de 1990" / "March 12, 1990"). */
export function formatDate(iso, locale = 'es') {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export const birthYear = (p) => (p?.birthDate ? p.birthDate.slice(0, 4) : '');

/** Años cumplidos entre dos fechas AAAA-MM-DD (por defecto, hasta hoy). */
export function ageBetween(from, to = new Date().toISOString().slice(0, 10)) {
  if (!from || !to) return null;
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  let age = y2 - y1;
  if (m2 < m1 || (m2 === m1 && d2 < d1)) age -= 1;
  return age >= 0 ? age : null;
}

// Edad máxima creíble para mostrar la edad de alguien no marcado como fallecido
export const MAX_PLAUSIBLE_AGE = 115;

/**
 * Texto corto de la vida de una persona para las tarjetas del árbol:
 * vivo → «1990»; fallecido → «1920 – 1998», «1920 – ?», «? – 1998» o «†» si no hay fechas.
 */
export function lifeSpan(p) {
  const b = p?.birthDate?.slice(0, 4) || '';
  const d = p?.deathDate?.slice(0, 4) || '';
  if (!p?.deceased && !d) return b;
  if (!b && !d) return '†';
  return `${b || '?'} – ${d || '?'}`;
}

/**
 * Dato de vida para la tarjeta del árbol:
 * - vivo con fecha de nacimiento → { kind: 'age', n } («36 años»)
 * - fallecido → { kind: 'span', text, n } con el periodo de vida («1920 – 1998», «1920 – ?», «†»);
 *   `n` son los años vividos si se conocen ambas fechas
 * - vivo con una edad no creíble → { kind: 'span', text } con el año de nacimiento
 * - sin datos → null
 */
export function lifeLabel(p, today = new Date().toISOString().slice(0, 10)) {
  if (!p) return null;
  if (p.deceased || p.deathDate) {
    const n = p.birthDate && p.deathDate ? ageBetween(p.birthDate, p.deathDate) : null;
    return n !== null ? { kind: 'span', text: lifeSpan(p), n } : { kind: 'span', text: lifeSpan(p) };
  }
  if (!p.birthDate) return null;
  const n = ageBetween(p.birthDate, today);
  return n !== null && n <= MAX_PLAUSIBLE_AGE ? { kind: 'age', n } : { kind: 'span', text: lifeSpan(p) };
}
