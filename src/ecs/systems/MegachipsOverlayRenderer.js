/**
 * @file MegachipsOverlayRenderer.js
 * @description Focused comic-book renderer for the Cliente Megachips packet-loss event:
 * draws oscillating falling ICMP ping packets with latency readouts, floor landing indicators,
 * and the top-center Megachips complaint & 25% packet-loss monitor HUD banner.
 */

/**
 * Draw falling oscillating ICMP ping packets and floor landing markers in world space.
 * @param {import('../World.js').World} world - Active ECS World.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D context (world camera transform active).
 * @param {object} arena - Active arena config (`floorY`).
 * @param {number} elapsed - Total render time in seconds.
 */
export function drawMegachipsPackets(world, ctx, arena, elapsed) {
  const ev = world.resources?.megachipsEvent;
  if (!ev || !ev.active || !ev.packets?.length) return;

  const floorY = arena?.floorY ?? 660;

  for (const pkt of ev.packets) {
    const distToFloor = Math.max(0, floorY - pkt.y);
    const urgent = distToFloor < 175;
    const accent = urgent ? '#ef4444' : pkt.pingMs > 160 ? '#f59e0b' : '#00e5ff';

    // Vertical drop guide & pulsing landing ring on arena floor
    ctx.save();
    ctx.strokeStyle = urgent ? 'rgba(239, 68, 68, 0.5)' : 'rgba(0, 229, 255, 0.25)';
    ctx.lineWidth = urgent ? 2.5 : 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(pkt.x, pkt.y + 18);
    ctx.lineTo(pkt.x, floorY);
    ctx.stroke();
    ctx.setLineDash([]);

    const ringScale = Math.max(0.45, Math.min(1.15, 1 - distToFloor / 680));
    ctx.fillStyle = urgent ? 'rgba(239, 68, 68, 0.34)' : 'rgba(0, 229, 255, 0.22)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pkt.x, floorY + 1, 26 * ringScale, 7 * ringScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Comic-book ICMP Ping Packet badge
    ctx.save();
    ctx.translate(pkt.x, pkt.y);
    ctx.rotate(Math.sin(elapsed * 8 + pkt.phase) * 0.14);
    ctx.shadowColor = accent;
    ctx.shadowBlur = urgent ? 18 : 12;

    const w = 64;
    const h = 36;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#06080f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 9);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Disable outer glow before drawing crisp interior label & ms readout
    ctx.shadowBlur = 0;

    // Top mini header stripe
    ctx.fillStyle = accent;
    ctx.fillRect(-w * 0.5 + 3, -h * 0.5 + 3, w - 6, 10);
    ctx.fillStyle = '#06080f';
    ctx.font = '900 8px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PING', 0, -h * 0.5 + 8.5);

    // Fluctuating ms latency readout
    ctx.fillStyle = urgent ? '#fca5a5' : '#fef08a';
    ctx.font = '900 13px Impact, "Arial Black", sans-serif';
    ctx.fillText(urgent ? 'DROP!' : `${pkt.pingMs}ms`, 0, 6);

    ctx.restore();
  }
}

/**
 * Draw top-center screen-space Megachips ticket complaint & 25% packet-loss monitor banner.
 * @param {import('../World.js').World} world - Active ECS World.
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D context (screen space).
 * @param {number} viewWidth - Viewport width in CSS pixels.
 * @param {import('../../i18n/I18nManager.js').I18nManager | null} i18n - Locale provider.
 */
export function drawMegachipsOverlay(world, ctx, viewWidth, i18n) {
  const ev = world.resources?.megachipsEvent;
  if (!ev || !ev.active) return;

  const danger = ev.lostCount >= ev.maxAllowedLost;
  const warn = ev.lostCount >= Math.max(1, ev.maxAllowedLost - 2);
  const accent = danger ? '#ef4444' : warn ? '#f59e0b' : '#00e5ff';

  const boxW = Math.min(viewWidth - 24, 520);
  const boxH = 82;
  const bx = viewWidth * 0.5 - boxW * 0.5;
  const by = 50;

  ctx.save();
  ctx.fillStyle = danger ? 'rgba(69, 10, 10, 0.94)' : 'rgba(9, 17, 38, 0.93)';
  ctx.strokeStyle = '#06080f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Left Megachips "MC" chip badge
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#06080f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx + 10, by + 17, 46, 46, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#06080f';
  ctx.font = '900 18px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MC', bx + 33, by + 40);

  // Header + angry customer quote
  const title = i18n?.t('megachipsEvent.bannerTitle') ?? 'CHAMADO URGENTE: CLIENTE MEGACHIPS';
  ctx.textAlign = 'left';
  ctx.font = '900 13px Impact, "Arial Black", sans-serif';
  ctx.fillStyle = danger ? '#fca5a5' : '#ffd400';
  ctx.fillText(title, bx + 66, by + 19);

  ctx.font = '700 11px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#f8fafc';
  const maxQuoteChars = boxW < 360 ? 38 : 74;
  const quoteRaw = ev.activeQuote ? `"${ev.activeQuote}"` : '';
  const quoteTxt =
    quoteRaw.length > maxQuoteChars ? `${quoteRaw.slice(0, maxQuoteChars - 1)}…"` : quoteRaw;
  ctx.fillText(quoteTxt, bx + 66, by + 37);

  // Packet loss gauge bar (0% -> 25% fail threshold)
  const barX = bx + 66;
  const barY = by + 56;
  const barW = boxW - 210;
  const barH = 12;
  ctx.fillStyle = '#06080f';
  ctx.fillRect(barX, barY, barW, barH);
  const fillRatio = Math.max(0, Math.min(1, ev.lostCount / Math.max(1, ev.maxAllowedLost + 1)));
  ctx.fillStyle = danger ? '#ef4444' : warn ? '#f59e0b' : '#22c55e';
  ctx.fillRect(barX + 1, barY + 1, (barW - 2) * fillRatio, barH - 2);

  // 25% threshold marker tick
  const threshX = barX + barW * (ev.maxAllowedLost / Math.max(1, ev.maxAllowedLost + 1));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(threshX - 1, barY - 2, 2, barH + 4);

  // Right stats: Loss % + Caught count
  const lossLabel = i18n?.t('megachipsEvent.lossLabel', {
    pct: ev.lossPct
  }) ?? `PERDA: ${ev.lossPct}% / 25%`;
  const caughtLabel = i18n?.t('megachipsEvent.caughtLabel', {
    caught: ev.caughtCount,
    total: ev.totalPackets
  }) ?? `OK: ${ev.caughtCount}/${ev.totalPackets}`;

  ctx.textAlign = 'right';
  ctx.font = '900 12px Impact, "Arial Black", sans-serif';
  ctx.fillStyle = danger ? '#ff6b6b' : '#00e5ff';
  ctx.fillText(lossLabel, bx + boxW - 14, by + 53);
  ctx.fillStyle = '#4ade80';
  ctx.fillText(caughtLabel, bx + boxW - 14, by + 69);

  ctx.restore();
}
