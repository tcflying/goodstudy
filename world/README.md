# AI World — story-driven, persisted map generation

This is a prototype of an **AI-authored persistent world**: regions are generated
from story beats, stitched to their neighbors, validated, and then **locked as
canon**. Once a region exists it is loaded, never regenerated (unless you
explicitly break the lock with `--force`).

This is different from procedural "infinite terrain": content is unique,
story-driven, and persisted as the source of truth.

## Layout

- `world/world.json` — the manifest / canon registry. Every generated region is
  recorded here with its `worldPos`, `exits`, `contentHash`, `provenance`, and
  `locked: true`.
- `world/regions/<id>.json` — one region = one tile map, in the same shape as
  `collections/maps/*.json` (so it opens in the editor and passes the schema).

## Pipeline (the "Map Skill")

Code lives in `scripts/world/`:

| File | Role |
|------|------|
| `catalog.mjs` | Controlled tile vocabulary + story keyword → feature rules (grounding for the generator / a future LLM). Mirrors `lib/tiles.ts`. |
| `generator.mjs` | Turns a story beat into a tile map. Deterministic + keyword-driven reference implementation; swap in an LLM behind the same `generate(context, constraints)` contract. |
| `stitch.mjs` | Edge stitching — copies a neighbor's border so roads/rivers continue across the seam. |
| `validate.mjs` | Region validation, mirroring `collections/schema/map.schema.json`. Invalid output never becomes canon. |
| `manifest.mjs` | `getOrCreateRegion` — the single entry point with the canon lock. |

Flow: **story beat → gather neighbor edge constraints → generate → validate →
persist → lock in manifest (+ link exits)**.

## Usage

```bash
# Root region (no neighbor)
pnpm generate:region -- --id hobbiton --name "Hobbiton" --grid 9 \
  --story "A hobbit village with a mill by the river, the Green Dragon inn, and a road leading east"

# A neighbor to the east, automatically stitched to hobbiton's east edge
pnpm generate:region -- --id bywater --name "Bywater" --from hobbiton:east \
  --story "A market hamlet with a stone bridge and crossroads, the road continuing east"

# Validate the whole world (schema, locks, hashes, seam symmetry)
pnpm validate:world
```

### Flags

- `--id <kebab-id>` (required), `--name <text>` (required)
- `--story "<text>"` — the beat that drives the map
- `--location <realm|mixed>` — default `shire` (or inherited from `--from`)
- `--grid <3-20>` — default `9`
- `--from <neighborId:direction>` — stitch to a neighbor (`north|south|east|west`)
- `--author-name`, `--author-github`
- `--force` — break the canon lock and regenerate

## Plugging in a real LLM

Replace `generate()` in `scripts/world/generator.mjs` with an LLM call that
honors the same contract:

1. Prompt the model with the **tile vocabulary** (`catalog.mjs`), the target
   `location`, the `gridSize`, the **inherited edge constraints**, and the story.
2. Require JSON output in the region shape.
3. Run `validateRegion()`; on failure, feed the errors back and retry (repair
   loop, capped retries).
4. Re-assert inherited edges so seams always win.

Everything else — persistence, the canon lock, exit linking, world validation —
stays exactly the same.

## Status: prototype

- Regions chain east-west; full 4-direction grids and multi-neighbor stitching
  (a region inheriting constraints from several existing neighbors at once) are
  the natural next step.
- Character overlays are not part of the region format yet (same limitation as
  the editor's JSON export).
- App-side rendering that loads `world.json` and tiles regions by `worldPos`
  into one scrollable map is the next milestone.
