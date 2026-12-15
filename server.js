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
const VALID_SCALES = new Set(['phq9', 'gad7', 'dass21', 'pcl5', 'minispin', 'epworth', 'stopbang', 'mdq', 'hcl32', 'asrs18', 'audit', 'assist', 'fagerstrom', 'toclista', 'ocir', 'whoqol', 'olbi', 'snap4', 'mchat']);

// Sem DOCTOR_PASSWORD definida, o painel do médico fica aberto (sem tela de senha).
// Os resultados continuam visíveis só na aba que gerou o link (criptografia ponta a ponta).
const PASSWORD = process.env.DOCTOR_PASSWORD || '';
const OPEN_ACCESS = !PASSWORD;
if (OPEN_ACCESS) console.warn('[AVISO] DOCTOR_PASSWORD não definida: painel do médico aberto, sem senha.');

/** id -> { scales, from, createdAt, expiresAt, payload: {iv, ct} | null, submittedAt } */
const links = new Map();

// ---------- Armazenamento persistente opcional (Upstash Redis, API REST) ----------
const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
const REDIS_TOKEN = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
const PERSIST = !!(REDIS_URL && REDIS_TOKEN);
const KEY_PREFIX = 'escalas:link:';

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

/** Resolve quando os links gravados foram carregados (ou de imediato, sem Redis). */
let ready = Promise.resolve();
if (PERSIST) {
  ready = (async () => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await loadLinks();
        return;
      } catch (err) {
        console.error(`[persistência] falha ao carregar links (tentativa ${attempt}):`, err.message);
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  })();
} else {
  console.warn('[AVISO] Sem UPSTASH_REDIS_REST_URL/TOKEN: links ficam só na memória e somem se o servidor reiniciar ou dormir.');
}

// ---------- Login sem estado (cookie assinado): sobrevive a reinícios do servidor ----------
const LOGIN_SECRET = crypto.createHash('sha256').update('escalas-login\0' + PASSWORD).digest();
function signLogin(exp) {
  const e = String(exp);
  return e + '.' + crypto.createHmac('sha256', LOGIN_SECRET).update(e).digest('base64url');
}
function validLogin(token) {
  const i = String(token || '').indexOf('.');
  if (i < 1) return false;
  const exp = Number(token.slice(0, i));
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  return safeEqual(token, signLogin(exp));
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

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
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

function isAuthed(req) {
  if (OPEN_ACCESS) return true;
  return validLogin(parseCookies(req).sid);
}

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
    const body = await readBody(req);
    if (!safeEqual(body.password || '', PASSWORD)) {
      const count = (f ? f.count : 0) + 1;
      failedLogins.set(ip, { count, until: count >= 5 ? Date.now() + 5 * 60e3 : 0 });
      await new Promise((r) => setTimeout(r, 600));
      return sendJson(res, 401, { error: 'Senha incorreta.' });
    }
    failedLogins.delete(ip);
    const token = signLogin(Date.now() + LOGIN_TTL_HOURS * 3600e3);
    res.setHeader(
      'Set-Cookie',
      `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${LOGIN_TTL_HOURS * 3600}${isHttps(req) ? '; Secure' : ''}`
    );
    return sendJson(res, 200, { ok: true });
  }
  if (pathname === '/api/logout' && method === 'POST') {
    res.setHeader('Set-Cookie', 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return sendJson(res, 200, { ok: true });
  }
  if (pathname === '/api/me' && method === 'GET') {
    return sendJson(res, 200, { authed: isAuthed(req), open: OPEN_ACCESS, linkTtlHours: LINK_TTL_HOURS, persistent: PERSIST });
  }

  // Antes de responder sobre links, espera os links gravados terem sido carregados.
  await ready;

  // ---------- Rotas do paciente (públicas, mas exigem o id secreto do link) ----------
  if ((m = pathname.match(/^\/api\/p\/([A-Za-z0-9_-]{10,64})$/))) {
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
  if (!isAuthed(req)) return sendJson(res, 401, { error: 'unauthorized' });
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
    const link = { scales, from, createdAt: now, expiresAt: now + LINK_TTL_HOURS * 3600e3, payload: null, submittedAt: null };
    links.set(id, link);
    await storeLink(id, link);
    return sendJson(res, 200, { id, expiresAt: now + LINK_TTL_HOURS * 3600e3 });
  }

  if (pathname === '/api/doctor/status' && method === 'POST') {
    const body = await readBody(req);
    const ids = Array.isArray(body.ids) ? body.ids.slice(0, 500) : [];
    const out = {};
    for (const id of ids) {
      const l = typeof id === 'string' ? links.get(id) : null;
      out[id] = !l || l.expiresAt < Date.now() ? 'missing' : l.submittedAt ? 'submitted' : 'pending';
    }
    return sendJson(res, 200, out);
  }

  if ((m = pathname.match(/^\/api\/doctor\/links\/([A-Za-z0-9_-]{10,64})$/))) {
    const link = links.get(m[1]);
    if (method === 'GET') {
      if (!link || !link.payload) return sendJson(res, 404, { error: 'not_found' });
      return sendJson(res, 200, link.payload);
    }
    if (method === 'DELETE') {
      links.delete(m[1]);
      await dropLink(m[1]);
      return sendJson(res, 200, { ok: true });
    }
  }

  return sendJson(res, 404, { error: 'not_found' });
}

const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  let pathname;
  try {
    pathname = new URL(req.url, 'http://x').pathname;
  } catch {
    res.writeHead(400);
    return res.end();
  }
  try {
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname);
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

if (require.main === module) {
  server.listen(PORT, () => console.log(`Escalas rodando em http://localhost:${PORT}`));
}

module.exports = { server, ready };
