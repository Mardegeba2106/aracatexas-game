import assert from "node:assert/strict";
import {
  getAssetMeta, getAssetOrigin, chooseHouseSprite,
  treeSpriteForSeed, samplePolyline
} from "../src/scenes/environmentAssets.js";

const catalog = [
  {
    id: "casa_popular_ceramica", largura_px: 120, altura_px: 159,
    ancora_phaser: [0.5, 0.969], pegada_colisao_px: [4, 58, 112, 96]
  },
  {
    id: "casa_popular_rosa_ceramica", largura_px: 120, altura_px: 159,
    ancora_phaser: [0.5, 0.969], pegada_colisao_px: [4, 58, 112, 96]
  },
  {
    id: "comercio_padaria", largura_px: 124, altura_px: 168,
    ancora_phaser: [0.5, 0.97], pegada_colisao_px: [2, 67, 120, 96]
  },
  {
    id: "comercio_mercadinho", largura_px: 124, altura_px: 168,
    ancora_phaser: [0.5, 0.97], pegada_colisao_px: [2, 67, 120, 96]
  },
  {
    id: "tree_small", ancora_phaser: [0.5, 0.915]
  }
];

assert.equal(getAssetMeta(catalog, "tree_small")?.id, "tree_small");
assert.deepEqual(getAssetOrigin(getAssetMeta(catalog, "tree_small")), [0.5, 0.915]);
assert.deepEqual(getAssetOrigin(null), [0.5, 0.95]);

const alignedSouth = {
  seed: 42,
  frame: { facing: "S", u: { x: 1, y: 0 } },
  footprint: { s0: 0, s1: 112, t0: 20, t1: 116 }
};
const selected = chooseHouseSprite(alignedSouth, catalog);
assert.ok(selected);
assert.ok(["casa_popular_ceramica", "casa_popular_rosa_ceramica"].includes(selected.id));
assert.equal(selected.scaleX, 1);
assert.equal(selected.scaleY, 1);
assert.equal(selected.flipX, false);
const commercial = chooseHouseSprite(alignedSouth, catalog, { commercial: true });
assert.ok(commercial?.id.startsWith("comercio_"));
assert.equal(commercial.scaleX, 112 / 120);
assert.equal(commercial.scaleY, 1);


assert.equal(chooseHouseSprite({
  ...alignedSouth, frame: { facing: "N", u: { x: 1, y: 0 } }
}, catalog), null);
assert.equal(chooseHouseSprite({
  ...alignedSouth, frame: { facing: "S", u: { x: 0.866, y: 0.5 } }
}, catalog), null);
assert.equal(chooseHouseSprite(alignedSouth, []), null);

const westFacing = {
  ...alignedSouth, frame: { facing: "S", u: { x: -1, y: 0 } }
};
assert.equal(chooseHouseSprite(westFacing, catalog)?.flipX, true);
assert.equal(chooseHouseSprite(westFacing, catalog, { commercial: true })?.flipX, false);
assert.equal(treeSpriteForSeed(0), "tree_small");
assert.ok(["tree_ipe_amarelo", "tree_ipe_rosa", "tree_mango", "tree_palm"]
  .includes(treeSpriteForSeed(3, true)));
const sample = samplePolyline([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }], 150);
assert.deepEqual(sample.point, { x: 100, y: 50 });
assert.deepEqual(sample.tangent, { x: 0, y: 1 });
assert.equal(samplePolyline([{ x: 0, y: 0 }], 0), null);

console.log("environment assets: OK");
