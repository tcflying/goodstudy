// World manifest + canonical lock.
//
// world/world.json is the registry of canon: every region that has ever been
// generated is recorded here with `locked: true`. getOrCreateRegion is the ONE
// entry point for "enter a place" — if the region is locked it is loaded and
// NEVER regenerated; only an explicit force overrides the lock. This is what
// guarantees "generated once, persisted forever, not regenerated".

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { generate } from "./generator.mjs";
import { getEdge, DIRECTION_DELTA, OPPOSITE } from "./stitch.mjs";
import { validateRegion } from "./validate.mjs";

const ROOT = process.cwd();
export const WORLD_DIR = path.join(ROOT, "world");
export const REGIONS_DIR = path.join(WORLD_DIR, "regions");
export const MANIFEST_PATH = path.join(WORLD_DIR, "world.json");

const hashMap = (map) =>
  createHash("sha256").update(JSON.stringify(map)).digest("hex").slice(0, 16);

const emptyManifest = () => ({
  schemaVersion: 1,
  seed: "ai-world-001",
  createdAt: new Date().toISOString(),
  regions: {},
});

export const loadManifest = async () => {
  try {
    return JSON.parse(await readFile(MANIFEST_PATH, "utf8"));
  } catch (err) {
    if (err.code === "ENOENT") return emptyManifest();
    throw err;
  }
};

export const saveManifest = async (manifest) => {
  await mkdir(WORLD_DIR, { recursive: true });
  await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
};

export const loadRegion = async (file) =>
  JSON.parse(await readFile(path.join(ROOT, file), "utf8"));

const persistRegion = async (id, region) => {
  await mkdir(REGIONS_DIR, { recursive: true });
  const rel = path.join("world", "regions", `${id}.json`);
  await writeFile(path.join(ROOT, rel), JSON.stringify(region, null, 2) + "\n");
  return rel;
};

export const neighborsOf = (manifest, id) => manifest.regions[id]?.exits ?? {};

/**
 * Enter a place: load it if it is already canon, otherwise generate, validate,
 * persist and lock it.
 *
 * @param {object} opts
 * @param {string} opts.id       kebab-case region id
 * @param {string} opts.name     display name
 * @param {string} opts.story    story beat driving this region
 * @param {string} opts.location realm id or "mixed"
 * @param {number} opts.gridSize 3-20
 * @param {object} [opts.author] { name, github }
 * @param {{id:string, direction:string}} [opts.from] neighbor to stitch to
 * @param {boolean} [opts.force] break the canon lock and regenerate
 */
export async function getOrCreateRegion(opts) {
  const manifest = await loadManifest();
  const existing = manifest.regions[opts.id];

  if (existing?.locked && !opts.force) {
    const region = await loadRegion(existing.file);
    return { region, meta: existing, status: "loaded" };
  }

  // Build edge constraints from the neighbor (if any) so the new region stitches.
  const edges = {};
  let baseRealm;
  let worldPos = [0, 0];
  if (opts.from) {
    const neighborMeta = manifest.regions[opts.from.id];
    if (!neighborMeta) throw new Error(`Unknown neighbor: ${opts.from.id}`);
    const neighbor = await loadRegion(neighborMeta.file);
    const dir = opts.from.direction;
    const delta = DIRECTION_DELTA[dir];
    if (!delta) throw new Error(`Invalid direction: ${dir}`);
    // The new region sits in `dir` from the neighbor; the side facing the
    // neighbor (opposite of dir) must match the neighbor's `dir` edge.
    edges[OPPOSITE[dir]] = getEdge(neighbor.map, dir);
    baseRealm = neighborMeta.baseRealm;
    worldPos = [
      (neighborMeta.worldPos?.[0] ?? 0) + delta[0],
      (neighborMeta.worldPos?.[1] ?? 0) + delta[1],
    ];
  }

  const { region, meta } = generate(
    {
      id: opts.id,
      name: opts.name,
      story: opts.story ?? "",
      location: opts.location ?? "shire",
      gridSize: opts.gridSize ?? 9,
      author: opts.author,
    },
    { edges, baseRealm },
  );

  const { ok, errors } = validateRegion(region);
  if (!ok) {
    const e = new Error(`Generated region "${opts.id}" failed validation:\n  - ${errors.join("\n  - ")}`);
    e.validationErrors = errors;
    throw e;
  }

  const file = await persistRegion(opts.id, region);
  manifest.regions[opts.id] = {
    file,
    name: region.name,
    location: region.location,
    baseRealm: meta.baseRealm,
    worldPos,
    exits: existing?.exits ?? {},
    locked: true,
    contentHash: hashMap(region.map),
    provenance: {
      storyBeat: opts.story ?? "",
      generator: "deterministic-keyword-v1",
      createdAt: region.createdAt,
    },
  };

  // Link exits bidirectionally with the neighbor.
  if (opts.from) {
    const dir = opts.from.direction;
    manifest.regions[opts.id].exits[OPPOSITE[dir]] = opts.from.id;
    manifest.regions[opts.from.id].exits = manifest.regions[opts.from.id].exits ?? {};
    manifest.regions[opts.from.id].exits[dir] = opts.id;
  }

  await saveManifest(manifest);
  return {
    region,
    meta: manifest.regions[opts.id],
    status: existing ? "regenerated" : "created",
  };
}
