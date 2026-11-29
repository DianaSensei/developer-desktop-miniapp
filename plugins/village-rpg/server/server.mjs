#!/usr/bin/env node
// Reference game server for Village RPG's ONLINE mode.
//
// Dependency-free (node:http + node:crypto) so it runs with a bare `node`:
//
//   node plugins/village-rpg/server/server.mjs              # port 8787, ./village-rpg-data.json
//   PORT=9000 DATA_FILE=/var/lib/vrpg.json node .../server.mjs
//
// It is a starting point, not a production backend: one JSON file, one
// process, no rate limiting. What it does get right, because the client
// depends on it:
//   - passwords are stored as scrypt hashes, never in clear text;
//   - session tokens are random 32-byte values, stored only as SHA-256 hashes;
//   - saves use optimistic concurrency: PUT carries `expectedRevision`, and a
//     mismatch answers 409 with the stored copy (two devices, one account);
//   - the server, not the client, assigns `revision` and `updatedAt`.
//
// The game is client-authoritative: the server stores whatever valid-looking
// save the client sends. That is fine for co-op/single-player progress sync;
// anything competitive (leaderboards, trading) needs game logic on the server.

import { createServer as createHttpServer } from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// The client's current save schema; schema-1 saves are still accepted (no village yet).
const SAVE_SCHEMA = 2;
const MAX_BODY_BYTES = 300 * 1024; // save cap is 256 KiB + envelope
const TOKEN_TTL_MS = 30 * 24 * 3600 * 1000;
const USERNAME = /^[a-zA-Z0-9_.-]{3,32}$/;

function hashPassword(password, salt = randomBytes(16)) {
  const hash = scryptSync(password, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [saltHex, hashHex] = stored.split(':');
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(expected, actual);
}

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

function validSave(save) {
  if (typeof save !== 'object' || save === null || Array.isArray(save)) return 'save must be an object';
  if (save.schema !== 1 && save.schema !== SAVE_SCHEMA) return `unsupported schema ${save.schema}`;
  if (save.village != null && (typeof save.village !== 'object' || Array.isArray(save.village))) return 'bad village';
  const p = save.player;
  if (typeof p !== 'object' || p === null) return 'missing player';
  if (typeof p.name !== 'string' || !p.name) return 'bad player.name';
  for (const k of ['level', 'xp', 'hp', 'maxHp', 'mp', 'maxMp', 'gold']) {
    if (typeof p[k] !== 'number' || !Number.isFinite(p[k]) || p[k] < 0) return `bad player.${k}`;
  }
  if (!Array.isArray(save.inventory) || !Array.isArray(save.hotbar) || !Array.isArray(save.lootTaken)) {
    return 'bad inventory/hotbar/lootTaken';
  }
  return null;
}

/** JSON-file store. Writes go to a temp file then rename, so a crash never leaves half a file. */
export function createStore(file) {
  let db = { users: {}, sessions: {} };
  if (file && existsSync(file)) db = JSON.parse(readFileSync(file, 'utf-8'));
  const persist = () => {
    if (!file) return;
    writeFileSync(`${file}.tmp`, JSON.stringify(db));
    renameSync(`${file}.tmp`, file);
  };
  return { db, persist };
}

export function createServer({ dataFile = null, now = () => Date.now() } = {}) {
  const { db, persist } = createStore(dataFile);

  const issueToken = (username) => {
    const token = randomBytes(32).toString('base64url');
    db.sessions[sha256(token)] = { username, expires: now() + TOKEN_TTL_MS };
    persist();
    return token;
  };

  const userFromRequest = (req) => {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? '');
    if (!m) return null;
    const key = sha256(m[1]);
    const session = db.sessions[key];
    if (!session) return null;
    if (session.expires < now()) {
      delete db.sessions[key];
      persist();
      return null;
    }
    return db.users[session.username] ? session.username : null;
  };

  const send = (res, status, body) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      // The desktop app goes through tauri-plugin-http (no CORS); these headers
      // only matter when the plugin runs in DevTool's web build (`npm run dev`).
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    });
    res.end(body === undefined ? '' : JSON.stringify(body));
  };

  const readBody = (req) =>
    new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (c) => {
        size += c.length;
        if (size > MAX_BODY_BYTES) {
          reject(Object.assign(new Error('body too large'), { status: 413 }));
          req.destroy();
          return;
        }
        chunks.push(c);
      });
      req.on('end', () => {
        try {
          resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf-8')) : {});
        } catch {
          reject(Object.assign(new Error('invalid JSON'), { status: 400 }));
        }
      });
      req.on('error', reject);
    });

  const routes = {
    'GET /api/health': async () => [200, { ok: true }],

    'POST /api/register': async (req) => {
      const { username, password } = await readBody(req);
      if (typeof username !== 'string' || !USERNAME.test(username)) {
        return [400, { error: 'username must be 3–32 letters, digits, _ . -' }];
      }
      if (typeof password !== 'string' || password.length < 8) {
        return [400, { error: 'password must be at least 8 characters' }];
      }
      if (db.users[username]) return [409, { error: 'username taken' }];
      db.users[username] = { password: hashPassword(password), save: null };
      persist();
      return [201, { username, token: issueToken(username) }];
    },

    'POST /api/login': async (req) => {
      const { username, password } = await readBody(req);
      const user = typeof username === 'string' ? db.users[username] : undefined;
      if (!user || typeof password !== 'string' || !verifyPassword(password, user.password)) {
        return [401, { error: 'wrong username or password' }];
      }
      return [200, { username, token: issueToken(username) }];
    },

    'GET /api/save': async (req) => {
      const username = userFromRequest(req);
      if (!username) return [401, { error: 'not signed in' }];
      const save = db.users[username].save;
      return save ? [200, { save }] : [404, { error: 'no save yet' }];
    },

    'PUT /api/save': async (req) => {
      const username = userFromRequest(req);
      if (!username) return [401, { error: 'not signed in' }];
      const { save, expectedRevision } = await readBody(req);
      const problem = validSave(save);
      if (problem) return [400, { error: problem }];
      const current = db.users[username].save;
      const currentRevision = current ? current.revision : 0;
      if (expectedRevision !== currentRevision) return [409, { error: 'revision mismatch', save: current }];
      const stored = { ...save, revision: currentRevision + 1, updatedAt: new Date(now()).toISOString() };
      db.users[username].save = stored;
      persist();
      return [200, { save: stored }];
    },
  };

  return createHttpServer(async (req, res) => {
    if (req.method === 'OPTIONS') return send(res, 204);
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    const handler = routes[`${req.method} ${path}`];
    if (!handler) return send(res, 404, { error: 'not found' });
    try {
      const [status, body] = await handler(req);
      send(res, status, body);
    } catch (e) {
      send(res, e.status ?? 500, { error: e.status ? e.message : 'internal error' });
      if (!e.status) console.error(e);
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT ?? 8787);
  const dataFile = process.env.DATA_FILE ?? 'village-rpg-data.json';
  createServer({ dataFile }).listen(port, () => {
    console.log(`Village RPG server on http://localhost:${port} (data: ${dataFile})`);
  });
}
