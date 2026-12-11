/**
 * @file RoomManager.js
 * @description In-memory WebSocket room orchestrator for NOC Warriors Online:
 * supports Coop sessions (up to 4 players, host-authoritative incident waves & bosses)
 * and 1v1 Best-of-3 PvP duels with hit clamping, KO round tracking, and DB recording.
 */

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a short uppercase room code (avoiding ambiguous 0/O/1/I).
 */
function makeRoomCode(existingRooms) {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    if (!existingRooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

/**
 * Manages live multiplayer Coop & PvP rooms over WebSockets.
 */
export class RoomManager {
  /**
   * @param {ReturnType<import('./db.js').createDatabase> | null} db - SQLite persistence handle.
   * @param {object} [opts={}] - Configuration overrides (round reset delay for tests).
   * @param {number} [opts.roundResetMs=2200] - Delay before resetting arena after a PvP round KO.
   */
  constructor(db, opts = {}) {
    this.db = db;
    this.roundResetMs = opts.roundResetMs ?? 2200;
    this.rooms = new Map();
    this.clientRoom = new Map();
    this.lastHitSentAt = new Map();
  }

  /**
   * Serialize a room's public/lobby state without raw socket references.
   */
  _serializeRoom(room) {
    return {
      code: room.code,
      mode: room.mode,
      status: room.status,
      round: room.round,
      maxPlayers: room.mode === 'pvp' ? 2 : 4,
      hostUserId: room.hostUserId,
      players: room.players.map((p) => ({
        userId: p.userId,
        nick: p.nick,
        slot: p.slot,
        heroId: p.heroId,
        petId: p.petId,
        roundsWon: p.roundsWon
      }))
    };
  }

  /**
   * List open lobby rooms visible in the Online browser.
   */
  getPublicRooms() {
    const out = [];
    for (const room of this.rooms.values()) {
      if (room.status === 'waiting') {
        out.push(this._serializeRoom(room));
      }
    }
    return out;
  }

  /**
   * Send JSON payload safely over an open WebSocket.
   */
  _send(ws, type, payload = {}) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ type, ...payload }));
    }
  }

  /**
   * Broadcast payload to all members of `room` (optionally excluding `exceptWs`).
   */
  _broadcast(room, type, payload = {}, exceptWs = null) {
    const raw = JSON.stringify({ type, ...payload });
    for (const p of room.players) {
      if (p.ws && p.ws !== exceptWs && p.ws.readyState === 1) {
        p.ws.send(raw);
      }
    }
  }

  /**
   * Remove a disconnecting/leaving client from any room, handling forfeits or host migration.
   */
  removeSocket(ws) {
    this.lastHitSentAt.delete(ws);
    const code = this.clientRoom.get(ws);
    if (!code) return;
    this.clientRoom.delete(ws);

    const room = this.rooms.get(code);
    if (!room) return;

    const leavingIdx = room.players.findIndex((p) => p.ws === ws);
    if (leavingIdx === -1) return;
    const [leaving] = room.players.splice(leavingIdx, 1);

    if (room.players.length === 0) {
      if (room.roundTimer) clearTimeout(room.roundTimer);
      this.rooms.delete(code);
      return;
    }

    // If a PvP duel was underway, award match victory to the remaining player cleanly
    if (room.mode === 'pvp' && room.status === 'playing') {
      if (room.roundTimer) clearTimeout(room.roundTimer);
      room.status = 'ended';
      const survivor = room.players[0];
      this.db?.recordPvpResult({ winnerId: survivor.userId, loserId: leaving.userId });
      this._broadcast(room, 'pvp:matchEnd', {
        winnerUserId: survivor.userId,
        winnerNick: survivor.nick,
        loserUserId: leaving.userId,
        loserNick: leaving.nick,
        reason: 'disconnect',
        room: this._serializeRoom(room)
      });
    }

    if (room.hostUserId === leaving.userId) {
      room.hostUserId = room.players[0].userId;
    }

    this._broadcast(room, 'room:updated', { room: this._serializeRoom(room) });
  }

  /**
   * Dispatch a parsed WebSocket command from an authenticated client socket.
   */
  handleMessage(ws, raw) {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      this._send(ws, 'net:error', { error: 'invalid_json' });
      return;
    }

    const user = ws.user;
    if (!user) {
      this._send(ws, 'net:error', { error: 'auth_required' });
      return;
    }

    switch (msg.type) {
      case 'room:create':
        this._handleCreate(ws, user, msg);
        break;
      case 'room:join':
        this._handleJoin(ws, user, msg);
        break;
      case 'room:leave':
        this.removeSocket(ws);
        this._send(ws, 'room:left', {});
        break;
      case 'room:selectLoadout':
        this._handleSelectLoadout(ws, msg);
        break;
      case 'room:start':
        this._handleStart(ws);
        break;
      case 'player:state':
        this._handlePlayerState(ws, msg);
        break;
      case 'player:vfx':
        this._handlePlayerVfx(ws, msg);
        break;
      case 'coop:enemies':
        this._handleCoopEnemies(ws, msg);
        break;
      case 'coop:hitEnemy':
        this._handleCoopHitEnemy(ws, msg);
        break;
      case 'pvp:hit':
        this._handlePvpHit(ws, msg);
        break;
      case 'pvp:ko':
        this._handlePvpKo(ws);
        break;
      case 'pvp:rematch':
        this._handlePvpRematch(ws);
        break;
      default:
        break;
    }
  }

  _handleCreate(ws, user, msg) {
    this.removeSocket(ws);
    const mode = msg.mode === 'pvp' ? 'pvp' : 'coop';
    const code = makeRoomCode(this.rooms);
    const room = {
      code,
      mode,
      status: 'waiting',
      round: 1,
      hostUserId: user.id,
      roundTimer: null,
      players: [
        {
          userId: user.id,
          nick: user.nick,
          slot: 0,
          heroId: msg.heroId || 'cledenir',
          petId: msg.petId || 'gilbert',
          roundsWon: 0,
          koReportedThisRound: false,
          ws
        }
      ]
    };

    this.rooms.set(code, room);
    this.clientRoom.set(ws, code);
    const serialized = this._serializeRoom(room);
    this._send(ws, 'room:joined', { room: serialized, userId: user.id });
    this._send(ws, 'room:updated', { room: serialized });
  }

  _handleJoin(ws, user, msg) {
    const code = String(msg.code || '').trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      this._send(ws, 'net:error', { error: 'room_not_found' });
      return;
    }

    const existing = room.players.find((p) => p.userId === user.id);
    if (existing) {
      existing.ws = ws;
      this.clientRoom.set(ws, code);
      const serialized = this._serializeRoom(room);
      this._send(ws, 'room:joined', { room: serialized, userId: user.id });
      this._broadcast(room, 'room:updated', { room: serialized });
      return;
    }

    if (room.status !== 'waiting') {
      this._send(ws, 'net:error', { error: 'room_already_started' });
      return;
    }

    const maxPlayers = room.mode === 'pvp' ? 2 : 4;
    if (room.players.length >= maxPlayers) {
      this._send(ws, 'net:error', { error: 'room_full' });
      return;
    }

    this.removeSocket(ws);

    const usedSlots = new Set(room.players.map((p) => p.slot));
    let slot = 0;
    while (usedSlots.has(slot)) slot++;

    room.players.push({
      userId: user.id,
      nick: user.nick,
      slot,
      heroId: msg.heroId || 'cledenir',
      petId: msg.petId || 'gilbert',
      roundsWon: 0,
      koReportedThisRound: false,
      ws
    });

    this.clientRoom.set(ws, code);
    const serialized = this._serializeRoom(room);
    this._send(ws, 'room:joined', { room: serialized, userId: user.id });
    this._broadcast(room, 'room:updated', { room: serialized });
  }

  _getMembership(ws) {
    const code = this.clientRoom.get(ws);
    if (!code) return null;
    const room = this.rooms.get(code);
    if (!room) return null;
    const player = room.players.find((p) => p.ws === ws);
    if (!player) return null;
    return { room, player };
  }

  _handleSelectLoadout(ws, msg) {
    const m = this._getMembership(ws);
    if (!m) return;
    if (msg.heroId) m.player.heroId = String(msg.heroId).slice(0, 24);
    if (msg.petId) m.player.petId = String(msg.petId).slice(0, 24);
    this._broadcast(m.room, 'room:updated', { room: this._serializeRoom(m.room) });
  }

  _handleStart(ws) {
    const m = this._getMembership(ws);
    if (!m) return;
    const { room, player } = m;

    if (room.hostUserId !== player.userId) {
      this._send(ws, 'net:error', { error: 'only_host_can_start' });
      return;
    }

    if (room.mode === 'pvp' && room.players.length < 2) {
      this._send(ws, 'net:error', { error: 'pvp_needs_two_players' });
      return;
    }

    room.status = 'playing';
    room.round = 1;
    for (const p of room.players) {
      p.roundsWon = 0;
      p.koReportedThisRound = false;
    }

    this._broadcast(room, 'match:start', {
      room: this._serializeRoom(room)
    });
  }

  _handlePlayerState(ws, msg) {
    const m = this._getMembership(ws);
    if (!m || m.room.status !== 'playing') return;
    const { room, player } = m;
    this._broadcast(
      room,
      'peer:state',
      {
        userId: player.userId,
        nick: player.nick,
        slot: player.slot,
        heroId: msg.heroId || player.heroId,
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 660,
        vx: Number(msg.vx) || 0,
        vy: Number(msg.vy) || 0,
        facing: msg.facing === -1 ? -1 : 1,
        frame: Math.max(0, Math.min(3, Math.floor(Number(msg.frame) || 0))),
        hp: Number(msg.hp) || 0,
        maxHp: Math.max(1, Number(msg.maxHp) || 100),
        furyActive: Boolean(msg.furyActive),
        dead: Boolean(msg.dead)
      },
      ws
    );
  }

  _handlePlayerVfx(ws, msg) {
    const m = this._getMembership(ws);
    if (!m || m.room.status !== 'playing') return;
    this._broadcast(
      m.room,
      'peer:vfx',
      {
        userId: m.player.userId,
        kind: String(msg.kind || 'ring').slice(0, 24),
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        color: String(msg.color || '#ffd400').slice(0, 24),
        radius: Number(msg.radius) || 90
      },
      ws
    );
  }

  _handleCoopEnemies(ws, msg) {
    const m = this._getMembership(ws);
    if (!m || m.room.mode !== 'coop' || m.room.status !== 'playing') return;
    if (m.player.userId !== m.room.hostUserId) return;

    this._broadcast(
      m.room,
      'coop:enemies',
      {
        wave: Number(msg.wave) || 1,
        stagePhase: String(msg.stagePhase || 'enemies'),
        difficultyTier: String(msg.difficultyTier || 'normal'),
        enemies: Array.isArray(msg.enemies) ? msg.enemies.slice(0, 24) : []
      },
      ws
    );
  }

  _handleCoopHitEnemy(ws, msg) {
    const m = this._getMembership(ws);
    if (!m || m.room.mode !== 'coop' || m.room.status !== 'playing') return;
    const host = m.room.players.find((p) => p.userId === m.room.hostUserId);
    if (!host || host.ws === ws) return;

    const damage = Math.max(1, Math.min(250, Math.round(Number(msg.damage) || 15)));
    this._send(host.ws, 'coop:hitEnemy', {
      fromUserId: m.player.userId,
      targetEntityId: Number(msg.targetEntityId),
      damage,
      knockbackX: Number(msg.knockbackX) || 0,
      knockbackY: Number(msg.knockbackY) || 0,
      heavy: Boolean(msg.heavy)
    });
  }

  _handlePvpHit(ws, msg) {
    const m = this._getMembership(ws);
    if (!m || m.room.mode !== 'pvp' || m.room.status !== 'playing') return;

    const now = Date.now();
    const last = this.lastHitSentAt.get(ws) ?? 0;
    if (now - last < 70) return;
    this.lastHitSentAt.set(ws, now);

    const victim = m.room.players.find((p) => p.ws !== ws);
    if (!victim) return;

    const damage = Math.max(1, Math.min(95, Math.round(Number(msg.damage) || 12)));
    const knockbackX = Math.max(-600, Math.min(600, Number(msg.knockbackX) || 0));
    const knockbackY = Math.max(-500, Math.min(200, Number(msg.knockbackY) || -140));

    this._send(victim.ws, 'pvp:takeHit', {
      fromUserId: m.player.userId,
      fromNick: m.player.nick,
      damage,
      knockbackX,
      knockbackY,
      heavy: Boolean(msg.heavy)
    });
  }

  _handlePvpKo(ws) {
    const m = this._getMembership(ws);
    if (!m || m.room.mode !== 'pvp' || m.room.status !== 'playing') return;
    const { room, player } = m;
    if (player.koReportedThisRound) return;

    const opponent = room.players.find((p) => p.userId !== player.userId);
    if (!opponent) return;

    player.koReportedThisRound = true;
    opponent.roundsWon += 1;

    if (opponent.roundsWon >= 2) {
      if (room.roundTimer) clearTimeout(room.roundTimer);
      room.status = 'ended';
      this.db?.recordPvpResult({ winnerId: opponent.userId, loserId: player.userId });
      this._broadcast(room, 'pvp:matchEnd', {
        winnerUserId: opponent.userId,
        winnerNick: opponent.nick,
        loserUserId: player.userId,
        loserNick: player.nick,
        reason: 'ko',
        room: this._serializeRoom(room)
      });
      return;
    }

    room.round += 1;
    const serialized = this._serializeRoom(room);
    this._broadcast(room, 'pvp:roundOver', {
      roundWinnerUserId: opponent.userId,
      roundWinnerNick: opponent.nick,
      nextRound: room.round,
      room: serialized
    });

    if (room.roundTimer) clearTimeout(room.roundTimer);
    room.roundTimer = setTimeout(() => {
      if (!this.rooms.has(room.code) || room.status !== 'playing') return;
      for (const p of room.players) p.koReportedThisRound = false;
      this._broadcast(room, 'pvp:roundReset', {
        round: room.round,
        room: this._serializeRoom(room)
      });
    }, this.roundResetMs);
  }

  _handlePvpRematch(ws) {
    const m = this._getMembership(ws);
    if (!m || m.room.mode !== 'pvp' || m.room.players.length < 2) return;
    const { room } = m;
    if (room.roundTimer) clearTimeout(room.roundTimer);
    room.status = 'playing';
    room.round = 1;
    for (const p of room.players) {
      p.roundsWon = 0;
      p.koReportedThisRound = false;
    }
    this._broadcast(room, 'match:start', {
      room: this._serializeRoom(room)
    });
  }

  destroy() {
    for (const room of this.rooms.values()) {
      if (room.roundTimer) clearTimeout(room.roundTimer);
    }
    this.rooms.clear();
    this.clientRoom.clear();
  }
}
