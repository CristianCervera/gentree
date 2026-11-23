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
 * Apellidos de un hijo: SIEMPRE el primer apellido del padre en primer lugar y el primer apellido de la
 * madre en segundo, se cree desde el padre o desde la madre. Con un solo progenitor conocido, su apellido
 * va en el lugar que le corresponde (el de la madre sola, de segundo). Si los dos progenitores son del
 * mismo sexo (o falta el sexo), primero el de la persona desde la que se añade.
 */
export function childSurnames(relative, otherParent = null) {
  const parents = [relative, otherParent].filter(Boolean);
  const father = parents.find((p) => p.sex === 'male');
  const mother = parents.find((p) => p.sex === 'female');
  if (father && mother) return { firstSurname: father.firstSurname || '', secondSurname: mother.firstSurname || '' };
  if (parents.length === 1 && mother) return { firstSurname: '', secondSurname: mother.firstSurname || '' };
  if (parents.length === 1 && father) return { firstSurname: father.firstSurname || '', secondSurname: '' };
  return { firstSurname: relative.firstSurname || '', secondSurname: otherParent?.firstSurname || '' };
}

/**
 * Apellidos sugeridos para una persona nueva según su relación con otra existente
 * (norma española: primer apellido del padre y, después, el de la madre):
 * - hijo/a: primer apellido del padre y, de segundo, el primero de la madre, se cree desde quien se cree
 *   (ver childSurnames).
 * - hermano/a: los mismos apellidos.
 * - progenitor: el padre hereda el primer apellido de la persona y la madre, el segundo.
 *   Sin sexo indicado no se sugiere nada (no se puede saber cuál le corresponde).
 * - pareja: ninguno.
 * Las personas usan las claves firstSurname, secondSurname y sex ('female' | 'male').
 */
export function suggestSurnames({ relation, relative, otherParent = null, sex = null }) {
  const none = { firstSurname: '', secondSurname: '' };
  if (!relative) return none;
  switch (relation) {
    case 'child':
      return childSurnames(relative, otherParent);
    case 'sibling':
      return { firstSurname: relative.firstSurname || '', secondSurname: relative.secondSurname || '' };
    case 'parent':
      if (sex === 'male') return { firstSurname: relative.firstSurname || '', secondSurname: '' };
      if (sex === 'female') return { firstSurname: relative.secondSurname || '', secondSurname: '' };
      return none;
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
  if (isYearOnly(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export const birthYear = (p) => (p?.birthDate ? p.birthDate.slice(0, 4) : '');

/** Años cumplidos entre dos fechas AAAA-MM-DD (por defecto, hasta hoy). */
/** ¿La fecha es solo un año («1990»)? Las fechas de nacimiento pueden ser exactas o solo el año. */
export const isYearOnly = (d) => /^\d{4}$/.test(d || '');

/** Edad en años entre dos fechas. Con solo el año de nacimiento es aproximada (diferencia de años). */
export function ageBetween(from, to = new Date().toISOString().slice(0, 10)) {
  if (!from || !to) return null;
  // Con solo el año (de nacimiento o de fallecimiento) la edad es la diferencia de años, aproximada
  if (isYearOnly(from) || isYearOnly(to)) {
    const n = Number(to.slice(0, 4)) - Number(from.slice(0, 4));
    return n >= 0 ? n : null;
  }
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
  // Con solo el año (de nacimiento o de fallecimiento) la edad es aproximada (puede ser un año menos)
  const approx = isYearOnly(p.birthDate) || isYearOnly(p.deathDate);
  if (p.deceased || p.deathDate) {
    const n = p.birthDate && p.deathDate ? ageBetween(p.birthDate, p.deathDate) : null;
    return n !== null ? { kind: 'span', text: lifeSpan(p), n, approx } : { kind: 'span', text: lifeSpan(p) };
  }
  if (!p.birthDate) return null;
  const n = ageBetween(p.birthDate, today);
  return n !== null && n <= MAX_PLAUSIBLE_AGE ? { kind: 'age', n, approx } : { kind: 'span', text: lifeSpan(p) };
}
