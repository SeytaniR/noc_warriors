/**
 * @file ProjectileComponent.js
 * @description Pure ECS data factory for hero projectiles (Thiago's Fiber Laser Beam,
 * Priority Badge Boomerang, and Remote Ping Bomb).
 */

/**
 * Create a Projectile component.
 * @param {object} [opts={}] - Projectile specification.
 * @param {'fiber_beam' | 'boomerang' | 'ping_bomb' | 'os_sheet' | 'safety_cone' | 'hr_memo'} [opts.kind='fiber_beam'] - Projectile behavior.
 * @param {number} opts.ownerId - Entity ID of the hero who launched it.
 * @param {'player' | 'enemy'} [opts.team='player'] - Faction tag.
 * @param {number} [opts.damage=20] - Impact damage.
 * @param {number} [opts.radius=22] - Collision radius in world pixels.
 * @param {number} [opts.life=1.2] - Max lifetime in seconds.
 * @param {number} [opts.startX=0] - Launch origin X for boomerang return distance.
 * @param {number} [opts.maxDist=380] - Outbound distance before boomerang reverses.
 * @param {number} [opts.explosionRadius=155] - AoE radius for ping_bomb.
 * @returns {object} Plain Projectile component object.
 */
export function createProjectile({
  kind = 'fiber_beam',
  ownerId = 0,
  team = 'player',
  damage = 20,
  radius = 22,
  life = 1.2,
  startX = 0,
  maxDist = 380,
  explosionRadius = 155
} = {}) {
  return {
    kind,
    ownerId,
    team,
    damage,
    radius,
    life,
    maxLife: life,
    returning: false,
    startX,
    maxDist,
    hitIds: [],
    spinAngle: 0,
    explosionRadius,
    exploded: false
  };
}
