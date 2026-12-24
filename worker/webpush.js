// 웹 푸시 보내기에 필요한 암호 계산 (WebCrypto 만 씀, npm 없음)
// 암호화: RFC 8291 (aes128gcm, RFC 8188) / 서명: VAPID RFC 8292 (ES256 JWT)
const te = new TextEncoder();
const subtle = crypto.subtle;

export const b64u = {
  enc: buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)),
};
const cat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
};
async function hkdf(salt, ikm, info, len) {
  const key = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, len * 8));
}
// 공개 키 65바이트(04|x|y) ↔ JWK
const pubJwk = raw => ({ kty: 'EC', crv: 'P-256', x: b64u.enc(raw.slice(1, 33)), y: b64u.enc(raw.slice(33, 65)) });
export const rawPub = jwk => cat(new Uint8Array([4]), b64u.dec(jwk.x), b64u.dec(jwk.y));

// payload(문자열)를 기기 키(p256dh)·auth 로 암호화한 본문. as(보내는 쪽 임시 키 JWK)·salt 는 시험 때만 넣음
export async function encrypt(payload, p256dh, auth, as = null, salt = null) {
  const uaPub = b64u.dec(p256dh), secret = b64u.dec(auth);
  if (uaPub.length !== 65 || secret.length !== 16) throw new Error('기기 키 모양이 이상해요');
  let asPriv, asPub;
  if (as) {
    asPriv = await subtle.importKey('jwk', { ...as, ext: true }, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
    asPub = rawPub(as);
  } else {
    const kp = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    asPriv = kp.privateKey;
    asPub = new Uint8Array(await subtle.exportKey('raw', kp.publicKey));
  }
  const uaKey = await subtle.importKey('jwk', pubJwk(uaPub), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPriv, 256));
  const ikm = await hkdf(secret, ecdh, cat(te.encode('WebPush: info\0'), uaPub, asPub), 32);
  salt = salt ? b64u.dec(salt) : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const key = await subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(te.encode(payload), new Uint8Array([2]))));
  const head = cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPub); // 레코드 크기 4096, 키 길이 65
  return cat(head, body);
}

// VAPID 머리글: Authorization: vapid t=<JWT>, k=<공개 키>. jwk = 서버 개인 키(x·y·d)
export async function vapid(endpoint, jwk, sub) {
  const enc = o => b64u.enc(te.encode(JSON.stringify(o)));
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const unsigned = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud: new URL(endpoint).origin, exp, sub })}`;
  const key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(unsigned)); // WebCrypto 는 이미 r|s 64바이트(JWS 모양)
  return `vapid t=${unsigned}.${b64u.enc(sig)}, k=${b64u.enc(rawPub(jwk))}`;
}
