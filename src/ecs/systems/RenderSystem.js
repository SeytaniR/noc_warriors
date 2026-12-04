/**
 * @file RenderSystem.js
 * @description Renders the 2D HQ comic-book NOC arena, parallax server-room
 * background, inked server-rack platforms with blinking LEDs, dynamic coiled
 * telephone cables + swinging badisco weapons, 2x2 sprite entities, VFX bursts,
 * and bold outlined comic-book callouts.
 */

const CELL_SIZE = 256;

/**
 * Draws the entire visual scene from World state onto the HTML5 Canvas 2D context.
 */
export class RenderSystem {
  /**
   * @param {import('../../core/AssetLoader.js').AssetLoader} assets - Loaded images.
   * @param {import('./CameraSystem.js').CameraSystem} camera - Active camera.
   * @param {import('../../core/ViewportManager.js').ViewportManager} viewport - Viewport size/DPR.
   * @param {object} arenaConfig - Arena bounds.
   */
  constructor(assets, camera, viewport, arenaConfig) {
    this.assets = assets;
    this.camera = camera;
    this.viewport = viewport;
    this.arena = arenaConfig;
    this.elapsed = 0;
  }

  /**
   * Render one frame onto the canvas.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   */
  render(world, ctx) {
    this.elapsed += 1 / 60;
    const { width, height, dpr } = this.viewport;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#090c16';
    ctx.fillRect(0, 0, width, height);

    // Apply camera transform with dynamic zoom + screen shake
    ctx.translate(width * 0.5 + this.camera.shakeX, height * 0.5 + this.camera.shakeY);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    this._drawArenaBackground(ctx);
    this._drawPlatforms(world, ctx);
    this._drawHoldMusicAura(world, ctx);
    this._drawActors(world, ctx);
    this._drawBadiscoCables(world, ctx);
    this._drawParticles(world, ctx);

    ctx.restore();
  }

  /**
   * Draw the comic-book NOC server room artwork across the world backdrop.
   */
  _drawArenaBackground(ctx) {
    const bg = this.assets.get('noc_arena_bg');
    if (bg) {
      ctx.drawImage(bg, 0, 0, this.arena.width, this.arena.height);
    }
    // Subtle dark gradient near the floor so bright characters pop crisply
    const grad = ctx.createLinearGradient(0, this.arena.floorY - 240, 0, this.arena.height);
    grad.addColorStop(0, 'rgba(9, 12, 22, 0)');
    grad.addColorStop(1, 'rgba(9, 12, 22, 0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, this.arena.floorY - 240, this.arena.width, 300);
  }

  /**
   * Draw solid floor and stylized inked server-rack catwalks with blinking LEDs.
   */
  _drawPlatforms(world, ctx) {
    const platforms = world.query('platform');
    for (const pid of platforms) {
      const p = world.getComponent(pid, 'platform');
      ctx.save();

      if (p.style === 'floor') {
        ctx.fillStyle = '#101626';
        ctx.fillRect(p.x, p.y, p.width, p.height);
        // Comic hazard stripe top trim
        ctx.fillStyle = '#1f2942';
        ctx.fillRect(p.x, p.y, p.width, 10);
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.width, p.y);
        ctx.stroke();
      } else {
        // Server-rack catwalk beam with bold HQ ink border
        ctx.fillStyle = '#192238';
        ctx.fillRect(p.x, p.y, p.width, p.height);
        ctx.fillStyle = '#2f3d61';
        ctx.fillRect(p.x, p.y, p.width, 6);
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(p.x, p.y, p.width, p.height);

        // Blinking NOC rack status LEDs along the catwalk beam
        const leds = Math.floor(p.width / 42);
        for (let i = 1; i < leds; i++) {
          const lx = p.x + i * 42;
          const blink = Math.sin(this.elapsed * 5 + i * 1.7) > 0.2;
          ctx.fillStyle = i % 3 === 0 ? (blink ? '#ff3b30' : '#4a1414') : blink ? '#00e5ff' : '#0f3642';
          ctx.fillRect(lx, p.y + 12, 8, 5);
        }
      }

      ctx.restore();
    }
  }

  /**
   * Draw active Hold Music sonic floor pulse around Cledenir.
   */
  _drawHoldMusicAura(world, ctx) {
    for (const id of world.query('playerControl', 'combat', 'transform')) {
      const combat = world.getComponent(id, 'combat');
      if (combat.holdMusicTimer <= 0) continue;
      const tr = world.getComponent(id, 'transform');

      ctx.save();
      const pulse = 220 + Math.sin(this.elapsed * 9) * 20;
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(tr.x, tr.y - 52, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Draw all characters (Hero + Enemies) with drop shadows, fury glows,
   * enemy attack telegraphs, hit flashes, and enemy mini HP bars.
   */
  _drawActors(world, ctx) {
    const actors = world.query('sprite', 'transform', 'health');

    for (const id of actors) {
      const sprite = world.getComponent(id, 'sprite');
      const tr = world.getComponent(id, 'transform');
      const health = world.getComponent(id, 'health');
      const combat = world.getComponent(id, 'combat');
      const ai = world.getComponent(id, 'ai');
      const pc = world.getComponent(id, 'playerControl');

      const sheet = this.assets.get(sprite.sheetKey);
      if (!sheet) continue;

      // Grounded comic drop shadow
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(tr.x, tr.y + 2, sprite.drawWidth * 0.28, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Blink during invulnerability frames on player
      if (pc && health.invulnTimer > 0 && Math.floor(health.invulnTimer * 24) % 2 === 0) {
        continue;
      }

      ctx.save();
      ctx.translate(tr.x, tr.y);
      ctx.rotate(tr.rotation);
      ctx.scale(tr.facing * tr.scaleX, tr.scaleY);

      // SIP Trunk Fury fiery comic outline glow
      if (combat && combat.furyActiveTimer > 0) {
        ctx.shadowColor = '#ff3b30';
        ctx.shadowBlur = 22;
      } else if (ai && ai.state === 'telegraph') {
        // Bright red warning aura before enemy strikes
        ctx.shadowColor = '#ff3b30';
        ctx.shadowBlur = 16;
      }

      const sx = (sprite.frame % 2) * CELL_SIZE;
      const sy = Math.floor(sprite.frame / 2) * CELL_SIZE;
      const dx = -sprite.drawWidth * 0.5;
      const dy = -sprite.drawHeight;

      ctx.globalAlpha = sprite.opacity;
      ctx.drawImage(
        sheet,
        sx,
        sy,
        CELL_SIZE,
        CELL_SIZE,
        dx,
        dy,
        sprite.drawWidth,
        sprite.drawHeight
      );

      // White comic hit-flash overlay when damaged
      if (health.hitFlashTimer > 0) {
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillRect(dx, dy, sprite.drawWidth, sprite.drawHeight);
      }
      ctx.restore();

      // Enemy telegraph "!" badge and mini HP bar
      if (ai) {
        if (ai.state === 'telegraph') {
          ctx.save();
          ctx.font = '900 28px Impact, "Arial Black", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#06080f';
          ctx.fillStyle = '#ff3b30';
          ctx.strokeText('!', tr.x, tr.y - sprite.drawHeight - 10);
          ctx.fillText('!', tr.x, tr.y - sprite.drawHeight - 10);
          ctx.restore();
        }

        if (health.current < health.max) {
          const barW = 54;
          const barH = 7;
          const bx = tr.x - barW * 0.5;
          const by = tr.y - sprite.drawHeight - 4;
          ctx.fillStyle = '#06080f';
          ctx.fillRect(bx - 2, by - 2, barW + 4, barH + 4);
          ctx.fillStyle = '#e61e2a';
          ctx.fillRect(bx, by, barW * (health.current / health.max), barH);
        }
      }
    }
  }

  /**
   * Draw dynamic Bezier coiled telephone cords and yellow badiscos during swings & grapple.
   */
  _drawBadiscoCables(world, ctx) {
    for (const id of world.query('cableChain', 'transform')) {
      const chain = world.getComponent(id, 'cableChain');
      const tr = world.getComponent(id, 'transform');
      const combat = world.getComponent(id, 'combat');

      const handX = tr.x + tr.facing * 20;
      const handY = tr.y - 68;

      if (chain.swingTimer > 0) {
        const tipX = tr.x + tr.facing * chain.swingReach;
        const tipY = handY + Math.sin(this.elapsed * 32) * 18;
        this._drawCoiledCable(ctx, handX, handY, tipX, tipY, '#1b1f30', '#ffd400', combat?.furyActiveTimer > 0);
      }

      if (chain.grappleActive) {
        let tx = chain.grappleTargetX;
        let ty = chain.grappleTargetY;
        if (chain.grappleHookedEntityId !== null) {
          const et = world.getComponent(chain.grappleHookedEntityId, 'transform');
          if (et) {
            tx = et.x;
            ty = et.y - 54;
          }
        }
        this._drawCoiledCable(ctx, handX, handY, tx, ty, '#00e5ff', '#ffd400', true);
      }
    }
  }

  /**
   * Helper drawing a thick inked coiled cable + yellow badisco/clip tip.
   */
  _drawCoiledCable(ctx, x1, y1, x2, y2, cordColor, tipColor, energized) {
    ctx.save();
    const midX = (x1 + x2) * 0.5;
    const midY = (y1 + y2) * 0.5 + 16;

    // Ink outline
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#06080f';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();

    // Inner cable color
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = energized ? '#ff4d4d' : cordColor;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();

    // Badisco handset / alligator clip tip
    ctx.fillStyle = tipColor;
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x2 - 12, y2 - 8, 24, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draw VFX bursts, sparks, sonic rings, and bold comic-book text popups.
   */
  _drawParticles(world, ctx) {
    const vfxSheet = this.assets.get('vfx_sheet');
    const particles = world.query('particle', 'transform');

    for (const id of particles) {
      const p = world.getComponent(id, 'particle');
      const tr = world.getComponent(id, 'transform');
      const ratio = Math.max(0, p.life / p.maxLife);

      ctx.save();
      ctx.globalAlpha = ratio;

      if (p.kind === 'vfx' && vfxSheet) {
        if (p.additive) ctx.globalCompositeOperation = 'lighter';
        const sx = (p.vfxFrame % 2) * CELL_SIZE;
        const sy = Math.floor(p.vfxFrame / 2) * CELL_SIZE;
        const scale = 1.15 - ratio * 0.2;
        const s = p.size * scale;

        ctx.translate(tr.x, tr.y);
        ctx.scale(tr.facing, 1);
        ctx.drawImage(vfxSheet, sx, sy, CELL_SIZE, CELL_SIZE, -s * 0.5, -s * 0.5, s, s);
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, p.size * ratio, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'ring') {
        const radius = p.size * (1 - ratio * 0.72);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 6 * ratio + 1;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'text') {
        ctx.font = `900 ${p.size}px Impact, "Arial Black", sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#06080f';
        ctx.fillStyle = p.color;
        ctx.strokeText(p.text, tr.x, tr.y);
        ctx.fillText(p.text, tr.x, tr.y);
      }

      ctx.restore();
    }
  }
}
