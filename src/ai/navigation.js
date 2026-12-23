/**
 * Navegação top-down do Araçatexas.
 *
 * O grafo é independente do Phaser: os nós usam coordenadas do mundo em pixels.
 * A camada de jogo decide como gerar os nós (calçadas, praças, interiores etc.).
 */

class MinHeap {
  constructor() {
    this.items = [];
    this.sequence = 0;
  }

  get size() {
    return this.items.length;
  }

  push(value, priority) {
    const item = { value, priority, sequence: this.sequence++ };
    this.items.push(item);
    let index = this.items.length - 1;

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (!this.less(item, this.items[parent])) break;
      this.items[index] = this.items[parent];
      index = parent;
    }

    this.items[index] = item;
  }

  pop() {
    if (!this.items.length) return null;
    const first = this.items[0];
    const last = this.items.pop();

    if (this.items.length) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= this.items.length) break;

        let child = left;
        if (right < this.items.length && this.less(this.items[right], this.items[left])) {
          child = right;
        }
        if (!this.less(this.items[child], last)) break;

        this.items[index] = this.items[child];
        index = child;
      }
      this.items[index] = last;
    }

    return first;
  }

  less(a, b) {
    return a.priority < b.priority ||
      (a.priority === b.priority && a.sequence < b.sequence);
  }
}

const pointDistance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const normalizeId = id => String(id);

export function createNavigationGraph({ nodes = [], edges = [] } = {}) {
  if (!Array.isArray(nodes) || !Array.isArray(edges)) {
    throw new TypeError("nodes e edges precisam ser arrays.");
  }

  const nodeMap = new Map();
  const adjacency = new Map();

  for (const raw of nodes) {
    if (raw?.id === undefined || raw?.id === null) {
      throw new TypeError("Todo nó precisa ter um id.");
    }
    if (!Number.isFinite(raw.x) || !Number.isFinite(raw.y)) {
      throw new TypeError(`Coordenadas inválidas no nó ${raw.id}.`);
    }

    const id = normalizeId(raw.id);
    if (nodeMap.has(id)) throw new Error(`Nó duplicado: ${id}`);

    const node = Object.freeze({
      id,
      x: raw.x,
      y: raw.y,
      kind: raw.kind || "walkway",
      tags: Object.freeze({ ...(raw.tags || {}) })
    });

    nodeMap.set(id, node);
    adjacency.set(id, []);
  }

  let minimumCostPerPixel = Infinity;

  const addEdge = (from, to, raw) => {
    const a = nodeMap.get(from);
    const b = nodeMap.get(to);
    if (!a || !b) throw new Error(`Aresta aponta para nó inexistente: ${from} -> ${to}`);
    if (from === to) return;

    const geometricDistance = pointDistance(a, b);
    const cost = Number.isFinite(raw.cost) ? raw.cost : geometricDistance;
    if (!(cost > 0)) throw new Error(`Custo de aresta inválido: ${from} -> ${to}`);

    adjacency.get(from).push(Object.freeze({
      from,
      to,
      cost,
      kind: raw.kind || "walkway",
      accessible: raw.accessible !== false
    }));

    if (geometricDistance > 0) {
      minimumCostPerPixel = Math.min(minimumCostPerPixel, cost / geometricDistance);
    }
  };

  for (const raw of edges) {
    const from = normalizeId(raw.from);
    const to = normalizeId(raw.to);
    addEdge(from, to, raw);
    if (raw.bidirectional !== false) addEdge(to, from, raw);
  }

  for (const list of adjacency.values()) {
    list.sort((a, b) => a.to.localeCompare(b.to));
    Object.freeze(list);
  }

  return Object.freeze({
    nodes: nodeMap,
    adjacency,
    minimumCostPerPixel: Number.isFinite(minimumCostPerPixel)
      ? minimumCostPerPixel
      : 0
  });
}

export function findNearestNode(graph, position, { maxDistance = Infinity, filter } = {}) {
  if (!graph?.nodes || !Number.isFinite(position?.x) || !Number.isFinite(position?.y)) {
    return null;
  }

  let nearest = null;
  let bestDistance = maxDistance;

  for (const node of graph.nodes.values()) {
    if (filter && !filter(node)) continue;
    const distance = pointDistance(node, position);
    if (distance < bestDistance) {
      nearest = node;
      bestDistance = distance;
    }
  }

  return nearest ? { node: nearest, distance: bestDistance } : null;
}

/**
 * A* com heurística escalada pelo menor custo por pixel do grafo.
 * Retorna IDs em ordem, incluindo origem e destino. Retorna [] se não houver rota.
 */
export function findPath(graph, startId, goalId, { canTraverse } = {}) {
  if (!graph?.nodes) throw new TypeError("Grafo de navegação inválido.");

  const start = normalizeId(startId);
  const goal = normalizeId(goalId);
  const startNode = graph.nodes.get(start);
  const goalNode = graph.nodes.get(goal);

  if (!startNode || !goalNode) return [];
  if (start === goal) return [start];

  const open = new MinHeap();
  const cameFrom = new Map();
  const gScore = new Map([[start, 0]]);
  const closed = new Set();
  const scale = graph.minimumCostPerPixel;

  const heuristic = id => {
    const node = graph.nodes.get(id);
    return scale > 0 ? pointDistance(node, goalNode) * scale : 0;
  };

  open.push(start, heuristic(start));

  while (open.size) {
    const current = open.pop().value;
    if (closed.has(current)) continue;
    if (current === goal) {
      const path = [goal];
      let cursor = goal;
      while (cameFrom.has(cursor)) {
        cursor = cameFrom.get(cursor);
        path.push(cursor);
      }
      path.reverse();
      return path;
    }

    closed.add(current);
    const currentCost = gScore.get(current);

    for (const edge of graph.adjacency.get(current) || []) {
      if (edge.accessible === false || (canTraverse && !canTraverse(edge))) continue;
      if (closed.has(edge.to)) continue;

      const tentative = currentCost + edge.cost;
      if (tentative >= (gScore.get(edge.to) ?? Infinity)) continue;

      cameFrom.set(edge.to, current);
      gScore.set(edge.to, tentative);
      open.push(edge.to, tentative + heuristic(edge.to));
    }
  }

  return [];
}
