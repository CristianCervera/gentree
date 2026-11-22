/**
 * Personalización de la apariencia (color de acento, fondo, fondo del árbol y tamaño del texto).
 * A partir de las elecciones del usuario genera las variables CSS de cada tema (claro y oscuro),
 * ajustando el acento para que siempre se lea bien (contraste WCAG AA con el texto de los botones).
 */

export const ACCENTS = {
  green: '#0a7a50',
  teal: '#00777f',
  blue: '#0a84ff', // azul del sistema; se oscurece lo justo para leerse bien en claro
  indigo: '#4b47c9',
  purple: '#8a3fb8',
  pink: '#c2185b',
  red: '#c62828',
  orange: '#b35300',
  graphite: '#48484a',
};
// El verde de la marca y el azul del sistema conservan su tono vivo en oscuro
const DARK_OVERRIDES = { green: '#30d18f', blue: '#4aa3ff' };
export const TONES = {
  neutral: { light: '#f5f5f7', dark: '#000000' },
  paper: { light: '#f6f1e7', dark: '#13100a' },
  sage: { light: '#edf3ee', dark: '#0a110c' },
  sky: { light: '#ecf2f9', dark: '#090e15' },
  lavender: { light: '#f2eff8', dark: '#0f0c15' },
  rose: { light: '#f8eff0', dark: '#140a0c' },
};
export const CANVASES = ['dots', 'grid', 'plain'];
export const TEXT_SIZES = { small: 0.9375, normal: 1, large: 1.125 };
// Cristal (estilo Liquid Glass de iOS 27): 0 = muy transparente, 100 = tintado. Por defecto, tintado.
export const GLASS = { min: 0, max: 100, default: 80 };
export const DEFAULT_APPEARANCE = { accent: 'blue', tone: 'neutral', canvas: 'dots', textSize: 'normal', glass: GLASS.default };
const HEX = /^#[0-9a-f]{6}$/i;

/** Normaliza una apariencia guardada: valores desconocidos vuelven al predeterminado. */
export function normalizeAppearance(a = {}) {
  const v = a || {};
  return {
    accent: ACCENTS[v.accent] ? v.accent : HEX.test(v.accent || '') ? v.accent.toLowerCase() : DEFAULT_APPEARANCE.accent,
    tone: TONES[v.tone] ? v.tone : DEFAULT_APPEARANCE.tone,
    canvas: CANVASES.includes(v.canvas) ? v.canvas : DEFAULT_APPEARANCE.canvas,
    textSize: TEXT_SIZES[v.textSize] ? v.textSize : DEFAULT_APPEARANCE.textSize,
    glass: Number.isInteger(v.glass) && v.glass >= GLASS.min && v.glass <= GLASS.max ? v.glass : GLASS.default,
  };
}

/* ---------- Color ---------- */
const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => `#${rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('')}`;

function rgbToHsl([r, g, b]) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb([h, s, l]) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
const luminance = (hex) => {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
const withLightness = (hex, l) => {
  const [h, s] = rgbToHsl(toRgb(hex));
  return toHex(hslToRgb([h, s, l]));
};
/** Oscurece (o aclara) el color lo justo para alcanzar el contraste pedido con `against`. */
function fitContrast(hex, against, min, direction) {
  let [, , l] = rgbToHsl(toRgb(hex));
  let out = hex;
  for (let i = 0; i < 100 && contrast(out, against) < min; i++) {
    l = Math.min(1, Math.max(0, l + direction * 0.01));
    out = withLightness(hex, l);
  }
  return out;
}
const rgba = (hex, alpha) => `rgba(${toRgb(hex).join(', ')}, ${alpha})`;

/**
 * Variables CSS del acento para un tema.
 * Claro: texto blanco sobre el acento (≥ 4,5:1) y el acento legible sobre el fondo blanco.
 * Oscuro: acento claro, legible sobre negro (≥ 7:1 para enlaces), con texto oscuro encima.
 */
export function accentVars(accent, theme, bg = theme === 'dark' ? '#000000' : '#ffffff') {
  const base = ACCENTS[accent] || (HEX.test(accent || '') ? accent : ACCENTS.green);
  if (theme === 'dark') {
    // Versión clara del mismo tono, sin llegar a fosforito (saturación limitada); los grises siguen grises
    const [h, s] = rgbToHsl(toRgb(base));
    let primary = DARK_OVERRIDES[accent] || toHex(hslToRgb([h, s < 0.08 ? 0 : Math.min(s, 0.68), 0.58]));
    primary = fitContrast(primary, '#000000', 7, +1);
    const onPrimary = withLightness(primary, 0.06);
    return {
      '--c-primary': primary,
      '--c-primary-hover': withLightness(primary, Math.min(0.9, rgbToHsl(toRgb(primary))[2] + 0.06)),
      '--c-primary-soft': rgba(primary, 0.16),
      '--c-on-primary': contrast(onPrimary, primary) >= 4.5 ? onPrimary : '#000000',
      '--c-couple': primary,
    };
  }
  // Legible como enlace sobre el fondo elegido (y por tanto sobre el blanco de las tarjetas)
  const primary = fitContrast(base, contrast(bg, '#ffffff') > 1 ? bg : '#ffffff', 4.5, -1);
  return {
    '--c-primary': primary,
    '--c-primary-hover': withLightness(primary, Math.max(0, rgbToHsl(toRgb(primary))[2] - 0.06)),
    '--c-primary-soft': rgba(primary, 0.12),
    '--c-on-primary': '#ffffff',
    '--c-couple': primary,
  };
}

/**
 * Opacidad del cristal según el nivel elegido. Nunca llega a ser del todo transparente,
 * para que el texto siga leyéndose bien sobre el fondo de color.
 */
export function glassAlpha(level, theme) {
  const t = Math.min(GLASS.max, Math.max(GLASS.min, level)) / GLASS.max;
  return Number((theme === 'dark' ? 0.4 + t * 0.48 : 0.45 + t * 0.49).toFixed(3));
}

/** Todas las variables CSS de una apariencia para un tema concreto. */
export function appearanceVars(appearance, theme) {
  const a = normalizeAppearance(appearance);
  const bg = TONES[a.tone][theme === 'dark' ? 'dark' : 'light'];
  return {
    ...accentVars(a.accent, theme, bg),
    '--c-bg': bg,
    '--text-scale': String(TEXT_SIZES[a.textSize]),
    '--glass-alpha': String(glassAlpha(a.glass, theme)),
  };
}
