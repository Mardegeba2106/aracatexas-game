async function fetchJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Não foi possível carregar ${path} (HTTP ${response.status}).`);
  }
  return response.json();
}

export async function loadPreparedMap() {
  const baseUrl = import.meta.env.BASE_URL;
  const [manifest, minimap] = await Promise.all([
    fetchJson(`${baseUrl}data/world-manifest.json`),
    fetchJson(`${baseUrl}data/minimap.json`)
  ]);

  if (![1, 2].includes(manifest.version) || !Array.isArray(manifest.chunks)) {
    throw new Error("O manifesto de chunks está ausente ou em versão incompatível. Execute npm run prepare:map.");
  }
  if (!manifest.meta || manifest.meta.crs !== "EPSG:32722") {
    throw new Error("Sistema de coordenadas inesperado no manifesto do mapa.");
  }
  if (!Array.isArray(minimap.roads)) {
    throw new Error("Os dados do minimapa estão incompletos. Execute npm run prepare:map.");
  }

  // Ruas completas (highway e largura) usadas para recuar os muros dos lotes.
  let roadIndex = [];
  try {
    roadIndex = await fetchJson(`${baseUrl}data/roads-index.json`);
  } catch (error) {
    console.warn("[Aracatexas] roads-index.json ausente; muros de lote desativados. Rode npm run split:map.", error);
  }

  // A versão do cache acompanha a origem e os totais do mapa. Quando o mapa for
  // regenerado, os URLs dos chunks mudam e o navegador baixa os arquivos novos.
  const chunkCacheKey = encodeURIComponent(manifest.cache_version || [
    manifest.meta.osm_base_timestamp || "map",
    manifest.chunk_count || manifest.chunks.length,
    manifest.meta.counts?.roads || 0,
    manifest.meta.counts?.lots || 0,
    manifest.meta.counts?.buildings || 0
  ].join("-"));

  return {
    meta: manifest.meta,
    chunkCacheKey,
    mapVersion: manifest.map_version || chunkCacheKey,
    worldMods: manifest.world_mods || null,
    roads: minimap.roads,
    roadIndex,
    chunkManifest: manifest,
    chunkBaseUrl: `${baseUrl}data/chunks/`
  };
}