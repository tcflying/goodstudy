// Region validation. Mirrors collections/schema/map.schema.json so an
// AI-generated region must pass the same gate as a hand-authored collection
// map before it can be persisted as canon. This is the safety net around a
// non-deterministic generator: invalid output never reaches the world.

import { LOCATIONS, REALMS } from "./catalog.mjs";

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GITHUB_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const realmSet = new Set(REALMS);
const locationSet = new Set(LOCATIONS);

const isIsoDate = (value) => {
  if (typeof value !== "string") return false;
  const ts = Date.parse(value);
  if (Number.isNaN(ts)) return false;
  return new Date(ts).toISOString() === value;
};

const isNonNegInt = (n) => Number.isInteger(n) && n >= 0;

export const validateRegion = (region) => {
  const errors = [];
  const fail = (m) => errors.push(m);

  if (!region || typeof region !== "object") {
    return { ok: false, errors: ["region must be an object"] };
  }

  if (region.schemaVersion !== 1) fail("schemaVersion must be 1");
  if (typeof region.id !== "string" || !ID_RE.test(region.id) || region.id.length < 3 || region.id.length > 64)
    fail("id must be kebab-case, 3-64 chars");
  if (typeof region.name !== "string" || region.name.length < 1 || region.name.length > 120)
    fail("name must be 1-120 chars");

  const author = region.author;
  if (!author || typeof author !== "object") fail("author must be an object");
  else {
    if (typeof author.name !== "string" || author.name.length < 1 || author.name.length > 80)
      fail("author.name must be 1-80 chars");
    if (typeof author.github !== "string" || !GITHUB_RE.test(author.github))
      fail("author.github must be a valid GitHub handle");
  }

  if (!isIsoDate(region.createdAt)) fail("createdAt must be an ISO date-time");
  if (!Number.isInteger(region.gridSize) || region.gridSize < 3 || region.gridSize > 20)
    fail("gridSize must be an integer 3-20");
  if (!locationSet.has(region.location)) fail(`location must be one of ${[...locationSet].join(", ")}`);

  const { map, gridSize, location } = region;
  if (!Array.isArray(map) || map.length !== gridSize) {
    fail(`map must be an array of ${gridSize} rows`);
  } else {
    for (let r = 0; r < gridSize; r++) {
      const row = map[r];
      if (!Array.isArray(row) || row.length !== gridSize) {
        fail(`map[${r}] must be an array of ${gridSize} tiles`);
        continue;
      }
      for (let c = 0; c < gridSize; c++) {
        const tile = row[c];
        if (!Array.isArray(tile) || (tile.length !== 2 && tile.length !== 3)) {
          fail(`map[${r}][${c}] must be [row,col] or [row,col,realm]`);
          continue;
        }
        if (!isNonNegInt(tile[0]) || !isNonNegInt(tile[1]))
          fail(`map[${r}][${c}] row/col must be non-negative integers`);
        if (tile.length === 3) {
          if (!realmSet.has(tile[2])) fail(`map[${r}][${c}] realm "${tile[2]}" is invalid`);
          if (location !== "mixed") fail(`map[${r}][${c}] has a realm but location is "${location}" (only "mixed" allows per-tile realms)`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
};
