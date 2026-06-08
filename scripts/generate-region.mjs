#!/usr/bin/env node
// CLI for the AI world map skill.
//
// Generate (or load, if it already exists) a region from a story beat, stitched
// to an existing neighbor. Regions are persisted under world/regions and
// registered as canon in world/world.json.
//
// Examples:
//   node scripts/generate-region.mjs --id hobbiton --name "Hobbiton" \
//     --story "A peaceful hobbit village with a mill by the river and the Green Dragon inn"
//
//   node scripts/generate-region.mjs --id bywater --name "Bywater" \
//     --story "A market hamlet downstream, road leading east toward Bree" \
//     --from hobbiton:east
//
// Flags:
//   --id <kebab-id>            (required)
//   --name <display name>      (required)
//   --story "<text>"           story beat driving the map
//   --location <realm|mixed>   default: shire (or inherited from --from)
//   --grid <3-20>              default: 9
//   --from <neighborId:dir>    stitch to a neighbor (dir: north|south|east|west)
//   --author-name <name>
//   --author-github <handle>
//   --force                    break the canon lock and regenerate

import { getOrCreateRegion } from "./world/manifest.mjs";

const parseArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    if (key === "force") {
      args.force = true;
      continue;
    }
    args[key] = argv[++i];
  }
  return args;
};

const main = async () => {
  const a = parseArgs(process.argv.slice(2));
  if (!a.id || !a.name) {
    console.error("Error: --id and --name are required. See header of this file for usage.");
    process.exit(1);
  }

  let from;
  if (a.from) {
    const [fid, direction] = a.from.split(":");
    if (!fid || !direction) {
      console.error('Error: --from must look like "neighborId:east".');
      process.exit(1);
    }
    from = { id: fid, direction };
  }

  const author =
    a["author-name"] || a["author-github"]
      ? { name: a["author-name"] ?? "AI World Skill", github: a["author-github"] ?? "ai-world" }
      : undefined;

  try {
    const { region, meta, status } = await getOrCreateRegion({
      id: a.id,
      name: a.name,
      story: a.story,
      location: a.location,
      gridSize: a.grid ? Number(a.grid) : undefined,
      from,
      author,
      force: a.force,
    });

    const label = {
      created: "created + locked as canon",
      regenerated: "regenerated (canon lock broken via --force)",
      loaded: "loaded existing canon (not regenerated)",
    }[status];
    console.log(`✓ ${region.id} — ${label}`);
    console.log(`  location : ${region.location}${region.location === "mixed" ? ` (realm ${meta.baseRealm})` : ""}`);
    console.log(`  grid     : ${region.gridSize}x${region.gridSize}`);
    console.log(`  exits    : ${Object.keys(meta.exits ?? {}).length ? JSON.stringify(meta.exits) : "(none)"}`);
    console.log(`  hash     : ${meta.contentHash}`);
    console.log(`  file     : ${meta.file}`);
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exit(1);
  }
};

main();
