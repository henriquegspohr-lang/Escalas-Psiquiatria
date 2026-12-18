'use strict';
/*
 * Servidor de escalas psiquiátricas.
 *
 * Privacidade:
 *  - As respostas chegam CRIPTOGRAFADAS (AES-GCM) pelo navegador do paciente. A chave
 *    fica apenas no link (após o "#"), que os navegadores nunca enviam ao servidor.
 *    O servidor, portanto, só guarda texto cifrado que ele mesmo não consegue ler.
 *  - Assim que o navegador do médico recebe o resultado, o texto cifrado é apagado do servidor.
 *  - Links não respondidos expiram (padrão: 7 dias).
 *  - Armazenamento: na memória do processo. Se UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN
 *    estiverem definidas, os links (só texto cifrado, lista de escalas e nome exibido) também são
 *    gravados num Redis (Upstash), para sobreviver quando o servidor dorme ou reinicia.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const LINK_TTL_HOURS = Number(process.env.LINK_TTL_HOURS) || 168;
const LOGIN_TTL_HOURS = 24 * 7;
const MAX_LINKS = 2000;
const MAX_BODY = 512 * 1024;
const VALID_SCALES = new Set(['phq9', 'gad7', 'dass21', 'gds15', 'pcl5', 'minispin', 'epworth', 'stopbang', 'mdq', 'hcl32', 'asrs18', 'audit', 'assist', 'fagerstrom', 'toclista', 'ocir', 'whoqol', 'olbi', 'snap4', 'mchat']);

// Acesso ao painel do médico, em ordem de prioridade:
//  1. Login com Google (GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET): uma conta por médico, só para os
//     e-mails listados em ALLOWED_EMAILS, com cofre cifrado sincronizado entre aparelhos.
//  2. Senha única (DOCTOR_PASSWORD).
//  3. Sem nada definido: painel aberto, sem senha.
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const GOOGLE_CLIENT_SECRET = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
const GOOGLE = !!(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET);
// Endereços do Google (substituíveis só nos testes automatizados).
const GOOGLE_AUTH_URL = process.env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = process.env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';
const ALLOWED_EMAILS = new Set((process.env.ALLOWED_EMAILS || '').toLowerCase().split(/[\s,;]+/).filter(Boolean));
const PUBLIC_URL = (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
const PASSWORD = GOOGLE ? '' : process.env.DOCTOR_PASSWORD || '';
const OPEN_ACCESS = !GOOGLE && !PASSWORD;
const AUTH_MODE = GOOGLE ? 'google' : PASSWORD ? 'password' : 'open';
if (OPEN_ACCESS) console.warn('[AVISO] Sem login com Google nem DOCTOR_PASSWORD: painel do médico aberto, sem senha.');
if (GOOGLE && !ALLOWED_EMAILS.size) console.warn('[AVISO] ALLOWED_EMAILS vazia: ninguém consegue entrar no painel.');
const MAX_VAULT = 8 * 1024 * 1024; // o cofre guarda o histórico inteiro; o Upstash aceita até 10 MB por requisição
// Pedidos de acesso: quem não está em ALLOWED_EMAILS entra com o Google, fica "pendente" e um administrador
// (os e-mails de ALLOWED_EMAILS) aprova no próprio painel. email -> { name, status, at }
const ACCESS_KEY = 'escalas:acessos';
const MAX_ACCESS = 300;
let access = {};

/** id -> { scales, from, owner, createdAt, expiresAt, payload: {iv, ct} | null, submittedAt } */
const links = new Map();
/** chave do usuário -> { data, version } (cofre cifrado no navegador; o servidor não lê) */
const vaults = new Map();

// ---------- Armazenamento persistente opcional (Upstash Redis, API REST) ----------
const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
const REDIS_TOKEN = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
const PERSIST = !!(REDIS_URL && REDIS_TOKEN);
const KEY_PREFIX = 'escalas:link:';
const VAULT_PREFIX = 'escalas:vault:';

async function redis(commands) {
  const r = await fetch(REDIS_URL + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + REDIS_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error('Redis HTTP ' + r.status);
  const out = await r.json();
  return out.map((x) => {
    if (x.error) throw new Error('Redis: ' + x.error);
    return x.result;
  });
}

async function storeLink(id, link) {
  if (!PERSIST) return;
  const ttl = Math.max(1, Math.ceil((link.expiresAt - Date.now()) / 1000));
  try {
    await redis([['SET', KEY_PREFIX + id, JSON.stringify(link), 'EX', String(ttl)]]);
  } catch (err) {
    console.error('[persistência] falha ao gravar link:', err.message);
  }
}

async function dropLink(id) {
  if (!PERSIST) return;
  try {
    await redis([['DEL', KEY_PREFIX + id]]);
  } catch (err) {
    console.error('[persistência] falha ao apagar link:', err.message);
  }
}

// O Redis é a fonte da verdade: durante um deploy ou ao acordar, duas instâncias podem coexistir,
// e um link criado numa não estaria na memória da outra. Por isso, links são relidos do Redis.
async function fetchLinks(ids) {
  if (!PERSIST || !persistOk || !ids.length) return;
  for (let i = 0; i < ids.length; i += 200) {
    const batch = ids.slice(i, i + 200);
    let vals;
    try { [vals] = await redis([['MGET', ...batch.map((id) => KEY_PREFIX + id)]]); }
    catch (err) { console.error('[persistência] falha ao ler links:', err.message); return; }
    vals.forEach((v, j) => {
      let link = null;
      if (v) { try { link = JSON.parse(v); } catch {} }
      if (link && link.expiresAt > Date.now()) links.set(batch[j], link);
      else links.delete(batch[j]);
    });
  }
}

async function loadLinks() {
  const keys = [];
  let cursor = '0';
  do {
    const [res] = await redis([['SCAN', cursor, 'MATCH', KEY_PREFIX + '*', 'COUNT', '1000']]);
    cursor = String(res[0]);
    keys.push(...res[1]);
  } while (cursor !== '0' && keys.length < MAX_LINKS * 2);
  for (let i = 0; i < keys.length; i += 200) {
    const batch = keys.slice(i, i + 200);
    const [vals] = await redis([['MGET', ...batch]]);
    vals.forEach((v, j) => {
      if (!v) return;
      try {
        const link = JSON.parse(v);
        if (link && link.expiresAt > Date.now()) links.set(batch[j].slice(KEY_PREFIX.length), link);
      } catch {}
    });
  }
  console.log(`[persistência] ${links.size} link(s) carregado(s) do Redis.`);
}

async function loadAccess() {
  const [raw] = await redis([['GET', ACCESS_KEY]]);
  if (raw) { try { access = JSON.parse(raw) || {}; } catch {} }
}
async function saveAccess() {
  if (PERSIST) await redis([['SET', ACCESS_KEY, JSON.stringify(access)]]);
}
const isAdminEmail = (email) => ALLOWED_EMAILS.has(String(email || '').toLowerCase());
const hasAccess = (email) => {
  const e = String(email || '').toLowerCase();
  return ALLOWED_EMAILS.has(e) || (access[e] && access[e].status === 'approved');
};

async function loadVault(uid) {
  if (vaults.has(uid)) return vaults.get(uid);
  let v = null;
  if (PERSIST) {
    const [raw] = await redis([['GET', VAULT_PREFIX + uid]]);
    if (raw) { try { v = JSON.parse(raw); } catch {} }
  }
  if (v) vaults.set(uid, v);
  return v;
}

async function saveVault(uid, v) {
  vaults.set(uid, v);
  if (PERSIST) await redis([['SET', VAULT_PREFIX + uid, JSON.stringify(v)]]);
}

/** Resolve quando os links gravados foram carregados (ou de imediato, sem Redis). */
let ready = Promise.resolve();
let persistOk = PERSIST; // vira false se o Redis não responder (ex.: token errado) e o painel mostra o aviso
if (PERSIST) {
  ready = (async () => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await loadLinks();
        if (GOOGLE) await loadAccess();
        persistOk = true;
        return;
      } catch (err) {
        persistOk = false;
        console.error(`[persistência] falha ao carregar links (tentativa ${attempt}):`, err.message);
        if (/HTTP 40[13]/.test(err.message)) console.error('[persistência] O Upstash recusou o acesso: confira UPSTASH_REDIS_REST_TOKEN (token normal da seção REST API, não o read-only).');
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  })();
} else {
  console.warn('[AVISO] Sem UPSTASH_REDIS_REST_URL/TOKEN: links ficam só na memória e somem se o servidor reiniciar ou dormir.');
}

// ---------- Sessão sem estado (cookie assinado): sobrevive a reinícios do servidor ----------
const SESSION_SECRET = crypto.createHash('sha256')
  .update('escalas-sessao\0' + (process.env.SESSION_SECRET || '') + '\0' + PASSWORD + '\0' + GOOGLE_CLIENT_SECRET)
  .digest();
function sign(data) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
}
/** Cria o valor do cookie para { uid, email, name } válido por LOGIN_TTL_HOURS. */
function makeSession(user) {
  const body = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + LOGIN_TTL_HOURS * 3600e3 })).toString('base64url');
  return body + '.' + sign(body);
}
function readSession(token) {
  const i = String(token || '').lastIndexOf('.');
  if (i < 1) return null;
  const body = token.slice(0, i);
  if (!safeEqual(token.slice(i + 1), sign(body))) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!s || !(s.exp > Date.now()) || typeof s.uid !== 'string') return null;
    // Um e-mail retirado da lista (ou com acesso removido) perde o acesso imediatamente.
    if (GOOGLE && !hasAccess(s.email)) return null;
    return s;
  } catch {
    return null;
  }
}
function sessionCookie(req, value, maxAgeSec) {
  return `sid=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}${isHttps(req) ? '; Secure' : ''}`;
}
/** ip -> { count, until } */
const failedLogins = new Map();

const PUBLIC_DIR = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};
const ROUTES = { '/': 'index.html', '/r': 'responder.html', '/responder': 'responder.html', '/termos': 'termos.html' };

function newId(bytes = 16) {
  return crypto.randomBytes(bytes).toString('base64url');
}

function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  );
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(obj));
}

function readBody(req, max = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > max) {
        reject(Object.assign(new Error('too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('bad json'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

function isHttps(req) {
  return req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
}

const LOCAL_USER = { uid: 'local', email: '', name: '' };
/** Usuário do painel, ou null se não estiver logado. */
function currentUser(req) {
  if (OPEN_ACCESS) return LOCAL_USER;
  const s = readSession(parseCookies(req).sid);
  if (!s) return null;
  if (!GOOGLE && s.uid !== 'local') return null;
  return s;
}
const isAuthed = (req) => !!currentUser(req);

function clientIp(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function isB64url(s, maxLen) {
  return typeof s === 'string' && s.length > 0 && s.length <= maxLen && /^[A-Za-z0-9_-]+$/.test(s);
}

function serveStatic(req, res, pathname) {
  const file = ROUTES[pathname] || pathname.replace(/^\/+/, '');
  const full = path.normalize(path.join(PUBLIC_DIR, file));
  if (!full.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(404);
    return res.end('Não encontrado');
  }
  fs.readFile(full, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Não encontrado');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(full)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
}

async function handleApi(req, res, pathname) {
  const method = req.method;
  let m;

  // ---------- Login do médico ----------
  if (pathname === '/api/login' && method === 'POST') {
    const ip = clientIp(req);
    const f = failedLogins.get(ip);
    if (f && f.until > Date.now()) {
      return sendJson(res, 429, { error: 'Muitas tentativas. Aguarde alguns minutos.' });
    }
    if (OPEN_ACCESS) return sendJson(res, 200, { ok: true });
    if (GOOGLE) return sendJson(res, 400, { error: 'Use o botão Entrar com Google.' });
    const body = await readBody(req);
    if (!safeEqual(body.password || '', PASSWORD)) {
      const count = (f ? f.count : 0) + 1;
      failedLogins.set(ip, { count, until: count >= 5 ? Date.now() + 5 * 60e3 : 0 });
      await new Promise((r) => setTimeout(r, 600));
      return sendJson(res, 401, { error: 'Senha incorreta.' });
    }
    failedLogins.delete(ip);
    res.setHeader('Set-Cookie', sessionCookie(req, makeSession(LOCAL_USER), LOGIN_TTL_HOURS * 3600));
    return sendJson(res, 200, { ok: true });
  }
  if (pathname === '/api/logout' && method === 'POST') {
    res.setHeader('Set-Cookie', sessionCookie(req, '', 0));
    return sendJson(res, 200, { ok: true });
  }
  if (pathname === '/api/me' && method === 'GET') {
    if (GOOGLE) await ready; // a lista de acessos aprovados precisa estar carregada
    const u = currentUser(req);
    return sendJson(res, 200, {
      authed: !!u,
      open: OPEN_ACCESS,
      mode: AUTH_MODE,
      user: u && GOOGLE ? { email: u.email, name: u.name, id: u.uid, admin: isAdminEmail(u.email) } : null,
      linkTtlHours: LINK_TTL_HOURS,
      persistent: PERSIST && persistOk,
    });
  }

  // Antes de responder sobre links, espera os links gravados terem sido carregados.
  await ready;

  // ---------- Rotas do paciente (públicas, mas exigem o id secreto do link) ----------
  if ((m = pathname.match(/^\/api\/p\/([A-Za-z0-9_-]{10,64})$/))) {
    await fetchLinks([m[1]]);
    const link = links.get(m[1]);
    if (!link || link.expiresAt < Date.now()) return sendJson(res, 404, { error: 'not_found' });
    if (method === 'GET') {
      return sendJson(res, 200, { scales: link.scales, from: link.from || '', submitted: !!link.submittedAt });
    }
    if (method === 'POST') {
      if (link.submittedAt) return sendJson(res, 409, { error: 'already_submitted' });
      const body = await readBody(req);
      if (!isB64url(body.iv, 64) || !isB64url(body.ct, MAX_BODY)) {
        return sendJson(res, 400, { error: 'invalid_payload' });
      }
      link.payload = { iv: body.iv, ct: body.ct };
      link.submittedAt = Date.now();
      // Depois de respondido, guarda o texto cifrado por no máximo LINK_TTL_HOURS.
      link.expiresAt = Date.now() + LINK_TTL_HOURS * 3600e3;
      await storeLink(m[1], link);
      return sendJson(res, 200, { ok: true });
    }
  }

  // ---------- Rotas do médico ----------
  if (!pathname.startsWith('/api/doctor/')) return sendJson(res, 404, { error: 'not_found' });
  const user = currentUser(req);
  if (!user) return sendJson(res, 401, { error: 'unauthorized' });
  // Cada médico só enxerga os próprios links.
  const ownLink = (id) => {
    const l = typeof id === 'string' ? links.get(id) : null;
    return l && (!l.owner || l.owner === user.uid) ? l : null;
  };
  // Defesa extra contra CSRF: exige cabeçalho próprio (navegadores não o enviam em formulários de outros sites).
  if (method !== 'GET' && req.headers['x-requested-with'] !== 'escalas') {
    return sendJson(res, 403, { error: 'forbidden' });
  }

  if (pathname === '/api/doctor/links' && method === 'POST') {
    const body = await readBody(req);
    const scales = Array.isArray(body.scales) ? [...new Set(body.scales)].filter((s) => VALID_SCALES.has(s)) : [];
    if (!scales.length) return sendJson(res, 400, { error: 'Selecione ao menos uma escala.' });
    if (links.size >= MAX_LINKS) return sendJson(res, 503, { error: 'Limite de links ativos atingido.' });
    // O navegador do médico envia o id derivado da chave (links curtos /r#<chave>); sem ele, o servidor sorteia um.
    let id = newId(16);
    if (body.id !== undefined) {
      if (typeof body.id !== 'string' || !/^[A-Za-z0-9_-]{16}$/.test(body.id)) return sendJson(res, 400, { error: 'id inválido' });
      if (links.has(body.id)) return sendJson(res, 409, { error: 'Tente novamente.' });
      id = body.id;
    }
    const now = Date.now();
    // Nome do médico/clínica exibido ao paciente (opcional, não é dado do paciente).
    const from = typeof body.from === 'string' ? body.from.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 80) : '';
    const link = { scales, from, owner: user.uid, createdAt: now, expiresAt: now + LINK_TTL_HOURS * 3600e3, payload: null, submittedAt: null };
    links.set(id, link);
    await storeLink(id, link);
    return sendJson(res, 200, { id, expiresAt: now + LINK_TTL_HOURS * 3600e3 });
  }

  if (pathname === '/api/doctor/status' && method === 'POST') {
    const body = await readBody(req);
    const ids = Array.isArray(body.ids) ? body.ids.slice(0, 500).filter((x) => typeof x === 'string' && /^[A-Za-z0-9_-]{10,64}$/.test(x)) : [];
    await fetchLinks(ids);
    const out = {};
    for (const id of ids) {
      const l = ownLink(id);
      out[id] = !l || l.expiresAt < Date.now() ? 'missing' : l.submittedAt ? 'submitted' : 'pending';
    }
    return sendJson(res, 200, out);
  }

  if ((m = pathname.match(/^\/api\/doctor\/links\/([A-Za-z0-9_-]{10,64})$/))) {
    await fetchLinks([m[1]]);
    const link = ownLink(m[1]);
    if (method === 'GET') {
      if (!link || !link.payload) return sendJson(res, 404, { error: 'not_found' });
      return sendJson(res, 200, link.payload);
    }
    if (method === 'PATCH') {
      // Corrigir as escalas de um link que o paciente ainda não respondeu (o link continua o mesmo).
      if (!link || link.expiresAt < Date.now()) return sendJson(res, 404, { error: 'Este link expirou ou já foi recebido.' });
      if (link.submittedAt) return sendJson(res, 409, { error: 'O paciente já respondeu este link; as escalas não podem mais ser mudadas.' });
      const body = await readBody(req);
      const scales = Array.isArray(body.scales) ? [...new Set(body.scales)].filter((s) => VALID_SCALES.has(s)) : [];
      if (!scales.length) return sendJson(res, 400, { error: 'Selecione ao menos uma escala.' });
      link.scales = scales;
      await storeLink(m[1], link);
      return sendJson(res, 200, { ok: true, scales });
    }
    if (method === 'DELETE') {
      if (!link) return sendJson(res, 200, { ok: true });
      links.delete(m[1]);
      await dropLink(m[1]);
      return sendJson(res, 200, { ok: true });
    }
  }

  // ---------- Pedidos de acesso (só administradores) ----------
  if (pathname === '/api/doctor/access') {
    if (!GOOGLE || !isAdminEmail(user.email)) return sendJson(res, 403, { error: 'forbidden' });
    if (method === 'GET') return sendJson(res, 200, { users: access });
    if (method === 'POST') {
      const body = await readBody(req);
      const email = String(body.email || '').toLowerCase();
      const entry = access[email];
      if (!entry) return sendJson(res, 404, { error: 'not_found' });
      if (body.action === 'approve') entry.status = 'approved';
      else if (body.action === 'deny') entry.status = 'denied';
      else if (body.action === 'remove') delete access[email];
      else return sendJson(res, 400, { error: 'invalid_action' });
      if (access[email]) access[email].decidedAt = Date.now();
      await saveAccess();
      return sendJson(res, 200, { users: access });
    }
  }

  // ---------- Cofre do médico (conteúdo cifrado no navegador com a frase do cofre) ----------
  if (pathname === '/api/doctor/vault' || pathname === '/api/doctor/vault/version') {
    if (!GOOGLE) return sendJson(res, 404, { error: 'not_found' });
    const uid = crypto.createHash('sha256').update('cofre\0' + user.uid).digest('base64url');
    const v = await loadVault(uid);
    if (method === 'GET' && pathname.endsWith('/version')) return sendJson(res, 200, { version: v ? v.version : 0 });
    if (method === 'GET') return sendJson(res, 200, v || { data: null, version: 0 });
    if (method === 'PUT') {
      const body = await readBody(req, MAX_VAULT);
      const d = body.data;
      const okData = d && typeof d === 'object' && Object.keys(d).every((k) => ['v', 'salt', 'z', 'iv', 'ct'].includes(k)) &&
        isB64url(d.salt, 64) && isB64url(d.iv, 64) && isB64url(d.ct, MAX_VAULT);
      if (!okData) return sendJson(res, 400, { error: 'invalid_vault' });
      const current = v ? v.version : 0;
      // Controle de versão: se outro aparelho salvou antes, devolve o atual para o navegador mesclar.
      if (body.base !== current) return sendJson(res, 409, v || { data: null, version: 0 });
      const next = { data: { v: 1, salt: d.salt, z: d.z ? 1 : 0, iv: d.iv, ct: d.ct }, version: current + 1 };
      await saveVault(uid, next);
      return sendJson(res, 200, { version: next.version });
    }
  }

  return sendJson(res, 404, { error: 'not_found' });
}

// ---------- Login com Google (OpenID Connect, fluxo de código) ----------
function baseUrl(req) {
  if (PUBLIC_URL) return PUBLIC_URL;
  return `${isHttps(req) ? 'https' : 'http'}://${req.headers.host}`;
}
function redirect(res, location, cookies) {
  const h = { Location: location, 'Cache-Control': 'no-store' };
  if (cookies) h['Set-Cookie'] = cookies;
  res.writeHead(302, h);
  res.end();
}

async function handleAuth(req, res, pathname, url) {
  if (!GOOGLE) return redirect(res, '/');
  const stateCookie = (v, age) => `oauth_state=${v}; HttpOnly; SameSite=Lax; Path=/auth; Max-Age=${age}${isHttps(req) ? '; Secure' : ''}`;
  if (pathname === '/auth/google') {
    const state = newId(24);
    const q = new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: baseUrl(req) + '/auth/callback',
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    return redirect(res, GOOGLE_AUTH_URL + '?' + q, [stateCookie(state, 600)]);
  }
  if (pathname === '/auth/callback') {
    const fail = (code) => redirect(res, '/?erro=' + code, [stateCookie('', 0)]);
    const state = url.searchParams.get('state') || '';
    const code = url.searchParams.get('code') || '';
    const expected = parseCookies(req).oauth_state || '';
    if (!code || !state || !expected || !safeEqual(state, expected)) return fail('login');
    let claims;
    try {
      const r = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: GOOGLE_CLIENT_ID,
          client_secret: GOOGLE_CLIENT_SECRET,
          redirect_uri: baseUrl(req) + '/auth/callback',
          grant_type: 'authorization_code',
        }),
        signal: AbortSignal.timeout(10000),
      });
      const tok = await r.json();
      if (!r.ok || typeof tok.id_token !== 'string') throw new Error('token ' + r.status);
      // O id_token veio direto do Google por HTTPS (troca autenticada com o segredo do cliente),
      // por isso basta conferir os campos, sem validar a assinatura (documentação do Google, OpenID Connect).
      claims = JSON.parse(Buffer.from(tok.id_token.split('.')[1], 'base64url').toString('utf8'));
    } catch (err) {
      console.error('[login Google] falha:', err.message);
      return fail('login');
    }
    const okIss = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
    if (!okIss || claims.aud !== GOOGLE_CLIENT_ID || !(claims.exp * 1000 > Date.now()) || !claims.sub) return fail('login');
    const email = String(claims.email || '').toLowerCase();
    if (!email || claims.email_verified === false || claims.email_verified === 'false') return fail('login');
    if (!hasAccess(email)) {
      await ready;
      const cur = access[email];
      if (cur && cur.status === 'denied') return fail('nao_autorizado');
      if (!cur) {
        // Novo pedido de acesso (com limite, para ninguém encher o banco de pedidos).
        const limit = Date.now() - 30 * 864e5;
        for (const [e, v] of Object.entries(access)) if (v.status === 'pending' && v.at < limit) delete access[e];
        if (Object.keys(access).length >= MAX_ACCESS) return fail('nao_autorizado');
        access[email] = { name: String(claims.name || '').slice(0, 80), status: 'pending', at: Date.now() };
        try { await saveAccess(); } catch (err) { console.error('[acessos] falha ao gravar:', err.message); }
      }
      return fail('pendente');
    }
    const session = makeSession({ uid: 'g:' + claims.sub, email, name: String(claims.name || '').slice(0, 80) });
    return redirect(res, '/', [sessionCookie(req, session, LOGIN_TTL_HOURS * 3600), stateCookie('', 0)]);
  }
  res.writeHead(404);
  return res.end();
}

const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  let pathname;
  let url;
  try {
    url = new URL(req.url, 'http://x');
    pathname = url.pathname;
  } catch {
    res.writeHead(400);
    return res.end();
  }
  try {
    // Verificação de saúde (usada por um serviço externo que acessa o site para ele não "dormir").
    if (pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end('ok');
    }
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname);
    if (pathname.startsWith('/auth/') && req.method === 'GET') return await handleAuth(req, res, pathname, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405);
      return res.end();
    }
    return serveStatic(req, res, pathname);
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    if (!res.headersSent) sendJson(res, status, { error: 'Erro no servidor.' });
  }
});

// Limpeza periódica de links e logins expirados.
setInterval(() => {
  const now = Date.now();
  for (const [id, l] of links) if (l.expiresAt < now) links.delete(id);
  for (const [ip, f] of failedLogins) if (f.until < now) failedLogins.delete(ip);
}, 60e3).unref();

// Mantém o serviço acordado no plano gratuito do Render, que "dorme" após 15 minutos sem acesso:
// enquanto está no ar, o próprio servidor visita o seu endereço público a cada 10 minutos.
// Ligado só no endereço principal, para que outro serviço feito deste mesmo repositório (ex.: o
// endereço antigo) não fique acordado o mês todo gastando as horas gratuitas da conta.
// KEEP_AWAKE=0 desliga; KEEP_AWAKE=1 liga em qualquer endereço do Render.
const KEEP_AWAKE_HOST = 'escalaspsiq.onrender.com';
const KEEP_AWAKE_MS = 10 * 60e3;
function keepAwakeUrl(env = process.env) {
  if (env.KEEP_AWAKE === '0') return null;
  const host = String(env.RENDER_EXTERNAL_HOSTNAME || '').toLowerCase();
  if (!host || !/^[a-z0-9.-]+$/.test(host)) return null;
  if (host !== KEEP_AWAKE_HOST && env.KEEP_AWAKE !== '1') return null;
  return `https://${host}/healthz`;
}
function startKeepAwake() {
  const url = keepAwakeUrl();
  if (!url) return;
  let failing = false;
  setInterval(async () => {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'escalas-keepawake' }, signal: AbortSignal.timeout(30e3) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      if (failing) console.log('Manter acordado: voltou a funcionar.');
      failing = false;
    } catch (err) {
      if (!failing) console.warn('Manter acordado: falhou (' + err.message + '). O cron externo continua como reserva.');
      failing = true;
    }
  }, KEEP_AWAKE_MS).unref();
  console.log('Manter acordado: ligado (' + url + ' a cada 10 min).');
}

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Escalas rodando em http://localhost:${PORT}`);
    startKeepAwake();
  });
}

module.exports = { server, ready, keepAwakeUrl };
