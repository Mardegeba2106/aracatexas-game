// Colisão física da base da casa. Usa somente a pegada no chão, sem incluir telhado ou altura visual.
export function makeHouseFootprintCollision(key, corners, padding = 3) {
  if (!Array.isArray(corners) || corners.length < 3) return null;
  const ring = corners.map(point => ({ x: Number(point.x), y: Number(point.y) }));
  if (ring.some(point => !Number.isFinite(point.x) || !Number.isFinite(point.y))) return null;

  const first = ring[0], last = ring[ring.length - 1];
  if (Math.hypot(first.x - last.x, first.y - last.y) > 1e-6) {
    ring.push({ x: first.x, y: first.y });
  }
  const points = ring.slice(0, -1);
  const xs = points.map(point => point.x), ys = points.map(point => point.y);
  const pad = Math.max(0, Number(padding) || 0);
  return {
    key,
    rings: [ring],
    bounds: {
      minX: Math.min(...xs) - pad,
      minY: Math.min(...ys) - pad,
      maxX: Math.max(...xs) + pad,
      maxY: Math.max(...ys) + pad
    },
    name: "Casa",
    buildingType: "house",
    center: {
      x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
      y: points.reduce((sum, point) => sum + point.y, 0) / points.length
    }
  };
}
