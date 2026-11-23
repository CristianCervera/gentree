import dagre from '@dagrejs/dagre';

export const PERSON_W = 180;
export const PERSON_H = 196;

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
    if (r.type === 'partner' && ids.has(r.personAId) && ids.has(r.personBId)) {
      unionFor([r.personAId, r.personBId]).partner = {
        relId: r.id,
        status: r.status || 'current',
        marriageDate: r.marriageDate || null,
        divorceDate: r.divorceDate || null,
      };
    }
  }
  // Hermanos sin padres en el árbol (relación «sibling»): cada grupo es una unión sin progenitores
  const sibLinks = new Map();
  for (const r of relationships) {
    if (r.type !== 'sibling' || !ids.has(r.personAId) || !ids.has(r.personBId)) continue;
    for (const [a, b] of [[r.personAId, r.personBId], [r.personBId, r.personAId]]) {
      if (!sibLinks.has(a)) sibLinks.set(a, []);
      sibLinks.get(a).push(b);
    }
  }
  const seen = new Set();
  const groups = [];
  for (const start of sibLinks.keys()) {
    if (seen.has(start)) continue;
    const members = [];
    const stack = [start];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      members.push(id);
      stack.push(...sibLinks.get(id));
    }
    members.sort();
    groups.push({ id: `siblings:${members.join('|')}`, parents: [], children: members, siblingGroup: true });
  }
  return [...unions.values(), ...groups];
}

// Separaciones del dibujo (px)
const COUPLE_GAP = 40; // entre miembros de una pareja (deja ver el trazo que los une)
const UNION_GAP = 88; // pareja con fechas o expareja: espacio para los años y la marca «//»
const GROUP_GAP = 72; // entre hermanos (y sus parejas) de una misma familia
const CLUSTER_GAP = 72; // extra entre familias distintas (grupos de hermanos)
const RANK_GAP = 96; // entre generaciones (espacio para las líneas)
const FAMILY_GAP = 168; // entre familias distintas de una misma generación (más del doble que entre hermanos)
// Hermanos apilados en columna (árboles grandes): sangría desde la línea vertical y separación entre ellos
const STACK_INDENT = 40;
const STACK_GAP = 28;
/**
 * Cuándo se apilan en columna los hijos de una familia: todos sin descendientes en el árbol y, o el árbol es
 * grande (≥ STACK_MIN_PERSONS personas) y son al menos 2, o son muchos (≥ STACK_ALWAYS) aunque el árbol sea
 * pequeño. Así el árbol crece hacia abajo en vez de a lo ancho y cada familia queda como un bloque compacto.
 */
const STACK_MIN_PERSONS = 16;
const STACK_ALWAYS = 5;

/**
 * Calcula nodos y aristas posicionados para Vue Flow con reglas de árbol genealógico:
 * 1. Cada pareja (o persona sin pareja) es un bloque: sus miembros siempre van juntos.
 *    Si alguien tiene varias parejas, va en el centro con una a cada lado.
 * 2. Los hermanos forman un grupo, separado de las demás familias.
 * 3. En cada pareja, quien tiene a sus padres en el árbol se coloca del lado de sus padres.
 * 4. Los hijos cuelgan de un punto de unión bajo la pareja.
 * 5. Los hermanos se ordenan por edad, del mayor (izquierda) al menor (derecha).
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
  // Importancia de cada pareja para colocarla junto a la persona: pareja actual (0), expareja (1)
  // o solo progenitores de un mismo hijo, sin relación de pareja (2)
  const unionInfo = new Map(unions.map((u) => [u.parents.join('|'), u.partner]));
  const partnerRank = (a, b) => {
    const info = unionInfo.get([a, b].sort().join('|'));
    return !info ? 2 : info.status === 'ex' ? 1 : 0;
  };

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
    const group = { id: `group:${groups.length}`, members: arrangeCouple(members, partners, partnerRank) };
    members.forEach((m) => groupOf.set(m, group));
    groups.push(group);
  }
  // Separación entre dos miembros contiguos de un bloque: más ancha si su unión lleva fechas o es expareja
  const unionByPair = new Map(unions.map((u) => [u.parents.join('|'), u]));
  const gapBetween = (a, b) => {
    const info = unionByPair.get([a, b].sort().join('|'))?.partner;
    return info && (info.status === 'ex' || info.marriageDate || info.divorceDate) ? UNION_GAP : COUPLE_GAP;
  };
  const groupWidth = (g) =>
    g.members.reduce((w, m, i) => w + PERSON_W + (i ? gapBetween(g.members[i - 1], m) : 0), 0);

  /* 2. Grafo para dagre: bloques como nodos y familias (hermanos) como clústeres */
  const g = new dagre.graphlib.Graph({ compound: true });
  g.setGraph({ rankdir: 'TB', nodesep: GROUP_GAP, ranksep: RANK_GAP, marginx: 32, marginy: 32 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const grp of groups) g.setNode(grp.id, { width: groupWidth(grp), height: PERSON_H });

  // Miembro «de sangre» de cada bloque: el que tiene a sus padres en el árbol (decide su familia)
  // Miembro «de sangre» de cada bloque: el que tiene a sus padres (o a sus hermanos sin padres) en el árbol
  const inSiblingGroup = new Set(unions.filter((u) => u.siblingGroup).flatMap((u) => u.children));
  const bloodMember = (grp) => grp.members.find((m) => parentsOf.has(m)) || grp.members.find((m) => inSiblingGroup.has(m));
  const birthOf = new Map(persons.map((p) => [p.id, p.birthDate || null]));
  const constraints = [];
  for (const u of unions) {
    if (!u.children.length) continue;
    // Hermanos sin padres: un ancla invisible en la generación de arriba los mantiene juntos y en la misma fila
    let from = groupOf.get(u.parents[0]);
    if (u.siblingGroup) {
      from = { id: `anchor:${u.id}` };
      g.setNode(from.id, { width: 1, height: PERSON_H });
    }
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
    // Hermanos de mayor a menor, de izquierda a derecha (sin fecha conocida, al final)
    const siblings = u.children
      .filter((c) => g.parent(groupOf.get(c).id) === cluster && bloodMember(groupOf.get(c)) === c)
      .sort((a, b) => compareBirth(birthOf.get(a), birthOf.get(b)));
    for (let i = 1; i < siblings.length; i++) {
      constraints.push({ left: groupOf.get(siblings[i - 1]).id, right: groupOf.get(siblings[i]).id });
    }
  }
  // Bloques con varias parejas (p. ej. Pedro–Ana–Luis–Eva): los hijos de cada unión, en el mismo
  // orden que las uniones dentro del bloque, para que cada uno quede bajo sus progenitores
  for (const grp of groups) {
    if (grp.members.length < 3) continue;
    const idx = (m) => grp.members.indexOf(m);
    const clusters = unions
      .filter((u) => u.parents.every((p) => groupOf.get(p) === grp) && g.hasNode(`family:${u.id}`))
      .map((u) => ({ id: `family:${u.id}`, at: u.parents.reduce((sum, p) => sum + idx(p), 0) / u.parents.length }))
      .sort((x, y) => x.at - y.at);
    for (let i = 1; i < clusters.length; i++) constraints.push({ left: clusters[i - 1].id, right: clusters[i].id });
  }
  dagre.layout(g, { constraints });

  // Familias cuyos hijos se apilan en columna (ver STACK_MIN_PERSONS)
  const parentIds = new Set([...parentsOf.values()].flat());
  const isLeaf = (grp) => grp.members.every((m) => !parentIds.has(m));
  const stacked = new Set();
  for (const u of unions) {
    if (!u.parents.length) continue;
    const cluster = `family:${u.id}`;
    const blocks = [...new Set(u.children.map((c) => groupOf.get(c)))].filter((b) => g.parent(b.id) === cluster);
    const enough = blocks.length >= STACK_ALWAYS || (persons.length >= STACK_MIN_PERSONS && blocks.length >= 2);
    if (enough && blocks.length === u.children.length && blocks.every(isLeaf)) stacked.add(cluster);
  }

  // dagre decide las generaciones (filas); el orden y la posición horizontal se calculan por familias
  const siblingOrder = (a, b) => compareBirth(birthOf.get(bloodMember(a)), birthOf.get(bloodMember(b)));
  arrangeByFamilies({ g, groups, groupOf, unions, groupWidth, gapBetween, parentsOf, siblingOrder, stacked });

  /* 3. Posiciones de cada persona dentro de su bloque */
  const pos = new Map();
  const place = (grp) => {
    const n = g.node(grp.id);
    let x = n.x - groupWidth(grp) / 2;
    grp.members.forEach((m, i) => {
      if (i) x += gapBetween(grp.members[i - 1], m);
      pos.set(m, { x, y: n.y - PERSON_H / 2 });
      x += PERSON_W;
    });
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

  /* 4. Nodos y líneas */
  const nodes = persons.map((p) => ({
    id: p.id,
    type: 'person',
    position: pos.get(p.id),
    data: { person: p, isRoot: p.id === rootId },
  }));
  const extramarital = new Set(persons.filter((p) => p.extramarital).map((p) => p.id));
  const stackedUnions = new Set([...stacked].map((c) => c.slice('family:'.length)));
  return { nodes, edges: familyEdges(unions, pos, extramarital, stackedUnions), unions, auto: pos, extramarital, stacked: stackedUnions };
}

/**
 * Aplica las posiciones manuales (personas arrastradas) sobre una disposición automática
 * y recalcula las líneas. Es barato: no vuelve a ejecutar dagre, así que sirve mientras se arrastra.
 * `overrides`: Map id → { x, y }.
 */
export function positionedLayout(base, overrides) {
  if (!overrides.size) return base;
  const pos = new Map(base.auto);
  for (const [id, p] of overrides) if (pos.has(id)) pos.set(id, p);
  const nodes = base.nodes.map((n) => (overrides.has(n.id) ? { ...n, position: pos.get(n.id) } : n));
  return { ...base, nodes, edges: familyEdges(base.unions, pos, base.extramarital, base.stacked) };
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/**
 * Coloca en horizontal los bloques (personas y parejas) de cada generación pensando en familias:
 * - los hijos de cada unión forman una unidad (por edad) centrada bajo sus padres;
 * - quien no tiene padres en el árbol (p. ej. los suegros) se centra sobre sus hijos;
 * - entre familias distintas queda FAMILY_GAP, el doble que entre hermanos.
 * Se recorre el árbol de arriba abajo y de abajo arriba varias veces hasta estabilizarse. En cada fila,
 * las unidades se ordenan por su posición deseada y se colocan sin solaparse moviéndolas lo mínimo
 * (regresión isotónica: «pool adjacent violators»).
 */
function arrangeByFamilies({ g, groups, groupOf, unions, groupWidth, gapBetween, parentsOf, siblingOrder, stacked = new Set() }) {
  const stackIndex = new Map(); // bloque apilado → posición en su columna (0 = arriba)
  const X = new Map(groups.map((gr) => [gr.id, g.node(gr.id).x]));
  const ys = [...new Set(groups.map((gr) => g.node(gr.id).y))].sort((a, b) => a - b);
  const byRank = ys.map((y) => groups.filter((gr) => g.node(gr.id).y === y));

  const memberCenter = (m) => {
    const gr = groupOf.get(m);
    let x = X.get(gr.id) - groupWidth(gr) / 2;
    for (let i = 0; i < gr.members.length; i++) {
      if (i) x += gapBetween(gr.members[i - 1], gr.members[i]);
      if (gr.members[i] === m) return x + PERSON_W / 2;
      x += PERSON_W;
    }
    return X.get(gr.id);
  };
  const unionByCluster = new Map(unions.map((u) => [`family:${u.id}`, u]));
  const junction = (u) => mean(u.parents.map(memberCenter));
  // Hijos de quien no tiene padres en el árbol. Los que forman su propia familia debajo le siguen a él,
  // así que para colocarlo cuentan los que están en otra familia (p. ej. el hijo casado con alguien del árbol)
  const rootChildren = new Map();
  for (const u of unions) {
    for (const p of u.parents) {
      const from = groupOf.get(p).id;
      if (!rootChildren.has(from)) rootChildren.set(from, { own: [], elsewhere: [] });
      for (const c of u.children) {
        if (groupOf.get(c).id === from) continue;
        const own = g.parent(groupOf.get(c).id) === `family:${u.id}`;
        rootChildren.get(from)[own ? 'own' : 'elsewhere'].push(c);
      }
    }
  }
  const childrenCenter = (gr) => {
    const kids = rootChildren.get(gr.id);
    if (!kids) return null;
    const list = kids.elsewhere.length ? kids.elsewhere : kids.own;
    return list.length ? mean(list.map(memberCenter)) : null;
  };

  function arrangeRank(blocks) {
    const sorted = [...blocks].sort((a, b) => X.get(a.id) - X.get(b.id));
    // Unidades: los hermanos de una misma unión juntos (en su orden, que ya es por edad); el resto, sueltos
    const units = [];
    const byCluster = new Map();
    for (const gr of sorted) {
      const cluster = g.parent(gr.id);
      const fam = cluster && unionByCluster.get(cluster);
      if (fam && fam.parents.length) {
        if (!byCluster.has(cluster)) {
          const unit = { fam, blocks: [] };
          byCluster.set(cluster, unit);
          units.push(unit);
        }
        byCluster.get(cluster).blocks.push(gr);
      } else units.push({ blocks: [gr] });
    }
    for (const [i, u] of units.entries()) {
      if (u.fam) u.blocks.sort(siblingOrder); // hermanos de mayor a menor
      u.stacked = Boolean(u.fam) && stacked.has(`family:${u.fam.id}`);
      // Apilados: una columna con la línea vertical a la izquierda, justo bajo sus padres
      u.width = u.stacked
        ? STACK_INDENT + Math.max(...u.blocks.map(groupWidth))
        : u.blocks.reduce((w, b) => w + groupWidth(b), 0) + GROUP_GAP * (u.blocks.length - 1);
      const current = mean(u.blocks.map((b) => X.get(b.id)));
      const wanted = u.fam ? junction(u.fam) : mean(u.blocks.map(childrenCenter).filter((x) => x !== null));
      u.key = u.stacked && wanted !== null ? wanted + u.width / 2 : wanted ?? current;
      u.index = i;
    }
    units.sort((a, b) => a.key - b.key || a.index - b.index);

    // Posiciones lo más cerca posible de las deseadas, en orden y sin solaparse
    const slack = [0];
    for (let i = 1; i < units.length; i++) slack.push(slack[i - 1] + (units[i - 1].width + units[i].width) / 2 + FAMILY_GAP);
    const pools = [];
    units.forEach((u, i) => {
      pools.push({ sum: u.key - slack[i], n: 1 });
      while (pools.length > 1 && pools.at(-2).sum / pools.at(-2).n > pools.at(-1).sum / pools.at(-1).n) {
        const top = pools.pop();
        pools.at(-1).sum += top.sum;
        pools.at(-1).n += top.n;
      }
    });
    let i = 0;
    for (const pool of pools) {
      const value = pool.sum / pool.n;
      for (let k = 0; k < pool.n; k++, i++) {
        const u = units[i];
        let x = value + slack[i] - u.width / 2;
        if (u.stacked) {
          u.blocks.forEach((b, k) => {
            X.set(b.id, x + STACK_INDENT + groupWidth(b) / 2);
            stackIndex.set(b.id, k);
          });
          continue;
        }
        for (const b of u.blocks) {
          X.set(b.id, x + groupWidth(b) / 2);
          x += groupWidth(b) + GROUP_GAP;
        }
      }
    }
  }

  // En parejas, quien tiene a sus padres en el árbol va hacia el lado de sus padres
  const orientCouples = () => {
    for (const gr of groups) {
      if (gr.members.length !== 2) continue;
      const [a, b] = gr.members;
      const pc = (m) => (parentsOf.has(m) ? mean(parentsOf.get(m).map(memberCenter)) : null);
      const pa = pc(a);
      const pb = pc(b);
      const mid = X.get(gr.id);
      const leftFirst = pa !== null && pb !== null ? pa <= pb : pa !== null ? pa <= mid + 1 : pb !== null ? !(pb <= mid + 1) : true;
      if (!leftFirst) gr.members.reverse();
    }
  };

  for (let iter = 0; iter < 4; iter++) {
    byRank.forEach(arrangeRank); // de arriba abajo: los hijos bajo sus padres
    [...byRank].reverse().forEach(arrangeRank); // de abajo arriba: quien no tiene padres, sobre sus hijos
    orientCouples();
  }
  byRank.forEach(arrangeRank);
  for (const gr of groups) g.node(gr.id).x = X.get(gr.id);

  // Alturas: cada columna apilada ocupa varias filas; las generaciones de debajo bajan lo que haga falta
  const STEP = PERSON_H + STACK_GAP;
  let shift = 0;
  for (const blocks of byRank) {
    let extra = 0;
    for (const gr of blocks) {
      const k = stackIndex.get(gr.id) || 0;
      g.node(gr.id).y += shift + k * STEP;
      extra = Math.max(extra, k * STEP);
    }
    shift += extra;
  }
}

/** Orden por fecha de nacimiento (más antigua primero); las desconocidas van al final. */
function compareBirth(a, b) {
  if (a && b) return a < b ? -1 : a > b ? 1 : 0;
  return a ? -1 : b ? 1 : 0;
}

/**
 * Líneas del árbol al estilo genealógico clásico. Por cada unión (pareja o progenitor solo):
 * - pareja: trazo horizontal entre las dos tarjetas, a media altura;
 * - bajada: línea vertical desde el centro de la pareja (o desde el progenitor) hasta su
 *   línea de reparto;
 * - reparto: línea horizontal propia de esa familia y una bajada recta a cada hijo.
 * Si las líneas de reparto de dos familias de la misma generación se solaparían, cada una
 * va a una altura distinta («carriles»), para que nunca parezcan conectadas.
 */
function familyEdges(unions, pos, extramarital = new Set(), stacked = new Set()) {
  const siblingBars = [];
  const cx = (id) => pos.get(id).x + PERSON_W / 2;
  const top = (id) => pos.get(id).y;
  const bottom = (id) => pos.get(id).y + PERSON_H;
  const families = [];

  for (const u of unions) {
    const ps = u.parents.filter((p) => pos.has(p)).sort((a, b) => pos.get(a).x - pos.get(b).x);
    const kids = u.children.filter((c) => pos.has(c));
    if (!ps.length) {
      // Hermanos sin padres en el árbol: una línea por encima de ellos que los une
      const kids = u.children.filter((c) => pos.has(c));
      if (kids.length > 1) siblingBars.push(kids);
      continue;
    }
    const fam = { u, couple: null, junction: null, kids };
    if (ps.length === 2) {
      const [l, r] = ps;
      // Lado a lado (aunque una se haya movido un poco): trazo entre las tarjetas, escalonado si
      // no están a la misma altura. Si no, un trazo por debajo de ambas.
      const sameRow = (id) => Math.abs(top(id) - top(l)) < PERSON_H * 0.75;
      // Si hay otra tarjeta en medio, el trazo no puede pasar por detrás: va por debajo de las tarjetas
      const blocked = [...pos.keys()].some(
        (id) => id !== l && id !== r && sameRow(id) && pos.get(id).x > pos.get(l).x && pos.get(id).x < pos.get(r).x,
      );
      const sideBySide = !blocked && sameRow(r) && pos.get(r).x >= pos.get(l).x + PERSON_W + 8;
      if (sideBySide) {
        const x1 = pos.get(l).x + PERSON_W;
        const x2 = pos.get(r).x;
        const yl = top(l) + PERSON_H / 2;
        const yr = top(r) + PERSON_H / 2;
        const mx = (x1 + x2) / 2;
        const d = Math.abs(yl - yr) < 1 ? `M${x1},${yl} H${x2}` : `M${x1},${yl} H${mx} V${yr} H${x2}`;
        fam.couple = { d, cx: mx, y: Math.max(yl, yr) };
        fam.junction = { x: mx, y: Math.max(yl, yr) };
        const info = u.partner;
        if (info?.status === 'ex') {
          // Marca de divorcio «//» sobre el trazo, a un lado del punto del que bajan los hijos
          const sx = x1 + Math.min(22, (x2 - x1) * 0.28);
          fam.couple.slashes = `M${sx - 5},${yl + 6} L${sx - 1},${yl - 6} M${sx + 1},${yl + 6} L${sx + 5},${yl - 6}`;
        }
        const year = (d) => (d ? d.slice(0, 4) : null);
        if (info && (info.marriageDate || info.divorceDate)) {
          fam.couple.label = { x: mx, y: Math.min(yl, yr) - 12, marriage: year(info.marriageDate), divorce: year(info.divorceDate) };
        }
      } else {
        const y = Math.max(bottom(l), bottom(r)) + 16;
        fam.couple = { d: `M${cx(l)},${bottom(l)} V${y} H${cx(r)} V${bottom(r)}`, cx: (cx(l) + cx(r)) / 2, y };
        fam.junction = { x: (cx(l) + cx(r)) / 2, y };
      }
      fam.from = Math.max(bottom(l), bottom(r));
    } else {
      fam.junction = { x: cx(ps[0]), y: bottom(ps[0]) };
      fam.from = bottom(ps[0]);
    }
    fam.stacked = stacked.has(u.id) && kids.length > 0;
    if (kids.length) {
      const xs = kids.map(cx);
      fam.lo = Math.min(fam.junction.x, ...xs);
      fam.hi = Math.max(fam.junction.x, ...xs);
      fam.to = Math.min(...kids.map(top));
    }
    families.push(fam);
  }

  // Carriles: familias cuya bajada sale de la misma fila y cuyas líneas de reparto se solapan
  const rows = new Map();
  for (const f of families.filter((f) => f.kids.length && !f.stacked)) {
    const key = Math.round(f.from);
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(f);
  }
  // Dos líneas de reparto comparten altura solo si las separa al menos el ancho de dos tarjetas;
  // si quedan más cerca, a la vista parecerían una sola línea
  const MARGIN = PERSON_W * 2;
  for (const row of rows.values()) {
    row.sort((a, b) => a.lo - b.lo);
    const laneEnds = [];
    for (const f of row) {
      let lane = laneEnds.findIndex((end) => end + MARGIN < f.lo);
      if (lane === -1) lane = laneEnds.push(-Infinity) - 1;
      laneEnds[lane] = f.hi;
      f.lane = lane;
    }
    const lanes = laneEnds.length;
    for (const f of row) {
      const gap = f.to - f.from;
      f.busY = f.from + (gap * (f.lane + 1)) / (lanes + 1);
    }
  }

  const edges = [];
  for (const kids of siblingBars) {
    const xs = kids.map(cx);
    const y = Math.min(...kids.map(top)) - 32;
    const d = `M${Math.min(...xs)},${y} H${Math.max(...xs)}` + kids.map((c) => ` M${cx(c)},${y} V${top(c)}`).join('');
    edges.push({
      id: `siblings:${kids.join('|')}`,
      type: 'family',
      source: kids[0],
      target: kids[kids.length - 1],
      selectable: false,
      focusable: false,
      data: { couple: null, ex: false, slashes: null, label: null, children: d, childrenEx: null, informal: false, dot: null },
    });
  }
  for (const f of families) {
    // Hijos fuera del matrimonio: su bajada va aparte (punteada). Si todos lo son, también el tronco.
    let children = null;
    let childrenEx = null;
    const allEx = f.kids.length > 0 && f.kids.every((c) => extramarital.has(c));
    if (f.stacked) {
      // Hijos apilados: una línea vertical bajo los padres y un ramal hasta cada hijo
      const { x: jx, y: jy } = f.junction;
      const stubY = (c) => top(c) + PERSON_H * 0.72;
      const stub = (c) => {
        const edge = pos.get(c).x >= jx ? pos.get(c).x : pos.get(c).x + PERSON_W;
        return ` M${jx},${stubY(c)} H${edge}`;
      };
      const legitKids = f.kids.filter((c) => !extramarital.has(c));
      const exKids = f.kids.filter((c) => extramarital.has(c));
      const spine = (list) => `M${jx},${jy} V${Math.max(...list.map(stubY))}`;
      if (legitKids.length) children = spine(legitKids) + legitKids.map(stub).join('');
      if (exKids.length) childrenEx = (legitKids.length ? '' : spine(exKids)) + exKids.map(stub).join('');
      if (!legitKids.length) childrenEx = spine(exKids) + exKids.map(stub).join('');
    } else if (f.kids.length) {
      const { x: jx, y: jy } = f.junction;
      const trunk = `M${jx},${jy} V${f.busY}`;
      const bus = f.hi - f.lo > 0.5 ? ` M${f.lo},${f.busY} H${f.hi}` : '';
      const drop = (c) => ` M${cx(c)},${f.busY} V${top(c)}`;
      const legit = f.kids.filter((c) => !extramarital.has(c)).map(drop).join('');
      const ex = f.kids.filter((c) => extramarital.has(c)).map(drop).join('');
      if (allEx) childrenEx = trunk + bus + ex;
      else {
        children = trunk + bus + legit;
        childrenEx = ex || null;
      }
    }
    // Dos progenitores sin relación de pareja y cuyos hijos son todos extramatrimoniales:
    // no se dibujan como matrimonio, sino con un trazo punteado
    const informal = !f.u.partner && allEx;
    edges.push({
      id: `family:${f.u.id}`,
      type: 'family',
      source: f.u.parents[0],
      target: f.kids[0] || f.u.parents[f.u.parents.length - 1],
      selectable: false,
      focusable: false,
      data: {
        couple: f.couple?.d || null,
        ex: f.u.partner?.status === 'ex',
        slashes: f.couple?.slashes || null,
        label: f.couple?.label || null,
        children,
        childrenEx,
        informal,
        dot: f.couple && f.kids.length ? f.junction : null,
      },
    });
  }
  return edges;
}

/** Ordena los miembros de un bloque: quien tiene más parejas en el centro, el resto a los lados. */
function arrangeCouple(members, partners, partnerRank = () => 0) {
  if (members.length <= 2) return members;
  // Cadena de parejas (p. ej. dos divorciados que se vuelven a casar: Eva–Luis–Ana–Pedro):
  // se recorre de una punta a la otra para que cada persona quede junto a sus parejas
  const inGroup = new Set(members);
  const links = (m) => [...partners.get(m)].filter((x) => inGroup.has(x));
  const ends = members.filter((m) => links(m).length === 1);
  if (ends.length === 2 && members.every((m) => links(m).length <= 2)) {
    const order = [ends[0]];
    while (order.length < members.length) {
      const next = links(order.at(-1)).find((x) => !order.includes(x));
      if (!next) break;
      order.push(next);
    }
    if (order.length === members.length) return order;
  }
  // Varias parejas de una misma persona: ella en el centro y sus parejas a los lados
  const hub = [...members].sort((a, b) => partners.get(b).size - partners.get(a).size)[0];
  // Con tres o más, alguna no puede quedar pegada: las menos importantes (amantes, exparejas) van por fuera
  const rest = members.filter((m) => m !== hub).sort((a, b) => partnerRank(hub, b) - partnerRank(hub, a));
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
      partners.push({ person: byId.get(r.personAId === personId ? r.personBId : r.personAId), relId: r.id, union: r });
    }
  }
  const parentIds = new Set(parents.map((p) => p.person?.id));
  const siblingIds = new Set(
    relationships
      .filter((r) => r.type === 'parent' && parentIds.has(r.personAId) && r.personBId !== personId)
      .map((r) => r.personBId),
  );
  // Hermanos sin padres en el árbol (relación directa, y los hermanos de estos)
  const direct = new Map();
  const stack = [personId];
  const visited = new Set([personId]);
  while (stack.length) {
    const id = stack.pop();
    for (const r of relationships) {
      if (r.type !== 'sibling') continue;
      const other = r.personAId === id ? r.personBId : r.personBId === id ? r.personAId : null;
      if (!other || visited.has(other)) continue;
      visited.add(other);
      stack.push(other);
      siblingIds.add(other);
      if (id === personId) direct.set(other, r.id); // solo la relación directa se puede quitar desde aquí
    }
  }
  const siblings = [...siblingIds].map((id) => ({ person: byId.get(id), relId: direct.get(id) }));
  const clean = (list) => list.filter((x) => x.person);
  const byAge = (list) => clean(list).sort((x, y) => compareBirth(x.person.birthDate, y.person.birthDate));
  // Parejas en orden cronológico de boda; sin fecha, las exparejas antes que la actual
  const byUnion = (list) =>
    clean(list).sort(
      (x, y) => compareBirth(x.union.marriageDate, y.union.marriageDate) || (x.union.status === 'ex' ? -1 : 0) - (y.union.status === 'ex' ? -1 : 0),
    );
  return { parents: clean(parents), partners: byUnion(partners), children: byAge(children), siblings: byAge(siblings) };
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
