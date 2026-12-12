/**
 * @file ArenaBackgroundRenderer.js
 * @description Renders dynamic animated 2D HQ comic-book parallax environments
 * and themed platforms across all 4 arenas (`datacenter`, `rooftop`, `street`,
 * `substation`) so no stage feels static.
 */

/**
 * Renders animated multi-layer backgrounds and styled arena platforms.
 */
export class ArenaBackgroundRenderer {
  /**
   * Draw full-arena animated parallax backdrop for the active map theme.
   * @param {CanvasRenderingContext2D} ctx - Active transformed world Canvas context.
   * @param {object} arena - Active arena config (`id`, `theme`, `width`, `height`, `floorY`).
   * @param {{ x?: number }} camera - Active camera focus X for parallax scroll.
   * @param {number} elapsed - Running animation clock in seconds.
   * @param {import('../../core/AssetLoader.js').AssetLoader | null} [assets=null] - Optional image assets.
   */
  drawBackground(ctx, arena, camera, elapsed, assets = null) {
    const camX = camera?.x ?? arena.width * 0.5;
    const theme = arena?.theme || 'datacenter';

    if (theme === 'rooftop') {
      this._drawRooftop(ctx, arena, camX, elapsed);
    } else if (theme === 'street') {
      this._drawStreet(ctx, arena, camX, elapsed);
    } else if (theme === 'substation') {
      this._drawSubstation(ctx, arena, camX, elapsed);
    } else {
      this._drawDatacenter(ctx, arena, camX, elapsed, assets);
    }

    // Grounded vignette near floor
    const grad = ctx.createLinearGradient(0, arena.floorY - 240, 0, arena.height);
    grad.addColorStop(0, 'rgba(6, 8, 15, 0)');
    grad.addColorStop(1, 'rgba(6, 8, 15, 0.52)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, arena.floorY - 240, arena.width, 300);
  }

  /**
   * Draw main floor and one-way platforms styled for each map's theme.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {CanvasRenderingContext2D} ctx - World Canvas 2D context.
   * @param {object} arena - Active arena config.
   * @param {number} elapsed - Running animation clock in seconds.
   */
  drawPlatforms(world, ctx, arena, elapsed) {
    const theme = arena?.theme || 'datacenter';

    for (const pid of world.query('platform')) {
      const p = world.getComponent(pid, 'platform');
      ctx.save();

      if (!p.oneWay) {
        this._drawThemedFloor(ctx, p, theme, elapsed);
      } else if (p.style === 'steel') {
        this._drawSteelPlatform(ctx, p, elapsed);
      } else if (p.style === 'scaffold') {
        this._drawScaffoldPlatform(ctx, p, elapsed);
      } else if (p.style === 'conduit') {
        this._drawConduitPlatform(ctx, p, elapsed);
      } else {
        this._drawRackPlatform(ctx, p, elapsed);
      }

      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------
     Map 1: NOC Datacenter — Animated Wall Graphs, Flowing Data Packets & Cooling Fans
     ------------------------------------------------------------------ */
  _drawDatacenter(ctx, arena, camX, elapsed, assets) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, arena.floorY);
    bgGrad.addColorStop(0, '#070b17');
    bgGrad.addColorStop(1, '#101a32');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, arena.width, arena.height);

    // Subtle extended original NOC artwork watermark across dual wings
    const baseImg = assets?.get('noc_arena_bg');
    if (baseImg) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(baseImg, 0, 0, arena.width * 0.5, arena.height);
      ctx.translate(arena.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(baseImg, 0, 0, arena.width * 0.5, arena.height);
      ctx.restore();
    }

    // Far parallax wall panels & live Grafana monitors
    const farShift = camX * 0.18;
    for (let x = -200; x < arena.width + 400; x += 520) {
      const mx = x - (farShift % 520);
      // Monitor bezel
      ctx.fillStyle = '#090f20';
      ctx.strokeStyle = '#06080f';
      ctx.lineWidth = 4;
      ctx.fillRect(mx, 110, 340, 170);
      ctx.strokeRect(mx, 110, 340, 170);

      // Subtle screen grid
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.12)';
      ctx.lineWidth = 1;
      for (let gx = mx + 34; gx < mx + 340; gx += 34) {
        ctx.beginPath();
        ctx.moveTo(gx, 118);
        ctx.lineTo(gx, 272);
        ctx.stroke();
      }

      // Live scrolling waveform line (traffic throughput)
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const px = mx + 12 + i * 15.8;
        const wave = Math.sin(elapsed * 3.4 + i * 0.65 + x * 0.01) * 26;
        const py = 185 + wave + Math.cos(elapsed * 2.1 + i * 1.1) * 10;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Secondary amber BGP packet-loss wave
      ctx.strokeStyle = '#ffd400';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const px = mx + 12 + i * 15.8;
        const py = 232 + Math.sin(elapsed * 4.5 + i * 0.9) * 14;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Mid-ground server rack towers with spinning cooling fans & blinking LED matrices
    const midShift = camX * 0.42;
    for (let x = -120; x < arena.width + 300; x += 260) {
      const rx = x - (midShift % 260);
      ctx.fillStyle = '#0e162b';
      ctx.strokeStyle = '#06080f';
      ctx.lineWidth = 4;
      ctx.fillRect(rx, 240, 118, arena.floorY - 240);
      ctx.strokeRect(rx, 240, 118, arena.floorY - 240);

      // Blinking LED rows
      for (let row = 0; row < 10; row++) {
        const ly = 264 + row * 28;
        for (let col = 0; col < 5; col++) {
          const lit = Math.sin(elapsed * 6 + row * 1.7 + col * 2.3 + x) > -0.15;
          ctx.fillStyle = !lit
            ? '#13203d'
            : (row + col) % 7 === 0
              ? '#ff3b30'
              : (row + col) % 3 === 0
                ? '#ffd400'
                : '#22c55e';
          ctx.fillRect(rx + 16 + col * 18, ly, 10, 6);
        }
      }

      // Rotating exhaust fan near bottom of rack
      const fx = rx + 59;
      const fy = arena.floorY - 58;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.fillStyle = '#06080f';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(elapsed * 6);
      ctx.fillStyle = '#334155';
      for (let b = 0; b < 4; b++) {
        ctx.rotate(Math.PI * 0.5);
        ctx.fillRect(-3, -18, 6, 16);
      }
      ctx.restore();
    }

    // Overhead cable trays with animated light packets zooming across
    for (const [cy, color, spd] of [
      [58, '#00e5ff', 360],
      [78, '#f97316', -290],
      [96, '#22c55e', 440]
    ]) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(arena.width, cy);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.globalAlpha = 1;

      for (let p = 0; p < 6; p++) {
        const px =
          (((elapsed * spd + p * (arena.width / 6)) % arena.width) + arena.width) %
          arena.width;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /* ------------------------------------------------------------------
     Map 2: Telecom Rooftop — Clouds, Twinkling Skyline, Pulsing RF Towers & Rain
     ------------------------------------------------------------------ */
  _drawRooftop(ctx, arena, camX, elapsed) {
    // Deep night storm sky gradient + subtle periodic distant lightning flash
    const flash = Math.pow(Math.max(0, Math.sin(elapsed * 0.85) * Math.sin(elapsed * 5.7)), 14);
    const skyGrad = ctx.createLinearGradient(0, 0, 0, arena.floorY);
    skyGrad.addColorStop(0, flash > 0.2 ? '#1e2948' : '#050816');
    skyGrad.addColorStop(1, '#13203d');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, arena.width, arena.height);

    // Moon fixed in far sky parallax
    const moonX = arena.width * 0.72 - camX * 0.08;
    ctx.save();
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(moonX, 112, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Slowly drifting comic storm clouds
    for (let i = 0; i < 8; i++) {
      const cx =
        (((i * 380 - elapsed * 24 - camX * 0.14) % (arena.width + 320)) +
          arena.width +
          320) %
          (arena.width + 320) -
        160;
      const cy = 95 + (i % 3) * 42;
      ctx.fillStyle = 'rgba(30, 41, 70, 0.65)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 110, 28, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 45, cy + 8, 65, 22, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 50, cy + 10, 70, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Far parallax city skyline with twinkling windows
    const skyShift = camX * 0.22;
    for (let x = -100; x < arena.width + 300; x += 140) {
      const bx = x - (skyShift % 140);
      const bh = 160 + ((Math.abs(Math.floor(x * 13)) % 5) * 44);
      const by = arena.floorY - 60 - bh;
      ctx.fillStyle = '#090f22';
      ctx.strokeStyle = '#06080f';
      ctx.lineWidth = 3;
      ctx.fillRect(bx, by, 112, bh + 60);
      ctx.strokeRect(bx, by, 112, bh + 60);

      for (let wy = by + 18; wy < arena.floorY - 85; wy += 24) {
        for (let wx = bx + 14; wx < bx + 98; wx += 22) {
          const lit = Math.sin(elapsed * 1.4 + wx * 0.2 + wy * 0.1) > 0.25;
          if (!lit) continue;
          ctx.fillStyle = (wx + wy) % 3 === 0 ? '#38bdf8' : '#fde047';
          ctx.globalAlpha = 0.55;
          ctx.fillRect(wx, wy, 10, 12);
        }
      }
      ctx.globalAlpha = 1;
    }

    // Midground RL NET Telecom Lattice Towers + pulsing beacons + RF signal waves
    const towerShift = camX * 0.45;
    for (let x = 220; x < arena.width + 400; x += 720) {
      const tx = x - (towerShift % 720);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(tx - 44, arena.floorY);
      ctx.lineTo(tx - 8, 125);
      ctx.lineTo(tx + 8, 125);
      ctx.lineTo(tx + 44, arena.floorY);
      ctx.stroke();

      // Red/white tower crossbars
      ctx.lineWidth = 3;
      for (let ty = 175; ty < arena.floorY - 20; ty += 56) {
        const ratio = (ty - 125) / (arena.floorY - 125);
        const hw = 8 + ratio * 36;
        ctx.strokeStyle = Math.floor(ty / 56) % 2 === 0 ? '#ef4444' : '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(tx - hw, ty);
        ctx.lineTo(tx + hw, ty);
        ctx.stroke();
      }

      // Aviation red warning strobe at peak
      const strobe = Math.sin(elapsed * 5 + x) > 0.1;
      ctx.fillStyle = strobe ? '#ff3b30' : '#7f1d1d';
      ctx.beginPath();
      ctx.arc(tx, 118, strobe ? 9 : 6, 0, Math.PI * 2);
      ctx.fill();

      // Expanding RF microwave arcs radiating outward
      for (let w = 0; w < 3; w++) {
        const prog = ((elapsed * 0.7 + w * 0.33) % 1);
        ctx.strokeStyle = `rgba(0, 229, 255, ${(1 - prog) * 0.7})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tx, 150, 24 + prog * 125, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
      }
    }

    // Slanted foreground rain streaks
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 42; i++) {
      const rx =
        (((i * 97 - elapsed * 240) % arena.width) + arena.width) % arena.width;
      const ry =
        (((i * 61 + elapsed * 580) % arena.floorY) + arena.floorY) % arena.floorY;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 24);
      ctx.stroke();
    }
  }

  /* ------------------------------------------------------------------
     Map 3: Fiber Street — Utility Poles, Swaying Fiber Cables, Passing Cars & CTO Sparks
     ------------------------------------------------------------------ */
  _drawStreet(ctx, arena, camX, elapsed) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, arena.floorY);
    skyGrad.addColorStop(0, '#0f0c29');
    skyGrad.addColorStop(0.55, '#1e1b4b');
    skyGrad.addColorStop(1, '#312e81');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, arena.width, arena.height);

    // Distant twilight urban silhouettes + RL NET glowing neon billboard
    const farShift = camX * 0.2;
    for (let x = 0; x < arena.width + 400; x += 480) {
      const bx = x - (farShift % 480);
      ctx.fillStyle = '#0c1224';
      ctx.fillRect(bx, 310, 220, arena.floorY - 310);
      ctx.fillRect(bx + 240, 260, 180, arena.floorY - 260);

      // Glowing RL NET neon sign
      const pulse = 0.78 + Math.sin(elapsed * 4 + x) * 0.22;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#082f49';
      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 3;
      ctx.fillRect(bx + 258, 285, 144, 42);
      ctx.strokeRect(bx + 258, 285, 144, 42);
      ctx.fillStyle = '#ffd400';
      ctx.font = '900 18px Impact, "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RL NET FIBRA', bx + 330, 313);
      ctx.restore();
    }

    // Parallax streetlamps & utility poles with swaying catenary fiber drop cables
    const midShift = camX * 0.45;
    const poleXs = [];
    for (let x = -120; x < arena.width + 500; x += 380) {
      const px = x - (midShift % 380);
      poleXs.push(px);

      // Concrete utility pole
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#06080f';
      ctx.lineWidth = 3.5;
      ctx.fillRect(px - 10, 150, 20, arena.floorY - 150);
      ctx.strokeRect(px - 10, 150, 20, arena.floorY - 150);

      // Warm glowing streetlamp cone
      ctx.fillStyle = '#fde047';
      ctx.fillRect(px - 22, 230, 44, 10);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.12)';
      ctx.beginPath();
      ctx.moveTo(px - 18, 240);
      ctx.lineTo(px - 110, arena.floorY);
      ctx.lineTo(px + 110, arena.floorY);
      ctx.lineTo(px + 18, 240);
      ctx.closePath();
      ctx.fill();

      // Black CTO fiber box halfway up pole with occasional spark flash
      ctx.fillStyle = '#0f172a';
      ctx.strokeRect(px - 16, 335, 32, 42);
      ctx.fillRect(px - 16, 335, 32, 42);
      if (Math.sin(elapsed * 9 + x) > 0.92) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(px + 16, 354, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Swaying black/orange catenary cables linking consecutive poles
    for (let i = 0; i < poleXs.length - 1; i++) {
      const x1 = poleXs[i];
      const x2 = poleXs[i + 1];
      const sway = Math.sin(elapsed * 2.4 + i) * 14;
      ctx.strokeStyle = '#06080f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x1, 175);
      ctx.quadraticCurveTo((x1 + x2) * 0.5, 248 + sway, x2, 175);
      ctx.stroke();

      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x1, 198);
      ctx.quadraticCurveTo((x1 + x2) * 0.5, 275 + sway * 1.2, x2, 198);
      ctx.stroke();
    }

    // Background avenue traffic headlight & taillight streaks zooming horizontally
    for (let i = 0; i < 4; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const spd = 480 + i * 95;
      const cx =
        (((elapsed * spd * dir + i * 620) % (arena.width + 300)) + arena.width + 300) %
          (arena.width + 300) -
        150;
      const cy = arena.floorY - 26 - (i % 2) * 12;
      ctx.fillStyle = dir > 0 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(239, 68, 68, 0.85)';
      ctx.fillRect(cx - 28, cy - 3, 56, 6);
    }
  }

  /* ------------------------------------------------------------------
     Map 4: Underground OLT Substation — Fiber Trunk Pulses, Fans & Rising Steam
     ------------------------------------------------------------------ */
  _drawSubstation(ctx, arena, camX, elapsed) {
    const subGrad = ctx.createLinearGradient(0, 0, 0, arena.floorY);
    subGrad.addColorStop(0, '#041214');
    subGrad.addColorStop(1, '#0b2228');
    ctx.fillStyle = subGrad;
    ctx.fillRect(0, 0, arena.width, arena.height);

    // Parallax concrete tunnel ribs & amber hazard warning lights
    const farShift = camX * 0.25;
    for (let x = -120; x < arena.width + 320; x += 320) {
      const tx = x - (farShift % 320);
      ctx.fillStyle = '#081b20';
      ctx.strokeStyle = '#06080f';
      ctx.lineWidth = 4;
      ctx.fillRect(tx, 0, 56, arena.floorY);
      ctx.strokeRect(tx, 0, 56, arena.floorY);

      const beacon = Math.sin(elapsed * 4.5 + x * 0.02) > 0;
      ctx.fillStyle = beacon ? '#f59e0b' : '#451a03';
      ctx.beginPath();
      ctx.arc(tx + 28, 175, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // High-capacity horizontal GPON fiber trunk pipes with racing emerald/cyan light pulses
    for (const [py, pipeColor, spd] of [
      [130, '#10b981', 520],
      [165, '#00e5ff', -440],
      [540, '#ffd400', 380]
    ]) {
      ctx.fillStyle = '#0f2932';
      ctx.strokeStyle = '#06080f';
      ctx.lineWidth = 3;
      ctx.fillRect(0, py - 10, arena.width, 20);
      ctx.strokeRect(0, py - 10, arena.width, 20);

      for (let k = 0; k < 5; k++) {
        const px =
          (((elapsed * spd + k * (arena.width / 5)) % arena.width) + arena.width) %
          arena.width;
        ctx.fillStyle = pipeColor;
        ctx.fillRect(px - 22, py - 4, 44, 8);
      }
    }

    // Large wall ventilation turbines spinning in midground
    const midShift = camX * 0.4;
    for (let x = 160; x < arena.width + 500; x += 560) {
      const vx = x - (midShift % 560);
      ctx.save();
      ctx.translate(vx, 340);
      ctx.fillStyle = '#041214';
      ctx.strokeStyle = '#06080f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(elapsed * 3.8);
      ctx.fillStyle = '#1e3a44';
      for (let b = 0; b < 6; b++) {
        ctx.rotate(Math.PI / 3);
        ctx.fillRect(-6, -52, 12, 46);
      }
      ctx.restore();

      // Periodic rising white/emerald steam plumes from floor vents
      for (let s = 0; s < 3; s++) {
        const prog = ((elapsed * 0.65 + s * 0.33 + x * 0.001) % 1);
        ctx.save();
        ctx.globalAlpha = (1 - prog) * 0.25;
        ctx.fillStyle = '#a7f3d0';
        ctx.beginPath();
        ctx.arc(vx + Math.sin(prog * 6) * 14, arena.floorY - prog * 180, 14 + prog * 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  /* ------------------------------------------------------------------
     Themed Floors & Platforms
     ------------------------------------------------------------------ */
  _drawThemedFloor(ctx, p, theme, elapsed) {
    if (theme === 'rooftop') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#334155';
      ctx.fillRect(p.x, p.y, p.width, 12);
    } else if (theme === 'street') {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(p.x, p.y, p.width, 12);
      // Dashed yellow street divider line
      ctx.fillStyle = '#facc15';
      for (let lx = p.x + 20; lx < p.x + p.width; lx += 96) {
        ctx.fillRect(lx, p.y + 34, 48, 6);
      }
    } else if (theme === 'substation') {
      ctx.fillStyle = '#0c2329';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#14404a';
      ctx.fillRect(p.x, p.y, p.width, 12);
      // Glowing emerald floor strip
      ctx.fillStyle = `rgba(16, 185, 129, ${0.4 + Math.sin(elapsed * 4) * 0.2})`;
      ctx.fillRect(p.x, p.y + 20, p.width, 4);
    } else {
      ctx.fillStyle = '#111728';
      ctx.fillRect(p.x, p.y, p.width, p.height);
      ctx.fillStyle = '#1f2942';
      ctx.fillRect(p.x, p.y, p.width, 10);
    }

    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.width, p.y);
    ctx.stroke();
  }

  _drawRackPlatform(ctx, p, elapsed) {
    ctx.fillStyle = '#192238';
    ctx.fillRect(p.x, p.y, p.width, p.height);
    ctx.fillStyle = '#2f3d61';
    ctx.fillRect(p.x, p.y, p.width, 6);
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(p.x, p.y, p.width, p.height);

    const leds = Math.floor(p.width / 42);
    for (let i = 1; i < leds; i++) {
      const lx = p.x + i * 42;
      const blink = Math.sin(elapsed * 5 + i * 1.7) > 0.2;
      ctx.fillStyle =
        i % 3 === 0 ? (blink ? '#ff3b30' : '#4a1414') : blink ? '#00e5ff' : '#0f3642';
      ctx.fillRect(lx, p.y + 12, 8, 5);
    }
  }

  _drawSteelPlatform(ctx, p, elapsed) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(p.x, p.y, p.width, p.height);
    ctx.fillStyle = '#475569';
    ctx.fillRect(p.x, p.y, p.width, 6);
    ctx.fillStyle = '#facc15';
    for (let sx = p.x + 12; sx < p.x + p.width - 18; sx += 36) {
      ctx.fillRect(sx, p.y + 12, 16, 7);
    }
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(p.x, p.y, p.width, p.height);
    // Subtle corner RF warning dot
    ctx.fillStyle = Math.sin(elapsed * 6) > 0 ? '#ef4444' : '#7f1d1d';
    ctx.fillRect(p.x + 8, p.y + 8, 5, 5);
  }

  _drawScaffoldPlatform(ctx, p, elapsed) {
    ctx.fillStyle = '#27272a';
    ctx.fillRect(p.x, p.y, p.width, p.height);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(p.x, p.y, p.width, 6);
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(p.x, p.y, p.width, p.height);
    // Yellow splice markers along beam
    ctx.fillStyle = Math.sin(elapsed * 3.5) > 0 ? '#38bdf8' : '#0284c7';
    for (let sx = p.x + 28; sx < p.x + p.width - 14; sx += 64) {
      ctx.fillRect(sx, p.y + 12, 10, 5);
    }
  }

  _drawConduitPlatform(ctx, p, elapsed) {
    ctx.fillStyle = '#0f2d36';
    ctx.fillRect(p.x, p.y, p.width, p.height);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(p.x, p.y, p.width, 5);
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(p.x, p.y, p.width, p.height);

    // Animated fiber pulse sliding along the platform
    const pulseX = p.x + ((elapsed * 180) % Math.max(40, p.width - 28));
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(pulseX, p.y + 12, 24, 5);
  }
}
