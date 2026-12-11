/**
 * @file OnlineClient.js
 * @description Browser REST + WebSocket client for NOC Warriors Online
 * (Nick+Password authentication, Global Ranking, and Coop/PvP multiplayer rooms).
 */

const STORAGE_KEY = 'noc_warriors_auth';
const DEFAULT_VPS_ORIGIN = 'https://noc-warriors.149.130.184.176.sslip.io';

/**
 * Determine backend HTTP base origin cleanly across VPS, localhost dev, and GitHub Pages.
 */
export function resolveServerOrigin() {
  if (typeof window === 'undefined') return DEFAULT_VPS_ORIGIN;
  if (window.__NOC_API_URL__) return String(window.__NOC_API_URL__).replace(/\/$/, '');

  const host = window.location.hostname;
  const port = window.location.port;

  // Hosted directly on the Oracle VPS or Vite dev/node local server
  if (host.endsWith('sslip.io') || port === '3000') {
    return window.location.origin;
  }
  if (host === 'localhost' || host === '127.0.0.1') {
    // Allow explicit override during local testing
    try {
      const override = window.localStorage?.getItem('noc_api_url');
      if (override) return override.replace(/\/$/, '');
    } catch {}
    return DEFAULT_VPS_ORIGIN;
  }
  return DEFAULT_VPS_ORIGIN;
}

/**
 * Coordinates player session tokens, ranking API calls, and WebSocket room sync.
 */
export class OnlineClient {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus - Shared game event bus.
   * @param {string} [baseUrl] - Optional explicit backend base URL.
   */
  constructor(eventBus, baseUrl = resolveServerOrigin()) {
    this.eventBus = eventBus;
    this.baseUrl = baseUrl;
    this.token = null;
    this.user = null;
    this.ws = null;
    this.room = null;
    this.leaderboard = [];
    this.openRooms = [];
    this._wsPromise = null;

    this._loadStoredSession();
    this._wireOutboundGameEvents();
  }

  _loadStoredSession() {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage?.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.token) {
        this.token = parsed.token;
        this.user = parsed.user || null;
      }
    } catch {}
  }

  _saveSession() {
    if (typeof window === 'undefined') return;
    try {
      if (this.token && this.user) {
        window.localStorage?.setItem(
          STORAGE_KEY,
          JSON.stringify({ token: this.token, user: this.user })
        );
      } else {
        window.localStorage?.removeItem(STORAGE_KEY);
      }
    } catch {}
  }

  _wireOutboundGameEvents() {
    this.eventBus.on('net:outPlayerState', (payload) => {
      this._wsSend('player:state', payload);
    });
    this.eventBus.on('net:outPlayerVfx', (payload) => {
      this._wsSend('player:vfx', payload);
    });
    this.eventBus.on('net:outCoopEnemies', (payload) => {
      this._wsSend('coop:enemies', payload);
    });
    this.eventBus.on('net:outCoopHitEnemy', (payload) => {
      this._wsSend('coop:hitEnemy', payload);
    });
    this.eventBus.on('net:outPvpHit', (payload) => {
      this._wsSend('pvp:hit', payload);
    });
    this.eventBus.on('net:outPvpKo', () => {
      this._wsSend('pvp:ko', {});
    });
    this.eventBus.on('net:outPvpRematch', () => {
      this._wsSend('pvp:rematch', {});
    });
  }

  async _fetchJson(endpoint, opts = {}) {
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    const res = await fetch(`${this.baseUrl}${endpoint}`, {
      ...opts,
      headers
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `http_${res.status}`);
      err.code = data.error || `http_${res.status}`;
      throw err;
    }
    return data;
  }

  async restoreSession() {
    if (!this.token) return null;
    try {
      const data = await this._fetchJson('/api/auth/me');
      this.user = data.user;
      this._saveSession();
      this.eventBus.emit('net:authChanged', { user: this.user });
      return this.user;
    } catch {
      this.logout();
      return null;
    }
  }

  async register(nick, password) {
    const data = await this._fetchJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ nick, password })
    });
    this.token = data.token;
    this.user = data.user;
    this._saveSession();
    this.eventBus.emit('net:authChanged', { user: this.user });
    return this.user;
  }

  async login(nick, password) {
    const data = await this._fetchJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ nick, password })
    });
    this.token = data.token;
    this.user = data.user;
    this._saveSession();
    this.eventBus.emit('net:authChanged', { user: this.user });
    return this.user;
  }

  logout() {
    this.disconnectWs();
    this.token = null;
    this.user = null;
    this.room = null;
    this._saveSession();
    this.eventBus.emit('net:authChanged', { user: null });
    this.eventBus.emit('net:roomUpdated', { room: null });
  }

  async fetchRanking(limit = 25) {
    const data = await this._fetchJson(`/api/ranking?limit=${limit}`);
    this.leaderboard = data.leaderboard || [];
    this.eventBus.emit('net:rankingUpdated', { leaderboard: this.leaderboard });
    return this.leaderboard;
  }

  async fetchRooms() {
    const data = await this._fetchJson('/api/rooms');
    this.openRooms = data.rooms || [];
    this.eventBus.emit('net:roomsListed', { rooms: this.openRooms });
    return this.openRooms;
  }

  async submitRun(summary) {
    if (!this.token || !summary) return null;
    try {
      const data = await this._fetchJson('/api/ranking/submit', {
        method: 'POST',
        body: JSON.stringify(summary)
      });
      if (data.user) {
        this.user = data.user;
        this._saveSession();
        this.eventBus.emit('net:authChanged', { user: this.user });
      }
      if (data.leaderboard) {
        this.leaderboard = data.leaderboard;
        this.eventBus.emit('net:rankingUpdated', { leaderboard: this.leaderboard });
      }
      return data;
    } catch {
      return null;
    }
  }

  async ensureWsConnected() {
    if (!this.token) {
      throw new Error('auth_required');
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return this.ws;
    }
    if (this._wsPromise) return this._wsPromise;

    const wsBase = this.baseUrl.replace(/^http/i, 'ws');
    const url = `${wsBase}/ws?token=${encodeURIComponent(this.token)}`;

    this._wsPromise = new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.addEventListener('open', () => {
        this.ws = ws;
        this._wsPromise = null;
        resolve(ws);
      });
      ws.addEventListener('error', () => {
        this._wsPromise = null;
        reject(new Error('ws_connection_failed'));
      });
      ws.addEventListener('close', () => {
        this._wsPromise = null;
        if (this.ws === ws) this.ws = null;
        if (this.room) {
          this.room = null;
          this.eventBus.emit('net:roomUpdated', { room: null });
        }
      });
      ws.addEventListener('message', (evt) => this._onWsMessage(evt.data));
    });

    return this._wsPromise;
  }

  disconnectWs() {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    this._wsPromise = null;
  }

  _wsSend(type, payload = {}) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, ...payload }));
    }
  }

  _onWsMessage(raw) {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    switch (msg.type) {
      case 'room:joined':
      case 'room:updated':
        this.room = msg.room || null;
        this.eventBus.emit('net:roomUpdated', { room: this.room });
        break;
      case 'room:left':
        this.room = null;
        this.eventBus.emit('net:roomUpdated', { room: null });
        break;
      case 'match:start':
        this.room = msg.room || this.room;
        this.eventBus.emit('net:matchStart', { room: this.room });
        break;
      case 'peer:state':
        this.eventBus.emit('net:peerState', msg);
        break;
      case 'peer:vfx':
        this.eventBus.emit('net:peerVfx', msg);
        break;
      case 'coop:enemies':
        this.eventBus.emit('net:coopEnemies', msg);
        break;
      case 'coop:hitEnemy':
        this.eventBus.emit('net:coopHitEnemy', msg);
        break;
      case 'pvp:takeHit':
        this.eventBus.emit('net:pvpTakeHit', msg);
        break;
      case 'pvp:roundOver':
        this.room = msg.room || this.room;
        this.eventBus.emit('net:pvpRoundOver', msg);
        break;
      case 'pvp:roundReset':
        this.room = msg.room || this.room;
        this.eventBus.emit('net:pvpRoundReset', msg);
        break;
      case 'pvp:matchEnd':
        this.room = msg.room || this.room;
        this.eventBus.emit('net:pvpMatchEnd', msg);
        break;
      case 'net:error':
        this.eventBus.emit('net:error', msg);
        break;
      default:
        break;
    }
  }

  async createRoom(mode, heroId, petId) {
    await this.ensureWsConnected();
    this._wsSend('room:create', { mode, heroId, petId });
  }

  async joinRoom(code, heroId, petId) {
    await this.ensureWsConnected();
    this._wsSend('room:join', { code, heroId, petId });
  }

  leaveRoom() {
    this._wsSend('room:leave', {});
    this.room = null;
    this.eventBus.emit('net:roomUpdated', { room: null });
  }

  selectLoadout(heroId, petId) {
    this._wsSend('room:selectLoadout', { heroId, petId });
  }

  startMatch() {
    this._wsSend('room:start', {});
  }
}
