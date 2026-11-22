import { describe, expect, it } from 'vitest';
import { layoutFamily, positionedLayout, PERSON_W } from '../src/utils/family.js';

const P = (id) => ({ id, name: id, firstSurname: '', secondSurname: '', description: '', photoUrl: null });
const par = (a, b) => ({ id: `${a}>${b}`, type: 'parent', personAId: a, personBId: b });
const cpl = (a, b) => ({ id: `${a}~${b}`, type: 'partner', personAId: a, personBId: b });
const layout = (people, rels) => {
  const { nodes, edges } = layoutFamily(people.map(P), rels);
  const at = Object.fromEntries(nodes.filter((n) => n.type === 'person').map((n) => [n.id, n.position]));
  return { nodes, edges, at };
};
const adjacent = (at, a, b) => Math.abs(Math.abs(at[a].x - at[b].x) - PERSON_W) < 60 && at[a].y === at[b].y;

function noOverlaps(at) {
  const list = Object.values(at);
  for (const a of list) for (const b of list) if (a !== b && a.y === b.y) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(PERSON_W);
}

describe('layoutFamily (disposición genealógica)', () => {
  // Dos ramas: abuelos paternos y maternos, tíos con pareja e hijos, hermanos e hijos
  const people = ['me', 'dad', 'mom', 'gp1', 'gm1', 'gp2', 'gm2', 'uncle', 'uncleW', 'cousin1', 'cousin2', 'aunt', 'sis', 'sisH', 'nephew', 'wife', 'kid'];
  const rels = [
    par('dad', 'me'), par('mom', 'me'), cpl('dad', 'mom'),
    par('gp1', 'dad'), par('gm1', 'dad'), cpl('gp1', 'gm1'),
    par('gp2', 'mom'), par('gm2', 'mom'), cpl('gp2', 'gm2'),
    par('gp1', 'uncle'), par('gm1', 'uncle'), cpl('uncle', 'uncleW'),
    par('uncle', 'cousin1'), par('uncleW', 'cousin1'), par('uncle', 'cousin2'), par('uncleW', 'cousin2'),
    par('gp2', 'aunt'), par('gm2', 'aunt'),
    par('dad', 'sis'), par('mom', 'sis'), cpl('sis', 'sisH'), par('sis', 'nephew'), par('sisH', 'nephew'),
    cpl('me', 'wife'), par('me', 'kid'), par('wife', 'kid'),
  ];
  const { at } = layout(people, rels);

  it('las parejas quedan juntas', () => {
    for (const [a, b] of [['dad', 'mom'], ['gp1', 'gm1'], ['gp2', 'gm2'], ['uncle', 'uncleW'], ['sis', 'sisH'], ['me', 'wife']]) {
      expect(adjacent(at, a, b), `${a} junto a ${b}`).toBe(true);
    }
  });

  it('cada generación en su fila, padres encima de hijos', () => {
    expect(at.gp1.y).toBeLessThan(at.dad.y);
    expect(at.dad.y).toBeLessThan(at.me.y);
    expect(at.me.y).toBeLessThan(at.kid.y);
    expect(at.me.y).toBe(at.sis.y);
    expect(at.cousin1.y).toBe(at.me.y);
  });

  it('las ramas no se mezclan: la familia paterna a un lado y la materna al otro', () => {
    const paternal = Math.max(at.uncle.x, at.uncleW.x, at.cousin1.x, at.cousin2.x);
    const maternal = at.aunt.x;
    expect(Math.sign(at.gp1.x - at.gp2.x)).toBe(Math.sign(paternal - maternal));
    // Los primos paternos no quedan entre mis hermanos
    const sibs = [at.me.x, at.sis.x].sort((a, b) => a - b);
    for (const c of ['cousin1', 'cousin2']) expect(at[c].x < sibs[0] || at[c].x > sibs[1]).toBe(true);
  });

  it('los hermanos quedan pegados y las parejas hacia fuera', () => {
    // me y sis son hermanos: entre ellos no debe haber nadie
    const [l, r] = [at.me.x, at.sis.x].sort((a, b) => a - b);
    const between = Object.entries(at).filter(([id, p]) => p.y === at.me.y && p.x > l && p.x < r && !['me', 'sis'].includes(id));
    expect(between.map(([id]) => id)).toEqual([]);
  });

  it('sin solapes', () => noOverlaps(at));

  it('varias parejas: la persona en el centro y una pareja a cada lado', () => {
    const { at: a } = layout(['x', 'p1', 'p2', 'k1', 'k2'], [cpl('x', 'p1'), cpl('x', 'p2'), par('x', 'k1'), par('p1', 'k1'), par('x', 'k2'), par('p2', 'k2')]);
    const row = ['p1', 'x', 'p2'].sort((m, n) => a[m].x - a[n].x);
    expect(row[1]).toBe('x');
    noOverlaps(a);
  });

  it('progenitores sin relación de pareja se dibujan juntos; personas sueltas no rompen nada', () => {
    const { at: a, nodes } = layout(['a', 'b', 'c', 'solo'], [par('a', 'c'), par('b', 'c')]);
    expect(adjacent(a, 'a', 'b')).toBe(true);
    expect(a.solo).toBeDefined();
    expect(nodes.filter((n) => n.type !== 'person')).toHaveLength(0);
    const { edges } = layoutFamily(['a', 'b', 'c'].map(P), [par('a', 'c'), par('b', 'c')]);
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({ type: 'family' });
    expect(edges[0].data.couple).toMatch(/^M/);
    expect(edges[0].data.children).toMatch(/^M/);
  });

  it('las líneas de reparto de familias vecinas no se solapan', () => {
    // Dos parejas de la misma generación, cada una con hijos repartidos a lo ancho
    const ids = ['a1', 'a2', 'b1', 'b2', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6'];
    const rs = [cpl('a1', 'a2'), cpl('b1', 'b2'), ...['k1', 'k2', 'k3'].flatMap((k) => [par('a1', k), par('a2', k)]), ...['k4', 'k5', 'k6'].flatMap((k) => [par('b1', k), par('b2', k)])];
    const { edges } = layoutFamily(ids.map(P), rs);
    const buses = edges.map((e) => {
      const m = e.data.children.match(/M([\d.-]+),([\d.-]+) H([\d.-]+)/);
      return m && { lo: +m[1], y: +m[2], hi: +m[3] };
    }).filter(Boolean);
    expect(buses).toHaveLength(2);
    const [p, q] = buses;
    const overlap = Math.min(p.hi, q.hi) - Math.max(p.lo, q.lo) > -PERSON_W * 2;
    if (overlap) expect(p.y).not.toBe(q.y); // si se tocarían, deben ir a distinta altura
  });

  it('árbol vacío y de una persona', () => {
    expect(layout([], []).nodes).toEqual([]);
    expect(layout(['solo'], []).at.solo).toBeDefined();
  });

  it('300 personas en menos de 1,5 s', () => {
    const ids = []; const rs = [];
    // 6 generaciones, cada pareja con 3 hijos que también se emparejan
    let gen = [['a0', 'b0']]; ids.push('a0', 'b0'); rs.push(cpl('a0', 'b0'));
    let n = 0;
    while (ids.length < 300) {
      const next = [];
      for (const [a, b] of gen) for (let k = 0; k < 3 && ids.length < 300; k++) {
        const c = `c${n}`; const s = `s${n++}`; ids.push(c, s);
        rs.push(par(a, c), par(b, c), cpl(c, s)); next.push([c, s]);
      }
      gen = next;
    }
    const t = performance.now();
    const { at: a } = layout(ids, rs);
    expect(performance.now() - t).toBeLessThan(1500);
    noOverlaps(a);
  });
});

describe('orden de los hermanos por edad', () => {
  const born = { a: '1990-05-01', b: '1985-01-10', c: '1995-12-31', d: null, e: '1988-07-07' };
  const people = ['dad', 'mom', 'a', 'b', 'c', 'd', 'e', 'bW', 'kidB', 'cH', 'kidC1', 'kidC2'];
  const rels = [
    cpl('dad', 'mom'),
    ...['a', 'b', 'c', 'd', 'e'].flatMap((k) => [par('dad', k), par('mom', k)]),
    cpl('b', 'bW'), par('b', 'kidB'), par('bW', 'kidB'),
    cpl('c', 'cH'), par('c', 'kidC2'), par('cH', 'kidC2'), par('c', 'kidC1'), par('cH', 'kidC1'),
  ];
  const extra = { kidC1: '2020-01-01', kidC2: '2018-01-01' };
  const { nodes } = layoutFamily(
    people.map((id) => ({ ...P(id), birthDate: born[id] ?? extra[id] ?? null })),
    rels,
  );
  const x = Object.fromEntries(nodes.map((n) => [n.id, n.position.x]));

  it('de mayor a menor, de izquierda a derecha; sin fecha al final', () => {
    const order = ['b', 'e', 'a', 'c', 'd'];
    for (let i = 1; i < order.length; i++) expect(x[order[i - 1]], `${order[i - 1]} antes que ${order[i]}`).toBeLessThan(x[order[i]]);
  });

  it('también en la siguiente generación', () => {
    expect(x.kidC2).toBeLessThan(x.kidC1);
  });
});

describe('posiciones manuales (personas arrastradas)', () => {
  const people = ['dad', 'mom', 'kid'];
  const rels = [cpl('dad', 'mom'), par('dad', 'kid'), par('mom', 'kid')];
  const base = layoutFamily(people.map(P), rels);

  it('sin posiciones manuales no cambia nada', () => {
    expect(positionedLayout(base, new Map())).toBe(base);
  });

  it('mueve la persona y las líneas la siguen', () => {
    const moved = positionedLayout(base, new Map([['kid', { x: 900, y: 700 }]]));
    expect(moved.nodes.find((n) => n.id === 'kid').position).toEqual({ x: 900, y: 700 });
    const fam = moved.edges.find((e) => e.data.children);
    expect(fam.data.children).toContain(`M${900 + PERSON_W / 2},`);
    expect(fam.data.children).toContain('V700');
    // La pareja sigue unida aunque una tarjeta quede algo más alta
    const mom = base.nodes.find((n) => n.id === 'mom').position;
    const shifted = positionedLayout(base, new Map([['mom', { x: mom.x, y: mom.y - 40 }]]));
    expect(shifted.edges.find((e) => e.data.couple).data.couple).toMatch(/^M[\d.]+,[\d.]+ H[\d.]+ V[\d.]+ H[\d.]+$/);
  });
});
