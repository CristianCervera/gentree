import dagre from '@dagrejs/dagre';

export const PERSON_W = 180;
export const PERSON_H = 196;
export const UNION_SIZE = 12;

/**
 * Agrupa las relaciones en "uniones familiares": un conjunto de progenitores
 * (una pareja o una sola persona) y los hijos que comparten.
 * Las parejas sin hijos también generan una unión, para dibujarlas juntas.
 */
export function buildUnions(persons, relationships) {
  const ids = new Set(persons.map((p) => p.id));
  const parentsOf = new Map();
  const unions = new Map();

  const unionFor = (parentIds) => {
    const parents = [...parentIds].sort();
    const key = parents.join('|');
    if (!unions.has(key)) unions.set(key, { id: `union:${key}`, parents, children: [] });
    return unions.get(key);
  };

  for (const r of relationships) {
    if (!ids.has(r.personAId) || !ids.has(r.personBId)) continue;
    if (r.type === 'parent') {
      if (!parentsOf.has(r.personBId)) parentsOf.set(r.personBId, []);
      parentsOf.get(r.personBId).push(r.personAId);
    }
  }
  for (const [childId, parents] of parentsOf) unionFor(parents).children.push(childId);
  for (const r of relationships) {
    if (r.type === 'partner' && ids.has(r.personAId) && ids.has(r.personBId)) unionFor([r.personAId, r.personBId]);
  }
  return [...unions.values()];
}

/** Calcula nodos y aristas posicionados para Vue Flow. */
export function layoutFamily(persons, relationships, { rootId = null } = {}) {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'TB', nodesep: 36, ranksep: 42, marginx: 24, marginy: 24 });
  g.setDefaultEdgeLabel(() => ({}));

  for (const p of persons) g.setNode(p.id, { width: PERSON_W, height: PERSON_H });
  const unions = buildUnions(persons, relationships);
  for (const u of unions) {
    g.setNode(u.id, { width: UNION_SIZE, height: UNION_SIZE });
    u.parents.forEach((p) => g.setEdge(p, u.id, { weight: 3, minlen: 1 }));
    u.children.forEach((c) => g.setEdge(u.id, c, { weight: 1, minlen: 1 }));
  }
  dagre.layout(g);

  const nodes = [];
  const edges = [];
  for (const p of persons) {
    const n = g.node(p.id);
    nodes.push({
      id: p.id,
      type: 'person',
      position: { x: n.x - PERSON_W / 2, y: n.y - PERSON_H / 2 },
      data: { person: p, isRoot: p.id === rootId },
    });
  }
  for (const u of unions) {
    const n = g.node(u.id);
    const couple = u.parents.length === 2;
    nodes.push({
      id: u.id,
      type: 'union',
      position: { x: n.x - UNION_SIZE / 2, y: n.y - UNION_SIZE / 2 },
      data: { couple, childless: u.children.length === 0 },
      selectable: false,
      draggable: false,
      focusable: false,
    });
    u.parents.forEach((p) =>
      edges.push({ id: `e:${p}>${u.id}`, source: p, target: u.id, type: 'smoothstep', class: couple ? 'edge-couple' : 'edge-parent' }),
    );
    u.children.forEach((c) =>
      edges.push({ id: `e:${u.id}>${c}`, source: u.id, target: c, type: 'smoothstep', class: 'edge-parent' }),
    );
  }
  return { nodes, edges };
}

/** Familiares directos de una persona, con el id de la relación cuando la hay. */
export function getRelatives(personId, persons, relationships) {
  const byId = new Map(persons.map((p) => [p.id, p]));
  const parents = [];
  const children = [];
  const partners = [];
  for (const r of relationships) {
    if (r.type === 'parent' && r.personBId === personId) parents.push({ person: byId.get(r.personAId), relId: r.id });
    if (r.type === 'parent' && r.personAId === personId) children.push({ person: byId.get(r.personBId), relId: r.id });
    if (r.type === 'partner' && (r.personAId === personId || r.personBId === personId)) {
      partners.push({ person: byId.get(r.personAId === personId ? r.personBId : r.personAId), relId: r.id });
    }
  }
  const parentIds = new Set(parents.map((p) => p.person?.id));
  const siblingIds = new Set(
    relationships
      .filter((r) => r.type === 'parent' && parentIds.has(r.personAId) && r.personBId !== personId)
      .map((r) => r.personBId),
  );
  const siblings = [...siblingIds].map((id) => ({ person: byId.get(id) }));
  const clean = (list) => list.filter((x) => x.person);
  return { parents: clean(parents), partners: clean(partners), children: clean(children), siblings: clean(siblings) };
}

const PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'van', 'von', 'da', 'di']);

/** Iniciales de un nombre completo, sin contar partículas ("Juan de la Fuente" → JF). */
export function initials(name = '') {
  return (
    name
      .split(/\s+/)
      .filter((w) => w && !PARTICLES.has(w.toLowerCase()))
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || '?'
  );
}
