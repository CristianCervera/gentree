/**
 * Parentesco entre dos personas del árbol.
 *
 * computeKinship(aId, bId, persons, relationships) dice qué es B respecto de A:
 * - consanguinidad: a través del antepasado común más cercano (a = generaciones de A hasta él, b = de B);
 * - afinidad: a través de una pareja (suegros, cuñados, yernos, padrastros, hijastros, «tío político»…);
 * - pareja / expareja.
 * Devuelve también el camino (ids de A a B) y el grado (consanguinidad: a + b; afinidad: el de la pareja).
 *
 * describeKinship(result, sex, locale) lo convierte en palabras («tío segundo», «first cousin once removed»).
 */

/* ---------- Grafo ---------- */
function buildGraph(persons, relationships) {
  const ids = new Set(persons.map((p) => p.id));
  const parents = new Map();
  const children = new Map();
  const partners = new Map();
  const add = (m, k, v) => (m.has(k) ? m.get(k).push(v) : m.set(k, [v]));
  const sibLinks = new Map();
  for (const r of relationships) {
    if (!ids.has(r.personAId) || !ids.has(r.personBId)) continue;
    if (r.type === 'parent') {
      add(parents, r.personBId, r.personAId);
      add(children, r.personAId, r.personBId);
    } else if (r.type === 'partner') {
      add(partners, r.personAId, { id: r.personBId, rel: r });
      add(partners, r.personBId, { id: r.personAId, rel: r });
    } else if (r.type === 'sibling') {
      add(sibLinks, r.personAId, r.personBId);
      add(sibLinks, r.personBId, r.personAId);
    }
  }
  // Hermanos sin padres en el árbol: comparten un progenitor «virtual» (no es una persona)
  const seen = new Set();
  let v = 0;
  for (const start of sibLinks.keys()) {
    if (seen.has(start)) continue;
    const vp = `virtual:${v++}`;
    const stack = [start];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      add(parents, id, vp);
      add(children, vp, id);
      stack.push(...sibLinks.get(id));
    }
  }
  return { parents, children, partners };
}
const isVirtual = (id) => id.startsWith('virtual:');

/** Antepasados (incluida la propia persona, a distancia 0) con el camino más corto hasta cada uno. */
function ancestors(g, id) {
  const out = new Map([[id, { depth: 0, prev: null }]]);
  const queue = [id];
  while (queue.length) {
    const cur = queue.shift();
    for (const p of g.parents.get(cur) || []) {
      if (out.has(p)) continue;
      out.set(p, { depth: out.get(cur).depth + 1, prev: cur });
      queue.push(p);
    }
  }
  return out;
}

/** Parentesco de sangre de B respecto de A, o null. */
function blood(g, a, b) {
  if (a === b) return null;
  const ancA = ancestors(g, a);
  const ancB = ancestors(g, b);
  let best = null;
  for (const [c, { depth: da }] of ancA) {
    const hitB = ancB.get(c);
    if (!hitB) continue;
    const db = hitB.depth;
    if (!best || da + db < best.a + best.b || (da + db === best.a + best.b && Math.max(da, db) < Math.max(best.a, best.b))) {
      best = { c, a: da, b: db };
    }
  }
  if (!best) return null;
  // Camino A → antepasado común → B (sin los progenitores virtuales)
  const up = [];
  for (let x = best.c; x; x = ancA.get(x).prev) up.unshift(x);
  const down = [];
  for (let x = ancB.get(best.c).prev; x; x = ancB.get(x).prev) down.push(x);
  const path = [...up, ...down].filter((x) => !isVirtual(x));

  const { a: ga, b: gb } = best;
  let rel;
  if (ga === 0) rel = { type: 'down', n: gb };
  else if (gb === 0) rel = { type: 'up', n: ga };
  else if (ga === 1 && gb === 1) {
    // Medio hermanos: cada uno tiene sus dos progenitores conocidos y solo comparten uno
    const pa = (g.parents.get(a) || []).filter((x) => !isVirtual(x));
    const pb = (g.parents.get(b) || []).filter((x) => !isVirtual(x));
    const shared = pa.filter((x) => pb.includes(x));
    rel = { type: pa.length === 2 && pb.length === 2 && shared.length === 1 ? 'halfSibling' : 'sibling' };
  } else rel = { type: 'collateral', a: ga, b: gb };
  return { kind: 'blood', ...rel, degree: ga + gb, path };
}

/* ---------- Parentesco ---------- */
export function computeKinship(aId, bId, persons, relationships) {
  if (aId === bId) return { kind: 'self', path: [aId] };
  const g = buildGraph(persons, relationships);

  const b1 = blood(g, aId, bId);
  if (b1) return b1;

  // Pareja o expareja
  const direct = (g.partners.get(aId) || []).find((x) => x.id === bId);
  if (direct) {
    const ex = direct.rel.status === 'ex';
    return { kind: 'partner', married: Boolean(direct.rel.marriageDate), ex, degree: 0, path: [aId, bId] };
  }

  const candidates = [];
  // B es pariente de sangre de una pareja P de A (suegro, cuñado, hijastro, «abuelo político»...)
  for (const { id: p, rel } of g.partners.get(aId) || []) {
    const r = blood(g, p, bId);
    if (r) candidates.push({ kind: 'affinity', via: 'partner', inner: r, ex: rel.status === 'ex', degree: r.degree, path: [aId, ...r.path] });
  }
  // Una pareja Q de B es pariente de sangre de A (yerno, padrastro, cuñado, «tío político»...)
  for (const { id: q, rel } of g.partners.get(bId) || []) {
    const r = blood(g, aId, q);
    if (r) candidates.push({ kind: 'affinity', via: 'relativesPartner', inner: r, ex: rel.status === 'ex', degree: r.degree, path: [...r.path, bId] });
  }
  // Consuegros: un hijo de A es pareja de un hijo de B
  for (const c of g.children.get(aId) || []) {
    for (const { id: d, rel } of g.partners.get(c) || []) {
      if ((g.parents.get(d) || []).includes(bId)) {
        candidates.push({ kind: 'affinity', via: 'coParentInLaw', ex: rel.status === 'ex', degree: 3, path: [aId, c, d, bId] });
      }
    }
  }
  // Hermanastros: un progenitor de A es pareja de un progenitor de B
  for (const p of g.parents.get(aId) || []) {
    for (const { id: q } of g.partners.get(p) || []) {
      if ((g.parents.get(bId) || []).includes(q)) {
        // Los hermanastros lo siguen siendo aunque sus padres se separen
        candidates.push({ kind: 'affinity', via: 'stepSibling', ex: false, degree: 2, path: [aId, p, q, bId] });
      }
    }
  }
  if (candidates.length) {
    candidates.sort((x, y) => x.degree - y.degree || x.ex - y.ex);
    return candidates[0];
  }
  return { kind: 'none', path: [] };
}

/**
 * Grado de parentesco de cada persona del árbol respecto de `centerId` (para el filtro por grado).
 * Consanguinidad: generaciones hasta el antepasado común más cercano, sumadas (padres e hijos 1.º,
 * abuelos, nietos y hermanos 2.º, tíos y sobrinos 3.º, primos hermanos 4.º...).
 * Con `affinity`, también la familia política con el mismo grado que su pareja o que la de la persona
 * central (suegros 1.º, cuñados 2.º...), y las parejas de la persona central (grado 0).
 * Devuelve un Map id → grado solo con las personas emparentadas (la persona central, con 0).
 */
export function kinshipDegrees(centerId, persons, relationships, { affinity = true } = {}) {
  const g = buildGraph(persons, relationships);
  const ancCache = new Map();
  const anc = (id) => (ancCache.has(id) ? ancCache.get(id) : ancCache.set(id, ancestors(g, id)).get(id));
  /** Grado de sangre entre dos personas (o Infinity). */
  const bloodDeg = (x, y) => {
    if (x === y) return 0;
    const ax = anc(x);
    const ay = anc(y);
    let best = Infinity;
    const [small, big] = ax.size <= ay.size ? [ax, ay] : [ay, ax];
    for (const [c, { depth }] of small) {
      const other = big.get(c);
      if (other) best = Math.min(best, depth + other.depth);
    }
    return best;
  };
  const partnersOf = (id) => (g.partners.get(id) || []).map((x) => x.id);
  const centerPartners = partnersOf(centerId);
  const out = new Map();
  for (const p of persons) {
    let d = bloodDeg(centerId, p.id);
    if (affinity && d === Infinity) {
      if (centerPartners.includes(p.id)) d = 0;
      // Parientes de sangre de mi pareja (suegros, cuñados, hijastros...)
      for (const cp of centerPartners) d = Math.min(d, bloodDeg(cp, p.id));
      // Parejas de mis parientes de sangre (yernos, cuñados, tíos políticos...)
      for (const q of partnersOf(p.id)) d = Math.min(d, bloodDeg(centerId, q));
    }
    if (d !== Infinity) out.set(p.id, d);
  }
  return out;
}

/* ---------- Palabras ---------- */
const G = (sex) => (sex === 'male' ? 'm' : sex === 'female' ? 'f' : 'x');
// Forma según el sexo: [masculino, femenino, neutro]
const pick = (sex, [m, f, x]) => ({ m, f, x: x ?? `${m}/${f.slice(-1)}` })[G(sex)];

const ES = {
  up: (n, s) =>
    n <= 5
      ? pick(s, [
          ['padre', 'madre', 'progenitor'],
          ['abuelo', 'abuela', 'abuelo/a'],
          ['bisabuelo', 'bisabuela', 'bisabuelo/a'],
          ['tatarabuelo', 'tatarabuela', 'tatarabuelo/a'],
          ['trastatarabuelo', 'trastatarabuela', 'trastatarabuelo/a'],
        ][n - 1])
      : pick(s, [`antepasado de ${n} generaciones`, `antepasada de ${n} generaciones`, `antepasado/a de ${n} generaciones`]),
  down: (n, s) =>
    n <= 5
      ? pick(s, [
          ['hijo', 'hija', 'hijo/a'],
          ['nieto', 'nieta', 'nieto/a'],
          ['bisnieto', 'bisnieta', 'bisnieto/a'],
          ['tataranieto', 'tataranieta', 'tataranieto/a'],
          ['trastataranieto', 'trastataranieta', 'trastataranieto/a'],
        ][n - 1])
      : pick(s, [`descendiente de ${n} generaciones`, `descendiente de ${n} generaciones`, `descendiente de ${n} generaciones`]),
  ord: (n, s) => {
    const o = { 2: ['segundo', 'segunda'], 3: ['tercero', 'tercera'], 4: ['cuarto', 'cuarta'], 5: ['quinto', 'quinta'] }[n];
    return o ? pick(s, [o[0], o[1], `${o[0]}/a`]) : `de ${n}.º grado`;
  },
  // Tío (k = 1), tío abuelo (2), tío bisabuelo (3)...; sobrino, sobrino nieto...
  uncle: (k, s) => {
    const base = pick(s, ['tío', 'tía', 'tío/a']);
    return k === 1 ? base : `${base} ${ES.up(k, s)}`;
  },
  nephew: (k, s) => {
    const base = pick(s, ['sobrino', 'sobrina', 'sobrino/a']);
    return k === 1 ? base : `${base} ${ES.down(k, s)}`;
  },
  cousin: (d, s) => (d === 1 ? pick(s, ['primo hermano', 'prima hermana', 'primo/a hermano/a']) : `${pick(s, ['primo', 'prima', 'primo/a'])} ${ES.ord(d, s)}`),
  collateral(a, b, s) {
    if (b === 1) return ES.uncle(a - 1, s); // B es hermano de un antepasado de A
    if (a === 1) return ES.nephew(b - 1, s); // B desciende de un hermano de A
    if (a === b) return ES.cousin(a - 1, s);
    if (a === b + 1) return `${pick(s, ['tío', 'tía', 'tío/a'])} ${ES.ord(b, s)}`; // primo de un progenitor
    if (b === a + 1) return `${pick(s, ['sobrino', 'sobrina', 'sobrino/a'])} ${ES.ord(a, s)}`; // hijo de un primo
    // Más alejados: se describe la relación («nieto/a de un/a primo/a hermano/a»)
    if (b > a) return `${ES.down(b - a, s)} de un/a ${ES.cousin(a - 1, null)}`;
    return `${ES.cousin(b - 1, s)} de un/a ${ES.up(a - b, null)}`;
  },
  blood(r, s) {
    if (r.type === 'up') return ES.up(r.n, s);
    if (r.type === 'down') return ES.down(r.n, s);
    if (r.type === 'sibling') return pick(s, ['hermano', 'hermana', 'hermano/a']);
    if (r.type === 'halfSibling') return pick(s, ['medio hermano', 'media hermana', 'medio/a hermano/a']);
    return ES.collateral(r.a, r.b, s);
  },
  political: (term, s) => `${term} ${pick(s, ['político', 'política', 'político/a'])}`,
  ex: (term) => `ex${term}`,
};

const EN = {
  great: (n) => 'great-'.repeat(Math.max(0, n)),
  up: (n, s) => (n === 1 ? pick(s, ['father', 'mother', 'parent']) : `${EN.great(n - 2)}${pick(s, ['grandfather', 'grandmother', 'grandparent'])}`),
  down: (n, s) => (n === 1 ? pick(s, ['son', 'daughter', 'child']) : `${EN.great(n - 2)}${pick(s, ['grandson', 'granddaughter', 'grandchild'])}`),
  ord: (n) => ({ 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth' })[n] || `${n}th`,
  times: (n) => ({ 1: 'once', 2: 'twice', 3: 'three times' })[n] || `${n} times`,
  collateral(a, b, s) {
    if (b === 1) return a === 2 ? pick(s, ['uncle', 'aunt', 'uncle/aunt']) : `${EN.great(a - 3)}great-${pick(s, ['uncle', 'aunt', 'uncle/aunt'])}`;
    if (a === 1) return b === 2 ? pick(s, ['nephew', 'niece', 'nephew/niece']) : `${EN.great(b - 3)}grand${pick(s, ['nephew', 'niece', 'nephew/niece'])}`;
    const d = Math.min(a, b) - 1;
    const removed = Math.abs(a - b);
    return `${EN.ord(d)} cousin${removed ? ` ${EN.times(removed)} removed` : ''}`;
  },
  blood(r, s) {
    if (r.type === 'up') return EN.up(r.n, s);
    if (r.type === 'down') return EN.down(r.n, s);
    if (r.type === 'sibling') return pick(s, ['brother', 'sister', 'sibling']);
    if (r.type === 'halfSibling') return pick(s, ['half-brother', 'half-sister', 'half-sibling']);
    return EN.collateral(r.a, r.b, s);
  },
  political: (term) => `${term} by marriage`,
  ex: (term) => `former ${term}`,
};

/** Palabra(s) del parentesco de B respecto de A. `sex`: el de B. */
export function describeKinship(r, sex, locale = 'es') {
  const L = locale.startsWith('en') ? EN : ES;
  const en = L === EN;
  if (r.kind === 'blood') return L.blood(r, sex);
  if (r.kind === 'partner') {
    const term = r.married
      ? pick(sex, en ? ['husband', 'wife', 'spouse'] : ['esposo', 'esposa', 'cónyuge'])
      : pick(sex, en ? ['partner', 'partner', 'partner'] : ['pareja', 'pareja', 'pareja']);
    return r.ex ? L.ex(term) : term;
  }
  if (r.kind !== 'affinity') return '';
  const w = (pairs) => pick(sex, pairs);
  let term;
  if (r.via === 'coParentInLaw') term = w(en ? ['co-father-in-law', 'co-mother-in-law', 'co-parent-in-law'] : ['consuegro', 'consuegra', 'consuegro/a']);
  else if (r.via === 'stepSibling') term = w(en ? ['stepbrother', 'stepsister', 'stepsibling'] : ['hermanastro', 'hermanastra', 'hermanastro/a']);
  else {
    const t = r.inner.type;
    const n = r.inner.n;
    if (r.via === 'partner') {
      // B es pariente de la pareja de A
      if (t === 'up' && n === 1) term = w(en ? ['father-in-law', 'mother-in-law', 'parent-in-law'] : ['suegro', 'suegra', 'suegro/a']);
      else if (t === 'down' && n === 1) term = w(en ? ['stepson', 'stepdaughter', 'stepchild'] : ['hijastro', 'hijastra', 'hijastro/a']);
      else if (t === 'sibling' || t === 'halfSibling') term = w(en ? ['brother-in-law', 'sister-in-law', 'sibling-in-law'] : ['cuñado', 'cuñada', 'cuñado/a']);
      else term = L.political(L.blood(r.inner, sex), sex);
    } else {
      // B es pareja de un pariente de A (r.inner: qué es esa pareja respecto de A)
      if (t === 'down' && n === 1) term = w(en ? ['son-in-law', 'daughter-in-law', 'child-in-law'] : ['yerno', 'nuera', 'yerno/nuera']);
      else if (t === 'up' && n === 1) term = w(en ? ['stepfather', 'stepmother', 'stepparent'] : ['padrastro', 'madrastra', 'padrastro/madrastra']);
      else if (t === 'sibling' || t === 'halfSibling') term = w(en ? ['brother-in-law', 'sister-in-law', 'sibling-in-law'] : ['cuñado', 'cuñada', 'cuñado/a']);
      else term = L.political(L.blood(r.inner, sex), sex);
    }
  }
  return r.ex ? L.ex(term) : term;
}

/** Relación directa entre dos personas contiguas del camino (para explicarlo paso a paso). */
export function stepRelation(fromId, toId, relationships) {
  for (const r of relationships) {
    const pair = (x, y) => (r.personAId === x && r.personBId === y) || (r.personAId === y && r.personBId === x);
    if (!pair(fromId, toId)) continue;
    if (r.type === 'parent') return r.personAId === toId ? { type: 'up', n: 1 } : { type: 'down', n: 1 };
    if (r.type === 'partner') return { type: 'partner', ex: r.status === 'ex', married: Boolean(r.marriageDate) };
    if (r.type === 'sibling') return { type: 'sibling' };
  }
  return { type: 'sibling' }; // hermanos por progenitores comunes
}
