/*
 * Criptografia ponta a ponta (AES-GCM 256) feita no navegador.
 * A chave nunca vai ao servidor: ela viaja apenas no fragmento do link (após o "#").
 */
(function (root) {
  'use strict';
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function toB64url(buf) {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromB64url(str) {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function available() {
    return !!(root.crypto && root.crypto.subtle);
  }

  // Chave AES-GCM de 128 bits (22 caracteres no link). Links antigos com chave de 256 bits continuam válidos.
  async function newKey() {
    const raw = root.crypto.getRandomValues(new Uint8Array(16));
    return toB64url(raw);
  }
  // O id do link no servidor é derivado da chave (SHA-256), então o link leva um único código: /r#<chave>.
  // O servidor só conhece o id e não consegue obter a chave a partir dele.
  async function deriveId(keyB64) {
    const h = await root.crypto.subtle.digest('SHA-256', enc.encode('escalas-id:' + keyB64));
    return toB64url(h).slice(0, 16);
  }
  function importKey(b64) {
    return root.crypto.subtle.importKey('raw', fromB64url(b64), 'AES-GCM', false, ['encrypt', 'decrypt']);
  }
  async function encrypt(keyB64, obj) {
    const key = await importKey(keyB64);
    const iv = root.crypto.getRandomValues(new Uint8Array(12));
    const ct = await root.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
    return { iv: toB64url(iv), ct: toB64url(ct) };
  }
  async function decrypt(keyB64, payload) {
    const key = await importKey(keyB64);
    const pt = await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(payload.iv) }, key, fromB64url(payload.ct));
    return JSON.parse(dec.decode(pt));
  }

  // ---------- Cofre do médico: dados cifrados com uma chave derivada da "frase do cofre" ----------
  const VAULT_ITER = 310000;
  // Deriva a chave (256 bits, PBKDF2-SHA256) a partir da frase e do sal do cofre. Devolve a chave em base64url,
  // para o navegador lembrar dela sem guardar a frase.
  async function vaultKey(phrase, saltB64) {
    const base = await root.crypto.subtle.importKey('raw', enc.encode(String(phrase).normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    const bits = await root.crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: fromB64url(saltB64), iterations: VAULT_ITER },
      base,
      256
    );
    return toB64url(bits);
  }
  function newSalt() {
    return toB64url(root.crypto.getRandomValues(new Uint8Array(16)));
  }
  async function pipeBytes(bytes, stream) {
    const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await out.arrayBuffer());
  }
  async function vaultSeal(keyB64, saltB64, obj) {
    let bytes = enc.encode(JSON.stringify(obj));
    const z = typeof root.CompressionStream === 'function';
    if (z) bytes = await pipeBytes(bytes, new root.CompressionStream('gzip'));
    const key = await importKey(keyB64);
    const iv = root.crypto.getRandomValues(new Uint8Array(12));
    const ct = await root.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
    return { v: 1, salt: saltB64, z: z ? 1 : 0, iv: toB64url(iv), ct: toB64url(ct) };
  }
  // Lança erro se a chave estiver errada (frase incorreta).
  async function vaultOpen(keyB64, data) {
    const key = await importKey(keyB64);
    let bytes = new Uint8Array(await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(data.iv) }, key, fromB64url(data.ct)));
    if (data.z) bytes = await pipeBytes(bytes, new root.DecompressionStream('gzip'));
    return JSON.parse(dec.decode(bytes));
  }

  root.E2E = { available, newKey, deriveId, encrypt, decrypt, vaultKey, newSalt, vaultSeal, vaultOpen };
})(window);
