// Controlled tile vocabulary for AI map generation.
//
// This MIRRORS lib/tiles.ts (TILE_GROUPS) and lib/textures.ts (TEXTURE_PLACES).
// It is the grounding vocabulary handed to the generator (and, later, to an LLM):
// the generator only ever speaks in these labels, then we map label -> [row, col].
// Keep in sync with lib/tiles.ts when new tiles are added.

export const REALMS = [
  "shire",
  "gondor",
  "mordor",
  "lothlorien",
  "rohan",
  "moria",
  "rivendell",
];

export const MIXED = "mixed";
export const LOCATIONS = [...REALMS, MIXED];

// label -> [row, col]
export const TILE_BY_LABEL = {
  // Terrain (row 0)
  "Empty Grass": [0, 0],
  "Tall Grass": [0, 1],
  "Wildflower Meadow": [0, 2],
  "Plowed Farmland": [0, 3],
  "Wheat Field": [0, 4],
  "Pumpkin Patch": [0, 5],
  "Hay Bale": [0, 6],
  "Dirt Path Straight": [0, 7],
  "Dirt Path Curve": [0, 8],
  "Dirt Path Crossroads": [0, 9],
  "Cobblestone Path": [0, 10],
  // Water & Bridges (row 1)
  "Calm Pond": [1, 0],
  "River Straight": [1, 1],
  "River Bend": [1, 2],
  "River Fork": [1, 3],
  "Small Wooden Bridge": [1, 4],
  "Stone Bridge": [1, 5],
  "Lily Pad Pond": [1, 6],
  "Waterfall": [1, 7],
  "Shallow Stream": [1, 8],
  // Trees & Vegetation (row 2)
  "Single Oak Tree": [2, 0],
  "Birch Trees Cluster": [2, 1],
  "The Party Tree": [2, 2],
  "Apple Orchard": [2, 3],
  "Hedge Row": [2, 4],
  "Vegetable Garden": [2, 5],
  "Flowering Bush": [2, 6],
  "Weeping Willow": [2, 7],
  "Pine Tree": [2, 8],
  "Mushroom Patch": [2, 9],
  // Dwellings (row 3)
  "Small Dwelling": [3, 0],
  "Medium Dwelling": [3, 1],
  "Landmark Residence": [3, 2],
  "Dwelling with Fence": [3, 3],
  "Dwelling with Laundry": [3, 4],
  "Dwelling with Mailbox": [3, 5],
  // Buildings (row 4)
  "Green Dragon Inn": [4, 0],
  "Hobbiton Mill": [4, 1],
  "Market Stall": [4, 2],
  "Bywater Bridge": [4, 3],
  "Stone Well": [4, 4],
  "Wooden Fence": [4, 5],
  "Stone Wall": [4, 6],
  "Lamp Post": [4, 7],
  "Party Tent": [4, 8],
  // Decorations (row 5)
  "Wooden Gate": [5, 0],
  "Signpost": [5, 1],
  "Bench": [5, 2],
  "Barrel Stack": [5, 3],
  "Cart w/ Produce": [5, 4],
  "Campfire": [5, 5],
  "Gandalf's Fireworks": [5, 6],
  "Picnic Table": [5, 7],
};

export const EMPTY_GRASS = [0, 0];

// Tiles that should visually "continue" across a region seam (roads, bridges).
// Used by edge-stitching to extend a path inward instead of dead-ending.
const CONNECTIVE = new Set([
  "0:7", // Dirt Path Straight
  "0:8", // Dirt Path Curve
  "0:9", // Dirt Path Crossroads
  "0:10", // Cobblestone Path
  "1:4", // Small Wooden Bridge
  "1:5", // Stone Bridge
]);

export const isConnective = (tile) => CONNECTIVE.has(`${tile[0]}:${tile[1]}`);

// Map story keywords to the tiles that express them. The generator scans the
// story text and places matching features. This is what makes the map
// "follow the story" in a tangible, demoable way.
export const FEATURE_RULES = [
  { test: /\b(river|stream|creek|water|ford)\b/i, tiles: ["River Bend", "River Straight", "Stone Bridge"] },
  { test: /\b(pond|lake|pool|mere)\b/i, tiles: ["Calm Pond", "Lily Pad Pond"] },
  { test: /\b(waterfall|cascade|falls)\b/i, tiles: ["Waterfall"] },
  { test: /\b(forest|wood|woods|trees?|grove|thicket)\b/i, tiles: ["Single Oak Tree", "Birch Trees Cluster", "Pine Tree"] },
  { test: /\b(orchard|apple)\b/i, tiles: ["Apple Orchard"] },
  { test: /\b(willow)\b/i, tiles: ["Weeping Willow"] },
  { test: /\b(mushroom|fungus)\b/i, tiles: ["Mushroom Patch"] },
  { test: /\b(farm|field|crop|wheat|harvest)\b/i, tiles: ["Wheat Field", "Plowed Farmland", "Hay Bale"] },
  { test: /\b(garden|vegetable)\b/i, tiles: ["Vegetable Garden", "Flowering Bush"] },
  { test: /\b(village|hamlet|home|homestead|hobbit|shire|burrow)\b/i, tiles: ["Small Dwelling", "Medium Dwelling", "Dwelling with Fence"] },
  { test: /\b(inn|tavern|pub|pony|dragon)\b/i, tiles: ["Green Dragon Inn"] },
  { test: /\b(mill)\b/i, tiles: ["Hobbiton Mill"] },
  { test: /\b(market|trade|stall|fair|merchant)\b/i, tiles: ["Market Stall", "Cart w/ Produce"] },
  { test: /\b(well|spring)\b/i, tiles: ["Stone Well"] },
  { test: /\b(party|feast|celebration|birthday|festival)\b/i, tiles: ["The Party Tree", "Party Tent", "Gandalf's Fireworks", "Picnic Table"] },
  { test: /\b(ruin|ruins|burned?|burnt|destroyed|abandoned|sack|raid)\b/i, tiles: ["Stone Wall", "Campfire", "Barrel Stack"] },
  { test: /\b(tower|keep|fortress|castle|citadel|landmark|manor)\b/i, tiles: ["Landmark Residence", "Stone Wall"] },
  { test: /\b(gate|wall|fence|border)\b/i, tiles: ["Wooden Gate", "Wooden Fence", "Stone Wall"] },
  { test: /\b(sign|signpost|crossroad|crossroads)\b/i, tiles: ["Signpost", "Dirt Path Crossroads"] },
  { test: /\b(lamp|light|night)\b/i, tiles: ["Lamp Post"] },
];

// Map story words to a realm/biome when location is "mixed" or unspecified.
export const REALM_HINTS = [
  { test: /\b(shire|hobbit|hobbiton|bywater|green hill)\b/i, realm: "shire" },
  { test: /\b(gondor|minas|white city|stone city)\b/i, realm: "gondor" },
  { test: /\b(mordor|volcano|ash|doom|dark land|orc)\b/i, realm: "mordor" },
  { test: /\b(lothlorien|lorien|golden wood|galadhrim|elf|elven)\b/i, realm: "lothlorien" },
  { test: /\b(rohan|rohirrim|horse|plains|grassland)\b/i, realm: "rohan" },
  { test: /\b(moria|mine|mines|dwarf|dwarves|cave|underground)\b/i, realm: "moria" },
  { test: /\b(rivendell|imladris|valley|elrond)\b/i, realm: "rivendell" },
];

export const labelToTile = (label) => {
  const tile = TILE_BY_LABEL[label];
  if (!tile) throw new Error(`Unknown tile label: ${label}`);
  return tile;
};
