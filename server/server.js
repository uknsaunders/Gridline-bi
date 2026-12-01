'use strict';
/* just_bi server: sign-in, encrypted report storage and the contents page.
   It never sees a password or a decryption key: files arrive encrypted from the author's app,
   and each person is sent only the sections their keyring opens. No dependencies (Node 18+). */
const http = require('http'), fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto');
const J = (() => { try { return require('./jbcrypto.js'); } catch (e) { return require('../app/js/jbcrypto.js'); } })();

const PORT = +process.env.PORT || 8787;
const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const APP_FILE = [process.env.APP_FILE, path.join(__dirname, 'public', 'just_bi.html'), path.join(__dirname, '..', 'just_bi.html')].filter(Boolean).find(f => fs.existsSync(f));
const FRAME_ANCESTORS = process.env.FRAME_ANCESTORS || '*';
const MAX_UPLOAD = (+process.env.MAX_UPLOAD_MB || 200) * 1024 * 1024;

fs.mkdirSync(path.join(DATA, 'files'), { recursive: true });
const SECRET = (() => { const f = path.join(DATA, 'secret.key'); if (process.env.JUSTBI_SECRET) return process.env.JUSTBI_SECRET; if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 }); return fs.readFileSync(f, 'utf8').trim(); })();

/* ---------- tiny JSON store ---------- */
const jpath = n => path.join(DATA, n + '.json');
function load(n, def) { try { return JSON.parse(fs.readFileSync(jpath(n), 'utf8')); } catch (e) { return def; } }
function save(n, v) { const f = jpath(n), t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(v, null, 1)); fs.renameSync(t, f); }
let users = load('users', []);
const saveUsers = () => save('users', users);
const fileDir = id => path.join(DATA, 'files', id);
const fileMeta = id => { try { return JSON.parse(fs.readFileSync(path.join(fileDir(id), 'meta.json'), 'utf8')); } catch (e) { return null; } };
const saveMeta = m => { fs.mkdirSync(fileDir(m.id), { recursive: true }); fs.writeFileSync(path.join(fileDir(m.id), 'meta.json'), JSON.stringify(m, null, 1)); };
const listFiles = () => fs.readdirSync(path.join(DATA, 'files')).map(fileMeta).filter(Boolean);
function audit(o) { fs.appendFile(path.join(DATA, 'log.jsonl'), JSON.stringify({ at: new Date().toISOString(), ...o }) + '\n', () => {}); }

/* first run: print a one-time setup link for the first author */
let setup = load('setup', null);
if (!users.length && !setup) { setup = { token: crypto.randomBytes(18).toString('base64url') }; save('setup', setup); }

/* ---------- auth ---------- */
const hmac = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
const sign = (u, days) => { const p = Buffer.from(JSON.stringify({ u, exp: Date.now() + days * 864e5, n: crypto.randomBytes(6).toString('hex') })).toString('base64url'); return p + '.' + hmac(p); };
function verify(tok) { if (!tok) return null; const [p, s] = String(tok).split('.'); if (!p || !s) return null; const a = Buffer.from(hmac(p)), b = Buffer.from(s);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null; try { const o = JSON.parse(Buffer.from(p, 'base64url')); if (o.exp < Date.now()) return null; return users.find(x => x.id === o.u && !x.disabled) || null; } catch (e) { return null; } }
const hashAuth = (auth, salt = crypto.randomBytes(16).toString('hex')) => salt + '$' + crypto.scryptSync(String(auth), salt, 32).toString('hex');
function checkAuth(u, auth) { if (!u?.authHash) return false; const [salt, h] = u.authHash.split('$'), a = Buffer.from(hashAuth(auth, salt).split('$')[1], 'hex'), b = Buffer.from(h, 'hex'); return a.length === b.length && crypto.timingSafeEqual(a, b); }
const fakeSalt = (email, k) => crypto.createHmac('sha256', SECRET).update(k + ':' + email).digest().subarray(0, 16).toString('base64');
const fails = new Map();
function limited(key) { const now = Date.now(), l = (fails.get(key) || []).filter(t => now - t < 10 * 60e3); fails.set(key, l); return l.length >= 10; }
const fail = key => fails.set(key, [...(fails.get(key) || []), Date.now()]);
const pubUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role, status: u.pub ? 'active' : 'invited', last: u.last || null, created: u.created });
const me = u => ({ ...pubUser(u), pub: u.pub, encPriv: u.encPriv, saltEnc: u.saltEnc });

/* ---------- http helpers ---------- */
function send(res, code, body, type) {
  const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' };
  if (body instanceof Uint8Array || Buffer.isBuffer(body)) { h['Content-Type'] = type || 'application/octet-stream'; res.writeHead(code, h); return res.end(body); }
  if (typeof body === 'string') { h['Content-Type'] = type || 'text/plain; charset=utf-8'; res.writeHead(code, h); return res.end(body); }
  h['Content-Type'] = 'application/json'; res.writeHead(code, h); res.end(JSON.stringify(body ?? {}));
}
const err = (res, code, msg) => send(res, code, { error: msg });
function readBody(req, max) { return new Promise((ok, no) => { const ch = []; let n = 0; req.on('data', c => { n += c.length; if (n > max) { no(Object.assign(Error('Too large'), { code: 413 })); req.destroy(); } else ch.push(c); }); req.on('end', () => ok(Buffer.concat(ch))); req.on('error', no); }); }
async function json(req) { const b = await readBody(req, 20 * 1024 * 1024); try { return JSON.parse(b.toString('utf8') || '{}'); } catch (e) { throw Object.assign(Error('Bad JSON'), { code: 400 }); } }
const validId = s => /^[A-Za-z0-9_.:-]{1,80}$/.test(String(s || ''));
const baseUrl = req => process.env.PUBLIC_URL?.replace(/\/$/, '') || ((req.headers['x-forwarded-proto'] || 'http') + '://' + req.headers.host);

/* ---------- the app page ---------- */
function appHTML() {
  if (!APP_FILE) return '<!doctype html><p>just_bi app file not found. Copy just_bi.html next to server.js in a folder called public.</p>';
  const html = fs.readFileSync(APP_FILE, 'utf8'), boot = '<script data-boot>window.JUSTBI_SERVER={};</script>';
  const i = html.indexOf('<script'); return i < 0 ? html + boot : html.slice(0, i) + boot + html.slice(i);
}
function serveApp(res) {
  send(res, 200, appHTML(), 'text/html; charset=utf-8');
}

/* ---------- routes ---------- */
const routes = [];
const on = (m, p, fn, opt = {}) => routes.push({ m, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, ...opt });

on('GET', '/api/info', async () => ({ name: 'just_bi server', setup: !users.length, version: 1 }));
on('POST', '/api/setup', async ({ body }) => {
  if (users.length || !setup || body.token !== setup.token) throw Object.assign(Error('Setup is closed or the code is wrong'), { code: 403 });
  const email = String(body.email || '').trim().toLowerCase(); if (!email || !body.pub || !body.auth) throw Object.assign(Error('Missing details'), { code: 400 });
  const u = { id: 'author_' + crypto.randomBytes(4).toString('hex'), name: String(body.name || email).slice(0, 80), email, role: 'author', saltAuth: body.saltAuth, saltEnc: body.saltEnc, authHash: hashAuth(body.auth), pub: body.pub, encPriv: body.encPriv, created: new Date().toISOString() };
  users.push(u); saveUsers(); setup = null; try { fs.unlinkSync(jpath('setup')); } catch (e) {} audit({ ev: 'setup', user: u.id });
  return { token: sign(u.id, 30), me: me(u) };
});
on('GET', '/api/salts', async ({ q }) => { const e = String(q.get('u') || '').trim().toLowerCase(), u = users.find(x => x.email === e && x.pub); return u ? { saltAuth: u.saltAuth, saltEnc: u.saltEnc } : { saltAuth: fakeSalt(e, 'a'), saltEnc: fakeSalt(e, 'e') }; });
on('POST', '/api/login', async ({ body, req }) => {
  const e = String(body.u || '').trim().toLowerCase(), key = (req.socket.remoteAddress || '') + '|' + e;
  if (limited(key)) throw Object.assign(Error('Too many attempts. Try again in a few minutes.'), { code: 429 });
  const u = users.find(x => x.email === e && !x.disabled);
  if (!u || !checkAuth(u, body.auth)) { fail(key); throw Object.assign(Error('Email or password is wrong'), { code: 401 }); }
  u.last = new Date().toISOString(); saveUsers(); audit({ ev: 'login', user: u.id });
  return { token: sign(u.id, body.remember ? 30 : 1), me: me(u) };
});
on('GET', '/api/me', async ({ user }) => me(user), { auth: true });
on('POST', '/api/invite/check', async ({ body }) => { const u = users.find(x => x.invite && x.invite.token === body.token && x.invite.exp > Date.now()); if (!u) throw Object.assign(Error('This invitation has expired or was already used'), { code: 404 }); return { name: u.name, email: u.email }; });
on('POST', '/api/invite/accept', async ({ body }) => {
  const u = users.find(x => x.invite && x.invite.token === body.token && x.invite.exp > Date.now()); if (!u) throw Object.assign(Error('This invitation has expired or was already used'), { code: 404 });
  if (!body.pub || !body.auth || !body.encPriv) throw Object.assign(Error('Missing details'), { code: 400 });
  Object.assign(u, { saltAuth: body.saltAuth, saltEnc: body.saltEnc, authHash: hashAuth(body.auth), pub: body.pub, encPriv: body.encPriv, invite: null, last: new Date().toISOString() }); saveUsers(); audit({ ev: 'joined', user: u.id });
  return { token: sign(u.id, body.remember ? 30 : 1), me: me(u) };
});
on('POST', '/api/password', async ({ body, user }) => {
  if (!checkAuth(user, body.oldAuth)) throw Object.assign(Error('Current password is wrong'), { code: 401 });
  Object.assign(user, { saltAuth: body.saltAuth, saltEnc: body.saltEnc, authHash: hashAuth(body.auth), encPriv: body.encPriv }); saveUsers(); return { ok: true };
}, { auth: true });

/* people (author) */
on('GET', '/api/users', async () => users.map(u => ({ ...pubUser(u), pub: u.pub || null })), { author: true });
on('POST', '/api/users', async ({ body, req }) => {
  const email = String(body.email || '').trim().toLowerCase(), id = body.id && validId(body.id) ? body.id : 'u_' + crypto.randomBytes(4).toString('hex');
  if (!/^[^@\s]+@[^@\s]+$/.test(email)) throw Object.assign(Error('Enter a valid email address'), { code: 400 });
  if (users.some(x => x.email === email && x.id !== id)) throw Object.assign(Error('Someone else already uses that email'), { code: 409 });
  let u = users.find(x => x.id === id);
  if (!u) { u = { id, name: String(body.name || email).slice(0, 80), email, role: body.role === 'author' ? 'author' : 'viewer', created: new Date().toISOString() }; users.push(u); }
  else { u.name = String(body.name || u.name).slice(0, 80); if (u.email !== email) { u.email = email; } }
  let inviteUrl = null;
  if (!u.pub || body.reinvite) { if (body.reinvite) Object.assign(u, { pub: null, encPriv: null, authHash: null, saltAuth: null, saltEnc: null }); u.invite = { token: crypto.randomBytes(18).toString('base64url'), exp: Date.now() + 14 * 864e5 }; inviteUrl = baseUrl(req) + '/invite/' + u.invite.token; }
  saveUsers(); audit({ ev: 'invite', user: u.id }); return { user: pubUser(u), inviteUrl };
}, { author: true });
on('DELETE', '/api/users/:id', async ({ p, user }) => { if (p.id === user.id) throw Object.assign(Error('You can’t remove yourself'), { code: 400 }); users = users.filter(x => x.id !== p.id); saveUsers(); audit({ ev: 'removed', user: p.id }); return { ok: true }; }, { author: true });

/* files */
on('PUT', '/api/files/:id', async ({ p, req, user }) => {
  if (!validId(p.id)) throw Object.assign(Error('Bad file id'), { code: 400 });
  const buf = await readBody(req, MAX_UPLOAD); let h; try { h = J.readHeader(new Uint8Array(buf)).header; } catch (e) { throw Object.assign(Error('That isn’t a just_bi encrypted file'), { code: 400 }); }
  if (h.id !== p.id) throw Object.assign(Error('File id doesn’t match'), { code: 400 });
  const m = fileMeta(p.id) || { id: p.id, versions: [], grants: {}, hidden: false }, v = (m.versions.at(-1)?.v || 0) + 1;
  fs.mkdirSync(fileDir(p.id), { recursive: true }); await fsp.writeFile(path.join(fileDir(p.id), 'v' + v + '.jbf'), buf);
  Object.assign(m, { kind: h.kind, name: h.name || p.id, current: v }); m.versions.push({ v, at: new Date().toISOString(), by: user.id, size: buf.length, asOf: h.asOf || null });
  const keep = +process.env.KEEP_VERSIONS || 10; for (const old of m.versions.slice(0, -keep)) { try { fs.unlinkSync(path.join(fileDir(p.id), 'v' + old.v + '.jbf')); } catch (e) {} delete m.grants[old.v]; }
  m.versions = m.versions.slice(-keep); saveMeta(m); audit({ ev: 'publish', file: p.id, v, user: user.id }); return { v };
}, { author: true, raw: true });
on('GET', '/api/files', async () => listFiles().map(({ grants, ...m }) => m), { author: true });
on('GET', '/api/files/:id/header', async ({ p, q }) => { const m = fileMeta(p.id); if (!m) throw Object.assign(Error('No such file'), { code: 404 }); const v = +q.get('v') || m.current, b = await fsp.readFile(path.join(fileDir(p.id), 'v' + v + '.jbf'));
  const h = J.readHeader(new Uint8Array(b)).header; for (const [u, g] of Object.entries(m.grants[v] || {})) h.keys[u] = { ...(h.keys[u] || {}), ...g }; return { v, header: h }; }, { author: true });
on('POST', '/api/files/:id/current', async ({ p, body, user }) => { const m = fileMeta(p.id); if (!m || !m.versions.some(x => x.v === +body.v)) throw Object.assign(Error('No such version'), { code: 404 }); m.current = +body.v; saveMeta(m); audit({ ev: 'restore', file: p.id, v: m.current, user: user.id }); return { ok: true }; }, { author: true });
on('POST', '/api/files/:id/hidden', async ({ p, body }) => { const m = fileMeta(p.id); if (!m) throw Object.assign(Error('No such file'), { code: 404 }); m.hidden = !!body.hidden; saveMeta(m); return { ok: true }; }, { author: true });
on('POST', '/api/files/:id/grants', async ({ p, body, user }) => { const m = fileMeta(p.id); if (!m) throw Object.assign(Error('No such file'), { code: 404 }); const v = +body.v || m.current; m.grants[v] = m.grants[v] || {};
  for (const [u, g] of Object.entries(body.grants || {})) { if (!validId(u)) continue; m.grants[v][u] = { ...(m.grants[v][u] || {}), ...g }; } saveMeta(m); audit({ ev: 'grant', file: p.id, v, users: Object.keys(body.grants || {}), user: user.id }); return { ok: true }; }, { author: true });
on('GET', '/api/files/:id/mine', async ({ p, user, res }) => {
  const m = fileMeta(p.id); if (!m || (m.hidden && user.role !== 'author')) throw Object.assign(Error('Not found'), { code: 404 });
  const b = new Uint8Array(await fsp.readFile(path.join(fileDir(p.id), 'v' + m.current + '.jbf'))), h = J.readHeader(b).header, g = m.grants[m.current]?.[user.id];
  if (!h.keys?.[user.id] && !g) throw Object.assign(Error('You don’t have access to this report'), { code: 403 });
  audit({ ev: 'open', file: p.id, v: m.current, user: user.id }); send(res, 200, J.trimFor(b, user.id, g));
}, { auth: true });

/* contents and intended access */
on('PUT', '/api/contents', async ({ body }) => { save('contents', body); return { ok: true }; }, { author: true });
on('PUT', '/api/access', async ({ body }) => { save('access', body); return { ok: true }; }, { author: true });
on('GET', '/api/contents', async ({ user, q }) => {
  const c = load('contents', { title: 'Reports', sections: [] });
  if (q.get('raw') && user.role === 'author') return c;
  const files = Object.fromEntries(listFiles().map(m => [m.id, m])), au = user.role === 'author';
  const ok = t => { const f = files['rp_' + t.report]; if (!f || (f.hidden && !au)) return false; return au || (!t.hidden && (t.users || []).includes(user.id)); };
  return { title: c.title, asOf: files[c.dataset]?.versions.find(x => x.v === files[c.dataset].current)?.asOf || c.asOf, dataset: c.dataset, dq: c.dq || null,
    sections: (c.sections || []).map(s => ({ id: s.id, name: s.name, tiles: s.tiles.filter(ok).map(({ users, ...t }) => ({ ...t, ok: true })) })).filter(s => s.tiles.length || au) };
}, { auth: true });
on('GET', '/api/pending', async () => {
  const acc = load('access', {}), out = [];
  for (const m of listFiles()) { const want = acc[m.id] || {}; let h; try { h = J.readHeader(new Uint8Array(fs.readFileSync(path.join(fileDir(m.id), 'v' + m.current + '.jbf')))).header; } catch (e) { continue; }
    for (const [uid, secs] of Object.entries(want)) { const u = users.find(x => x.id === uid); if (!u?.pub) continue; const have = { ...(h.keys?.[uid] || {}), ...(m.grants[m.current]?.[uid] || {}) }, miss = secs.filter(s => !have[s] && h.sections.some(x => x.id === s));
      if (miss.length) out.push({ file: m.id, v: m.current, user: uid, pub: u.pub, secs: miss }); } }
  return out;
}, { author: true });
on('GET', '/api/log', async ({ q }) => { let t = ''; try { t = await fsp.readFile(path.join(DATA, 'log.jsonl'), 'utf8'); } catch (e) {} return t.trim().split('\n').filter(Boolean).slice(-(+q.get('n') || 200)).map(l => JSON.parse(l)).reverse(); }, { author: true });

/* ---------- server ---------- */
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), pth = u.pathname;
  try {
    if (req.method === 'OPTIONS') return send(res, 204, '');
    if (req.method === 'GET' && (pth === '/' || pth === '/index.html' || /^\/(invite|setup)\/[\w-]+$/.test(pth))) {
      res.setHeader('Content-Security-Policy', `frame-ancestors ${FRAME_ANCESTORS}`); return serveApp(res); }
    if (req.method === 'GET' && pth === '/health') return send(res, 200, { ok: true });
    for (const r of routes) {
      if (r.m !== req.method) continue; const m = r.re.exec(pth); if (!m) continue;
      const user = verify((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
      if ((r.auth || r.author) && !user) return err(res, 401, 'Please sign in');
      if (r.author && user.role !== 'author') return err(res, 403, 'Only authors can do that');
      const body = r.raw || req.method === 'GET' || req.method === 'DELETE' ? null : await json(req);
      const out = await r.fn({ req, res, p: m.groups || {}, q: u.searchParams, body, user });
      if (!res.headersSent) send(res, 200, out); return;
    }
    err(res, 404, 'Not found');
  } catch (e) { if (!res.headersSent) err(res, e.code && e.code >= 400 && e.code < 600 ? e.code : 500, e.code ? e.message : 'Server error'); if (!e.code) console.error(e); }
});
if (require.main === module) server.listen(PORT, () => {
  console.log(`just_bi server on http://localhost:${PORT}  (data in ${DATA})`);
  if (setup) console.log(`\nFirst run: create the author account at\n  ${process.env.PUBLIC_URL || 'http://localhost:' + PORT}/setup/${setup.token}\nor enter this setup code in the just_bi app (Publish): ${setup.token}\n`);
  if (!APP_FILE) console.log('Warning: just_bi.html not found; the viewer page will not load.');
});
module.exports = server;
