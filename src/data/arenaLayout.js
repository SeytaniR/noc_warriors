/**
 * @file arenaLayout.js
 * @description Expanded multi-map arena pool (`MAP_POOL`), world dimensions,
 * spawn points, multi-tier platforms, and random/deterministic map drafting.
 */

/**
 * Pool of 4 expanded, dynamically animated NOC Warriors arenas.
 * Every arena keeps `floorY: 660` for vertical physics consistency while
 * expanding width to `2520–2640`px for wider horizontal exploration and chases.
 */
export const MAP_POOL = [
  {
    id: 'noc_datacenter',
    theme: 'datacenter',
    nameKey: 'maps.noc_datacenter.name',
    subtitleKey: 'maps.noc_datacenter.subtitle',
    width: 2560,
    height: 780,
    floorY: 660,
    gravity: 1950,
    playerSpawn: { x: 1280, y: 660 },
    mentorSpawn: { x: 1280, y: 660 },
    spawnPoints: [
      { x: 150, y: 660 },
      { x: 2410, y: 660 },
      { x: 460, y: 485 },
      { x: 2100, y: 485 },
      { x: 960, y: 380 },
      { x: 1600, y: 380 },
      { x: 1280, y: 265 }
    ],
    platforms: [
      { x: 0, y: 660, width: 2560, height: 120, oneWay: false, style: 'floor' },
      { x: 230, y: 495, width: 380, height: 28, oneWay: true, style: 'rack' },
      { x: 1950, y: 495, width: 380, height: 28, oneWay: true, style: 'rack' },
      { x: 760, y: 390, width: 360, height: 28, oneWay: true, style: 'rack' },
      { x: 1440, y: 390, width: 360, height: 28, oneWay: true, style: 'rack' },
      { x: 1090, y: 270, width: 380, height: 28, oneWay: true, style: 'rack' }
    ]
  },
  {
    id: 'telecom_rooftop',
    theme: 'rooftop',
    nameKey: 'maps.telecom_rooftop.name',
    subtitleKey: 'maps.telecom_rooftop.subtitle',
    width: 2600,
    height: 780,
    floorY: 660,
    gravity: 1950,
    playerSpawn: { x: 1300, y: 660 },
    mentorSpawn: { x: 1300, y: 660 },
    spawnPoints: [
      { x: 160, y: 660 },
      { x: 2440, y: 660 },
      { x: 520, y: 500 },
      { x: 2080, y: 500 },
      { x: 1300, y: 445 },
      { x: 820, y: 310 },
      { x: 1780, y: 310 }
    ],
    platforms: [
      { x: 0, y: 660, width: 2600, height: 120, oneWay: false, style: 'floor' },
      { x: 310, y: 505, width: 410, height: 28, oneWay: true, style: 'steel' },
      { x: 1880, y: 505, width: 410, height: 28, oneWay: true, style: 'steel' },
      { x: 1080, y: 450, width: 440, height: 28, oneWay: true, style: 'steel' },
      { x: 640, y: 315, width: 360, height: 26, oneWay: true, style: 'steel' },
      { x: 1600, y: 315, width: 360, height: 26, oneWay: true, style: 'steel' }
    ]
  },
  {
    id: 'fiber_street',
    theme: 'street',
    nameKey: 'maps.fiber_street.name',
    subtitleKey: 'maps.fiber_street.subtitle',
    width: 2640,
    height: 780,
    floorY: 660,
    gravity: 1950,
    playerSpawn: { x: 1320, y: 660 },
    mentorSpawn: { x: 1320, y: 660 },
    spawnPoints: [
      { x: 160, y: 660 },
      { x: 2480, y: 660 },
      { x: 480, y: 515 },
      { x: 2160, y: 515 },
      { x: 960, y: 395 },
      { x: 1680, y: 395 },
      { x: 1320, y: 270 }
    ],
    platforms: [
      { x: 0, y: 660, width: 2640, height: 120, oneWay: false, style: 'floor' },
      { x: 260, y: 520, width: 420, height: 26, oneWay: true, style: 'scaffold' },
      { x: 1960, y: 520, width: 420, height: 26, oneWay: true, style: 'scaffold' },
      { x: 760, y: 400, width: 390, height: 26, oneWay: true, style: 'scaffold' },
      { x: 1490, y: 400, width: 390, height: 26, oneWay: true, style: 'scaffold' },
      { x: 1120, y: 275, width: 400, height: 26, oneWay: true, style: 'scaffold' }
    ]
  },
  {
    id: 'olt_substation',
    theme: 'substation',
    nameKey: 'maps.olt_substation.name',
    subtitleKey: 'maps.olt_substation.subtitle',
    width: 2520,
    height: 780,
    floorY: 660,
    gravity: 1950,
    playerSpawn: { x: 1260, y: 660 },
    mentorSpawn: { x: 1260, y: 660 },
    spawnPoints: [
      { x: 150, y: 660 },
      { x: 2370, y: 660 },
      { x: 400, y: 470 },
      { x: 2120, y: 470 },
      { x: 1260, y: 475 },
      { x: 860, y: 330 },
      { x: 1660, y: 330 }
    ],
    platforms: [
      { x: 0, y: 660, width: 2520, height: 120, oneWay: false, style: 'floor' },
      { x: 200, y: 475, width: 380, height: 28, oneWay: true, style: 'conduit' },
      { x: 1940, y: 475, width: 380, height: 28, oneWay: true, style: 'conduit' },
      { x: 1020, y: 480, width: 480, height: 28, oneWay: true, style: 'conduit' },
      { x: 660, y: 335, width: 380, height: 28, oneWay: true, style: 'conduit' },
      { x: 1480, y: 335, width: 380, height: 28, oneWay: true, style: 'conduit' }
    ]
  }
];

/** Map definitions keyed by unique arena ID. */
export const MAPS_BY_ID = Object.fromEntries(MAP_POOL.map((m) => [m.id, m]));

/** Default NOC Server Room arena (backwards-compatible export for systems & tests). */
export const NOC_ARENA = MAPS_BY_ID.noc_datacenter;

/**
 * Randomly draft a map from `MAP_POOL`, avoiding immediate back-to-back repeats
 * of `lastMapId` so every new match feels fresh.
 * @param {string | null} [lastMapId=null] - Previously played arena ID.
 * @param {() => number} [rng=Math.random] - Random number generator in `[0, 1)`.
 * @returns {object} Selected arena configuration.
 */
export function pickRandomMap(lastMapId = null, rng = Math.random) {
  const candidates =
    MAP_POOL.length > 1 && lastMapId
      ? MAP_POOL.filter((m) => m.id !== lastMapId)
      : MAP_POOL;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * candidates.length);
  return candidates[idx] ?? MAP_POOL[0];
}

/**
 * Deterministically select a map from `MAP_POOL` for a Coop/PvP room code so
 * all connected peers in the same room render the identical arena geometry.
 * @param {string} roomCode - Online room code.
 * @returns {object} Selected arena configuration.
 */
export function pickMapForRoomCode(roomCode) {
  if (!roomCode) return MAP_POOL[0];
  let hash = 0;
  for (let i = 0; i < roomCode.length; i++) {
    hash = (hash * 31 + roomCode.charCodeAt(i)) >>> 0;
  }
  return MAP_POOL[hash % MAP_POOL.length];
}
