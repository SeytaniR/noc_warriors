/**
 * @file index.js
 * @description NOC Warriors Online HTTP + WebSocket server.
 * Serves static Vite production assets (`dist/`), exposes REST endpoints for
 * Nick+Password accounts & global Ranking, and hosts `/ws` real-time Coop/PvP rooms.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import {
  hashPassword,
  signToken,
  validateCredentials,
  verifyPassword,
  verifyToken
} from './auth.js';
import { createDatabase, sanitizeUser } from './db.js';
import { RoomManager } from './RoomManager.js';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > 65536) {
        reject(new Error('payload_too_large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('invalid_json'));
      }
    });
    req.on('error', reject);
  });
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (
    origin &&
    (origin.startsWith('https://seytanir.github.io') ||
      origin.startsWith('https://noc-warriors.149.130.184.176.sslip.io') ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:'))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function getBearerUser(req, secret, db) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const claims = verifyToken(match[1].trim(), secret);
  if (!claims?.sub) return null;
  return db.findUserById(claims.sub);
}

/**
 * Build and return an isolated HTTP + WebSocket server instance for production or testing.
 * @param {object} [options={}] - Server configuration options.
 * @param {string} [options.dbPath] - SQLite path or `:memory:`.
 * @param {string} [options.jwtSecret] - Signing secret for session tokens.
 * @param {string} [options.distDir] - Path to Vite `dist/` bundle directory.
 * @param {number} [options.port] - TCP listen port (`0` for ephemeral test port).
 * @param {number} [options.roundResetMs=2200] - Delay before PvP round reset.
 */
export function createAppServer({
  dbPath = process.env.DB_PATH || './data/noc_warriors.db',
  jwtSecret = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
  distDir = path.resolve(process.cwd(), 'dist'),
  port = Number(process.env.PORT) || 3000,
  roundResetMs = 2200
} = {}) {
  const db = createDatabase(dbPath);
  const roomManager = new RoomManager(db, { roundResetMs });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

  const server = http.createServer(async (req, res) => {
    setCorsHeaders(req, res);

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (req.method === 'GET' && pathname === '/health') {
      sendJson(res, 200, {
        status: 'ok',
        service: 'noc-warriors-online',
        rooms: roomManager.rooms.size
      });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/register') {
      try {
        const body = await readJsonBody(req);
        const check = validateCredentials(body.nick, body.password);
        if (!check.ok) {
          sendJson(res, 400, { error: check.error });
          return;
        }
        const existing = db.findRawUserByNick(check.nick);
        if (existing) {
          sendJson(res, 409, { error: 'nick_taken' });
          return;
        }
        const user = db.createUser(check.nick, hashPassword(body.password));
        const token = signToken({ sub: user.id, nick: user.nick }, jwtSecret);
        sendJson(res, 201, { token, user });
      } catch (err) {
        sendJson(res, 400, { error: err.message || 'bad_request' });
      }
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      try {
        const body = await readJsonBody(req);
        const rawUser = db.findRawUserByNick(body.nick);
        if (!rawUser || !verifyPassword(String(body.password || ''), rawUser.password_hash)) {
          sendJson(res, 401, { error: 'invalid_credentials' });
          return;
        }
        const user = sanitizeUser(rawUser);
        const token = signToken({ sub: user.id, nick: user.nick }, jwtSecret);
        sendJson(res, 200, { token, user });
      } catch (err) {
        sendJson(res, 400, { error: err.message || 'bad_request' });
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const user = getBearerUser(req, jwtSecret, db);
      if (!user) {
        sendJson(res, 401, { error: 'unauthorized' });
        return;
      }
      sendJson(res, 200, { user });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/ranking/submit') {
      const user = getBearerUser(req, jwtSecret, db);
      if (!user) {
        sendJson(res, 401, { error: 'unauthorized' });
        return;
      }
      try {
        const body = await readJsonBody(req);
        const updated = db.recordRun({
          userId: user.id,
          nick: user.nick,
          mode: body.mode || 'solo',
          heroId: body.heroId || 'cledenir',
          petId: body.petId || 'gilbert',
          stage: body.stage ?? 1,
          stagesCleared: body.stagesCleared ?? 0,
          score: body.score ?? 0,
          bestCombo: body.bestCombo ?? 0,
          enemiesDefeated: body.enemiesDefeated ?? 0
        });
        sendJson(res, 200, {
          user: updated,
          leaderboard: db.getLeaderboard(25)
        });
      } catch (err) {
        sendJson(res, 400, { error: err.message || 'bad_request' });
      }
      return;
    }

    if (req.method === 'GET' && pathname === '/api/ranking') {
      const limit = Number(url.searchParams.get('limit') || 25);
      sendJson(res, 200, { leaderboard: db.getLeaderboard(limit) });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/rooms') {
      sendJson(res, 200, { rooms: roomManager.getPublicRooms() });
      return;
    }

    // Serve Vite static production bundle if present
    if (req.method === 'GET' && fs.existsSync(distDir)) {
      const rel = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
      const safePath = path.normalize(path.join(distDir, rel));
      if (safePath.startsWith(distDir) && fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
        const ext = path.extname(safePath).toLowerCase();
        const cacheHeader =
          ext === '.html'
            ? 'no-cache'
            : rel.startsWith('/bundles/')
              ? 'public, max-age=31536000, immutable'
              : 'public, max-age=3600';
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': cacheHeader
        });
        fs.createReadStream(safePath).pipe(res);
        return;
      }
    }

    sendJson(res, 404, { error: 'not_found' });
  });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    const token = url.searchParams.get('token') || '';
    const claims = verifyToken(token, jwtSecret);
    const user = claims?.sub ? db.findUserById(claims.sub) : null;
    if (!user) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.user = user;
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    ws.on('message', (data) => roomManager.handleMessage(ws, data));
    ws.on('close', () => roomManager.removeSocket(ws));
    ws.on('error', () => roomManager.removeSocket(ws));
  });

  return {
    server,
    wss,
    db,
    roomManager,
    start() {
      return new Promise((resolve) => {
        server.listen(port, '0.0.0.0', () => {
          resolve(server.address());
        });
      });
    },
    stop() {
      return new Promise((resolve) => {
        roomManager.destroy();
        for (const client of wss.clients) {
          try {
            client.terminate();
          } catch {}
        }
        wss.close(() => {
          server.close(() => {
            db.close();
            resolve();
          });
        });
      });
    }
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const app = createAppServer();
  const addr = await app.start();
  console.log(`NOC Warriors Online server listening on port ${addr.port}`);
}
