/**
 * @file db.js
 * @description SQLite persistence layer using Node's built-in `node:sqlite` (`DatabaseSync`)
 * for player accounts (nick + scrypt hash), Solo/Coop runs, PvP records, and online ranking.
 */

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Format a database user row cleanly for API responses (strips password hash).
 * @param {object | undefined} row - Raw SQLite user row.
 * @returns {object | null} Sanitized public user profile.
 */
export function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    nick: row.nick,
    bestScore: row.best_score ?? 0,
    bestStage: row.best_stage ?? 0,
    bestCombo: row.best_combo ?? 0,
    pvpWins: row.pvp_wins ?? 0,
    pvpLosses: row.pvp_losses ?? 0,
    coopClears: row.coop_clears ?? 0,
    createdAt: row.created_at
  };
}

/**
 * Initialize SQLite database schema and return typed repository operations.
 * @param {string} [dbPath='./data/noc_warriors.db'] - File path or `':memory:'`.
 */
export function createDatabase(dbPath = './data/noc_warriors.db') {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nick TEXT NOT NULL,
      nick_lower TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      best_score INTEGER NOT NULL DEFAULT 0,
      best_stage INTEGER NOT NULL DEFAULT 0,
      best_combo INTEGER NOT NULL DEFAULT 0,
      pvp_wins INTEGER NOT NULL DEFAULT 0,
      pvp_losses INTEGER NOT NULL DEFAULT 0,
      coop_clears INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      nick TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'solo',
      hero_id TEXT NOT NULL,
      pet_id TEXT NOT NULL,
      stage INTEGER NOT NULL DEFAULT 1,
      stages_cleared INTEGER NOT NULL DEFAULT 0,
      score INTEGER NOT NULL DEFAULT 0,
      best_combo INTEGER NOT NULL DEFAULT 0,
      enemies_defeated INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_users_ranking
      ON users(best_score DESC, pvp_wins DESC, best_stage DESC);
    CREATE INDEX IF NOT EXISTS idx_runs_user ON runs(user_id, created_at DESC);
  `);

  const stmtInsertUser = db.prepare(`
    INSERT INTO users (nick, nick_lower, password_hash, created_at)
    VALUES (?, ?, ?, ?)
  `);
  const stmtFindByNick = db.prepare('SELECT * FROM users WHERE nick_lower = ?');
  const stmtFindById = db.prepare('SELECT * FROM users WHERE id = ?');

  const stmtInsertRun = db.prepare(`
    INSERT INTO runs (
      user_id, nick, mode, hero_id, pet_id, stage, stages_cleared,
      score, best_combo, enemies_defeated, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const stmtUpdateUserBest = db.prepare(`
    UPDATE users
    SET
      best_score = MAX(best_score, ?),
      best_stage = MAX(best_stage, ?),
      best_combo = MAX(best_combo, ?),
      coop_clears = coop_clears + ?
    WHERE id = ?
  `);

  const stmtAddPvpWin = db.prepare(
    'UPDATE users SET pvp_wins = pvp_wins + 1 WHERE id = ?'
  );
  const stmtAddPvpLoss = db.prepare(
    'UPDATE users SET pvp_losses = pvp_losses + 1 WHERE id = ?'
  );

  const stmtLeaderboard = db.prepare(`
    SELECT
      id, nick, best_score, best_stage, best_combo, pvp_wins, pvp_losses, coop_clears,
      (best_score + pvp_wins * 350) AS rating
    FROM users
    WHERE best_score > 0 OR pvp_wins > 0 OR pvp_losses > 0 OR coop_clears > 0
    ORDER BY rating DESC, best_score DESC, pvp_wins DESC, best_combo DESC
    LIMIT ?
  `);

  return {
    db,

    createUser(nick, passwordHash) {
      const now = Date.now();
      const nickLower = nick.toLowerCase();
      const info = stmtInsertUser.run(nick, nickLower, passwordHash, now);
      return sanitizeUser(stmtFindById.get(info.lastInsertRowid));
    },

    findRawUserByNick(nick) {
      return stmtFindByNick.get(String(nick).trim().toLowerCase()) ?? null;
    },

    findUserById(userId) {
      return sanitizeUser(stmtFindById.get(userId));
    },

    recordRun({
      userId,
      nick,
      mode = 'solo',
      heroId = 'cledenir',
      petId = 'gilbert',
      stage = 1,
      stagesCleared = 0,
      score = 0,
      bestCombo = 0,
      enemiesDefeated = 0
    }) {
      const safeMode = String(mode).slice(0, 16) || 'solo';
      const safeStage = Math.max(1, Math.min(999, Math.floor(Number(stage) || 1)));
      const safeCleared = Math.max(0, Math.min(999, Math.floor(Number(stagesCleared) || 0)));
      const safeScore = Math.max(0, Math.min(10_000_000, Math.floor(Number(score) || 0)));
      const safeCombo = Math.max(0, Math.min(9999, Math.floor(Number(bestCombo) || 0)));
      const safeKills = Math.max(0, Math.min(99999, Math.floor(Number(enemiesDefeated) || 0)));

      stmtInsertRun.run(
        userId,
        nick,
        safeMode,
        String(heroId).slice(0, 24),
        String(petId).slice(0, 24),
        safeStage,
        safeCleared,
        safeScore,
        safeCombo,
        safeKills,
        Date.now()
      );

      const coopBonus = safeMode.startsWith('coop') ? safeCleared : 0;
      stmtUpdateUserBest.run(safeScore, safeStage, safeCombo, coopBonus, userId);

      return this.findUserById(userId);
    },

    recordPvpResult({ winnerId, loserId }) {
      if (winnerId) stmtAddPvpWin.run(winnerId);
      if (loserId) stmtAddPvpLoss.run(loserId);
    },

    getLeaderboard(limit = 25) {
      const clamped = Math.max(1, Math.min(100, Math.floor(Number(limit) || 25)));
      return stmtLeaderboard.all(clamped).map((row, idx) => ({
        rank: idx + 1,
        id: row.id,
        nick: row.nick,
        bestScore: row.best_score,
        bestStage: row.best_stage,
        bestCombo: row.best_combo,
        pvpWins: row.pvp_wins,
        pvpLosses: row.pvp_losses,
        coopClears: row.coop_clears,
        rating: row.rating
      }));
    },

    close() {
      db.close();
    }
  };
}
