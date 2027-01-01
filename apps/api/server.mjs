import {newsletter} from './newsletter.mjs';
import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {createHmac, createHash, randomBytes, timingSafeEqual} from 'node:crypto';
import bcrypt from 'bcrypt';

const dir = process.env.DATA_DIR || new URL('../../.data/', import.meta.url).pathname;
mkdirSync(dir, {recursive: true});
const db = new DatabaseSync(`${dir}/philoshelf.sqlite`);
db.exec(`
CREATE TABLE IF NOT EXISTS books_2027(
  id INTEGER PRIMARY KEY,
  reader TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS links(
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Keşfet',
  position INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS settings(
  id INTEGER PRIMARY KEY CHECK(id=1),
  name TEXT NOT NULL,
  bio TEXT NOT NULL
);
INSERT OR IGNORE INTO settings VALUES(
  1,
  'Philoshelf',
  'Bir kitap, bir fikir, yeni bir bakış. Düşünce dünyamıza hoş geldin.'
);
CREATE TABLE IF NOT EXISTS admins(
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS refresh_tokens(
  id INTEGER PRIMARY KEY,
  admin_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(admin_id) REFERENCES admins(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS series_config(
  id INTEGER PRIMARY KEY CHECK(id=1),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 15,
  total_days INTEGER NOT NULL DEFAULT 30
);
INSERT OR IGNORE INTO series_config VALUES(
  1,
  '15 Dakikalık Seri',
  '30 gün boyunca her gün 15 dakika. Düzenli okuma ve düşünme yolculuğunu adım adım takip et.',
  15,
  30
);
CREATE TABLE IF NOT EXISTS series_days(
  day INTEGER PRIMARY KEY CHECK(day >= 1 AND day <= 30),
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 15,
  published INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS user_avatars(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  pixels BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS user_refresh_tokens(
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS user_series_progress(
  user_id INTEGER NOT NULL,
  day INTEGER NOT NULL CHECK(day >= 1 AND day <= 30),
  completed_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(user_id, day),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
`);
// Add fields in place so previous recommendations keep their IDs and owners.
const columns = db.prepare('PRAGMA table_info(books_2027)').all();
for (const [name, definition] of Object.entries({
  reason: "TEXT NOT NULL DEFAULT ''",
  guest_name: 'TEXT',
  user_id: 'INTEGER REFERENCES users(id) ON DELETE SET NULL',
  created_at: 'TEXT',
})) {
  if (!columns.some(column => column.name === name)) {
    db.exec(`ALTER TABLE books_2027 ADD COLUMN ${name} ${definition}`);
  }
}

const seedDayStmt = db.prepare(
  'INSERT OR IGNORE INTO series_days(day, title, description, url, duration_minutes, published) VALUES (?, ?, ?, ?, ?, ?)'
);
for (let d = 1; d <= 30; d++) {
  seedDayStmt.run(d, `${d}. Gün`, '', '', 15, 1);
}

const ACCESS_TTL_SEC = 15 * 60;
const REFRESH_TTL_SEC = 30 * 24 * 60 * 60;
const AUTH_SECRET = process.env.AUTH_SECRET || randomBytes(32).toString('hex');
if (!process.env.AUTH_SECRET) {
  console.log('AUTH_SECRET tanımlı değil; bu oturum için geçici imza anahtarı üretildi.');
}

// Seed: bcrypt hash of Sarikedi98! (cost 12). Plain password is not stored.
const SEED_EMAIL = 'altuncansu98@gmail.com';
const SEED_PASSWORD_HASH = '$2b$12$20EKr5lymQSGsj5.e./WJ.JoTqfcTRDFCzqzlBaK0B38rXyt7g.Pq';
if (!db.prepare('SELECT id FROM admins WHERE email = ?').get(SEED_EMAIL)) {
  db.prepare('INSERT INTO admins(email, password_hash) VALUES (?, ?)').run(SEED_EMAIL, SEED_PASSWORD_HASH);
  console.log(`Yönetici seed edildi: ${SEED_EMAIL}`);
}

function b64urlJson(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function signToken(subject, typ) {
  const header = b64urlJson({alg: 'HS256', typ: 'JWT'});
  const now = Math.floor(Date.now() / 1000);
  const payload = b64urlJson({
    sub: String(subject.id),
    email: subject.email,
    typ,
    iat: now,
    exp: now + ACCESS_TTL_SEC,
  });
  const data = `${header}.${payload}`;
  const sig = createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function signAccessToken(admin) {
  return signToken(admin, 'access');
}

function signUserAccessToken(user) {
  return signToken(user, 'user_access');
}

function verifyToken(token, expectedTyp) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const data = `${header}.${payload}`;
  const expected = createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  let body;
  try {
    body = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (body.typ !== expectedTyp || !body.sub || !body.exp) return null;
  if (body.exp < Math.floor(Date.now() / 1000)) return null;
  return body;
}

function verifyAccessToken(token) {
  return verifyToken(token, 'access');
}

function verifyUserAccessToken(token) {
  return verifyToken(token, 'user_access');
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function issueRefreshToken(adminId) {
  const token = randomBytes(32).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  db.prepare(
    'INSERT INTO refresh_tokens(admin_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(adminId, hashToken(token), now + REFRESH_TTL_SEC, now);
  return token;
}

function revokeRefreshToken(token) {
  db.prepare('DELETE FROM refresh_tokens WHERE token_hash = ?').run(hashToken(token));
}

function rotateRefreshToken(oldToken) {
  const row = db.prepare(
    'SELECT id, admin_id, expires_at FROM refresh_tokens WHERE token_hash = ?'
  ).get(hashToken(oldToken));
  if (!row) return null;
  if (row.expires_at < Math.floor(Date.now() / 1000)) {
    db.prepare('DELETE FROM refresh_tokens WHERE id = ?').run(row.id);
    return null;
  }
  db.prepare('DELETE FROM refresh_tokens WHERE id = ?').run(row.id);
  const admin = db.prepare('SELECT id, email FROM admins WHERE id = ?').get(row.admin_id);
  if (!admin) return null;
  return {
    accessToken: signAccessToken(admin),
    refreshToken: issueRefreshToken(admin.id),
  };
}

function issueUserRefreshToken(userId) {
  const token = randomBytes(32).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  db.prepare(
    'INSERT INTO user_refresh_tokens(user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(userId, hashToken(token), now + REFRESH_TTL_SEC, now);
  return token;
}

function revokeUserRefreshToken(token) {
  db.prepare('DELETE FROM user_refresh_tokens WHERE token_hash = ?').run(hashToken(token));
}

function rotateUserRefreshToken(oldToken) {
  const row = db.prepare(
    'SELECT id, user_id, expires_at FROM user_refresh_tokens WHERE token_hash = ?'
  ).get(hashToken(oldToken));
  if (!row) return null;
  if (row.expires_at < Math.floor(Date.now() / 1000)) {
    db.prepare('DELETE FROM user_refresh_tokens WHERE id = ?').run(row.id);
    return null;
  }
  db.prepare('DELETE FROM user_refresh_tokens WHERE id = ?').run(row.id);
  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(row.user_id);
  if (!user) return null;
  return {
    accessToken: signUserAccessToken(user),
    refreshToken: issueUserRefreshToken(user.id),
    user,
  };
}

function bearer(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : '';
}

function requireAdmin(req) {
  const payload = verifyAccessToken(bearer(req));
  if (!payload) return null;
  return db.prepare('SELECT id, email FROM admins WHERE id = ?').get(Number(payload.sub));
}

function requireUser(req) {
  const payload = verifyUserAccessToken(bearer(req));
  if (!payload) return null;
  return db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(Number(payload.sub));
}

function getUserProgress(userId) {
  return db
    .prepare('SELECT day, completed_at FROM user_series_progress WHERE user_id = ? ORDER BY day')
    .all(userId);
}

function seriesDayFields(b) {
  if (typeof b.title !== 'string' || b.title.length > 120) {
    throw Error('Gün başlığı 0–120 karakter olmalı');
  }
  if (typeof b.description !== 'string' || b.description.length > 400) {
    throw Error('Açıklama en fazla 400 karakter olmalı');
  }
  let cleanUrl = '';
  if (typeof b.url === 'string' && b.url.trim()) {
    const u = new URL(b.url.trim());
    if (!['https:', 'http:'].includes(u.protocol)) throw Error('Geçerli bir http/https bağlantısı girin');
    if (u.username || u.password) throw Error('Bağlantı kimlik bilgisi içeremez');
    cleanUrl = u.href;
  } else if (b.url !== undefined && typeof b.url !== 'string') {
    throw Error('Bağlantı geçersiz');
  }
  const duration = Number(b.duration_minutes ?? 15);
  if (!Number.isInteger(duration) || duration < 1 || duration > 180) {
    throw Error('Süre 1–180 dakika arasında tam sayı olmalı');
  }
  return [b.title.trim(), b.description.trim(), cleanUrl, duration, b.published ? 1 : 0];
}

async function body(req, limit = 16384) {
  let s = '';
  for await (const c of req) {
    s += c;
    if (s.length > limit) throw Error('İstek çok büyük');
  }
  return JSON.parse(s || '{}');
}

function fields(b) {
  if (typeof b.title !== 'string' || !b.title.trim() || b.title.length > 120) {
    throw Error('Başlık 1–120 karakter olmalı');
  }
  const u = new URL(b.url);
  if (!['https:', 'http:'].includes(u.protocol)) throw Error('Geçerli bir http/https bağlantısı girin');
  if (u.username || u.password) throw Error('Bağlantı kimlik bilgisi içeremez');
  if (
    typeof b.description !== 'string' ||
    b.description.length > 300 ||
    typeof b.category !== 'string' ||
    b.category.length > 50
  ) {
    throw Error('Açıklama veya kategori geçersiz');
  }
  if (!Number.isInteger(b.position) || Math.abs(b.position) > 100000) throw Error('Sıra geçersiz');
  return [
    b.title.trim(),
    b.description.trim(),
    u.href,
    b.category.trim() || 'Keşfet',
    b.position,
    b.active ? 1 : 0,
  ];
}

function isEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 190;
}

// Keep the original reader hash as the first slot for existing recommendations.
function bookKeys(reader) {
  const hash = createHash('sha256').update(reader).digest('hex');
  return [hash, hash + ':2', hash + ':3'];
}

const bulletin = newsletter(db, body);
export const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const send = (status, data) => {
    res.writeHead(status);
    res.end(JSON.stringify(data));
  };
  const path = new URL(req.url, 'http://localhost').pathname;

  try {
    if (path === '/api/health' && req.method === 'GET') return send(200, {ok: true});

    if (path.startsWith('/api/newsletter/')) return await bulletin.publicRoute(req,path,send);
    const bookUser = path === '/api/books/2027' ? requireUser(req) : null;
    if (path === '/api/books/2027' && req.headers.authorization && !bookUser) {
      return send(401, {error:'Oturumun sona erdi. Sayfayı yenile.'});
    }
    if (path === '/api/books/2027' && req.method === 'GET') {
      const reader = req.headers['x-book-reader'];
      const keys = reader ? bookKeys(reader) : [];
      const rows = db.prepare('SELECT id,title,author,reason,reader,user_id,guest_name FROM books_2027 ORDER BY id DESC').all();
      return send(200, rows.map(({reader,user_id,guest_name,...book}) => {
        const mine = bookUser ? user_id === bookUser.id : !user_id && keys.includes(reader);
        if (!mine) return book;
        return bookUser ? {...book,mine:true} : {...book,mine:true,guestName:guest_name};
      }));
    }
    if (path === '/api/books/2027' && req.method === 'DELETE') {
      const data = await body(req);
      if (!Number.isSafeInteger(data?.id)) return send(400, {error:'Geçersiz öneri.'});
      const result = bookUser
        ? db.prepare('DELETE FROM books_2027 WHERE id=? AND user_id=?').run(data.id,bookUser.id)
        : typeof data.reader === 'string' && /^[a-f0-9-]{36}$/i.test(data.reader)
          ? db.prepare('DELETE FROM books_2027 WHERE id=? AND user_id IS NULL AND reader IN (?,?,?)')
              .run(data.id,...bookKeys(data.reader))
          : null;
      return result?.changes ? send(200,{ok:true}) : send(404,{error:'Öneri bulunamadı veya sana ait değil.'});
    }
    if (path === '/api/books/2027' && req.method === 'POST') {
      const data = await body(req);
      const clean = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
      const title = clean(data?.title);
      const author = clean(data?.author);
      const reason = typeof data?.reason === 'string' ? data.reason.trim() : '';
      if (!reason || reason.length > 500) {
        return send(400, {error: 'Kitabı neden önerdiğini en fazla 500 karakterle yaz.'});
      }
      const reader = clean(data?.reader);
      if (!/^[a-f0-9-]{36}$/i.test(reader) || !title || title.length > 120 || !author || author.length > 80) {
        return send(400, {error: 'Kitap adını ve yazarı kontrol et.'});
      }
      const guest = bookUser ? null : clean(data?.guestName);
      if (!bookUser && (!guest || guest.length > 80)) return send(400,{error:'Adını veya rumuzunu yaz.'});
      const userId = bookUser?.id ?? null;
      const keys = bookKeys(reader);
      if (data.id !== undefined) {
        if (!Number.isSafeInteger(data.id)) return send(400, {error:'Geçersiz öneri.'});
        const edited = db.prepare(`
          UPDATE books_2027 SET title=?, author=?, reason=?, guest_name=?
          WHERE id=? AND user_id IS ? AND (? IS NOT NULL OR reader IN (?,?,?)) RETURNING id,title,author,reason
        `).get(title, author, reason, guest, data.id, userId, userId, ...keys);
        return edited ? send(200, edited) : send(404, {error:'Öneri bulunamadı.'});
      }
      const book = bookUser ? db.prepare(`
        INSERT INTO books_2027(reader,title,author,reason,user_id,created_at)
        SELECT lower(hex(randomblob(32))),?,?,?,?,datetime('now')
        WHERE (SELECT count(*) FROM books_2027 WHERE user_id=?) < 3
        RETURNING id,title,author,reason
      `).get(title, author, reason, userId, userId) : db.prepare(`
        WITH slots(token) AS (VALUES (?), (?), (?))
        INSERT INTO books_2027(reader,title,author,reason,guest_name,created_at)
        SELECT token,?,?,?,?,datetime('now') FROM slots WHERE token NOT IN (SELECT reader FROM books_2027)
        LIMIT 1 RETURNING id,title,author,reason
      `).get(...keys, title, author, reason, guest);
      if (!book) return send(409, {error:'Üç öneri hakkını kullandın. Mevcut önerilerini düzenleyebilirsin.'});
      return send(200, book);
    }

    if (path === '/api/public' && req.method === 'GET') {
      return send(200, {
        newsletterReady: bulletin.ready,
        profile: db.prepare('SELECT name, bio FROM settings WHERE id = 1').get(),
        links: db.prepare('SELECT * FROM links WHERE active = 1 ORDER BY position, id').all(),
        series: db.prepare('SELECT title, duration_minutes, total_days FROM series_config WHERE id = 1').get(),
      });
    }

    if (path === '/api/series' && req.method === 'GET') {
      const config = db
        .prepare('SELECT title, subtitle, duration_minutes, total_days FROM series_config WHERE id = 1')
        .get();
      const rawDays = db
        .prepare('SELECT day, title, description, url, duration_minutes, published FROM series_days ORDER BY day')
        .all();
      const days = rawDays.map((row) =>
        row.published
          ? row
          : {
              day: row.day,
              title: '',
              description: '',
              url: '',
              duration_minutes: row.duration_minutes,
              published: 0,
            }
      );
      const user = requireUser(req);
      return send(200, {
        config,
        days,
        user: user || null,
        progress: user ? getUserProgress(user.id) : [],
      });
    }

    if (path === '/api/me/avatar') {
      const user = requireUser(req);
      if (!user) return send(401, {error:'Oturumun sona erdi. Sayfayı yenile.'});
      if (req.method === 'GET') {
        const row = db.prepare('SELECT pixels FROM user_avatars WHERE user_id=?').get(user.id);
        return send(200, {pixels:row ? Buffer.from(row.pixels).toString('base64') : null});
      }
      if (req.method === 'DELETE') {
        db.prepare('DELETE FROM user_avatars WHERE user_id=?').run(user.id);
        return send(200, {ok:true});
      }
      if (req.method === 'PUT') {
        // Store only fixed-size RGBA pixels, never uploaded files or their metadata.
        const {pixels} = await body(req, 115000);
        if (typeof pixels !== 'string' || pixels.length !== 144*144*4/3*4 ||
            !/^[A-Za-z0-9+/]+$/.test(pixels)) {
          return send(400, {error:'Geçersiz fotoğraf.'});
        }
        db.prepare('INSERT INTO user_avatars(user_id,pixels) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET pixels=excluded.pixels')
          .run(user.id,Buffer.from(pixels,'base64'));
        return send(200, {ok:true});
      }
      return send(405, {error:'Geçersiz işlem.'});
    }

    if (path === '/api/auth/register' && req.method === 'POST') {
      const b = await body(req);
      const name = typeof b.name === 'string' ? b.name.trim() : '';
      const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
      if (!name || name.length > 80) {
        return send(400, {error: 'Ad 1–80 karakter olmalı'});
      }
      if (!isEmail(email) || typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 200) {
        return send(400, {error: 'Geçerli bir e-posta ve en az 8 karakterli şifre girin'});
      }
      const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (exists) {
        return send(409, {error: 'Bu e-posta ile zaten bir hesap var'});
      }
      const passwordHash = await bcrypt.hash(b.password, 10);
      const result = db
        .prepare('INSERT INTO users(name, email, password_hash) VALUES (?, ?, ?)')
        .run(name, email, passwordHash);
      const user = {id: Number(result.lastInsertRowid), name, email};
      return send(201, {
        accessToken: signUserAccessToken(user),
        refreshToken: issueUserRefreshToken(user.id),
        expiresIn: ACCESS_TTL_SEC,
        user,
      });
    }

    if (path === '/api/auth/login' && req.method === 'POST') {
      const b = await body(req);
      if (!isEmail(b.email) || typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 200) {
        return send(400, {error: 'E-posta veya şifre geçersiz'});
      }
      const user = db
        .prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?')
        .get(String(b.email).trim().toLowerCase());
      if (!user || !(await bcrypt.compare(b.password, user.password_hash))) {
        return send(401, {error: 'E-posta veya şifre hatalı'});
      }
      const safeUser = {id: user.id, name: user.name, email: user.email};
      return send(200, {
        accessToken: signUserAccessToken(safeUser),
        refreshToken: issueUserRefreshToken(safeUser.id),
        expiresIn: ACCESS_TTL_SEC,
        user: safeUser,
      });
    }

    if (path === '/api/auth/refresh' && req.method === 'POST') {
      const b = await body(req);
      if (typeof b.refreshToken !== 'string' || !b.refreshToken) {
        return send(400, {error: 'Yenileme anahtarı gerekli'});
      }
      const rotated = rotateUserRefreshToken(b.refreshToken);
      if (!rotated) return send(401, {error: 'Oturum süresi dolmuş, lütfen tekrar giriş yapın'});
      return send(200, {...rotated, expiresIn: ACCESS_TTL_SEC});
    }

    if (path === '/api/auth/logout' && req.method === 'POST') {
      const b = await body(req);
      if (typeof b.refreshToken === 'string' && b.refreshToken) revokeUserRefreshToken(b.refreshToken);
      return send(200, {ok: true});
    }

    if (path === '/api/series/progress' && req.method === 'GET') {
      const user = requireUser(req);
      if (!user) return send(401, {error: 'İlerlemeyi görmek için giriş yapın'});
      return send(200, {user, progress: getUserProgress(user.id)});
    }

    if (path === '/api/series/progress' && req.method === 'DELETE') {
      const user = requireUser(req);
      if (!user) return send(401, {error: 'Oturum gerekli'});
      db.prepare('DELETE FROM user_series_progress WHERE user_id = ?').run(user.id);
      return send(200, {ok: true, progress: []});
    }

    const progressMatch = path.match(/^\/api\/series\/progress\/(\d+)$/);
    if (progressMatch && req.method === 'PUT') {
      const user = requireUser(req);
      if (!user) return send(401, {error: 'İlerlemeyi kaydetmek için giriş yapın'});
      const day = Number(progressMatch[1]);
      if (!Number.isInteger(day) || day < 1 || day > 30) {
        return send(400, {error: 'Gün 1–30 arasında olmalı'});
      }
      const b = await body(req);
      const completed = Boolean(b.completed);
      if (completed) {
        const dayRow = db.prepare('SELECT published FROM series_days WHERE day = ?').get(day);
        if (!dayRow || !dayRow.published) {
          return send(400, {error: 'Bu gün henüz yayında değil'});
        }
        db.prepare('INSERT OR IGNORE INTO user_series_progress(user_id, day) VALUES (?, ?)').run(user.id, day);
      } else {
        db.prepare('DELETE FROM user_series_progress WHERE user_id = ? AND day = ?').run(user.id, day);
      }
      return send(200, {ok: true, progress: getUserProgress(user.id)});
    }

    if (path === '/api/admin/login' && req.method === 'POST') {
      const b = await body(req);
      if (!isEmail(b.email) || typeof b.password !== 'string' || b.password.length < 8 || b.password.length > 200) {
        return send(400, {error: 'E-posta veya şifre geçersiz'});
      }
      const admin = db.prepare('SELECT id, email, password_hash FROM admins WHERE email = ?').get(String(b.email).trim().toLowerCase());
      if (!admin || !(await bcrypt.compare(b.password, admin.password_hash))) {
        return send(401, {error: 'E-posta veya şifre hatalı'});
      }
      return send(200, {
        accessToken: signAccessToken(admin),
        refreshToken: issueRefreshToken(admin.id),
        expiresIn: ACCESS_TTL_SEC,
        admin: {id: admin.id, email: admin.email},
      });
    }

    if (path === '/api/admin/refresh' && req.method === 'POST') {
      const b = await body(req);
      if (typeof b.refreshToken !== 'string' || !b.refreshToken) {
        return send(400, {error: 'Yenileme anahtarı gerekli'});
      }
      const tokens = rotateRefreshToken(b.refreshToken);
      if (!tokens) return send(401, {error: 'Yenileme anahtarı geçersiz veya süresi dolmuş'});
      return send(200, {...tokens, expiresIn: ACCESS_TTL_SEC});
    }

    if (path === '/api/admin/logout' && req.method === 'POST') {
      const b = await body(req);
      if (typeof b.refreshToken === 'string' && b.refreshToken) revokeRefreshToken(b.refreshToken);
      return send(200, {ok: true});
    }

    if (!path.startsWith('/api/admin')) return send(404, {error: 'Bulunamadı'});

    const admin = requireAdmin(req);
    if (!admin) return send(401, {error: 'Oturum gerekli'});
    if (path === '/api/admin/newsletter') return await bulletin.admin(req,send);

    const adminBook = path.match(/^\/api\/admin\/books\/2027\/(\d+)$/);
    if (adminBook && req.method === 'DELETE') {
      const expected = await body(req);
      const result = db.prepare(`
        DELETE FROM books_2027 WHERE id=? AND title=? AND author=? AND reason=? AND created_at IS ?
      `).run(Number(adminBook[1]), expected.title, expected.author, expected.reason, expected.created_at ?? null);
      return result.changes ? send(200,{ok:true}) : send(409,{error:'Öneri değişti veya silindi. Listeyi yenile.'});
    }

    if (path === '/api/admin/books/2027' && req.method === 'GET') {
      const books = db.prepare(`
        SELECT b.id,b.title,b.author,b.reason,b.created_at,b.guest_name,
               u.id AS user_id,u.name,u.email
        FROM books_2027 b LEFT JOIN users u ON u.id=b.user_id ORDER BY b.id DESC
      `).all();
      return send(200, {books});
    }

    if (path === '/api/admin/me' && req.method === 'GET') {
      return send(200, {admin: {id: admin.id, email: admin.email}});
    }

    if (path === '/api/admin/links' && req.method === 'GET') {
      return send(200, {
        links: db.prepare('SELECT * FROM links ORDER BY position, id').all(),
        profile: db.prepare('SELECT name, bio FROM settings WHERE id = 1').get(),
      });
    }

    if (path === '/api/admin/profile' && req.method === 'PUT') {
      const b = await body(req);
      if (
        typeof b.name !== 'string' ||
        !b.name.trim() ||
        b.name.length > 80 ||
        typeof b.bio !== 'string' ||
        b.bio.length > 300
      ) {
        throw Error('Profil bilgileri geçersiz');
      }
      db.prepare('UPDATE settings SET name = ?, bio = ? WHERE id = 1').run(b.name.trim(), b.bio.trim());
      return send(200, {ok: true});
    }

    if (path === '/api/admin/links' && req.method === 'POST') {
      const v = fields(await body(req));
      const result = db
        .prepare(
          'INSERT INTO links(title, description, url, category, position, active) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(...v);
      return send(201, {id: Number(result.lastInsertRowid)});
    }

    const match = path.match(/^\/api\/admin\/links\/(\d+)$/);
    if (match && ['PUT', 'DELETE'].includes(req.method)) {
      const id = Number(match[1]);
      const result =
        req.method === 'DELETE'
          ? db.prepare('DELETE FROM links WHERE id = ?').run(id)
          : db
              .prepare(
                'UPDATE links SET title = ?, description = ?, url = ?, category = ?, position = ?, active = ? WHERE id = ?'
              )
              .run(...fields(await body(req)), id);
      return send(result.changes ? 200 : 404, result.changes ? {ok: true} : {error: 'Bağlantı bulunamadı'});
    }

    if (path === '/api/admin/series' && req.method === 'GET') {
      const config = db
        .prepare('SELECT title, subtitle, duration_minutes, total_days FROM series_config WHERE id = 1')
        .get();
      const days = db
        .prepare('SELECT day, title, description, url, duration_minutes, published FROM series_days ORDER BY day')
        .all();
      const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
      const totalCompletions = db.prepare('SELECT COUNT(*) AS count FROM user_series_progress').get().count;
      return send(200, {config, days, stats: {userCount, totalCompletions}});
    }

    if (path === '/api/admin/series/config' && req.method === 'PUT') {
      const b = await body(req);
      const duration = Number(b.duration_minutes ?? 15);
      if (
        typeof b.title !== 'string' ||
        !b.title.trim() ||
        b.title.length > 100 ||
        typeof b.subtitle !== 'string' ||
        b.subtitle.length > 320 ||
        !Number.isInteger(duration) ||
        duration < 1 ||
        duration > 180
      ) {
        throw Error('Seri ayarları geçersiz');
      }
      db.prepare('UPDATE series_config SET title = ?, subtitle = ?, duration_minutes = ? WHERE id = 1').run(
        b.title.trim(),
        b.subtitle.trim(),
        duration
      );
      return send(200, {ok: true});
    }

    const dayMatch = path.match(/^\/api\/admin\/series\/days\/(\d+)$/);
    if (dayMatch && req.method === 'PUT') {
      const day = Number(dayMatch[1]);
      if (!Number.isInteger(day) || day < 1 || day > 30) {
        return send(400, {error: 'Gün 1–30 arasında olmalı'});
      }
      const v = seriesDayFields(await body(req));
      db.prepare(
        'UPDATE series_days SET title = ?, description = ?, url = ?, duration_minutes = ?, published = ? WHERE day = ?'
      ).run(...v, day);
      const updated = db
        .prepare('SELECT day, title, description, url, duration_minutes, published FROM series_days WHERE day = ?')
        .get(day);
      return send(200, {ok: true, day: updated});
    }

    if (path === '/api/admin/users' && req.method === 'GET') {
      const rows = db
        .prepare('SELECT id, name, email, created_at FROM users ORDER BY id DESC')
        .all();
      const progressRows = db
        .prepare('SELECT user_id, day, completed_at FROM user_series_progress ORDER BY day')
        .all();
      const byUser = new Map();
      for (const p of progressRows) {
        let entry = byUser.get(p.user_id);
        if (!entry) {
          entry = {days: [], lastActivity: null};
          byUser.set(p.user_id, entry);
        }
        entry.days.push(p.day);
        if (!entry.lastActivity || p.completed_at > entry.lastActivity) {
          entry.lastActivity = p.completed_at;
        }
      }
      const users = rows.map((u) => {
        const info = byUser.get(u.id);
        return {
          ...u,
          completed_days: info ? info.days : [],
          completed_count: info ? info.days.length : 0,
          last_activity: info ? info.lastActivity : null,
        };
      });
      return send(200, {users});
    }

    const userProgressResetMatch = path.match(/^\/api\/admin\/users\/(\d+)\/progress$/);
    if (userProgressResetMatch && req.method === 'DELETE') {
      const userId = Number(userProgressResetMatch[1]);
      const exists = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
      if (!exists) return send(404, {error: 'Kullanıcı bulunamadı'});
      db.prepare('DELETE FROM user_series_progress WHERE user_id = ?').run(userId);
      return send(200, {ok: true});
    }

    const userDeleteMatch = path.match(/^\/api\/admin\/users\/(\d+)$/);
    if (userDeleteMatch && req.method === 'DELETE') {
      const userId = Number(userDeleteMatch[1]);
      const result = db.prepare('DELETE FROM users WHERE id = ?').run(userId);
      return send(result.changes ? 200 : 404, result.changes ? {ok: true} : {error: 'Kullanıcı bulunamadı'});
    }

    return send(404, {error: 'Bulunamadı'});
  } catch (e) {
    return send(400, {error: e.message || 'Geçersiz istek'});
  }
});

server.listen(Number(process.env.PORT || 3001), '127.0.0.1', () => console.log('Philoshelf API hazır'));
