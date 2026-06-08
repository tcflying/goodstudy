// Map generator: turns a story beat into a tile map.
//
// This is the swappable "Map Skill" brain. The reference implementation below
// is DETERMINISTIC (seeded) and keyword-driven so the whole pipeline runs with
// no API key and is reproducible. To use a real LLM instead, implement the same
// contract:
//
//   generate(context, constraints) -> region object (collections map shape)
//
//   context     = { id, name, story, location, gridSize, author }
//   constraints = { edges: { north|south|east|west: tile[] }, baseRealm }
//
// The generator MUST only use tiles from the controlled vocabulary (catalog.mjs)
// and MUST honor the edge constraints exactly (seams win). Output is then run
// through validate.mjs before it is allowed to become canon.

import {
  EMPTY_GRASS,
  FEATURE_RULES,
  MIXED,
  REALM_HINTS,
  isConnective,
  labelToTile,
} from "./catalog.mjs";
import { makeRng, pick, randInt } from "./prng.mjs";
import { OPPOSITE, normalizeTile, setEdge } from "./stitch.mjs";

const pickRealmFromStory = (story, fallback) => {
  for (const hint of REALM_HINTS) if (hint.test.test(story)) return hint.realm;
  return fallback;
};

const matchedFeatureTiles = (story) => {
  const labels = [];
  for (const rule of FEATURE_RULES) if (rule.test.test(story)) labels.push(...rule.tiles);
  return labels.map(labelToTile);
};

export function generate(context, constraints = {}) {
  const { id, name, story = "", location, gridSize, author } = context;
  const edges = constraints.edges ?? {};
  const mixed = location === MIXED;
  // In mixed regions every tile carries a realm; pick one coherent realm for
  // this region from the story (falls back to the provided baseRealm).
  const baseRealm = mixed
    ? pickRealmFromStory(story, constraints.baseRealm ?? "shire")
    : location;

  const rng = makeRng(`${id}|${story}`);
  const cell = (tile) => normalizeTile(tile, location, baseRealm);
  const mid = Math.floor(gridSize / 2);
  const interior = (n) => n > 0 && n < gridSize - 1;

  // 1. Base terrain: mostly grass with light texture.
  const map = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => {
      const r = rng();
      if (r < 0.1) return cell(labelToTile("Tall Grass"));
      if (r < 0.16) return cell(labelToTile("Wildflower Meadow"));
      return cell(EMPTY_GRASS);
    }),
  );

  // 2. Story-driven features placed in the interior (borders are reserved for
  //    seams). If nothing matched, scatter a light settlement so the map still
  //    reads as a place.
  let features = matchedFeatureTiles(story);
  if (features.length === 0) {
    features = ["Single Oak Tree", "Small Dwelling", "Flowering Bush", "Birch Trees Cluster"].map(labelToTile);
  }
  const featureCount = Math.max(3, Math.round(gridSize * 1.3));
  for (let i = 0; i < featureCount; i++) {
    const r = randInt(rng, 1, gridSize - 2);
    const c = randInt(rng, 1, gridSize - 2);
    map[r][c] = cell(pick(rng, features));
  }

  // 2.5 Thoroughfare: if the story implies a road, carve an east-west road
  //     through the center row so it reaches both side seams. Regions chain
  //     east-west, so this is what makes a road continue across the world.
  if (/\b(road|path|street|lane|track|crossroads?|highway|way)\b/i.test(story)) {
    const road = cell(labelToTile(/crossroad/i.test(story) ? "Dirt Path Crossroads" : "Dirt Path Straight"));
    for (let c = 0; c < gridSize; c++) map[mid][c] = road;
  }

  // 3. Apply inherited edge constraints (exact match with neighbors).
  for (const side of ["north", "south", "east", "west"]) {
    if (edges[side]) setEdge(map, side, edges[side], location, baseRealm);
  }

  // 4. Continue any connective tiles (roads/bridges) inward so they don't
  //    dead-end at the seam — they reach toward the region center.
  for (const side of ["north", "south", "east", "west"]) {
    const inherited = edges[side];
    if (!inherited) continue;
    const path = cell(labelToTile("Dirt Path Straight"));
    inherited.forEach((tile, idx) => {
      if (!isConnective(tile) || !interior(idx)) return;
      if (side === "west") for (let c = 1; c <= mid; c++) map[idx][c] = path;
      else if (side === "east") for (let c = gridSize - 2; c >= mid; c--) map[idx][c] = path;
      else if (side === "north") for (let r = 1; r <= mid; r++) map[r][idx] = path;
      else if (side === "south") for (let r = gridSize - 2; r >= mid; r--) map[r][idx] = path;
    });
  }

  // 5. Re-assert seams last so nothing overwrote them.
  for (const side of ["north", "south", "east", "west"]) {
    if (edges[side]) setEdge(map, side, edges[side], location, baseRealm);
  }

  return {
    region: {
      schemaVersion: 1,
      id,
      name,
      description: story.slice(0, 480),
      author: author ?? { name: "AI World Skill", github: "ai-world" },
      createdAt: new Date().toISOString(),
      location,
      gridSize,
      map,
    },
    meta: { baseRealm, matchedFeatures: features.length },
  };
}

// Re-exported for callers that build the opposite-side constraint.
export { OPPOSITE };
