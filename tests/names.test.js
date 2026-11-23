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
    expect(suggestSurnames({ relation: 'parent', relative: { firstSurname: 'A', secondSurname: 'B' }, sex: 'male' }).firstSurname).toBe('A');
    expect(suggestSurnames({ relation: 'parent', relative: { firstSurname: 'A', secondSurname: 'B' } })).toEqual({ firstSurname: '', secondSurname: '' });
  });
});

describe('edad y periodo de vida', async () => {
  const { ageBetween, lifeSpan } = await import('../src/utils/names.js');
  it('calcula la edad teniendo en cuenta si ya ha cumplido años', () => {
    expect(ageBetween('1990-03-12', '2026-03-11')).toBe(35);
    expect(ageBetween('1990-03-12', '2026-03-12')).toBe(36);
    expect(ageBetween('2000-02-29', '2001-02-28')).toBe(0);
    expect(ageBetween('', '2026-01-01')).toBeNull();
    expect(ageBetween('2030-01-01', '2026-01-01')).toBeNull();
  });
  it('periodo de vida para las tarjetas', () => {
    expect(lifeSpan({ birthDate: '1990-01-01', deceased: false })).toBe('1990');
    expect(lifeSpan({ birthDate: '1920-01-01', deathDate: '1998-02-02', deceased: true })).toBe('1920 – 1998');
    expect(lifeSpan({ birthDate: '1920-01-01', deceased: true })).toBe('1920 – ?');
    expect(lifeSpan({ deceased: true })).toBe('†');
    expect(lifeSpan({})).toBe('');
  });
});

describe('dato de vida en la tarjeta', async () => {
  const { lifeLabel } = await import('../src/utils/names.js');
  const today = '2026-11-21';
  it('edad si vive, periodo de vida si ha fallecido', () => {
    expect(lifeLabel({ birthDate: '1990-03-12' }, today)).toEqual({ kind: 'age', n: 36, approx: false });
    expect(lifeLabel({ birthDate: '1920-01-10', deathDate: '1998-06-02', deceased: true }, today)).toEqual({ kind: 'span', text: '1920 – 1998', n: 78, approx: false });
    expect(lifeLabel({ birthDate: '1920-01-10', deceased: true }, today)).toEqual({ kind: 'span', text: '1920 – ?' });
    expect(lifeLabel({ deceased: true }, today)).toEqual({ kind: 'span', text: '†' });
    expect(lifeLabel({ birthDate: '1880-01-01' }, today)).toEqual({ kind: 'span', text: '1880' }); // edad no creíble
    expect(lifeLabel({}, today)).toBeNull();
  });
  it('con solo el año de nacimiento: edad aproximada', async () => {
    const { ageBetween, formatDate, isYearOnly } = await import('../src/utils/names.js');
    expect(lifeLabel({ birthDate: '1990' }, today)).toEqual({ kind: 'age', n: 36, approx: true });
    expect(lifeLabel({ birthDate: '1920', deathDate: '1998-06-02', deceased: true }, today)).toEqual({ kind: 'span', text: '1920 – 1998', n: 78, approx: true });
    expect(ageBetween('1990', '1989-12-31')).toBeNull();
    // Fallecimiento con solo el año
    expect(lifeLabel({ birthDate: '1920-05-05', deathDate: '1998', deceased: true }, today)).toEqual({ kind: 'span', text: '1920 – 1998', n: 78, approx: true });
    expect(ageBetween('1920-05-05', '1998')).toBe(78);
    expect(formatDate('1925', 'es')).toBe('1925');
    expect(isYearOnly('1925')).toBe(true);
    expect(isYearOnly('1925-01-01')).toBe(false);
  });
});

describe('apellidos de un hijo: primero el del padre y después el de la madre', () => {
  const pedro = { firstSurname: 'García', secondSurname: 'Martín', sex: 'male' };
  const ana = { firstSurname: 'López', secondSurname: 'Vidal', sex: 'female' };
  const child = (relative, otherParent) => suggestSurnames({ relation: 'child', relative, otherParent });
  it('da igual desde quién se cree', () => {
    expect(child(pedro, ana)).toEqual({ firstSurname: 'García', secondSurname: 'López' });
    expect(child(ana, pedro)).toEqual({ firstSurname: 'García', secondSurname: 'López' });
  });
  it('con un solo progenitor, su apellido va en su lugar', () => {
    expect(child(pedro)).toEqual({ firstSurname: 'García', secondSurname: '' });
    expect(child(ana)).toEqual({ firstSurname: '', secondSurname: 'López' });
  });
});
