#!/usr/bin/env node
// Validate the persisted world: every region file passes schema validation,
// exits are bidirectional, content hashes match, and canon is locked.
//
//   node scripts/validate-world.mjs   (or: pnpm validate:world)

import { OPPOSITE } from "./world/stitch.mjs";
import { loadManifest, loadRegion } from "./world/manifest.mjs";
import { validateRegion } from "./world/validate.mjs";
import { createHash } from "node:crypto";

const hashMap = (map) =>
  createHash("sha256").update(JSON.stringify(map)).digest("hex").slice(0, 16);

const main = async () => {
  const manifest = await loadManifest();
  const ids = Object.keys(manifest.regions);
  let failures = 0;
  const fail = (m) => {
    console.error(`✗ ${m}`);
    failures++;
  };

  if (ids.length === 0) {
    console.log("World is empty (no regions yet).");
    return;
  }

  for (const id of ids) {
    const meta = manifest.regions[id];
    let region;
    try {
      region = await loadRegion(meta.file);
    } catch {
      fail(`${id}: region file missing (${meta.file})`);
      continue;
    }

    const { ok, errors } = validateRegion(region);
    if (!ok) fail(`${id}: schema invalid -> ${errors.join("; ")}`);
    if (region.id !== id) fail(`${id}: region.id "${region.id}" does not match manifest key`);
    if (!meta.locked) fail(`${id}: region is not locked as canon`);
    if (meta.contentHash !== hashMap(region.map))
      fail(`${id}: contentHash mismatch (region edited outside the pipeline?)`);

    // Exit symmetry: if A says east->B, B must say west->A.
    for (const [dir, target] of Object.entries(meta.exits ?? {})) {
      const back = manifest.regions[target]?.exits?.[OPPOSITE[dir]];
      if (back !== id) fail(`${id}: exit ${dir}->${target} is not mirrored back from ${target}`);
    }
  }

  if (failures > 0) {
    console.error(`\n${failures} problem(s) found.`);
    process.exit(1);
  }
  console.log(`✓ World OK — ${ids.length} region(s), all canon, all seams consistent.`);
};

main();
