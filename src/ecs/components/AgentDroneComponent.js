/**
 * @file AgentDroneComponent.js
 * @description Pure ECS data factory for Filipe Cruz's autonomous AI Subagent
 * drones that orbit the hero and automatically fire lasers at nearby enemies.
 */

/**
 * Create an AgentDrone component.
 * @param {object} [opts={}] - Autonomous drone configuration.
 * @param {number} [opts.ownerId=0] - Entity ID of the hero who spawned this drone.
 * @param {number} [opts.orbitIndex=0] - Angular slot index when multiple swarm drones exist.
 * @param {number} [opts.life=8.5] - Remaining active lifetime in seconds.
 * @param {number} [opts.fireInterval=0.65] - Seconds between auto-targeted laser shots.
 * @param {number} [opts.damage=16] - Damage per laser bolt.
 * @param {number} [opts.range=440] - Auto-targeting acquisition radius in pixels.
 * @returns {object} Plain AgentDrone component object.
 */
export function createAgentDrone({
  ownerId = 0,
  orbitIndex = 0,
  life = 8.5,
  fireInterval = 0.65,
  damage = 16,
  range = 440
} = {}) {
  return {
    ownerId,
    orbitIndex,
    life,
    maxLife: life,
    fireTimer: 0.15,
    fireInterval,
    damage,
    range,
    bobPhase: orbitIndex * 2.1
  };
}
