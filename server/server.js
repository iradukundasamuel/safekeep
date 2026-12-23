import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import payments from './payments.js';

const E = process.env, MB = 1024 * 1024, HERE = import.meta.dirname;
if (!E.JWT_SECRET) throw new Error('Set the JWT_SECRET environment variable');
const db = mysql.createPool({ host: E.DB_HOST, user: E.DB_USER, password: E.DB_PASSWORD, database: E.DB_NAME,
  port: Number(E.DB_PORT) || 3306,
  // MySQL 8 on your own computer needs this to sign in without SSL
  allowPublicKeyRetrieval: ['localhost', '127.0.0.1'].includes(E.DB_HOST),
  ssl: E.DB_SSL === 'true' ? { rejectUnauthorized: true, ...(E.DB_CA && { ca: E.DB_CA }) } : undefined });
const q = async (sql, p = []) => (await db.query(sql, p))[0];
const fail = (status, message) => Object.assign(new Error(message), { status });
const settings = async () => (await q('SELECT free_mb, pro_mb FROM settings WHERE id=1'))[0];
const limitMb = (u, s) => u.role === 'admin' ? 10000 : u.custom_mb ?? (u.plan === 'pro' ? s.pro_mb : s.free_mb);
const used = async (id, c = db) => Number((await c.query('SELECT COALESCE(SUM(size),0) n FROM files WHERE user_id=?', [id]))[0][0].n);

// create any missing tables on startup
for (const sql of readFileSync(path.join(HERE, 'schema.sql'), 'utf8').split(';').filter(x => x.trim())) await q(sql);

try { await q("ALTER TABLE settings ADD contact_phone VARCHAR(30) NOT NULL DEFAULT '0780918335'"); }
catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; }

try { await q("ALTER TABLE users ADD name VARCHAR(100) NOT NULL DEFAULT ''"); }
catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; }

try { await q('ALTER TABLE settings ADD enabled BOOLEAN NOT NULL DEFAULT 1'); }
catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; }
const enabled = async () => !!(await q('SELECT enabled FROM settings WHERE id=1'))[0].enabled;
const OFF = 'SafeKeep is turned off for now. Please try again later.';

// used only to create the first admin; after that the login lives in the database
if (E.ADMIN_EMAIL && E.ADMIN_PASSWORD && !(await q("SELECT id FROM users WHERE role='admin' LIMIT 1")).length) {
  await q("INSERT IGNORE INTO users(email,password,country,phone,role) VALUES(?,?,'-','-','admin')",
    [E.ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(E.ADMIN_PASSWORD, 12)]);
}

const app = express();
app.set('trust proxy', 1); // Render sits in front of the app
app.use(express.json());
app.use(express.static(path.join(HERE, '../client/dist')));
app.get('/healthz', (req, res) => res.send('ok'));

// files that search engines read; the address comes from the host, so it is never typed here
const SITE = (E.APP_URL || E.RENDER_EXTERNAL_URL || 'http://localhost:4000').replace(/\/+$/, '');
app.get('/robots.txt', (req, res) =>
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`));
app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}/</loc></url></urlset>`));
const slow = rateLimit({ windowMs: 15 * 60000, limit: 30 });
// an admin token stops working when the admin password changes
const stamp = u => u.role === 'admin' ? u.password.slice(-12) : undefined;
const token = u => ({ token: jwt.sign({ id: u.id, v: stamp(u) }, E.JWT_SECRET, { expiresIn: '1d' }) });

app.post('/api/register', slow, async (req, res) => {
  if (!await enabled()) throw fail(503, OFF);
  const { name = '', email = '', password = '', country = '', phone = '' } = req.body;
  if (name.trim().length < 2 || name.length > 100 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8 || !country.trim() || !/^\+?[\d\s-]{7,20}$/.test(phone))
    throw fail(400, 'Enter your names, a valid email, a password of 8+ characters, country and phone number');
  try {
    const r = await q('INSERT INTO users(name,email,password,country,phone) VALUES(?,?,?,?,?)',
      [name.trim(), email.toLowerCase(), await bcrypt.hash(password, 12), country.trim(), phone]);
    res.json(token({ id: r.insertId }));
  } catch (e) { throw e.code === 'ER_DUP_ENTRY' ? fail(409, 'That email already has an account') : e; }
});

app.post('/api/login', slow, async (req, res) => {
  const [u] = await q('SELECT * FROM users WHERE email=?', [String(req.body.email).toLowerCase()]);
  if (!u || !(await bcrypt.compare(String(req.body.password), u.password))) throw fail(401, 'Wrong email or password');
  if (u.blocked) throw fail(403, 'This account is blocked');
  if (u.role !== 'admin' && !await enabled()) throw fail(503, OFF);
  res.json(token(u));
});

app.get('/api/contact', async (req, res) =>
  res.json((await q('SELECT contact_phone AS phone, enabled FROM settings WHERE id=1'))[0]));

const pay = await payments(app, q, fail, slow);
pay.open();

app.use('/api', async (req, res, next) => {
  let id, v;
  try { ({ id, v } = jwt.verify(req.headers.authorization?.slice(7), E.JWT_SECRET)); }
  catch { throw fail(401, 'Please sign in'); }
  [req.user] = await q('SELECT * FROM users WHERE id=?', [id]);
  if (!req.user || req.user.blocked) throw fail(401, 'Account unavailable');
  if (stamp(req.user) !== v) throw fail(401, 'Please sign in again');
  if (req.user.role !== 'admin' && !await enabled()) throw fail(503, OFF);
  next();
});

app.get('/api/me', async (req, res) => {
  const { password, ...u } = req.user;
  const s = await settings();
  res.json({ ...u, limit: limitMb(u, s) * MB, used: await used(u.id), pro_mb: s.pro_mb,
    files: await q('SELECT id,name,size,created_at FROM files WHERE user_id=? ORDER BY id DESC', [u.id]) });
});

const MAX_FILE_MB = 5; // one file at a time is held in memory, then saved in MySQL
app.post('/api/files', async (req, res, next) => {
  const max = Math.min(limitMb(req.user, await settings()) * MB - await used(req.user.id), MAX_FILE_MB * MB);
  if (max <= 0) throw fail(413, 'Your storage is full');
  multer({ storage: multer.memoryStorage(), limits: { fileSize: max, files: 1 } }).single('file')(req, res, e =>
    next(e?.code === 'LIMIT_FILE_SIZE' ? fail(413, `The file is too big. You can add up to ${(max / MB).toFixed(1)} MB`) : e));
}, async (req, res) => {
  const f = req.file;
  if (!f) throw fail(400, 'Choose a file');
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    // lock the user row so two uploads at once cannot pass the limit
    await c.query('SELECT id FROM users WHERE id=? FOR UPDATE', [req.user.id]);
    if (await used(req.user.id, c) + f.size > limitMb(req.user, await settings()) * MB) throw fail(413, 'Not enough space for this file');
    const name = Buffer.from(f.originalname, 'latin1').toString('utf8').slice(0, 255);
    const [r] = await c.query("INSERT INTO files(user_id,name,`stored`,size) VALUES(?,?,'',?)", [req.user.id, name, f.size]);
    await c.execute('INSERT INTO file_data(file_id,data) VALUES(?,?)', [r.insertId, f.buffer]);
    await c.commit();
    res.json({ ok: true });
  } catch (e) { await c.rollback(); throw e; }
  finally { c.release(); }
});

const own = async req => {
  const [f] = await q('SELECT * FROM files WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
  if (!f) throw fail(404, 'File not found');
  return f;
};
app.get('/api/files/:id', async (req, res) => {
  const f = await own(req);
  const [d] = await q('SELECT data FROM file_data WHERE file_id=?', [f.id]);
  if (!d) throw fail(404, 'File not found');
  res.attachment(f.name).send(d.data);
});
app.delete('/api/files/:id', async (req, res) => {
  const f = await own(req);
  await q('DELETE FROM files WHERE id=?', [f.id]);
  res.json({ ok: true });
});
pay.secure();

app.use('/api/admin', (req, res, next) => { if (req.user.role !== 'admin') throw fail(403, 'Admins only'); next(); });
app.get('/api/admin', async (req, res) => {
  const s = await settings();
  const users = await q(`SELECT u.id,u.name,email,country,phone,plan,custom_mb,blocked,upgrade_requested,
    (SELECT CONCAT(IF(p.provider='manual', 'Says they paid ', CONCAT('Payment confirmed by ', p.provider, ' of ')), p.amount, ' RWF. Reference: ', p.ref)
      FROM payments p WHERE p.user_id=u.id AND (p.provider='manual' OR p.status='paid') ORDER BY p.id DESC LIMIT 1) paid,
    COALESCE(SUM(f.size),0) used, COUNT(f.id) count FROM users u LEFT JOIN files f ON f.user_id=u.id
    WHERE role='user' GROUP BY u.id ORDER BY upgrade_requested DESC, u.id DESC`);
  const [c] = await q('SELECT contact_phone, enabled FROM settings WHERE id=1');
  res.json({ settings: { ...s, ...c }, users: users.map(u => ({ ...u, used: Number(u.used), limit: limitMb(u, s) })) });
});
app.put('/api/admin/account', slow, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const current = String(req.body.current || ''), password = String(req.body.password || '');
  if (!await bcrypt.compare(current, req.user.password)) throw fail(400, 'Your current password is wrong');
  if (email.length > 190 || !/^\S+@\S+\.\S+$/.test(email)) throw fail(400, 'Enter a valid email');
  if (password && password.length < 8) throw fail(400, 'Use a new password of 8 or more characters');
  const hash = password ? await bcrypt.hash(password, 12) : req.user.password;
  try { await q('UPDATE users SET email=?, password=? WHERE id=?', [email, hash, req.user.id]); }
  catch (e) { throw e.code === 'ER_DUP_ENTRY' ? fail(409, 'That email already has an account') : e; }
  res.json(token({ ...req.user, password: hash }));
});
app.put('/api/admin/contact', async (req, res) => {
  const phone = String(req.body.phone || '').trim();
  if (!/^\+?[\d\s-]{7,20}$/.test(phone)) throw fail(400, 'Enter a valid phone number');
  await q('UPDATE settings SET contact_phone=? WHERE id=1', [phone]);
  res.json({ ok: true });
});
app.put('/api/admin/system', async (req, res) => {
  await q('UPDATE settings SET enabled=? WHERE id=1', [!!req.body.enabled]);
  res.json({ ok: true });
});
const validMb = n => Number.isInteger(n) && n >= 1 && n <= 10000;
app.put('/api/admin/settings', async (req, res) => {
  const { free_mb, pro_mb } = req.body;
  if (!validMb(free_mb) || !validMb(pro_mb)) throw fail(400, 'Use whole numbers from 1 to 10000');
  await q('UPDATE settings SET free_mb=?, pro_mb=? WHERE id=1', [free_mb, pro_mb]);
  res.json({ ok: true });
});
app.put('/api/admin/users/:id', async (req, res) => {
  const [u] = await q("SELECT * FROM users WHERE id=? AND role='user'", [req.params.id]);
  if (!u) throw fail(404, 'User not found');
  const n = { ...u, ...req.body };
  if (!['free', 'pro'].includes(n.plan) || (n.custom_mb !== null && !validMb(n.custom_mb))) throw fail(400, 'Invalid plan or MB value');
  await q('UPDATE users SET plan=?, custom_mb=?, blocked=?, upgrade_requested=? WHERE id=?',
    [n.plan, n.custom_mb, !!n.blocked, !!n.upgrade_requested, u.id]);
  res.json({ ok: true });
});
app.delete('/api/admin/users/:id', async (req, res) => {
  await q("DELETE FROM users WHERE id=? AND role='user'", [req.params.id]);
  res.json({ ok: true });
});

app.use((e, req, res, next) => {
  if (!e.status) console.error(e);
  res.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong' });
});
const port = E.PORT || 4000;
app.listen(port, () => console.log('SafeKeep running on port ' + port));