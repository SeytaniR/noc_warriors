/**
 * @file arenaLayout.js
 * @description World dimensions, spawn points, and server-rack platforms
 * for the RL NET NOC Server Room arena.
 */

/**
 * Default NOC Server Room arena configuration in world pixels.
 */
export const NOC_ARENA = {
  width: 1680,
  height: 760,
  floorY: 660,
  gravity: 1950,
  playerSpawn: { x: 840, y: 660 },
  mentorSpawn: { x: 840, y: 660 },
  spawnPoints: [
    { x: 140, y: 660 },
    { x: 1540, y: 660 },
    { x: 360, y: 480 },
    { x: 1320, y: 480 },
    { x: 840, y: 340 }
  ],
  platforms: [
    // Main solid floor spanning the entire server room
    { x: 0, y: 660, width: 1680, height: 100, oneWay: false, style: 'floor' },
    // Left elevated server-rack catwalk
    { x: 190, y: 485, width: 340, height: 28, oneWay: true, style: 'rack' },
    // Right elevated server-rack catwalk
    { x: 1150, y: 485, width: 340, height: 28, oneWay: true, style: 'rack' },
    // Upper central core router bridge
    { x: 630, y: 345, width: 420, height: 28, oneWay: true, style: 'rack' }
  ]
};
