/**
 * @file AnimationSystem.js
 * @description Maps entity movement, air, attack, and hurt states to the 2x2
 * sprite sheet frames (0: idle, 1: run, 2: attack, 3: jump/hurt) and applies
 * smooth procedural squash-and-stretch + running tilt for snappy comic motion.
 */

/**
 * Selects sprite sheet frames and procedural squash/stretch per entity.
 */
export class AnimationSystem {
  /**
   * Update sprite frames and procedural spring transforms.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    const entities = world.query('sprite', 'transform', 'physics');

    for (const id of entities) {
      const sprite = world.getComponent(id, 'sprite');
      const tr = world.getComponent(id, 'transform');
      const ph = world.getComponent(id, 'physics');
      const combat = world.getComponent(id, 'combat');
      const ai = world.getComponent(id, 'ai');
      const pc = world.getComponent(id, 'playerControl');

      sprite.animTime += dt;

      // Spring squash-and-stretch smoothly back toward neutral (1, 1)
      const spring = Math.min(1, dt * 14);
      tr.scaleX += (1 - tr.scaleX) * spring;
      tr.scaleY += (1 - tr.scaleY) * spring;
      tr.rotation += (0 - tr.rotation) * spring;

      if (pc && combat) {
        // Player 4-pose mapping: 0 idle, 1 run, 2 whip slash, 3 mid-air slam
        if (combat.attackTimer > 0) {
          sprite.frame = 2;
        } else if (!ph.grounded || pc.dashTimer > 0) {
          sprite.frame = 3;
          tr.rotation = tr.facing * Math.max(-0.18, Math.min(0.18, ph.vy * 0.0002));
        } else if (Math.abs(ph.vx) > 25) {
          sprite.frame = 1;
          // Subtle comic stride bounce while running
          const stride = Math.sin(sprite.animTime * 16);
          tr.scaleY = 1 + stride * 0.045;
          tr.scaleX = 1 - stride * 0.03;
        } else {
          sprite.frame = 0;
          // Subtle heroic breathing cadence
          tr.scaleY = 1 + Math.sin(sprite.animTime * 4) * 0.02;
        }
      } else if (ai && combat) {
        if (ai.archetype === 'lp_goblin') {
          // Goblin 4-pose mapping: 0 sneaky crouch, 1 sprint carrying BGP, 2 mid-air vault, 3 dizzy hurt
          if (ai.state === 'hurt' || combat.stunTimer > 0) {
            sprite.frame = 3;
            tr.rotation = -tr.facing * 0.14;
          } else if (!ph.grounded) {
            sprite.frame = 2;
            tr.rotation = tr.facing * Math.max(-0.16, Math.min(0.16, ph.vy * 0.0002));
          } else if (Math.abs(ph.vx) > 15) {
            sprite.frame = 1;
            const stride = Math.sin(sprite.animTime * 16);
            tr.scaleY = 1 + stride * 0.05;
          } else {
            sprite.frame = 0;
          }
          continue;
        }
        if (ai.archetype === 'gi_drone') {
          // Flying G.I Drone 4-pose mapping: 0 hover scan, 1 evasive thrusters, 2 laser shot, 3 hurt sparks
          if (ai.state === 'hurt' || combat.stunTimer > 0) {
            sprite.frame = 3;
            tr.rotation = -tr.facing * 0.22;
          } else if (ai.state === 'attack') {
            sprite.frame = 2;
          } else if (Math.hypot(ph.vx, ph.vy) > 25) {
            sprite.frame = 1;
            tr.rotation = Math.max(-0.2, Math.min(0.2, ph.vx * 0.0005));
          } else {
            sprite.frame = 0;
            tr.scaleY = 1 + Math.sin(sprite.animTime * 6) * 0.04;
          }
          continue;
        }
        // Enemy 4-pose mapping: 0 idle, 1 move, 2 attack, 3 hurt/stunned (Bosses never play hurt frame)
        if (ai.state === 'transforming') {
          sprite.frame = 3;
          tr.scaleX = 1 + Math.sin(sprite.animTime * 34) * 0.06;
          tr.scaleY = 1 - Math.sin(sprite.animTime * 34) * 0.05;
        } else if (!ai.isBoss && (ai.state === 'hurt' || combat.stunTimer > 0)) {
          sprite.frame = 3;
          tr.rotation = -tr.facing * 0.14;
        } else if (ai.state === 'attack') {
          sprite.frame = 2;
        } else if (ai.state === 'telegraph') {
          // Wind-up compression cues the player to dash or jump!
          sprite.frame = 0;
          tr.scaleX = 1.12;
          tr.scaleY = 0.88;
        } else if (Math.abs(ph.vx) > 15) {
          sprite.frame = 1;
          const stride = Math.sin(sprite.animTime * 12);
          tr.scaleY = 1 + stride * 0.04;
        } else {
          sprite.frame = 0;
        }
      }
    }
  }
}
