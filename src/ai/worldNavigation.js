import { createNavigationGraph } from "./navigation.js";

const EXCLUDED_HIGHWAYS = new Set([
  "service", "services", "footway", "path", "busway", "cycleway", "steps",
  "pedestrian", "track", "motorway", "motorway_link", "trunk", "trunk_link"
]);

export function getRoadSidewalkWidthMeters(road) {
  const highway = String(road?.highway || "").toLowerCase();
  const name = String(road?.name || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  if (name.includes("avenida brasilia")) return 6;
  if (EXCLUDED_HIGHWAYS.has(highway)) return 0;
  if (highway === "primary") return 4;
  if (highway === "primary_link") return 3;
  if (highway === "secondary") return 3.2;
  if (highway === "secondary_link") return 2.6;
  if (highway === "tertiary" || highway === "tertiary_link") return 2.5;
  if (highway === "residential" || highway === "unclassified") return 1.8;
  return 0;
}

function toWorld(point, pixelsPerMeter) {
  return { x: point[0] * pixelsPerMeter, y: -point[1] * pixelsPerMeter };
}

function normalize(x, y) {
  const length = Math.hypot(x, y);
  return length > 1e-8 ? { x: x / length, y: y / length } : null;
}

function normalAt(points, index) {
  const current = points[index];
  const previous = index > 0 ? points[index - 1] : null;
  const next = index < points.length - 1 ? points[index + 1] : null;
  const incoming = previous ? normalize(current.x - previous.x, current.y - previous.y) : null;
  const outgoing = next ? normalize(next.x - current.x, next.y - current.y) : null;

  if (!incoming && !outgoing) return { x: 0, y: -1 };
  if (!incoming) return { x: -outgoing.y, y: outgoing.x };
  if (!outgoing) return { x: -incoming.y, y: incoming.x };

  const n1 = { x: -incoming.y, y: incoming.x };
  const n2 = { x: -outgoing.y, y: outgoing.x };
  const miter = normalize(n1.x + n2.x, n1.y + n2.y);
  if (!miter) return n2;

  const denominator = miter.x * n2.x + miter.y * n2.y;
  if (Math.abs(denominator) < 0.35) return n2;
  const scale = Math.min(2.5, 1 / Math.abs(denominator));
  return { x: miter.x * scale, y: miter.y * scale };
}

function offsetPolyline(points, distance, side) {
  return points.map((point, index) => {
    const normal = normalAt(points, index);
    return {
      x: point.x + normal.x * distance * side,
      y: point.y + normal.y * distance * side
    };
  });
}

function resamplePolyline(points, maxSpacing) {
  if (points.length < 2) return [];
  const result = [points[0]];

  for (let index = 0; index < points.length - 1; index++) {
    const a = points[index];
    const b = points[index + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(length / maxSpacing));

    for (let step = 1; step < steps; step++) {
      const t = step / steps;
      result.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t
      });
    }
    result.push(b);
  }
  return result;
}

/**
 * Gera duas trilhas por linha viária, posicionadas no centro das faixas
 * de calçada desenhadas pelo WorldChunkManager.
 *
 * Nesta primeira integração as trilhas são contínuas por linha de origem.
 * Não cria travessias artificiais entre ruas em cruzamentos.
 */
export function buildSidewalkNavigationGraph(
  roadIndex,
  { pixelsPerMeter = 16, maxSpacing = 88, minRoadLength = 72 } = {}
) {
  if (!Array.isArray(roadIndex)) throw new TypeError("Índice de vias inválido.");
  if (!(pixelsPerMeter > 0) || !(maxSpacing > 0)) {
    throw new RangeError("Escala e espaçamento precisam ser positivos.");
  }

  const nodes = [];
  const edges = [];
  const lanes = [];
  let roadsWithSidewalk = 0;

  for (let roadIndexValue = 0; roadIndexValue < roadIndex.length; roadIndexValue++) {
    const road = roadIndex[roadIndexValue];
    const sidewalkMeters = getRoadSidewalkWidthMeters(road);
    if (sidewalkMeters <= 0) continue;
    roadsWithSidewalk++;

    const roadId = String(road.id ?? roadIndexValue);
    const roadWidthMeters = Number(road.width_m) > 0 ? Number(road.width_m) : 7;
    const offset = (roadWidthMeters + sidewalkMeters) * pixelsPerMeter / 2;

    for (let lineIndex = 0; lineIndex < (road.lines || []).length; lineIndex++) {
      const sourceLine = road.lines[lineIndex];
      if (!Array.isArray(sourceLine) || sourceLine.length < 2) continue;
      const centerLine = sourceLine.map(point => toWorld(point, pixelsPerMeter));

      for (const side of [-1, 1]) {
        const pathPoints = resamplePolyline(
          offsetPolyline(centerLine, offset, side),
          maxSpacing
        );
        if (pathPoints.length < 2) continue;

        const length = pathPoints.reduce((total, point, index) => {
          if (index === 0) return total;
          const previous = pathPoints[index - 1];
          return total + Math.hypot(point.x - previous.x, point.y - previous.y);
        }, 0);
        if (length < minRoadLength) continue;

        const laneId = `sidewalk:${roadId}:${lineIndex}:${side}`;
        const nodeIds = pathPoints.map((_, pointIndex) => `${laneId}:p${pointIndex}`);

        for (let pointIndex = 0; pointIndex < pathPoints.length; pointIndex++) {
          const point = pathPoints[pointIndex];
          nodes.push({
            id: nodeIds[pointIndex],
            x: point.x,
            y: point.y,
            kind: "sidewalk",
            tags: { laneId, roadId, roadName: road.name || "", side }
          });

          if (pointIndex > 0) {
            const previous = pathPoints[pointIndex - 1];
            edges.push({
              from: nodeIds[pointIndex - 1],
              to: nodeIds[pointIndex],
              cost: Math.hypot(point.x - previous.x, point.y - previous.y),
              kind: "sidewalk"
            });
          }
        }

        lanes.push({
          id: laneId,
          roadId,
          roadName: road.name || "Via sem nome",
          highway: road.highway || "",
          side,
          length,
          points: pathPoints,
          nodeIds
        });
      }
    }
  }

  return {
    graph: createNavigationGraph({ nodes, edges }),
    lanes,
    stats: {
      sourceRoads: roadIndex.length,
      roadsWithSidewalk,
      lanes: lanes.length,
      nodes: nodes.length,
      edges: edges.length
    }
  };
}
