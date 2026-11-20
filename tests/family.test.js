import { describe, expect, it } from 'vitest';
import { buildUnions, getRelatives, initials, layoutFamily } from '../src/utils/family.js';

const P = (id) => ({ id, name: id, description: '', photoUrl: null });
const parent = (a, b, id = `${a}-${b}`) => ({ id, type: 'parent', personAId: a, personBId: b });
const partner = (a, b, id = `${a}~${b}`) => ({ id, type: 'partner', personAId: a, personBId: b });

const persons = ['abu', 'mama', 'papa', 'yo', 'hermana', 'pareja', 'ex'].map(P);
const rels = [
  parent('abu', 'mama'),
  parent('mama', 'yo'), parent('papa', 'yo'),
  parent('mama', 'hermana'), parent('papa', 'hermana'),
  partner('mama', 'papa'),
  partner('yo', 'pareja'),
  partner('papa', 'ex'),
];

describe('family utils', () => {
  it('agrupa hijos en uniones por pareja de progenitores', () => {
    const unions = buildUnions(persons, rels);
    const couple = unions.find((u) => u.parents.join() === 'mama,papa');
    expect(couple.children.sort()).toEqual(['hermana', 'yo']);
    expect(unions.find((u) => u.parents.join() === 'abu').children).toEqual(['mama']);
    expect(unions.find((u) => u.parents.join() === 'pareja,yo').children).toEqual([]);
    expect(unions).toHaveLength(4);
  });

  it('coloca a los progenitores por encima de sus hijos', () => {
    const { nodes, edges } = layoutFamily(persons, rels, { rootId: 'yo' });
    const y = (id) => nodes.find((n) => n.id === id).position.y;
    expect(y('abu')).toBeLessThan(y('mama'));
    expect(y('mama')).toBeLessThan(y('yo'));
    expect(y('yo')).toBe(y('hermana'));
    expect(nodes.find((n) => n.id === 'yo').data.isRoot).toBe(true);
    expect(edges.every((e) => nodes.some((n) => n.id === e.source) && nodes.some((n) => n.id === e.target))).toBe(true);
  });

  it('obtiene los familiares directos', () => {
    const r = getRelatives('yo', persons, rels);
    expect(r.parents.map((x) => x.person.id).sort()).toEqual(['mama', 'papa']);
    expect(r.siblings.map((x) => x.person.id)).toEqual(['hermana']);
    expect(r.partners.map((x) => x.person.id)).toEqual(['pareja']);
    expect(r.children).toEqual([]);
  });

  it('calcula iniciales', () => {
    expect(initials('ana maría lópez')).toBe('AM');
    expect(initials('')).toBe('?');
    expect(initials('Juan de la Fuente')).toBe('JF');
  });
});
