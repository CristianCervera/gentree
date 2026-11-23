import { describe, expect, it } from 'vitest';
import { computeKinship, describeKinship, kinshipDegrees } from '../src/utils/kinship.js';

/*
 *            bisabuelo
 *               │
 *     abuelo ── abuela              (otro) tío abuelo (hermano de abuelo)
 *        │                               │
 *   ┌────┴─────┐                       primo2 (primo de papá)
 *  papá ── mamá   tío ── tíaP             │
 *     │            │                     prima3 (hija de primo2)
 *   ┌─┴──┐       primo
 *   yo  herm        │
 *   │             sobrinoP
 *  hijo ── nuera
 *   │
 *  nieto
 */
const P = (id, sex = null) => ({ id, name: id, sex });
const par = (a, b) => ({ id: `${a}>${b}`, type: 'parent', personAId: a, personBId: b });
const cpl = (a, b, x = {}) => ({ id: `${a}~${b}`, type: 'partner', personAId: a, personBId: b, ...x });
const sex = {
  bis: 'male', abuelo: 'male', abuela: 'female', tioAbuelo: 'male', papa: 'male', mama: 'female', tio: 'male', tiaP: 'female',
  yo: 'female', herm: 'male', medio: 'female', hijo: 'male', nuera: 'female', nieto: 'male', primo: 'male', sobrinoP: 'male',
  primo2: 'male', prima3: 'female', padreMama: 'male', otraMujer: 'female', suegroH: 'male', esposo: 'male', hijastra: 'female',
  consuegro: 'male', madrastra: 'female', hermanastro: 'male', exEsposa: 'female',
};
const persons = Object.entries(sex).map(([id, s]) => P(id, s));
const rels = [
  par('bis', 'abuelo'), par('bis', 'tioAbuelo'),
  cpl('abuelo', 'abuela'), par('abuelo', 'papa'), par('abuela', 'papa'), par('abuelo', 'tio'), par('abuela', 'tio'),
  par('tioAbuelo', 'primo2'), par('primo2', 'prima3'),
  cpl('papa', 'mama'), par('papa', 'yo'), par('mama', 'yo'), par('papa', 'herm'), par('mama', 'herm'),
  par('papa', 'medio'), par('otraMujer', 'medio'),
  cpl('tio', 'tiaP'), par('tio', 'primo'), par('tiaP', 'primo'), par('primo', 'sobrinoP'),
  par('yo', 'hijo'), cpl('hijo', 'nuera'), par('hijo', 'nieto'), par('nuera', 'nieto'),
  par('padreMama', 'mama'),
  cpl('yo', 'esposo', { marriageDate: '2010-01-01' }), par('suegroH', 'esposo'), par('esposo', 'hijastra'),
  par('consuegro', 'nuera'),
  cpl('papa', 'madrastra', { status: 'ex' }), par('madrastra', 'hermanastro'),
];
const kin = (a, b, locale = 'es') => {
  const r = computeKinship(a, b, persons, rels);
  return describeKinship(r, sex[b], locale);
};

describe('parentesco (español)', () => {
  it('línea directa', () => {
    expect(kin('yo', 'papa')).toBe('padre');
    expect(kin('yo', 'abuela')).toBe('abuela');
    expect(kin('yo', 'bis')).toBe('bisabuelo');
    expect(kin('yo', 'hijo')).toBe('hijo');
    expect(kin('yo', 'nieto')).toBe('nieto');
    expect(kin('bis', 'nieto')).toBe('trastataranieto'); // 5 generaciones
    expect(kin('abuelo', 'nieto')).toBe('tataranieto'); // 4 generaciones
  });
  it('hermanos y colaterales', () => {
    expect(kin('yo', 'herm')).toBe('hermano');
    expect(kin('yo', 'medio')).toBe('media hermana');
    expect(kin('yo', 'tio')).toBe('tío');
    expect(kin('yo', 'tioAbuelo')).toBe('tío abuelo');
    expect(kin('tio', 'yo')).toBe('sobrina');
    expect(kin('tio', 'hijo')).toBe('sobrino nieto');
    expect(kin('yo', 'primo')).toBe('primo hermano');
    expect(kin('yo', 'sobrinoP')).toBe('sobrino segundo'); // hijo de un primo hermano
    expect(kin('sobrinoP', 'yo')).toBe('tía segunda'); // prima hermana de su padre
    expect(kin('papa', 'primo2')).toBe('primo hermano');
    expect(kin('yo', 'primo2')).toBe('tío segundo');
    expect(kin('yo', 'prima3')).toBe('prima segunda');
    expect(kin('hijo', 'prima3')).toBe('tía tercera'); // prima segunda de su madre
    expect(kin('nieto', 'primo2')).toBe('primo hermano de un/a bisabuelo/a'); // más alejado: se describe
  });
  it('grado de consanguinidad y camino', () => {
    const r = computeKinship('yo', 'primo', persons, rels);
    expect(r.degree).toBe(4);
    expect(r.path[0]).toBe('yo');
    expect(r.path.at(-1)).toBe('primo');
    expect(r.path).toHaveLength(5); // yo → papá → abuelo/a → tío → primo
  });
  it('afinidad y pareja', () => {
    expect(kin('yo', 'esposo')).toBe('esposo');
    expect(kin('yo', 'suegroH')).toBe('suegro');
    expect(kin('yo', 'hijastra')).toBe('hijastra');
    expect(kin('yo', 'nuera')).toBe('nuera');
    expect(kin('esposo', 'herm')).toBe('cuñado');
    expect(kin('yo', 'tiaP')).toBe('tía política');
    expect(kin('yo', 'consuegro')).toBe('consuegro');
    expect(kin('yo', 'madrastra')).toBe('exmadrastra');
    expect(kin('yo', 'hermanastro')).toBe('hermanastro');
    expect(computeKinship('yo', 'yo', persons, rels).kind).toBe('self');
  });
  it('sin parentesco', () => {
    const r = computeKinship('yo', 'nadie', [...persons, P('nadie')], rels);
    expect(r.kind).toBe('none');
  });
  it('hermanos sin padres en el árbol', () => {
    const ps = [P('a', 'male'), P('b', 'female'), P('c', 'male')];
    const rs = [{ id: 's', type: 'sibling', personAId: 'a', personBId: 'b' }, par('b', 'c')];
    expect(describeKinship(computeKinship('a', 'b', ps, rs), 'female')).toBe('hermana');
    expect(describeKinship(computeKinship('a', 'c', ps, rs), 'male')).toBe('sobrino');
    expect(computeKinship('a', 'c', ps, rs).path).toEqual(['a', 'b', 'c']);
  });
});

describe('parentesco (inglés)', () => {
  it('términos', () => {
    expect(kin('yo', 'bis', 'en')).toBe('great-grandfather');
    expect(kin('yo', 'tioAbuelo', 'en')).toBe('great-uncle');
    expect(kin('yo', 'primo', 'en')).toBe('first cousin');
    expect(kin('yo', 'sobrinoP', 'en')).toBe('first cousin once removed');
    expect(kin('yo', 'prima3', 'en')).toBe('second cousin');
    expect(kin('yo', 'suegroH', 'en')).toBe('father-in-law');
    expect(kin('yo', 'tiaP', 'en')).toBe('aunt by marriage');
    expect(kin('yo', 'medio', 'en')).toBe('half-sister');
  });
});

describe('grado de parentesco de todo el árbol (filtro)', () => {
  it('consanguinidad: suma de generaciones hasta el antepasado común', () => {
    const d = kinshipDegrees('yo', persons, rels, { affinity: false });
    expect(Object.fromEntries(d)).toEqual({
      yo: 0, papa: 1, mama: 1, hijo: 1, herm: 2, medio: 2, abuelo: 2, abuela: 2, padreMama: 2, nieto: 2,
      tio: 3, bis: 3, primo: 4, tioAbuelo: 4, sobrinoP: 5, primo2: 5, prima3: 6,
    });
  });

  it('afinidad: la pareja (0) y la familia política con el grado de su pareja', () => {
    const d = kinshipDegrees('yo', persons, rels);
    expect(d.get('esposo')).toBe(0);
    expect(d.get('suegroH')).toBe(1);
    expect(d.get('hijastra')).toBe(1);
    expect(d.get('nuera')).toBe(1);
    expect(d.get('madrastra')).toBe(1);
    expect(d.get('tiaP')).toBe(3);
    // Sin parentesco: consuegros, hermanastros, la otra madre de mi medio hermana
    for (const id of ['consuegro', 'hermanastro', 'otraMujer', 'exEsposa']) expect(d.has(id), id).toBe(false);
  });

  it('cualquier persona puede ser el centro', () => {
    const d = kinshipDegrees('primo', persons, rels, { affinity: false });
    expect(d.get('yo')).toBe(4);
    expect(d.get('sobrinoP')).toBe(1);
  });
});
