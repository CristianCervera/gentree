import { describe, expect, it } from 'vitest';
import { layoutFamily, positionedLayout, PERSON_H, PERSON_W } from '../src/utils/family.js';

const P = (id) => ({ id, name: id, firstSurname: '', secondSurname: '', description: '', photoUrl: null });
const par = (a, b) => ({ id: `${a}>${b}`, type: 'parent', personAId: a, personBId: b });
const cpl = (a, b) => ({ id: `${a}~${b}`, type: 'partner', personAId: a, personBId: b });
const layout = (people, rels) => {
  const { nodes, edges } = layoutFamily(people.map(P), rels);
  const at = Object.fromEntries(nodes.filter((n) => n.type === 'person').map((n) => [n.id, n.position]));
  return { nodes, edges, at };
};
const adjacent = (at, a, b) => Math.abs(Math.abs(at[a].x - at[b].x) - PERSON_W) < 60 && at[a].y === at[b].y;

/** Ninguna tarjeta se monta sobre otra (ni en la misma fila ni en columnas apiladas). */
function noOverlaps(at) {
  const list = Object.values(at);
  for (const a of list) {
    for (const b of list) {
      if (a !== b) expect(Math.abs(a.x - b.x) >= PERSON_W || Math.abs(a.y - b.y) >= PERSON_H).toBe(true);
    }
  }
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

describe('divorcios y nuevas parejas', () => {
  const exRel = (a, b, extra = {}) => ({ ...cpl(a, b), status: 'ex', ...extra });
  const rowOrder = (nodes, ids) => nodes.filter((n) => ids.includes(n.id)).sort((a, b) => a.position.x - b.position.x).map((n) => n.id);

  it('dos divorciados que se vuelven a casar quedan en cadena, cada uno junto a sus parejas', () => {
    for (const order of [['ana', 'luis', 'eva', 'pedro'], ['pedro', 'eva', 'luis', 'ana'], ['luis', 'pedro', 'ana', 'eva']]) {
      const people = [...order, 'hijo1', 'hijo2', 'hijo3'];
      const rels = [
        exRel('ana', 'luis', { marriageDate: '1985-05-01', divorceDate: '1995-01-01' }), cpl('luis', 'eva'), cpl('ana', 'pedro'),
        par('ana', 'hijo1'), par('luis', 'hijo1'), par('luis', 'hijo2'), par('eva', 'hijo2'), par('ana', 'hijo3'), par('pedro', 'hijo3'),
      ];
      const { nodes, at } = layout(people, rels);
      const row = rowOrder(nodes, ['ana', 'luis', 'eva', 'pedro']).join('-');
      expect(['eva-luis-ana-pedro', 'pedro-ana-luis-eva'], row).toContain(row);
      noOverlaps(at);
      // Cada hijo bajo sus dos progenitores
      for (const [kid, a, b] of [['hijo1', 'ana', 'luis'], ['hijo2', 'luis', 'eva'], ['hijo3', 'ana', 'pedro']]) {
        // El centro del hijo cae entre los centros de sus dos progenitores
        const [lo, hi] = [at[a].x, at[b].x].sort((m, n) => m - n).map((x) => x + PERSON_W / 2);
        expect(at[kid].x + PERSON_W / 2, kid).toBeGreaterThanOrEqual(lo);
        expect(at[kid].x + PERSON_W / 2, kid).toBeLessThanOrEqual(hi);
      }
    }
  });

  it('cadena de cinco personas', () => {
    const people = ['a', 'b', 'c', 'd', 'e'];
    const rels = [cpl('c', 'd'), exRel('a', 'b'), exRel('b', 'c'), cpl('d', 'e')];
    const row = rowOrder(layout(people, rels).nodes, people).join('');
    expect(['abcde', 'edcba']).toContain(row);
  });

  it('una persona con tres parejas queda en el centro', () => {
    const { nodes } = layout(['x', 'p1', 'p2', 'p3'], [exRel('x', 'p1'), exRel('x', 'p2'), cpl('x', 'p3')]);
    const row = rowOrder(nodes, ['x', 'p1', 'p2', 'p3']);
    expect([1, 2]).toContain(row.indexOf('x'));
  });

  it('expareja: línea discontinua con marca «//» y años de boda y divorcio', () => {
    const { edges, at } = layout(['ana', 'luis'], [exRel('ana', 'luis', { marriageDate: '1985-05-01', divorceDate: '1995-01-01' })]);
    const e = edges.find((x) => x.data.couple);
    expect(e.data.ex).toBe(true);
    expect(e.data.slashes).toBeTruthy();
    expect(e.data.label).toMatchObject({ marriage: '1985', divorce: '1995' });
    // Hay sitio para los años entre las dos tarjetas
    expect(Math.abs(at.ana.x - at.luis.x) - PERSON_W).toBeGreaterThanOrEqual(80);
  });

  it('divorcio sin hijos ni fechas: también se marca', () => {
    const { edges } = layout(['ana', 'luis'], [exRel('ana', 'luis')]);
    const e = edges.find((x) => x.data.couple);
    expect(e.data).toMatchObject({ ex: true, label: null });
    expect(e.data.slashes).toBeTruthy();
  });

  it('una pareja actual sin fechas no cambia', () => {
    const { edges, at } = layout(['ana', 'luis'], [cpl('ana', 'luis')]);
    expect(edges[0].data).toMatchObject({ ex: false, slashes: null, label: null });
    expect(Math.abs(at.ana.x - at.luis.x)).toBe(PERSON_W + 40);
  });
});

describe('viudos que se vuelven a casar e hijos fuera del matrimonio', () => {
  it('viudo con hijos de dos matrimonios: cada hijo bajo su pareja', () => {
    const people = ['juan', 'maria', 'rosa', 'h1', 'h2', 'h3'];
    const rels = [
      cpl('juan', 'maria'), cpl('juan', 'rosa'),
      par('juan', 'h1'), par('maria', 'h1'), par('juan', 'h2'), par('maria', 'h2'), par('juan', 'h3'), par('rosa', 'h3'),
    ];
    const { nodes, at } = layout(people, rels);
    const row = nodes.filter((n) => ['juan', 'maria', 'rosa'].includes(n.id)).sort((a, b) => a.position.x - b.position.x).map((n) => n.id);
    expect(row[1]).toBe('juan');
    // Los hijos de cada matrimonio quedan del lado de esa esposa
    const rosaLeft = at.rosa.x < at.juan.x;
    for (const kid of ['h1', 'h2']) expect(at.h3.x < at[kid].x, kid).toBe(rosaLeft);
    noOverlaps(at);
  });

  it('las bajadas de los hijos fuera del matrimonio van aparte', () => {
    const persons = ['papa', 'mama', 'a', 'b'].map((id) => ({ ...P(id), extramarital: id === 'b' }));
    const rels = [cpl('papa', 'mama'), par('papa', 'a'), par('mama', 'a'), par('papa', 'b'), par('mama', 'b')];
    const { edges, nodes } = layoutFamily(persons, rels);
    const e = edges.find((x) => x.data.children);
    const bx = nodes.find((n) => n.id === 'b').position.x + PERSON_W / 2;
    const ax = nodes.find((n) => n.id === 'a').position.x + PERSON_W / 2;
    expect(e.data.childrenEx).toContain(`M${bx},`);
    expect(e.data.childrenEx).not.toContain(`M${ax},`);
    expect(e.data.children).toContain(`M${ax},`);
    expect(e.data.informal).toBe(false);
  });

  it('amante sin relación de pareja con un hijo fuera del matrimonio: trazo informal', () => {
    const persons = ['juan', 'esposa', 'amante', 'hijo'].map((id) => ({ ...P(id), extramarital: id === 'hijo' }));
    const rels = [cpl('juan', 'esposa'), par('juan', 'hijo'), par('amante', 'hijo')];
    const { edges } = layoutFamily(persons, rels);
    const lover = edges.find((x) => x.data.childrenEx);
    expect(lover.data).toMatchObject({ informal: true, children: null });
    const marriage = edges.find((x) => x.id.includes('esposa'));
    expect(marriage.data.informal).toBe(false);
  });
});

describe('tres parejas: la menos importante por fuera', () => {
  it('esposas al lado, la amante por fuera y su trazo por debajo de las tarjetas', () => {
    const persons = ['juan', 'maria', 'rosa', 'lola', 'h1', 'h2', 'andres'].map((id) => ({ ...P(id), extramarital: id === 'andres' }));
    const rels = [
      cpl('juan', 'maria'), cpl('juan', 'rosa'),
      par('juan', 'h1'), par('maria', 'h1'), par('juan', 'h2'), par('rosa', 'h2'),
      par('juan', 'andres'), par('lola', 'andres'),
    ];
    const { nodes, edges } = layoutFamily(persons, rels);
    const row = nodes.filter((n) => ['juan', 'maria', 'rosa', 'lola'].includes(n.id)).sort((a, b) => a.position.x - b.position.x).map((n) => n.id);
    const i = row.indexOf('juan');
    expect([row[i - 1], row[i + 1]].sort()).toEqual(['maria', 'rosa']);
    expect([row[0], row[3]]).toContain('lola');
    const lover = edges.find((e) => e.data.informal);
    // Trazo por debajo: baja desde las tarjetas (V) en lugar de ir a media altura entre ellas
    expect(lover.data.couple).toMatch(/^M[\d.]+,[\d.]+ V[\d.]+ H[\d.]+ V[\d.]+$/);
  });
});

describe('hermanos sin padres en el árbol', () => {
  const sib = (a, b) => ({ id: `${a}=${b}`, type: 'sibling', personAId: a, personBId: b });

  it('quedan en la misma fila, juntos, por edad y unidos por una línea', () => {
    const persons = [
      { ...P('ana'), birthDate: '1990-01-01' }, { ...P('luis'), birthDate: '1985-01-01' }, { ...P('eva'), birthDate: '1995-01-01' },
      P('esposo'), P('hijo'),
    ];
    const rels = [sib('ana', 'luis'), sib('luis', 'eva'), cpl('ana', 'esposo'), par('ana', 'hijo'), par('esposo', 'hijo')];
    const { nodes, edges } = layoutFamily(persons, rels);
    const at = Object.fromEntries(nodes.map((n) => [n.id, n.position]));
    expect(at.ana.y).toBe(at.luis.y);
    expect(at.eva.y).toBe(at.luis.y);
    expect(at.hijo.y).toBeGreaterThan(at.ana.y);
    // De mayor a menor
    expect(at.luis.x).toBeLessThan(at.ana.x);
    expect(at.ana.x).toBeLessThan(at.eva.x);
    noOverlaps(at);
    // Línea por encima que baja a cada uno
    const bar = edges.find((e) => e.id.startsWith('siblings:'));
    for (const id of ['ana', 'luis', 'eva']) expect(bar.data.children).toContain(`M${at[id].x + PERSON_W / 2},`);
    expect(bar.data.couple).toBeNull();
  });

  it('la ficha los muestra como hermanos (y solo la relación directa se puede quitar)', async () => {
    const { getRelatives } = await import('../src/utils/family.js');
    const persons = ['ana', 'luis', 'eva'].map(P);
    const rels = [sib('ana', 'luis'), sib('luis', 'eva')];
    const r = getRelatives('ana', persons, rels);
    expect(r.siblings.map((s) => s.person.id).sort()).toEqual(['eva', 'luis']);
    expect(r.siblings.find((s) => s.person.id === 'luis').relId).toBe('ana=luis');
    expect(r.siblings.find((s) => s.person.id === 'eva').relId).toBeUndefined();
  });
});

describe('hermanos con fechas exactas y solo el año', () => {
  it('se ordenan juntos por edad', () => {
    const born = { a: '1990-05-01', b: '1985', c: '1990', d: '1988-02-02' };
    const people = ['dad', 'a', 'b', 'c', 'd'];
    const rels = ['a', 'b', 'c', 'd'].map((k) => par('dad', k));
    const { nodes } = layoutFamily(people.map((id) => ({ ...P(id), birthDate: born[id] || null })), rels);
    const order = nodes.filter((n) => n.id !== 'dad').sort((x, y) => x.position.x - y.position.x).map((n) => n.id);
    expect(order).toEqual(['b', 'd', 'c', 'a']);
  });
});

describe('familias bien separadas', () => {
  // Dos ramas con tíos, primos y la familia política de una pareja
  const people = {
    juan: 1930, rosa: 1932, antonio: 1931, maria: 1933,
    luis: 1958, pedro: 1960, elena: 1962, jose: 1965, isabel: 1959, carmen: 1961, tomas: 1960, raquel: 1966,
    paco: 1955, pilar: 1956, lola: 1968, andres: 1967, ramon: 1955, teresa: 1957,
    marta: 1985, pablo: 1988, lucia: 1992, carlos: 1987, laura: 1990, marcos: 1988, alvaro: 1985,
    sergio: 1987, ana: 1990, diego: 1995, sara: 1998, javier: 1980, nuria: 1983, hugo: 1986, irene: 2000,
  };
  const persons = Object.entries(people).map(([id, y]) => ({ ...P(id), birthDate: String(y) }));
  const kids = (a, b, list) => list.flatMap((k) => [par(a, k), par(b, k)]);
  const rels = [
    cpl('juan', 'rosa'), cpl('antonio', 'maria'), cpl('ramon', 'teresa'),
    ...kids('juan', 'rosa', ['luis', 'pedro', 'elena', 'jose']),
    ...kids('antonio', 'maria', ['paco', 'carmen', 'lola']),
    ...kids('ramon', 'teresa', ['marcos', 'alvaro']),
    cpl('luis', 'isabel'), ...kids('luis', 'isabel', ['marta', 'pablo', 'lucia']),
    cpl('pedro', 'carmen'), ...kids('pedro', 'carmen', ['carlos', 'laura']),
    cpl('tomas', 'elena'), ...kids('tomas', 'elena', ['sergio', 'ana']),
    cpl('jose', 'raquel'), ...kids('jose', 'raquel', ['diego', 'sara']),
    cpl('paco', 'pilar'), ...kids('paco', 'pilar', ['javier', 'nuria', 'hugo']),
    cpl('lola', 'andres'), ...kids('lola', 'andres', ['irene']),
    cpl('laura', 'marcos'),
  ];
  const { at } = layout(persons.map((p) => p.id), rels);
  // layout() crea personas sin fecha; repetimos con fechas para el orden por edad
  const dated = Object.fromEntries(layoutFamily(persons, rels).nodes.map((n) => [n.id, n.position]));
  const families = [['marta', 'pablo', 'lucia'], ['sergio', 'ana'], ['diego', 'sara'], ['javier', 'nuria', 'hugo']];

  // Rectángulo que ocupa cada grupo de primos
  const box = (fam) => ({
    x1: Math.min(...fam.map((id) => dated[id].x)),
    x2: Math.max(...fam.map((id) => dated[id].x)) + PERSON_W,
    y1: Math.min(...fam.map((id) => dated[id].y)),
    y2: Math.max(...fam.map((id) => dated[id].y)) + PERSON_H,
  });

  it('cada grupo de primos está junto, sin nadie de otra familia en medio', () => {
    for (const fam of families) {
      const b = box(fam);
      const intruders = Object.keys(dated).filter(
        (id) => !fam.includes(id) && dated[id].x + PERSON_W > b.x1 && dated[id].x < b.x2 && dated[id].y + PERSON_H > b.y1 && dated[id].y < b.y2,
      );
      expect(intruders, fam.join()).toEqual([]);
    }
    noOverlaps(at);
    noOverlaps(dated);
  });

  it('entre familias hay más espacio que entre hermanos', () => {
    const boxes = families.map(box).sort((a, b) => a.x1 - b.x1);
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].x1 - boxes[i - 1].x2).toBeGreaterThanOrEqual(144);
  });

  it('en un árbol grande, los hermanos sin descendientes se apilan en columna y el árbol crece hacia abajo', () => {
    for (const fam of families) {
      const xs = new Set(fam.map((id) => dated[id].x));
      expect(xs.size, fam.join()).toBe(1);
      // Del mayor (arriba) al menor (abajo)
      const ys = fam.map((id) => dated[id].y);
      expect([...ys].sort((a, b) => a - b)).toEqual(ys);
    }
    const all = Object.values(dated);
    const w = Math.max(...all.map((p) => p.x)) - Math.min(...all.map((p) => p.x)) + PERSON_W;
    const h = Math.max(...all.map((p) => p.y)) - Math.min(...all.map((p) => p.y)) + PERSON_H;
    expect(w / h).toBeLessThan(2.6);
  });

  it('en un árbol pequeño, los hermanos siguen en fila', () => {
    const small = ['papa', 'mama', 'a', 'b', 'c'];
    const rels2 = [cpl('papa', 'mama'), ...kids('papa', 'mama', ['a', 'b', 'c'])];
    const { nodes } = layoutFamily(small.map((id) => P(id)), rels2);
    const y = (id) => nodes.find((n) => n.id === id).position.y;
    expect(new Set(['a', 'b', 'c'].map(y)).size).toBe(1);
  });

  it('los hermanos siguen ordenados por edad', () => {
    const order = ['luis', 'pedro', 'elena', 'jose'].sort((a, b) => dated[a].x - dated[b].x);
    expect(order).toEqual(['luis', 'pedro', 'elena', 'jose']);
  });
});
