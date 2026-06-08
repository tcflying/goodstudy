// Edge stitching: keep adjacent AI-generated regions coherent.
//
// A region map is map[row][col]. We treat the four borders as:
//   north = row 0, south = last row, west = col 0, east = last col.
// When region B is generated in direction D from region A, B's edge on the
// OPPOSITE side must match A's edge on side D, so roads/rivers/biomes continue
// across the seam instead of dead-ending.

import { MIXED } from "./catalog.mjs";

export const OPPOSITE = {
  north: "south",
  south: "north",
  east: "west",
  west: "east",
};

// World-layout delta applied to a region's worldPos for a neighbor placed in
// the given direction (abstract grid coordinates used for rendering layout).
export const DIRECTION_DELTA = {
  east: [1, 0],
  west: [-1, 0],
  south: [0, 1],
  north: [0, -1],
};

// Coerce a tile into the format the target region uses:
// single-realm regions store [row, col]; mixed regions store [row, col, realm].
export const normalizeTile = (tile, location, baseRealm) => {
  if (location === MIXED) return [tile[0], tile[1], tile[2] ?? baseRealm];
  return [tile[0], tile[1]];
};

// Read the tiles along one border of a region (ordered along the edge).
export const getEdge = (map, side) => {
  const size = map.length;
  switch (side) {
    case "north":
      return map[0].map((t) => [...t]);
    case "south":
      return map[size - 1].map((t) => [...t]);
    case "west":
      return map.map((row) => [...row[0]]);
    case "east":
      return map.map((row) => [...row[size - 1]]);
    default:
      throw new Error(`Unknown side: ${side}`);
  }
};

// Write a border of a region from a list of tiles (normalized to the region's
// format). Seams always win, so this is applied last during generation.
export const setEdge = (map, side, tiles, location, baseRealm) => {
  const size = map.length;
  const norm = tiles.map((t) => normalizeTile(t, location, baseRealm));
  for (let i = 0; i < size; i++) {
    const tile = norm[i] ?? norm[norm.length - 1];
    switch (side) {
      case "north":
        map[0][i] = tile;
        break;
      case "south":
        map[size - 1][i] = tile;
        break;
      case "west":
        map[i][0] = tile;
        break;
      case "east":
        map[i][size - 1] = tile;
        break;
    }
  }
};
