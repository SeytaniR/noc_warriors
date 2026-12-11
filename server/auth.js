/**
 * @file auth.js
 * @description Password hashing (`scryptSync` + salt + timingSafeEqual), credential
 * validation, and compact HMAC-SHA256 stateless token helpers for NOC Warriors Online.
 */

import crypto from 'node:crypto';

const NICK_RE = /^[a-zA-Z0-9_.-]{3,20}$/;

/**
 * Normalize and validate nick + password credentials.
 * @param {string} rawNick - Player nickname.
 * @param {string} rawPassword - Account password.
 * @returns {{ ok: boolean, nick?: string, error?: string }} Validation result.
 */
export function validateCredentials(rawNick, rawPassword) {
  const nick = typeof rawNick === 'string' ? rawNick.trim() : '';
  const password = typeof rawPassword === 'string' ? rawPassword : '';

  if (!NICK_RE.test(nick)) {
    return { ok: false, error: 'invalid_nick' };
  }
  if (password.length < 4 || password.length > 64) {
    return { ok: false, error: 'invalid_password' };
  }
  return { ok: true, nick };
}

/**
 * Derive a salted scrypt hash suitable for persistent storage.
 * @param {string} password - Plaintext password.
 * @returns {string} Encoded `salt:hash` string.
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Constant-time verification of a plaintext password against a stored scrypt hash.
 * @param {string} password - Candidate plaintext password.
 * @param {string} storedHash - Stored `salt:hash` string.
 * @returns {boolean} True if matching.
 */
export function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

/**
 * Sign a compact HMAC-SHA256 JWT token.
 * @param {object} payload - Token claims (`sub`, `nick`).
 * @param {string} secret - HMAC signing secret.
 * @param {number} [ttlSeconds=1209600] - Expiration lifetime (default 14 days).
 * @returns {string} Compact signed JWT.
 */
export function signToken(payload, secret, ttlSeconds = 60 * 60 * 24 * 14) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, iat: now, exp: now + ttlSeconds })
  ).toString('base64url');
  const data = `${header}.${body}`;
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

/**
 * Verify and decode a signed HMAC-SHA256 JWT token.
 * @param {string} token - Encoded JWT string.
 * @param {string} secret - HMAC verification secret.
 * @returns {object | null} Decoded payload if authentic and unexpired, else null.
 */
export function verifyToken(token, secret) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, body, sig] = parts;
  const data = `${header}.${body}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(data).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp === 'number' && parsed.exp < now) return null;
    return parsed;
  } catch {
    return null;
  }
}
