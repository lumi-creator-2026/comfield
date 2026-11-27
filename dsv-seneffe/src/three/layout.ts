/**
 * Site layout — single source of truth for the procedural site model.
 * Units are metres. The building is centred on the origin, docks face +Z.
 */
export const BUILDING = {
  minX: -80,
  maxX: 80,
  minZ: -45,
  maxZ: 45,
  height: 14,
  wall: 0.35,
};

/** Interior floor sits at dock height above the yard. */
export const FLOOR_Y = 1.2;

export const DOOR = { width: 3.1, height: 3.3 };

/** Dock door X positions along the front façade (z = BUILDING.maxZ). */
export const DOCKS: number[] = Array.from({ length: 12 }, (_, i) => -68 + i * 9);

/** Which docks are served by the animated trucks. */
export const ANIMATED_DOCKS = [4, 8];

/** Static docked trucks (dock indices). */
export const STATIC_DOCKED = [0, 2, 3, 6, 9, 11];

/** The camera enters the building through this dock. */
export const ENTRY_DOCK = 5;
export const ENTRY_X = DOCKS[ENTRY_DOCK];

export const OFFICE = { minX: 50, maxX: 80, minZ: 45, maxZ: 54, height: 10 };

/** High-bay racking block (rows run along Z). */
export const RACKS = {
  minX: -76,
  maxX: 32,
  minZ: -41,
  maxZ: 12,
  rowDepth: 1.1, // single rack depth
  flue: 0.25, // gap between back-to-back racks
  aisle: 3.3,
  bay: 2.8,
  levels: 5,
  levelHeight: 2.1,
};

/** X centre of the rack row pairs. Aisles sit between pairs. */
export function rackRowCentres(): number[] {
  const pair = RACKS.rowDepth * 2 + RACKS.flue;
  const pitch = pair + RACKS.aisle;
  const out: number[] = [];
  for (let x = RACKS.minX + pair / 2; x + pair / 2 <= RACKS.maxX; x += pitch) out.push(x);
  return out;
}

/** Aisle centre closest to the entry door — the camera's "main aisle". */
export function mainAisleX(): number {
  const rows = rackRowCentres();
  const pair = RACKS.rowDepth * 2 + RACKS.flue;
  let best = rows[0] + pair / 2 + RACKS.aisle / 2;
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i] + pair / 2 + RACKS.aisle / 2;
    if (Math.abs(a - ENTRY_X) < Math.abs(best - ENTRY_X)) best = a;
  }
  return best;
}

export const PREP = { minX: -74, maxX: 30, minZ: 17, maxZ: 41 };
/** Floor (bulk) storage — rows of big bags on wooden pallets, as on site photos. */
export const BULK = { minX: 39, maxX: 76, minZ: -40, maxZ: 4 };
export const CONVEYOR_ZONE = { minX: 38, maxX: 76, minZ: 12, maxZ: 38 };
/** Concrete column grid (free-standing columns outside the racking). */
export const COLUMNS: [number, number][] = [
  [36, -40], [36, -18], [36, 4], [36, 26],
  [-50, 16], [-8, 16], [14, 16],
];

export const YARD = { minZ: 45, maxZ: 98, minX: -110, maxX: 110 };
export const ROAD_Z = 108;

/** Anchor points of the 6 flow steps (Receive → Deliver). */
export const FLOW_ANCHORS: [number, number, number][] = [
  [DOCKS[ANIMATED_DOCKS[0]], FLOOR_Y, 43.5],
  [-30, FLOOR_Y, -14],
  [-41, FLOOR_Y, 26],
  [57, FLOOR_Y, 24],
  [DOCKS[ANIMATED_DOCKS[1]], FLOOR_Y, 43.5],
  [-95, 0, ROAD_Z],
];

/** People cluster (People section focus). */
export const PEOPLE_FOCUS: [number, number, number] = [-41, FLOOR_Y, 26];
