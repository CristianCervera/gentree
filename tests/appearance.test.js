import { describe, expect, it } from 'vitest';
import { ACCENTS, TONES, accentVars, appearanceVars, contrast, normalizeAppearance } from '../src/utils/appearance.js';

const SAMPLES = [...Object.keys(ACCENTS), '#ffee00', '#000000', '#ffffff', '#33ff33', '#0000ff', '#ff00ff'];

describe('apariencia personalizada', () => {
  it('el acento siempre se lee bien en claro (sobre cualquier fondo y con texto blanco encima)', () => {
    for (const a of SAMPLES) {
      for (const tone of Object.values(TONES)) {
        const v = accentVars(a, 'light', tone.light);
        expect(contrast(v['--c-primary'], tone.light), `${a} sobre ${tone.light}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(v['--c-primary'], '#ffffff'), a).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('y en oscuro (sobre las tarjetas y con su texto encima)', () => {
    for (const a of SAMPLES) {
      const v = accentVars(a, 'dark');
      expect(contrast(v['--c-primary'], '#1c1c1e'), a).toBeGreaterThanOrEqual(4.5);
      expect(contrast(v['--c-on-primary'], v['--c-primary']), a).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('el verde de la marca no cambia', () => {
    expect(accentVars('green', 'light')['--c-primary']).toBe('#0a7a50');
    expect(accentVars('green', 'dark')['--c-primary']).toBe('#30d18f');
  });

  it('normaliza valores desconocidos', () => {
    expect(normalizeAppearance({ accent: 'nope', tone: 'x', canvas: 'y', textSize: 'z' })).toEqual({
      accent: 'green', tone: 'neutral', canvas: 'dots', textSize: 'normal',
    });
    expect(normalizeAppearance({ accent: '#AbCdEf' }).accent).toBe('#abcdef');
    expect(normalizeAppearance(null).accent).toBe('green');
  });

  it('fondo y tamaño del texto', () => {
    const v = appearanceVars({ tone: 'paper', textSize: 'large' }, 'dark');
    expect(v['--c-bg']).toBe(TONES.paper.dark);
    expect(v['--text-scale']).toBe('1.125');
  });
});
