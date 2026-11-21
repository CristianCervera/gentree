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

// Separaciones del dibujo (px)
const COUPLE_GAP = 24; // entre miembros de una pareja
const GROUP_GAP = 56; // entre parejas/personas de una misma generación
const CLUSTER_GAP = 72; // extra entre familias distintas (grupos de hermanos)
const RANK_GAP = 96; // entre generaciones (espacio para las líneas)

/**
 * Calcula nodos y aristas posicionados para Vue Flow con reglas de árbol genealógico:
 * 1. Cada pareja (o persona sin pareja) es un bloque: sus miembros siempre van juntos.
 *    Si alguien tiene varias parejas, va en el centro con una a cada lado.
 * 2. Los hermanos forman un grupo, separado de las demás familias.
 * 3. En cada pareja, quien tiene a sus padres en el árbol se coloca del lado de sus padres.
 * 4. Los hijos cuelgan de un punto de unión bajo la pareja.
 * La posición de cada bloque la calcula dagre sobre este grafo simplificado (bloques y familias).
 */
export function layoutFamily(persons, relationships, { rootId = null } = {}) {
  const ids = new Set(persons.map((p) => p.id));
  const parentsOf = new Map();
  const partners = new Map(ids.size ? [...ids].map((id) => [id, new Set()]) : []);
  for (const r of relationships) {
    if (!ids.has(r.personAId) || !ids.has(r.personBId)) continue;
    if (r.type === 'parent') {
      if (!parentsOf.has(r.personBId)) parentsOf.set(r.personBId, []);
      parentsOf.get(r.personBId).push(r.personAId);
    } else if (r.type === 'partner') {
      partners.get(r.personAId).add(r.personBId);
      partners.get(r.personBId).add(r.personAId);
    }
  }
  // Dos progenitores de un mismo hijo se dibujan juntos aunque no estén marcados como pareja
  for (const ps of parentsOf.values()) {
    if (ps.length === 2) {
      partners.get(ps[0]).add(ps[1]);
      partners.get(ps[1]).add(ps[0]);
    }
  }
  const unions = buildUnions(persons, relationships);

  /* 1. Bloques de pareja: componentes conexas del grafo de parejas */
  const groupOf = new Map();
  const groups = [];
  for (const p of persons) {
    if (groupOf.has(p.id)) continue;
    const members = [];
    const stack = [p.id];
    while (stack.length) {
      const id = stack.pop();
      if (groupOf.has(id)) continue;
      groupOf.set(id, null);
      members.push(id);
      partners.get(id).forEach((x) => !groupOf.has(x) && stack.push(x));
    }
    const group = { id: `group:${groups.length}`, members: arrangeCouple(members, partners) };
    members.forEach((m) => groupOf.set(m, group));
    groups.push(group);
  }
  const groupWidth = (g) => g.members.length * PERSON_W + (g.members.length - 1) * COUPLE_GAP;

  /* 2. Grafo para dagre: bloques como nodos y familias (hermanos) como clústeres */
  const g = new dagre.graphlib.Graph({ compound: true });
  g.setGraph({ rankdir: 'TB', nodesep: GROUP_GAP, ranksep: RANK_GAP, marginx: 32, marginy: 32 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const grp of groups) g.setNode(grp.id, { width: groupWidth(grp), height: PERSON_H });

  // Miembro «de sangre» de cada bloque: el que tiene a sus padres en el árbol (decide su familia)
  const bloodMember = (grp) => grp.members.find((m) => parentsOf.has(m));
  for (const u of unions) {
    if (!u.children.length) continue;
    const from = groupOf.get(u.parents[0]);
    const cluster = `family:${u.id}`;
    let used = false;
    for (const c of u.children) {
      const to = groupOf.get(c);
      if (to === from) continue;
      g.setEdge(from.id, to.id, { weight: 3, minlen: 1 });
      // El bloque del hijo pertenece a la familia de su miembro de sangre
      if (bloodMember(to) === c && !g.parent(to.id)) {
        g.setParent(to.id, cluster);
        used = true;
      }
    }
    if (used) g.setNode(cluster, { paddingLeft: CLUSTER_GAP / 2, paddingRight: CLUSTER_GAP / 2, paddingTop: 0, paddingBottom: 0 });
  }
  dagre.layout(g);

  /* 3. Posiciones de cada persona dentro de su bloque */
  const pos = new Map();
  const place = (grp) => {
    const n = g.node(grp.id);
    let x = n.x - groupWidth(grp) / 2;
    for (const m of grp.members) {
      pos.set(m, { x, y: n.y - PERSON_H / 2 });
      x += PERSON_W + COUPLE_GAP;
    }
  };
  groups.forEach(place);
  // En parejas, quien tiene padres en el árbol va hacia el lado de sus padres (y de sus hermanos);
  // su pareja queda hacia fuera. Se compara el centro de los padres con el centro del bloque.
  const parentsCenter = (m) => {
    const ps = parentsOf.get(m);
    return ps ? ps.reduce((sum, p) => sum + pos.get(p).x + PERSON_W / 2, 0) / ps.length : null;
  };
  for (const grp of groups) {
    if (grp.members.length !== 2) continue;
    const [a, b] = grp.members;
    const pa = parentsCenter(a);
    const pb = parentsCenter(b);
    const mid = g.node(grp.id).x;
    let leftFirst; // ¿debe ir `a` a la izquierda?
    if (pa !== null && pb !== null) leftFirst = pa <= pb;
    else if (pa !== null) leftFirst = pa <= mid + 1;
    else if (pb !== null) leftFirst = !(pb <= mid + 1);
    else continue;
    if (!leftFirst) {
      grp.members.reverse();
      place(grp);
    }
  }

  /* 4. Nodos y aristas */
  const center = (id) => pos.get(id).x + PERSON_W / 2;
  const nodes = persons.map((p) => ({
    id: p.id,
    type: 'person',
    position: pos.get(p.id),
    data: { person: p, isRoot: p.id === rootId },
  }));
  const edges = [];
  for (const u of unions) {
    const couple = u.parents.length === 2;
    const x = u.parents.reduce((sum, p) => sum + center(p), 0) / u.parents.length;
    const y = Math.max(...u.parents.map((p) => pos.get(p).y)) + PERSON_H + RANK_GAP / 2;
    nodes.push({
      id: u.id,
      type: 'union',
      position: { x: x - UNION_SIZE / 2, y: y - UNION_SIZE / 2 },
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

/** Ordena los miembros de un bloque: quien tiene más parejas en el centro, el resto a los lados. */
function arrangeCouple(members, partners) {
  if (members.length <= 2) return members;
  const hub = [...members].sort((a, b) => partners.get(b).size - partners.get(a).size)[0];
  const rest = members.filter((m) => m !== hub);
  const half = Math.ceil(rest.length / 2);
  return [...rest.slice(0, half), hub, ...rest.slice(half)];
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
