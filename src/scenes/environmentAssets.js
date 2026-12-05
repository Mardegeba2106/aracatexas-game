// Helpers puros para integrar a biblioteca de sprites sem alterar a geometria do mapa.
export const HOUSE_SPRITE_IDS = [
  "casa_popular_ceramica",
  "casa_popular_rosa_ceramica",
  "casa_popular_metalica",
  "casa_com_garagem",
  "casa_moderna",
  "casa_com_varanda",
  "sobrado_ceramico",
  "sobrado_moderno",
  "predio_residencial_3_andares",
  "predio_residencial_4_andares"
];

export const COMMERCIAL_SPRITE_IDS = [
  "comercio_padaria",
  "comercio_mercadinho",
  "comercio_farmacia",
  "comercio_lanchonete",
  "comercio_oficina"
];

export const TREE_SPRITE_IDS = [
  "tree_small",
  "tree_ipe_amarelo",
  "tree_ipe_rosa",
  "tree_mango",
  "tree_palm"
];

export function getAssetMeta(catalog, id) {
  if (!Array.isArray(catalog)) return null;
  return catalog.find(item => item?.id === id) || null;
}

export function getAssetOrigin(meta, fallback = [0.5, 0.95]) {
  const anchor = meta?.ancora_phaser;
  if (!Array.isArray(anchor) || anchor.length !== 2 ||
      !anchor.every(Number.isFinite)) return fallback;
  return anchor;
}

export function chooseHouseSprite(spec, catalog, {
  maxFrontAngleDeg = 8,
  minScale = 0.82,
  maxScale = 1.18,
  commercial = false
} = {}) {
  const frame = spec?.frame;
  const footprint = spec?.footprint;
  if (!frame || frame.facing !== "S" ||
      !Number.isFinite(frame.u?.x) || !Number.isFinite(frame.u?.y) ||
      !Number.isFinite(footprint?.s0) || !Number.isFinite(footprint?.s1) ||
      !Number.isFinite(footprint?.t0) || !Number.isFinite(footprint?.t1)) return null;

  // Os PNGs de construção mostram a fachada sul em linha horizontal.
  // Não giramos a casa inteira para tentar encaixar lotes oblíquos.
  const frontAngle = Math.atan2(Math.abs(frame.u.y), Math.abs(frame.u.x)) * 180 / Math.PI;
  if (frontAngle > maxFrontAngleDeg) return null;

  const targetWidth = footprint.s1 - footprint.s0;
  const targetDepth = footprint.t1 - footprint.t0;
  if (targetWidth < 1 || targetDepth < 1) return null;

  const spriteIds = commercial ? COMMERCIAL_SPRITE_IDS : HOUSE_SPRITE_IDS;
  const candidates = spriteIds.map(id => {
    const meta = getAssetMeta(catalog, id);
    const rect = meta?.pegada_colisao_px;
    if (!Array.isArray(rect) || rect.length !== 4 || rect[2] <= 0 || rect[3] <= 0) return null;
    const scaleX = targetWidth / rect[2];
    const scaleY = targetDepth / rect[3];
    if (scaleX < minScale || scaleX > maxScale || scaleY < minScale || scaleY > maxScale) return null;
    return {
      id, meta, scaleX, scaleY,
      score: Math.abs(Math.log(scaleX)) + Math.abs(Math.log(scaleY))
    };
  }).filter(Boolean).sort((a, b) => a.score - b.score || a.id.localeCompare(b.id));

  if (!candidates.length) return null;
  const bestScore = candidates[0].score;
  const nearMatches = candidates.filter(item => item.score <= bestScore + 0.08);
  const seed = Number.isFinite(spec.seed) ? Math.abs(Math.trunc(spec.seed)) : 0;
  const selected = nearMatches[seed % nearMatches.length];
  return {
    ...selected,
    origin: getAssetOrigin(selected.meta, [0.5, 0.97]),
    // Não espelhe fachadas comerciais: isso inverteria letreiros e textos desenhados.
    flipX: commercial ? false : frame.u.x < 0
  };
}

export function treeSpriteForSeed(seed, majorRoad = false) {
  const n = Math.abs(Math.trunc(Number(seed) || 0));
  if (majorRoad) {
    return ["tree_ipe_amarelo", "tree_ipe_rosa", "tree_mango", "tree_palm"][n % 4];
  }
  return ["tree_small", "tree_ipe_amarelo", "tree_ipe_rosa"][n % 3];
}

export function samplePolyline(line, distance) {
  if (!Array.isArray(line) || line.length < 2 || !Number.isFinite(distance) || distance < 0) return null;
  let remaining = distance;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (length < 1e-6) continue;
    if (remaining <= length) {
      const t = remaining / length;
      return {
        point: { x: a.x + dx * t, y: a.y + dy * t },
        tangent: { x: dx / length, y: dy / length },
        remainingOnLine: remaining
      };
    }
    remaining -= length;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Camadas e colisão derivadas do catálogo (campos aditivos: `camada_superior_ate_y`,
// `pegada_colisao_px`, `ancora_px`). Funções puras.
// ---------------------------------------------------------------------------

// Linha (em px do sprite) até onde o objeto fica SEMPRE acima do jogador (copa, telhado).
// null = objeto inteiro entra no y-sort normal.
export function overheadCutY(meta) {
  const v = meta?.camada_superior_ate_y;
  return Number.isFinite(v) && v > 0 && v < (meta?.altura_px ?? Infinity) ? v : null;
}

// Colisão do objeto em coordenadas de mundo, a partir da pegada do catálogo.
// Retorna { type: "circle", x, y, radius } | { type: "segment", a, b, thickness } | null.
export function propCollisionShape(meta, x, y, { flipX = false } = {}) {
  const rect = meta?.pegada_colisao_px;
  const anchor = meta?.ancora_px;
  if (!Array.isArray(rect) || rect.length !== 4 || !Array.isArray(anchor)) return null;
  const [rx, ry, rw, rh] = rect;
  if (!(rw > 0 && rh > 0)) return null;
  const left = x + (flipX ? anchor[0] - (rx + rw) : rx - anchor[0]);
  const top = y + ry - anchor[1];
  const cx = left + rw / 2, cy = top + rh / 2;
  // Objetos estreitos (troncos, postes, hidrantes) viram círculos.
  if (rw <= 16 && rh <= 16) return { type: "circle", x: cx, y: cy, radius: Math.max(3, Math.max(rw, rh) / 2) };
  // Objetos largos viram um segmento com espessura = metade da profundidade.
  const thickness = Math.max(3, rh / 2);
  return {
    type: "segment",
    a: { x: left + thickness, y: cy }, b: { x: left + rw - thickness, y: cy },
    thickness
  };
}
