import { describe, expect, it } from 'vitest';
import { fullName, normalize, personInitials, splitFullName, suggestSurnames } from '../src/utils/names.js';

describe('names (frontend)', () => {
  it('nombre completo e iniciales', () => {
    const p = { name: 'María José', firstSurname: 'de la Fuente', secondSurname: 'Ruiz' };
    expect(fullName(p)).toBe('María José de la Fuente Ruiz');
    expect(personInitials(p)).toBe('MF');
    expect(personInitials({ name: 'Ana', firstSurname: '' })).toBe('A');
  });
  it('separa y sugiere igual que el backend', () => {
    expect(splitFullName('Ana García López')).toEqual({ name: 'Ana', firstSurname: 'García', secondSurname: 'López' });
    expect(suggestSurnames({ relation: 'sibling', relative: { firstSurname: 'A', secondSurname: 'B' } })).toEqual({ firstSurname: 'A', secondSurname: 'B' });
  });
  it('normaliza tildes', () => {
    expect(normalize('Lucía Gómez')).toBe('lucia gomez');
  });
});

describe('fechas', async () => {
  const { formatDate, birthYear } = await import('../src/utils/names.js');
  it('formatea sin desfase de zona horaria', () => {
    expect(formatDate('1990-03-01', 'es')).toBe('1 de marzo de 1990');
    expect(formatDate('', 'es')).toBe('');
    expect(birthYear({ birthDate: '1990-03-01' })).toBe('1990');
  });
  it('herencia por sexo igual que el backend', () => {
    expect(suggestSurnames({ relation: 'parent', relative: { firstSurname: 'A', secondSurname: 'B' }, sex: 'female' }).firstSurname).toBe('B');
  });
});
