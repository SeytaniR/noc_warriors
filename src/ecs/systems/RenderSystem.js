/**
 * @file RenderSystem.js
 * @description Renders the 2D HQ comic-book NOC arena, server-rack platforms,
 * dynamic coiled badisco cables, Thiago's Navi-Zabbix companion & SLA Shield barrier,
 * hero projectiles, 2x2 sprite entities, VFX bursts, and comic callouts.
 */

import { HEROES } from '../../data/heroes.js';
import { PETS, DEFAULT_PET_ID } from '../../data/pets.js';
import { BOSSES, ENEMIES, EVENT_ENEMIES } from '../../data/enemies.js';
import { ArenaBackgroundRenderer } from './ArenaBackgroundRenderer.js';
import { drawMegachipsOverlay, drawMegachipsPackets } from './MegachipsOverlayRenderer.js';

const CELL_SIZE = 256;

/**
 * Draws the visual scene from World state onto the HTML5 Canvas 2D context.
 */
export class RenderSystem {
  /**
   * @param {import('../../core/AssetLoader.js').AssetLoader} assets - Loaded images.
   * @param {import('./CameraSystem.js').CameraSystem} camera - Active camera.
   * @param {import('../../core/ViewportManager.js').ViewportManager} viewport - Viewport size/DPR.
   * @param {object} arenaConfig - Arena bounds.
   * @param {import('../../i18n/I18nManager.js').I18nManager | null} [i18n=null] - Localized prompts.
   */
  constructor(assets, camera, viewport, arenaConfig, i18n = null) {
    this.assets = assets;
    this.camera = camera;
    this.viewport = viewport;
    this.arena = arenaConfig;
    this.i18n = i18n;
    this.elapsed = 0;
    /** @type {HTMLCanvasElement | null} Offscreen scratch surface for clean hit-flash silhouettes */
    this.flashCanvas = null;
    /** @type {CanvasRenderingContext2D | null} */
    this.flashCtx = null;
    /** @type {ArenaBackgroundRenderer} Dynamic parallax + themed platform renderer */
    this.bgRenderer = new ArenaBackgroundRenderer();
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

    ctx.translate(width * 0.5 + this.camera.shakeX, height * 0.5 + this.camera.shakeY);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    this._drawArenaBackground(ctx);
    this._drawPlatforms(world, ctx);
    this._drawLpBgpCore(world, ctx);
    this._drawHoldMusicAura(world, ctx);
    this._drawNpcs(world, ctx);
    this._drawActors(world, ctx);
    this._drawRemoteEnemies(world, ctx);
    this._drawRemotePlayers(world, ctx);
    this._drawPets(world, ctx);
    this._drawHeroExtras(world, ctx);
    this._drawAgentDrones(world, ctx);
    this._drawBadiscoCables(world, ctx);
    this._drawProjectiles(world, ctx);
    drawMegachipsPackets(world, ctx, this.arena, this.elapsed);
    this._drawParticles(world, ctx);

    ctx.restore();

    this._drawMultiplayerOverlay(world, ctx, width);
    this._drawLpEventOverlay(world, ctx, width);
    drawMegachipsOverlay(world, ctx, width, this.i18n);
  }

  /**
   * Draw dynamic animated parallax backdrop matching the drafted map theme.
   */
  _drawArenaBackground(ctx) {
    this.bgRenderer.drawBackground(ctx, this.arena, this.camera, this.elapsed, this.assets);
  }

  /**
   * Draw themed solid floor and one-way platforms for the active arena.
   */
  _drawPlatforms(world, ctx) {
    this.bgRenderer.drawPlatforms(world, ctx, this.arena, this.elapsed);
  }

  /**
   * Draw active Hold Music sonic pulse around Cledenir.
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
   * Draw active in-map NPCs (Mestre Fernando or Giuliano Merchant) with custom aura,
   * 2x2 idle animation frames, and floating HQ proximity interaction prompts.
   */
  _drawNpcs(world, ctx) {
    for (const id of world.query('npc', 'sprite', 'transform')) {
      const npc = world.getComponent(id, 'npc');
      const sprite = world.getComponent(id, 'sprite');
      const tr = world.getComponent(id, 'transform');
      const sheet = this.assets.get(sprite.sheetKey);
      if (!sheet) continue;

      const isGiuliano = npc.npcId === 'giuliano';

      ctx.save();
      ctx.globalAlpha = sprite.opacity;

      // Ground sigil: dark violet + toxic emerald for Giuliano, arcane gold for Fernando
      const pulse = 56 + Math.sin(this.elapsed * 4) * 5;
      ctx.fillStyle = isGiuliano
        ? 'rgba(34, 197, 94, 0.22)'
        : 'rgba(255, 212, 0, 0.20)';
      ctx.beginPath();
      ctx.ellipse(tr.x, tr.y + 2, pulse, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isGiuliano
        ? 'rgba(168, 85, 247, 0.85)'
        : 'rgba(255, 212, 0, 0.78)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -this.elapsed * 24;
      ctx.beginPath();
      ctx.ellipse(tr.x, tr.y + 2, pulse + 8, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting sparkles
      for (let i = 0; i < 3; i++) {
        const ang = this.elapsed * 2.2 + i * ((Math.PI * 2) / 3);
        const sx = tr.x + Math.cos(ang) * 48;
        const sy = tr.y - 68 + Math.sin(this.elapsed * 3.5 + i) * 20;
        ctx.fillStyle = isGiuliano
          ? (i % 2 === 0 ? '#22c55e' : '#a855f7')
          : (i % 2 === 0 ? '#ffd400' : '#00e5ff');
        ctx.beginPath();
        ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // NPC sprite frame from 2x2 sheet
      const sx = (sprite.frame % 2) * CELL_SIZE;
      const sy = Math.floor(sprite.frame / 2) * CELL_SIZE;
      const dx = -sprite.drawWidth * 0.5;
      const dy = -sprite.drawHeight;

      ctx.save();
      ctx.translate(tr.x, tr.y);
      ctx.scale(tr.facing * tr.scaleX, tr.scaleY);
      ctx.globalAlpha = sprite.opacity;
      ctx.shadowColor = isGiuliano
        ? (npc.playerInRange ? '#22c55e' : '#a855f7')
        : (npc.playerInRange ? '#00e5ff' : '#ffd400');
      ctx.shadowBlur = npc.playerInRange ? 20 : 14;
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
      ctx.restore();

      // Floating comic-book interaction speech prompt above NPC
      if (npc.state === 'idle') {
        const bob = Math.sin(this.elapsed * 4.5) * 4;
        const label = npc.playerInRange
          ? (this.i18n?.t(isGiuliano ? 'giuliano.interactPrompt' : 'mentor.interactPrompt') ??
            '[F] CONVERSAR')
          : (this.i18n?.t(isGiuliano ? 'giuliano.beaconLabel' : 'mentor.beaconLabel') ??
            '★ MESTRE');
        const promptY = tr.y - sprite.drawHeight - 26 + bob;
        const activeBg = isGiuliano ? '#22c55e' : '#ffd400';
        const idleText = isGiuliano ? '#4ade80' : '#ffd400';

        ctx.save();
        ctx.font = '900 16px Impact, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const metrics = ctx.measureText(label);
        const boxW = Math.max(106, metrics.width + 26);
        const boxH = 30;
        const bx = tr.x - boxW * 0.5;
        const by = promptY - boxH * 0.5;

        ctx.fillStyle = npc.playerInRange ? activeBg : '#141b2e';
        ctx.strokeStyle = isGiuliano && !npc.playerInRange ? '#a855f7' : '#06080f';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();

        // Speech tail pointing down toward NPC
        ctx.beginPath();
        ctx.moveTo(tr.x - 6, by + boxH - 1);
        ctx.lineTo(tr.x + 6, by + boxH - 1);
        ctx.lineTo(tr.x, by + boxH + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = npc.playerInRange ? '#06080f' : idleText;
        ctx.fillText(label, tr.x, promptY + 1);
        ctx.restore();
      }
    }
  }

  /**
   * Draw all characters (Hero + Enemies) with shadows, glows, telegraphs, and HP bars.
   */
  _drawActors(world, ctx) {
    for (const id of world.query('sprite', 'transform', 'health')) {
      const sprite = world.getComponent(id, 'sprite');
      const tr = world.getComponent(id, 'transform');
      const ph = world.getComponent(id, 'physics');
      const health = world.getComponent(id, 'health');
      const combat = world.getComponent(id, 'combat');
      const ai = world.getComponent(id, 'ai');
      const pc = world.getComponent(id, 'playerControl');

      const sheet = this.assets.get(sprite.sheetKey);
      if (!sheet) continue;

      const floorShadowY = ph?.gravityScale === 0 ? (this.arena?.floorY ?? tr.y) : tr.y;
      const altScale = ph?.gravityScale === 0 ? Math.max(0.42, 1 - (floorShadowY - tr.y) / 520) : 1;
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * altScale})`;
      ctx.beginPath();
      ctx.ellipse(
        tr.x,
        floorShadowY + 2,
        sprite.drawWidth * 0.28 * altScale,
        8 * altScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();

      if (pc && health.invulnTimer > 0 && Math.floor(health.invulnTimer * 24) % 2 === 0) {
        continue;
      }

      ctx.save();
      ctx.translate(tr.x, tr.y);
      ctx.rotate(tr.rotation);
      ctx.scale(tr.facing * tr.scaleX, tr.scaleY);

      if (combat && combat.furyActiveTimer > 0) {
        ctx.shadowColor =
          pc?.heroId === 'thiago'
            ? '#ffd400'
            : pc?.heroId === 'filipe'
              ? '#00e5ff'
              : pc?.heroId === 'bruno'
                ? '#c084fc'
                : pc?.heroId === 'paulo'
                  ? '#10b981'
                  : '#ff3b30';
        ctx.shadowBlur = 24;
      } else if (combat && combat.versatileBuffTimer > 0) {
        ctx.shadowColor = '#ffd400';
        ctx.shadowBlur = 16;
      } else if (combat && combat.petDamageBuffTimer > 0) {
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = 18;
      } else if (ai && ai.state === 'telegraph') {
        ctx.shadowColor = '#ff3b30';
        ctx.shadowBlur = ai.isBoss ? 26 : 16;
      } else if (ai && ai.isBoss) {
        if (ai.archetype === 'hr_manager') {
          ctx.shadowColor = ai.bossPhase === 2 ? '#ec4899' : '#06b6d4';
        } else if (ai.archetype === 'gi_boss') {
          ctx.shadowColor = ai.secondStageTriggered
            ? '#ff2e63'
            : ai.bossPhase === 2
              ? '#ef4444'
              : '#38bdf8';
        } else {
          ctx.shadowColor = ai.bossPhase === 2 ? '#ff3b30' : '#ffd400';
        }
        ctx.shadowBlur = ai.secondStageTriggered ? 28 : ai.bossPhase === 2 ? 24 : 16;
      } else if (ai && ai.archetype === 'gi_drone') {
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 14;
      } else if (ai && ai.archetype === 'lp_goblin') {
        ctx.shadowColor = '#0066cc';
        ctx.shadowBlur = 22;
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

      if (health.hitFlashTimer > 0) {
        const flashed = this._buildHitFlashFrame(sheet, sx, sy);
        if (flashed) {
          ctx.drawImage(flashed, dx, dy, sprite.drawWidth, sprite.drawHeight);
        }
      }
      ctx.restore();

      if (ai) {
        if (ai.state === 'telegraph') {
          ctx.save();
          ctx.font = ai.isBoss
            ? '900 30px Impact, "Arial Black", sans-serif'
            : '900 28px Impact, "Arial Black", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#06080f';
          ctx.fillStyle = ai.isBoss ? '#ffd400' : '#ff3b30';
          const warnLabel = !ai.isBoss
            ? '!'
            : ai.attackPattern === 'ladder_charge' || ai.attackPattern === 'sales_dash'
              ? '⚡!'
              : ai.attackPattern === 'ladder_slam'
                ? '⬇!'
                : ai.attackPattern === 'os_fan'
                  ? '📄!'
                  : ai.attackPattern === 'os_rain'
                    ? '💸!'
                    : ai.attackPattern === 'hr_stamp'
                      ? '🔨!'
                      : ai.attackPattern === 'hr_meeting'
                        ? '📢!'
                        : ai.attackPattern === 'hr_summon'
                          ? '👥!'
                          : ai.attackPattern === 'gi_laser_barrage'
                            ? '🎯!'
                            : ai.attackPattern === 'gi_protocol_slam'
                              ? '⚙!'
                              : ai.attackPattern === 'gi_drone_deploy'
                                ? '🛸!'
                                : ai.attackPattern === 'gi_audit_sweep'
                                  ? '📡!'
                                  : '▲!';
          const warnY = tr.y - sprite.drawHeight - (ai.isBoss ? 34 : 10);
          ctx.strokeText(warnLabel, tr.x, warnY);
          ctx.fillText(warnLabel, tr.x, warnY);
          ctx.restore();
        }

        if (combat && combat.ashMarkTimer > 0) {
          ctx.save();
          ctx.fillStyle = '#f97316';
          ctx.strokeStyle = '#06080f';
          ctx.lineWidth = 2;
          const emberX = tr.x + Math.sin(this.elapsed * 8) * 18;
          const emberY = tr.y - sprite.drawHeight * 0.72 + Math.cos(this.elapsed * 6) * 8;
          ctx.beginPath();
          ctx.arc(emberX, emberY, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        if (ai.isBoss) {
          const barW = 128;
          const barH = 11;
          const bx = tr.x - barW * 0.5;
          const by = tr.y - sprite.drawHeight - 12;
          ctx.fillStyle = '#06080f';
          ctx.fillRect(bx - 3, by - 3, barW + 6, barH + 6);
          ctx.strokeStyle = '#ffd400';
          ctx.lineWidth = 2;
          ctx.strokeRect(bx - 2, by - 2, barW + 4, barH + 4);
          ctx.fillStyle =
            ai.archetype === 'gi_boss' && ai.secondStageTriggered ? '#ff2e63' : '#dc2626';
          ctx.fillRect(bx, by, barW * Math.max(0, health.current / health.max), barH);

          // Localized Boss nameplate above HP bar
          const titleKey =
            ai.archetype === 'gi_boss' && ai.secondStageTriggered
              ? 'enemies.gi_boss_tatiane'
              : `enemies.${ai.archetype}`;
          const title = this.i18n?.t(titleKey) ?? 'BOSS';
          ctx.save();
          ctx.font = '900 13px Impact, "Arial Black", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = '#06080f';
          ctx.fillStyle = '#ffd400';
          ctx.strokeText(title.toUpperCase(), tr.x, by - 7);
          ctx.fillText(title.toUpperCase(), tr.x, by - 7);
          ctx.restore();

          // Generic Boss Battle Comic Speech Bubble (supports all bosses via tauntKeys)
          if (ai.activeTauntTimer > 0 && ai.activeTauntText) {
            this._drawBossSpeechBubble(
              ctx,
              tr.x,
              by - 34,
              ai.activeTauntText,
              Math.min(1, ai.activeTauntTimer / 0.35)
            );
          }
        } else if (ai.archetype === 'lp_goblin') {
          const barW = 92;
          const barH = 9;
          const bx = tr.x - barW * 0.5;
          const by = tr.y - sprite.drawHeight - 10;
          ctx.fillStyle = '#06080f';
          ctx.fillRect(bx - 2, by - 2, barW + 4, barH + 4);
          ctx.strokeStyle = '#00e5ff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx - 1.5, by - 1.5, barW + 3, barH + 3);
          ctx.fillStyle = '#0066cc';
          ctx.fillRect(bx, by, barW * Math.max(0, health.current / health.max), barH);

          const title = this.i18n?.t('enemies.lp_goblin') ?? 'LP GOBLIN';
          ctx.save();
          ctx.font = '900 12px Impact, "Arial Black", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = '#06080f';
          ctx.fillStyle = '#38bdf8';
          ctx.strokeText(title.toUpperCase(), tr.x, by - 6);
          ctx.fillText(title.toUpperCase(), tr.x, by - 6);
          ctx.restore();

          if (ai.activeTauntTimer > 0 && ai.activeTauntText) {
            this._drawBossSpeechBubble(
              ctx,
              tr.x,
              by - 28,
              ai.activeTauntText,
              Math.min(1, ai.activeTauntTimer / 0.35)
            );
          }
        } else if (health.current < health.max) {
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
   * Draw Thiago's floating Navi-Zabbix alert fairy companion and active SLA Shield barrier.
   */
  _drawHeroExtras(world, ctx) {
    for (const id of world.query('playerControl', 'transform', 'combat', 'health')) {
      const pc = world.getComponent(id, 'playerControl');
      const tr = world.getComponent(id, 'transform');
      const combat = world.getComponent(id, 'combat');
      const health = world.getComponent(id, 'health');
      if (health.dead) continue;

      const cfg = HEROES[pc.heroId];
      if (cfg?.hasNavi) {
        // Bobbing winged Navi-Zabbix alert orb over Thiago's back shoulder
        const nx = tr.x - tr.facing * 44;
        const ny = tr.y - 118 + Math.sin(this.elapsed * 5.2) * 8;
        ctx.save();
        // Tiny comic wings
        ctx.fillStyle = 'rgba(224, 247, 255, 0.85)';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 2;
        const flap = Math.sin(this.elapsed * 22) * 4;
        ctx.beginPath();
        ctx.ellipse(nx - 10, ny - 3 + flap, 9, 4, -0.4, 0, Math.PI * 2);
        ctx.ellipse(nx + 10, ny - 3 + flap, 9, 4, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing cyan Zabbix alert core
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#00e5ff';
        ctx.beginPath();
        ctx.arc(nx, ny, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#06080f';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', nx, ny + 3.5);
        ctx.restore();
      }

      // Active SLA Shield Barrier
      if (combat.parryTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#ffd400';
        ctx.fillStyle = 'rgba(0, 229, 255, 0.22)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(tr.x + tr.facing * 12, tr.y - 54, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Passive Auto-Failover Shield ring granted by Mestre Fernando
      const upg = world.getComponent(id, 'upgradeStats');
      if (upg && upg.shieldCharges > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = this.elapsed * 18;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y - 54, 54, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Sickly green wavy stomach-ache fumes while Cabelo snack debuff is active
      if (combat.stomachAcheTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(132, 204, 22, 0.72)';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 3; i++) {
          const px = tr.x + Math.sin(this.elapsed * 5 + i * 2.1) * 20;
          const py = tr.y - 36 - ((this.elapsed * 34 + i * 24) % 72);
          ctx.beginPath();
          ctx.arc(px, py, 4.5 + Math.sin(this.elapsed * 7 + i) * 1.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.font = '900 11px Impact, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#06080f';
        ctx.fillStyle = '#a3e635';
        const sec = Math.ceil(combat.stomachAcheTimer);
        ctx.strokeText(`🤢 ${sec}s`, tr.x, tr.y - 122);
        ctx.fillText(`🤢 ${sec}s`, tr.x, tr.y - 122);
        ctx.restore();
      }

      // Towering golden Guardião da OLT (Mil Braços do GPON) silhouette during Paulo's Ultimate B
      if (combat.guardianTimer > 0) {
        const fade = Math.min(1, combat.guardianTimer * 1.4);
        ctx.save();
        ctx.globalAlpha = 0.62 * fade;
        ctx.translate(tr.x - tr.facing * 26, tr.y - 90);
        ctx.shadowColor = '#ffd400';
        ctx.shadowBlur = 26;

        // Radiant fan of stylized golden guardian arms (Raigō Thousand-Armed motif)
        ctx.strokeStyle = '#ffd400';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        for (let i = -3; i <= 3; i++) {
          const ang = -Math.PI * 0.5 + i * 0.34 + Math.sin(this.elapsed * 14 + i) * 0.08;
          const armLen = 96 - Math.abs(i) * 8;
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(Math.cos(ang) * armLen, -10 + Math.sin(ang) * armLen);
          ctx.stroke();
        }

        // Stylized golden guardian torso & halo ring
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -32, 66, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(-28, -52, 56, 78, 14);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -68, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /**
   * Draw dynamic Bezier coiled telephone cords and yellow badiscos for Cledenir.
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
        this._drawCoiledCable(
          ctx,
          handX,
          handY,
          tipX,
          tipY,
          '#1b1f30',
          '#ffd400',
          combat?.furyActiveTimer > 0
        );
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

    ctx.lineWidth = 7;
    ctx.strokeStyle = '#06080f';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = energized ? '#ff4d4d' : cordColor;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();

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
   * Draw active hero projectiles (Fiber Laser Beam, Boomerang Badge, Ping Bomb).
   */
  _drawProjectiles(world, ctx) {
    for (const pid of world.query('projectile', 'transform')) {
      const proj = world.getComponent(pid, 'projectile');
      const tr = world.getComponent(pid, 'transform');

      ctx.save();
      ctx.translate(tr.x, tr.y);

      if (proj.kind === 'fiber_beam') {
        ctx.scale(tr.facing, 1);
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#00e5ff';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-26, -12);
        ctx.lineTo(24, 0);
        ctx.lineTo(-26, 12);
        ctx.quadraticCurveTo(-8, 0, -26, -12);
        ctx.fill();
        ctx.stroke();
      } else if (proj.kind === 'boomerang') {
        ctx.rotate(proj.spinAngle);
        ctx.fillStyle = '#00e5ff';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 3;
        // Comic RL NET priority badge / boomerang shape
        ctx.beginPath();
        ctx.roundRect(-20, -13, 40, 26, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd400';
        ctx.fillRect(-12, -5, 24, 10);
      } else if (proj.kind === 'batarang') {
        ctx.rotate(proj.spinAngle);
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-20, -4);
        ctx.lineTo(-6, -10);
        ctx.lineTo(0, -4);
        ctx.lineTo(6, -10);
        ctx.lineTo(20, -4);
        ctx.lineTo(8, 8);
        ctx.lineTo(0, 3);
        ctx.lineTo(-8, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (proj.kind === 'agent_laser') {
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#00e5ff';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (proj.kind === 'cursed_bolt') {
        // Bruno's ranged Cursed Staff arcane bolt
        const ph = world.getComponent(pid, 'physics');
        const angle = ph ? Math.atan2(ph.vy, ph.vx) : 0;
        ctx.rotate(angle);
        ctx.shadowColor = '#c084fc';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#9333ea';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.quadraticCurveTo(0, -11, -18, 0);
        ctx.quadraticCurveTo(0, 11, 18, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd400';
        ctx.beginPath();
        ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (proj.kind === 'cursed_orb') {
        // Bruno's ranged combo finisher: pulsing Cursed Orb with rune ring
        const pulse = 1 + Math.sin(this.elapsed * 22) * 0.1;
        ctx.scale(pulse, pulse);
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 20;
        ctx.strokeStyle = '#ffd400';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 11, proj.spinAngle * 0.25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#6b21a8';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(-4, -5, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (proj.kind === 'cursed_skull') {
        ctx.shadowColor = '#c084fc';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#a855f7';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -2, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#06080f';
        ctx.beginPath();
        ctx.arc(-5, -4, 3, 0, Math.PI * 2);
        ctx.arc(5, -4, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd400';
        ctx.fillRect(-6, 5, 12, 5);
      } else if (proj.kind === 'ox_t8') {
        // Animated 2x2 HQ comic-book sprite sheet for Bruno's Spectral Tier 8 Transport Ox
        const oxSheet = this.assets.get('bruno_ox_sheet');
        ctx.scale(tr.facing, 1);
        if (oxSheet) {
          const frame = Math.floor(this.elapsed * 14) % 4;
          const halfW = oxSheet.width * 0.5;
          const halfH = oxSheet.height * 0.5;
          const sx = (frame % 2) * halfW;
          const sy = Math.floor(frame / 2) * halfH;
          // Ground shadow under charging Ox
          ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
          ctx.beginPath();
          ctx.ellipse(0, 62, 86, 16, 0, 0, Math.PI * 2);
          ctx.fill();
          // Speed lines / energy wake behind hooves
          ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
          ctx.lineWidth = 3;
          for (let i = 0; i < 3; i++) {
            const ly = -24 + i * 28;
            ctx.beginPath();
            ctx.moveTo(-125 - (i % 2) * 18, ly);
            ctx.lineTo(-76, ly);
            ctx.stroke();
          }
          ctx.shadowColor = '#00e5ff';
          ctx.shadowBlur = 16;
          ctx.drawImage(oxSheet, sx, sy, halfW, halfH, -120, -108, 240, 200);
        } else {
          ctx.shadowColor = '#c084fc';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#3b0764';
          ctx.strokeStyle = '#ffd400';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(-58, -34, 108, 62, 16);
          ctx.fill();
          ctx.stroke();
        }
      } else if (proj.kind === 'wind_blade') {
        // Paulo's glowing cyan Futon Wind-Style GPON crescent blade
        ctx.scale(tr.facing, 1);
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#67e8f9';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, -28);
        ctx.quadraticCurveTo(28, 0, -10, 28);
        ctx.quadraticCurveTo(4, 0, -10, -28);
        ctx.fill();
        ctx.stroke();
      } else if (proj.kind === 'ash_cloud') {
        // Paulo's Katon: Fumaça na OLT (combustible grey smoke cloud + flickering ignition embers)
        const danger = proj.life < 0.35;
        ctx.fillStyle = danger ? 'rgba(124, 45, 18, 0.65)' : 'rgba(71, 85, 105, 0.68)';
        ctx.strokeStyle = danger ? '#f97316' : '#0f172a';
        ctx.lineWidth = 3;
        const puffs = [
          [-38, 6, 42],
          [0, -12, 50],
          [38, 6, 42],
          [0, 14, 38]
        ];
        for (const [px, py, r] of puffs) {
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = danger ? '#ffd400' : '#f97316';
        for (let i = 0; i < 4; i++) {
          const ex = Math.cos(this.elapsed * 9 + i * 1.7) * 44;
          const ey = Math.sin(this.elapsed * 7 + i * 2.1) * 24;
          ctx.beginPath();
          ctx.arc(ex, ey, danger ? 5 : 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (proj.kind === 'ping_bomb') {
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 12;
        ctx.fillStyle = Math.floor(this.elapsed * 16) % 2 === 0 ? '#00e5ff' : '#1d4ed8';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd400';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (proj.kind === 'os_sheet') {
        // Spinning Work Order (O.S) paper sheet hurled by Vendedor de Internet
        ctx.rotate(proj.spinAngle * 0.65);
        ctx.fillStyle = '#fef9c3';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 2.6;
        ctx.fillRect(-13, -16, 26, 32);
        ctx.strokeRect(-13, -16, 26, 32);

        // Orange header stripe + stylized form ink lines
        ctx.fillStyle = '#f97316';
        ctx.fillRect(-9, -12, 18, 5);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.6;
        for (let line = -3; line <= 9; line += 4) {
          ctx.beginPath();
          ctx.moveTo(-8, line);
          ctx.lineTo(8, line);
          ctx.stroke();
        }
      } else if (proj.kind === 'safety_cone') {
        // Spinning orange traffic cone with reflective white stripes hurled by Field Supervisor
        ctx.rotate(proj.spinAngle * 0.75);
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = '#06080f';

        // Rubber cone base
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-15, 9, 30, 6);
        ctx.strokeRect(-15, 9, 30, 6);

        // Main orange cone body
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(-11, 9);
        ctx.lineTo(-4, -15);
        ctx.lineTo(4, -15);
        ctx.lineTo(11, 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // White reflective collar bands
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-8.5, 2);
        ctx.lineTo(-6.5, -5);
        ctx.lineTo(6.5, -5);
        ctx.lineTo(8.5, 2);
        ctx.closePath();
        ctx.fill();
      } else if (proj.kind === 'gi_laser') {
        // High-speed crimson/white audit laser fired by G.I Drone & Unidade G.I-9000
        const ph = world.getComponent(pid, 'physics');
        const angle = ph ? Math.atan2(ph.vy, ph.vx) : 0;
        ctx.rotate(angle);
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-18, -5, 36, 10, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-13, -2, 26, 4);
      } else if (proj.kind === 'gi_audit_orb') {
        // Parabolic glowing red/cyan G.I audit protocol sphere
        ctx.rotate(proj.spinAngle * 0.5);
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (proj.kind === 'hr_memo') {
        // Spinning HR feedback/warning memo card hurled by João Lopes
        ctx.rotate(proj.spinAngle * 0.65);
        ctx.fillStyle = '#fce7f3';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 2.8;
        ctx.fillRect(-14, -17, 28, 34);
        ctx.strokeRect(-14, -17, 28, 34);

        // Turquoise header + magenta HR warning seal
        ctx.fillStyle = '#06b6d4';
        ctx.fillRect(-10, -13, 20, 5);
        ctx.fillStyle = '#ec4899';
        ctx.beginPath();
        ctx.arc(0, 5, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  /**
   * Render a crisp multi-line comic-book speech bubble above a Boss during battle.
   */
  _drawBossSpeechBubble(ctx, anchorX, anchorY, text, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = '800 14px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxLineWidth = 300;
    const words = String(text).split(/\s+/);
    const lines = [];
    let currentLine = '';
    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxLineWidth || !currentLine) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) lines.push(currentLine);

    const lineHeight = 18;
    const maxMeasured = Math.max(...lines.map((l) => ctx.measureText(l).width), 86);
    const padX = 16;
    const padY = 9;
    const boxW = Math.max(122, maxMeasured + padX * 2);
    const boxH = lines.length * lineHeight + padY * 2;
    const arenaW = this.arena?.width ?? 1680;
    const centerX = Math.max(boxW * 0.5 + 12, Math.min(arenaW - boxW * 0.5 - 12, anchorX));
    const tailX = Math.max(centerX - boxW * 0.35, Math.min(centerX + boxW * 0.35, anchorX));
    const bx = centerX - boxW * 0.5;
    const by = anchorY - boxH - 12;

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    // Comic speech tail pointing toward the boss
    ctx.beginPath();
    ctx.moveTo(tailX - 7, by + boxH - 1);
    ctx.lineTo(tailX + 7, by + boxH - 1);
    ctx.lineTo(tailX, by + boxH + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Erase internal seam stroke inside tail
    ctx.fillRect(tailX - 5, by + boxH - 3, 10, 4);

    ctx.fillStyle = '#06080f';
    for (let i = 0; i < lines.length; i++) {
      const ly = by + padY + lineHeight * (i + 0.5);
      ctx.fillText(lines[i], centerX, ly);
    }
    ctx.restore();
  }

  /**
   * Build a clean white-tinted silhouette of the current 256x256 sprite frame on
   * an isolated offscreen canvas so hit-flashes never tint the arena background.
   */
  _buildHitFlashFrame(sheet, sx, sy) {
    if (typeof document === 'undefined') return null;
    if (!this.flashCanvas) {
      this.flashCanvas = document.createElement('canvas');
      this.flashCanvas.width = CELL_SIZE;
      this.flashCanvas.height = CELL_SIZE;
      this.flashCtx = this.flashCanvas.getContext('2d');
    }
    const fctx = this.flashCtx;
    if (!fctx) return null;

    fctx.globalCompositeOperation = 'source-over';
    fctx.clearRect(0, 0, CELL_SIZE, CELL_SIZE);
    fctx.drawImage(sheet, sx, sy, CELL_SIZE, CELL_SIZE, 0, 0, CELL_SIZE, CELL_SIZE);
    fctx.globalCompositeOperation = 'source-atop';
    fctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    fctx.fillRect(0, 0, CELL_SIZE, CELL_SIZE);
    return this.flashCanvas;
  }

  /**
   * Draw Filipe's orbiting autonomous AI Subagent bat-drones.
   */
  _drawAgentDrones(world, ctx) {
    for (const did of world.query('agentDrone', 'transform')) {
      const tr = world.getComponent(did, 'transform');
      ctx.save();
      ctx.translate(tr.x, tr.y);
      ctx.scale(tr.facing, 1);

      // Cyber bat wings
      const flap = Math.sin(this.elapsed * 20) * 5;
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#06080f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, -10 + flap);
      ctx.lineTo(-14, 6);
      ctx.lineTo(22, -10 + flap);
      ctx.lineTo(14, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing cyan AI corevisor
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#00e5ff';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Draw active NOC Intern Pet companions (Gilbert & João) with bouncy sprint
   * animation, energy-drink delivery glow, and incoming energy bolt indicator.
   */
  _drawPets(world, ctx) {
    for (const id of world.query('pet', 'sprite', 'transform')) {
      const pet = world.getComponent(id, 'pet');
      const sprite = world.getComponent(id, 'sprite');
      const tr = world.getComponent(id, 'transform');
      if (sprite.opacity <= 0.01) continue;

      const sheet = this.assets.get(sprite.sheetKey);
      if (!sheet) continue;
      const cfg = PETS[pet.petId] ?? PETS[DEFAULT_PET_ID];

      // Ground shadow ellipse
      ctx.save();
      ctx.globalAlpha = sprite.opacity * 0.42;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.ellipse(tr.x, tr.y + 2, sprite.drawWidth * 0.3, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      let hopY = 0;
      if (
        pet.state === 'leaving' ||
        pet.state === 'returning' ||
        (pet.state === 'following' && sprite.frame === 1)
      ) {
        hopY = -Math.abs(Math.sin(pet.animTimer * 15)) * 7;
      } else if (pet.state === 'delivering') {
        hopY = -Math.abs(Math.sin(this.elapsed * 12)) * 10;
      }

      let lungeX = 0;
      let swingTilt = 0;
      if (pet.attackAnimTimer > 0) {
        const phase = Math.sin(
          (pet.attackAnimTimer / Math.max(0.01, cfg.attackAnimDuration)) * Math.PI
        );
        lungeX = phase * 14 * tr.facing;
        swingTilt = phase * 0.18 * tr.facing;
      }

      const sx = (sprite.frame % 2) * CELL_SIZE;
      const sy = Math.floor(sprite.frame / 2) * CELL_SIZE;
      const dx = -sprite.drawWidth * 0.5;
      const dy = -sprite.drawHeight;

      ctx.save();
      ctx.translate(tr.x + lungeX, tr.y + hopY);
      ctx.rotate(swingTilt);
      ctx.scale(tr.facing * tr.scaleX, tr.scaleY);
      ctx.globalAlpha = sprite.opacity;
      if (pet.state === 'returning' || pet.state === 'delivering') {
        ctx.shadowColor = cfg.accentColor;
        ctx.shadowBlur = 16;
      }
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
      ctx.restore();

      // Pulsing energy-bolt indicator above pet when returning with an energy drink
      if (pet.state === 'returning') {
        const pulseY = tr.y + hopY - sprite.drawHeight - 14 + Math.sin(this.elapsed * 9) * 3;
        ctx.save();
        ctx.fillStyle = '#4ade80';
        ctx.strokeStyle = '#06080f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tr.x + 2, pulseY - 12);
        ctx.lineTo(tr.x - 8, pulseY + 2);
        ctx.lineTo(tr.x - 1, pulseY + 2);
        ctx.lineTo(tr.x - 4, pulseY + 13);
        ctx.lineTo(tr.x + 8, pulseY - 2);
        ctx.lineTo(tr.x + 1, pulseY - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /**
   * Draw VFX bursts, sparks, sonic rings, and bold comic-book text popups.
   */
  _drawParticles(world, ctx) {
    const vfxSheet = this.assets.get('vfx_sheet');
    for (const id of world.query('particle', 'transform')) {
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
      } else if (p.kind === 'debris') {
        const sheet = this.assets.get(p.sheetKey);
        if (sheet) {
          ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.3));
          ctx.translate(tr.x, tr.y);
          ctx.rotate(p.angle || 0);
          ctx.shadowColor = '#ef4444';
          ctx.shadowBlur = 12;
          ctx.drawImage(
            sheet,
            p.srcX,
            p.srcY,
            p.srcW,
            p.srcH,
            -p.size * 0.5,
            -p.size * 0.5,
            p.size,
            p.size
          );
        }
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

  /**
   * Render synced enemy & boss snapshots received by Coop Guest clients.
   */
  _drawRemoteEnemies(world, ctx) {
    const mp = world.resources?.multiplayer ?? world.meta?.multiplayer;
    if (!mp || mp.mode !== 'coop_guest' || !mp.remoteEnemies?.length) return;

    for (const enemy of mp.remoteEnemies) {
      const cfg = enemy.isBoss
        ? BOSSES[enemy.archetype]
        : (ENEMIES[enemy.archetype] ?? EVENT_ENEMIES[enemy.archetype]);
      if (!cfg) continue;
      const sheetKey =
        enemy.sheetKey ||
        (enemy.isBoss && enemy.archetype === 'gi_boss' && enemy.secondStageTriggered
          ? 'gi_boss_tatiane_sheet'
          : cfg.sheetKey);
      const sheet = this.assets.get(sheetKey);
      if (!sheet) continue;

      const drawW = cfg.sprite.drawWidth;
      const drawH = cfg.sprite.drawHeight;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.beginPath();
      ctx.ellipse(enemy.x, enemy.y + 2, drawW * 0.28, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const sx = (enemy.frame % 2) * CELL_SIZE;
      const sy = Math.floor(enemy.frame / 2) * CELL_SIZE;

      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.scale(enemy.facing || -1, 1);
      if (enemy.state === 'telegraph') {
        ctx.shadowColor = '#ff3b30';
        ctx.shadowBlur = enemy.isBoss ? 24 : 14;
      } else if (enemy.isBoss) {
        ctx.shadowColor = '#ffd400';
        ctx.shadowBlur = 16;
      }
      ctx.drawImage(sheet, sx, sy, CELL_SIZE, CELL_SIZE, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();

      if (enemy.isBoss) {
        const barW = 128;
        const barH = 11;
        const bx = enemy.x - barW * 0.5;
        const by = enemy.y - drawH - 12;
        ctx.fillStyle = '#06080f';
        ctx.fillRect(bx - 3, by - 3, barW + 6, barH + 6);
        ctx.strokeStyle = '#ffd400';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx - 2, by - 2, barW + 4, barH + 4);
        ctx.fillStyle =
          enemy.archetype === 'gi_boss' && enemy.secondStageTriggered ? '#ff2e63' : '#dc2626';
        ctx.fillRect(bx, by, barW * Math.max(0, enemy.hp / Math.max(1, enemy.maxHp)), barH);

        const titleKey =
          enemy.archetype === 'gi_boss' && enemy.secondStageTriggered
            ? 'enemies.gi_boss_tatiane'
            : `enemies.${enemy.archetype}`;
        const title = this.i18n?.t(titleKey) ?? 'BOSS';
        ctx.save();
        ctx.font = '900 13px Impact, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#06080f';
        ctx.fillStyle = '#ffd400';
        ctx.strokeText(title.toUpperCase(), enemy.x, by - 7);
        ctx.fillText(title.toUpperCase(), enemy.x, by - 7);
        ctx.restore();

        if (enemy.activeTauntText) {
          this._drawBossSpeechBubble(ctx, enemy.x, by - 34, enemy.activeTauntText, 1);
        }
      } else if (enemy.hp < enemy.maxHp) {
        const barW = 54;
        const barH = 7;
        const bx = enemy.x - barW * 0.5;
        const by = enemy.y - drawH - 4;
        ctx.fillStyle = '#06080f';
        ctx.fillRect(bx - 2, by - 2, barW + 4, barH + 4);
        ctx.fillStyle = '#e61e2a';
        ctx.fillRect(bx, by, barW * Math.max(0, enemy.hp / Math.max(1, enemy.maxHp)), barH);
      }
    }
  }

  /**
   * Render remote Coop teammates or PvP opponent with sprite, HP bar, and Nick nameplate.
   */
  _drawRemotePlayers(world, ctx) {
    const mp = world.resources?.multiplayer ?? world.meta?.multiplayer;
    if (!mp || !mp.remotePlayers?.length) return;

    const isPvp = mp.mode === 'pvp';

    for (const peer of mp.remotePlayers) {
      const cfg = HEROES[peer.heroId] ?? HEROES.cledenir;
      const sheetKey =
        enemy.sheetKey ||
        (enemy.isBoss && enemy.archetype === 'gi_boss' && enemy.secondStageTriggered
          ? 'gi_boss_tatiane_sheet'
          : cfg.sheetKey);
      const sheet = this.assets.get(sheetKey);
      if (!sheet) continue;

      const drawW = cfg.sprite.drawWidth;
      const drawH = cfg.sprite.drawHeight;

      ctx.save();
      ctx.globalAlpha = peer.dead ? 0.38 : 1;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(peer.x, peer.y + 2, drawW * 0.28, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      const sx = (peer.frame % 2) * CELL_SIZE;
      const sy = Math.floor(peer.frame / 2) * CELL_SIZE;

      ctx.translate(peer.x, peer.y);
      ctx.scale(peer.facing || 1, 1);
      ctx.shadowColor = isPvp ? '#ff3b30' : '#00e5ff';
      ctx.shadowBlur = peer.furyActive ? 22 : 12;
      ctx.drawImage(sheet, sx, sy, CELL_SIZE, CELL_SIZE, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();

      // HP bar & Nick Nameplate above remote hero
      const barW = 68;
      const barH = 7;
      const bx = peer.x - barW * 0.5;
      const by = peer.y - drawH - 12;
      ctx.save();
      ctx.fillStyle = '#06080f';
      ctx.fillRect(bx - 2, by - 2, barW + 4, barH + 4);
      ctx.fillStyle = isPvp ? '#ef4444' : '#22c55e';
      ctx.fillRect(bx, by, barW * Math.max(0, peer.hp / Math.max(1, peer.maxHp)), barH);

      ctx.font = '900 13px Impact, "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#06080f';
      ctx.fillStyle = isPvp ? '#ff6b6b' : '#00e5ff';
      const label = peer.nick || 'PLAYER';
      ctx.strokeText(label, peer.x, by - 7);
      ctx.fillText(label, peer.x, by - 7);
      ctx.restore();
    }
  }

  /**
   * Draw compact Best-of-3 PvP round banner on top center of screen.
   */
  _drawMultiplayerOverlay(world, ctx, viewWidth) {
    const mp = world.resources?.multiplayer ?? world.meta?.multiplayer;
    if (!mp || mp.mode !== 'pvp' || !mp.players || mp.players.length < 2) return;

    const p1 = mp.players[0];
    const p2 = mp.players[1];

    ctx.save();
    const boxW = Math.min(viewWidth - 24, 340);
    const boxH = 42;
    const bx = viewWidth * 0.5 - boxW * 0.5;
    const by = 10;

    ctx.fillStyle = 'rgba(9, 12, 22, 0.88)';
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ffd400';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    const cy = by + boxH * 0.5;

    ctx.font = '800 13px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#00e5ff';
    ctx.fillText(`${p1.nick} (${p1.roundsWon || 0})`, viewWidth * 0.5 - 26, cy);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd400';
    ctx.font = '900 13px Impact, "Arial Black", sans-serif';
    ctx.fillText(`R${mp.round || 1}`, viewWidth * 0.5, cy);

    ctx.font = '800 13px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff6b6b';
    ctx.fillText(`(${p2.roundsWon || 0}) ${p2.nick}`, viewWidth * 0.5 + 26, cy);

    ctx.restore();
  }

  /**
   * Draw the RL NET BGP Core Router pedestal at the center of the arena before LP Goblin steals it.
   */
  _drawLpBgpCore(world, ctx) {
    const ev = world.resources?.lpEvent;
    if (!ev || !ev.active || ev.bgpStolen) return;

    const { bgpX, bgpY } = ev;
    const bob = Math.sin(this.elapsed * 5) * 4;
    const pulse = 52 + Math.sin(this.elapsed * 6) * 8;

    ctx.save();
    // Pulsing cyan/gold ground beacon
    ctx.fillStyle = 'rgba(0, 229, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(bgpX, bgpY + 2, pulse, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd400';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -this.elapsed * 26;
    ctx.beginPath();
    ctx.ellipse(bgpX, bgpY + 2, pulse + 8, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Core Router chassis
    ctx.translate(bgpX, bgpY - 34 + bob);
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-34, -22, 68, 44, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ffd400';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-30, -18, 60, 36);

    // Blinking BGP fiber link LEDs & antennas
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-24, -36, 5, 16);
    ctx.fillRect(19, -36, 5, 16);
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.arc(-21.5, -38, 4, 0, Math.PI * 2);
    ctx.arc(21.5, -38, 4, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 4; i++) {
      const lit = Math.sin(this.elapsed * 12 + i * 1.4) > 0;
      ctx.fillStyle = lit ? '#22c55e' : '#00e5ff';
      ctx.fillRect(-20 + i * 12, -6, 8, 6);
    }

    ctx.font = '900 13px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#06080f';
    ctx.fillStyle = '#ffd400';
    const label = this.i18n?.t('lpEvent.bgpPedestalLabel') ?? 'BGP RL NET';
    ctx.strokeText(label, 0, -48);
    ctx.fillText(label, 0, -48);
    ctx.restore();
  }

  /**
   * Draw top-center screen-space LP Internet BGP Heist alert banner and 30-second countdown.
   */
  _drawLpEventOverlay(world, ctx, viewWidth) {
    const ev = world.resources?.lpEvent;
    if (!ev || !ev.active) return;

    const urgent = ev.bgpStolen && ev.timeLeft <= 10;
    const boxW = Math.min(viewWidth - 24, 430);
    const boxH = 54;
    const bx = viewWidth * 0.5 - boxW * 0.5;
    const by = 56;

    ctx.save();
    ctx.fillStyle = urgent ? 'rgba(69, 10, 10, 0.92)' : 'rgba(9, 17, 38, 0.92)';
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = urgent ? '#ff3b30' : '#0066cc';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Royal-blue LP corporate badge pill on left
    ctx.fillStyle = '#0066cc';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx + 10, by + 11, 44, 32, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 17px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LP', bx + 32, by + 27);

    // Headline text + goblin HP progress
    const titleKey = ev.bgpStolen ? 'lpEvent.bannerChasing' : 'lpEvent.bannerApproaching';
    const titleText = this.i18n?.t(titleKey) ?? 'DUENDE DA LP ROUBOU O BGP!';
    ctx.textAlign = 'left';
    ctx.font = '900 13px Impact, "Arial Black", sans-serif';
    ctx.fillStyle = urgent ? '#fca5a5' : '#ffd400';
    ctx.fillText(titleText, bx + 64, by + 20);

    // Goblin HP bar inside banner
    const hpW = boxW - 154;
    const hpH = 8;
    const hpX = bx + 64;
    const hpY = by + 33;
    ctx.fillStyle = '#06080f';
    ctx.fillRect(hpX, hpY, hpW, hpH);
    ctx.fillStyle = '#38bdf8';
    const hpRatio = Math.max(0, Math.min(1, ev.goblinHp / Math.max(1, ev.goblinMaxHp)));
    ctx.fillRect(hpX + 1, hpY + 1, (hpW - 2) * hpRatio, hpH - 2);

    // Countdown timer pill on right
    const timerSec = Math.max(0, ev.timeLeft).toFixed(1);
    ctx.textAlign = 'right';
    ctx.font = '900 20px Impact, "Arial Black", sans-serif';
    ctx.fillStyle = urgent ? '#ff3b30' : '#00e5ff';
    ctx.fillText(`${timerSec}s`, bx + boxW - 12, by + 28);

    ctx.restore();
  }
}
