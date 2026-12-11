/**
 * @file server.test.js
 * @description Integration tests for NOC Warriors Online server: Nick+Password auth,
 * Global Ranking API, WebSocket Coop rooms, and 1v1 Best-of-3 PvP duels.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createAppServer } from '../server/index.js';

function connectWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const queue = [];
    const waiters = [];

    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw));
      if (waiters.length > 0) {
        const { pred, res } = waiters[0];
        if (pred(msg)) {
          waiters.shift();
          res(msg);
          return;
        }
      }
      queue.push(msg);
    });

    ws.nextMsg = (pred = () => true, timeoutMs = 2000) => {
      const idx = queue.findIndex(pred);
      if (idx !== -1) {
        return Promise.resolve(queue.splice(idx, 1)[0]);
      }
      return new Promise((res, rej) => {
        const entry = { pred, res };
        const timer = setTimeout(() => {
          const i = waiters.indexOf(entry);
          if (i !== -1) waiters.splice(i, 1);
          rej(new Error('WS message timeout'));
        }, timeoutMs);
        entry.res = (msg) => {
          clearTimeout(timer);
          res(msg);
        };
        waiters.push(entry);
      });
    };

    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}

test('Auth API registers Nick+Password accounts, rejects duplicates/wrong passwords, and verifies JWT', async () => {
  const app = createAppServer({ dbPath: ':memory:', port: 0, jwtSecret: 'test-secret-key' });
  const addr = await app.start();
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    const reg = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nick: 'SeytaniR', password: 'nocpassword123' })
    });
    assert.equal(reg.status, 201);
    const regBody = await reg.json();
    assert.equal(regBody.user.nick, 'SeytaniR');
    assert.ok(regBody.token);

    // Reject duplicate nick (case-insensitive)
    const dup = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nick: 'seytanir', password: 'anotherpassword' })
    });
    assert.equal(dup.status, 409);

    // Reject wrong password
    const badLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nick: 'SeytaniR', password: 'wrong' })
    });
    assert.equal(badLogin.status, 401);

    // Valid login & /api/auth/me
    const okLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nick: 'SeytaniR', password: 'nocpassword123' })
    });
    assert.equal(okLogin.status, 200);
    const { token } = await okLogin.json();

    const meRes = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user.nick, 'SeytaniR');
  } finally {
    await app.stop();
  }
});

test('Ranking API stores Solo & Coop runs and orders global leaderboard cleanly', async () => {
  const app = createAppServer({ dbPath: ':memory:', port: 0, jwtSecret: 'test-secret-key' });
  const addr = await app.start();
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    const r1 = await (
      await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nick: 'CledenirPro', password: 'pass1234' })
      })
    ).json();
    const r2 = await (
      await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nick: 'PauloOLT', password: 'pass1234' })
      })
    ).json();

    await fetch(`${base}/api/ranking/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${r1.token}`
      },
      body: JSON.stringify({ mode: 'solo', stage: 4, stagesCleared: 3, score: 2450, bestCombo: 18, enemiesDefeated: 14 })
    });

    await fetch(`${base}/api/ranking/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${r2.token}`
      },
      body: JSON.stringify({ mode: 'coop', stage: 6, stagesCleared: 5, score: 5120, bestCombo: 29, enemiesDefeated: 27 })
    });

    const boardRes = await fetch(`${base}/api/ranking`);
    assert.equal(boardRes.status, 200);
    const { leaderboard } = await boardRes.json();
    assert.equal(leaderboard.length, 2);
    assert.equal(leaderboard[0].nick, 'PauloOLT');
    assert.equal(leaderboard[0].bestScore, 5120);
    assert.equal(leaderboard[0].coopClears, 5);
    assert.equal(leaderboard[1].nick, 'CledenirPro');
  } finally {
    await app.stop();
  }
});

test('WebSocket Coop rooms handle creation, join by code, start, peer state, and enemy relay', async () => {
  const app = createAppServer({ dbPath: ':memory:', port: 0, jwtSecret: 'test-secret-key' });
  const addr = await app.start();
  const base = `http://127.0.0.1:${addr.port}`;
  const wsBase = `ws://127.0.0.1:${addr.port}/ws`;

  let wsHost;
  let wsGuest;
  try {
    const a1 = await (
      await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nick: 'HostHero', password: 'pass1234' })
      })
    ).json();
    const a2 = await (
      await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nick: 'GuestHero', password: 'pass1234' })
      })
    ).json();

    wsHost = await connectWs(`${wsBase}?token=${encodeURIComponent(a1.token)}`);
    wsGuest = await connectWs(`${wsBase}?token=${encodeURIComponent(a2.token)}`);

    wsHost.send(JSON.stringify({ type: 'room:create', mode: 'coop', heroId: 'cledenir', petId: 'gilbert' }));
    const created = await wsHost.nextMsg((m) => m.type === 'room:joined');
    const code = created.room.code;

    wsGuest.send(JSON.stringify({ type: 'room:join', code, heroId: 'thiago', petId: 'joao' }));
    await wsGuest.nextMsg((m) => m.type === 'room:joined');
    await wsHost.nextMsg((m) => m.type === 'room:updated' && m.room.players.length === 2);

    wsHost.send(JSON.stringify({ type: 'room:start' }));
    const startH = await wsHost.nextMsg((m) => m.type === 'match:start');
    const startG = await wsGuest.nextMsg((m) => m.type === 'match:start');
    assert.equal(startH.room.mode, 'coop');
    assert.equal(startG.room.players.length, 2);

    // Relay host enemy snapshot to guest & guest hit back to host
    wsHost.send(JSON.stringify({ type: 'coop:enemies', wave: 1, stagePhase: 'enemies', enemies: [{ id: 9, archetype: 'field_tech', x: 700, y: 660, hp: 96, maxHp: 96 }] }));
    const synced = await wsGuest.nextMsg((m) => m.type === 'coop:enemies');
    assert.equal(synced.enemies[0].archetype, 'field_tech');

    wsGuest.send(JSON.stringify({ type: 'coop:hitEnemy', targetEntityId: 9, damage: 45, knockbackX: 120, knockbackY: -80, heavy: false }));
    const hitMsg = await wsHost.nextMsg((m) => m.type === 'coop:hitEnemy');
    assert.equal(hitMsg.damage, 45);
    assert.equal(hitMsg.targetEntityId, 9);
  } finally {
    wsHost?.close();
    wsGuest?.close();
    await app.stop();
  }
});

test('WebSocket PvP 1v1 Best-of-3 enforces damage cap, round reset, match victory, and ranking update', async () => {
  const app = createAppServer({
    dbPath: ':memory:',
    port: 0,
    jwtSecret: 'test-secret-key',
    roundResetMs: 60
  });
  const addr = await app.start();
  const base = `http://127.0.0.1:${addr.port}`;
  const wsBase = `ws://127.0.0.1:${addr.port}/ws`;

  let ws1;
  let ws2;
  try {
    const p1 = await (
      await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nick: 'PvpChamp', password: 'pass1234' })
      })
    ).json();
    const p2 = await (
      await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nick: 'PvpChallenger', password: 'pass1234' })
      })
    ).json();

    ws1 = await connectWs(`${wsBase}?token=${encodeURIComponent(p1.token)}`);
    ws2 = await connectWs(`${wsBase}?token=${encodeURIComponent(p2.token)}`);

    ws1.send(JSON.stringify({ type: 'room:create', mode: 'pvp', heroId: 'paulo', petId: 'gilbert' }));
    const joined = await ws1.nextMsg((m) => m.type === 'room:joined');
    const code = joined.room.code;

    ws2.send(JSON.stringify({ type: 'room:join', code, heroId: 'bruno', petId: 'joao' }));
    await ws2.nextMsg((m) => m.type === 'room:joined');
    await ws1.nextMsg((m) => m.type === 'room:updated' && m.room.players.length === 2);

    ws1.send(JSON.stringify({ type: 'room:start' }));
    await ws1.nextMsg((m) => m.type === 'match:start');
    await ws2.nextMsg((m) => m.type === 'match:start');

    // Attacker tries sending excessive damage (9999) -> server clamps safely to 95
    ws1.send(JSON.stringify({ type: 'pvp:hit', damage: 9999, knockbackX: 250, knockbackY: -120, heavy: true }));
    const takeHit = await ws2.nextMsg((m) => m.type === 'pvp:takeHit');
    assert.equal(takeHit.damage, 95);

    // Player 2 suffers Round 1 KO -> Round 2 resets cleanly
    ws2.send(JSON.stringify({ type: 'pvp:ko' }));
    const rOver = await ws1.nextMsg((m) => m.type === 'pvp:roundOver');
    assert.equal(rOver.nextRound, 2);
    await ws2.nextMsg((m) => m.type === 'pvp:roundReset');
    await ws1.nextMsg((m) => m.type === 'pvp:roundReset');

    // Player 2 suffers Round 2 KO -> Best-of-3 Match Victory for PvpChamp!
    ws2.send(JSON.stringify({ type: 'pvp:ko' }));
    const mEnd = await ws1.nextMsg((m) => m.type === 'pvp:matchEnd');
    assert.equal(mEnd.winnerNick, 'PvpChamp');
    assert.equal(mEnd.loserNick, 'PvpChallenger');

    const { leaderboard } = await (await fetch(`${base}/api/ranking`)).json();
    const champRow = leaderboard.find((r) => r.nick === 'PvpChamp');
    const loserRow = leaderboard.find((r) => r.nick === 'PvpChallenger');
    assert.equal(champRow.pvpWins, 1);
    assert.equal(loserRow.pvpLosses, 1);
  } finally {
    ws1?.close();
    ws2?.close();
    await app.stop();
  }
});
