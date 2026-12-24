// 알림 Worker 검사: node worker/test.mjs  (인터넷·비밀 값 필요 없음)
import assert from 'node:assert/strict';
import { encrypt, vapid, b64u, rawPub } from './webpush.js';
import worker from './push.js';

// 1) RFC 8291 부록 A 시험 값과 똑같이 암호화되는지
const asPub = b64u.dec('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
const as = { kty: 'EC', crv: 'P-256', x: b64u.enc(asPub.slice(1, 33)), y: b64u.enc(asPub.slice(33)), d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' };
const out = await encrypt('When I grow up, I want to be a watermelon',
  'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', as, 'DGv6ra1nlYgDCS1FRnbzlw');
assert.equal(b64u.enc(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
console.log('통과: RFC 8291 암호화 시험 값');

// 2) VAPID 서명이 공개 키로 맞게 확인되는지
const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
const h = await vapid('https://fcm.googleapis.com/fcm/send/abc', jwk, 'https://example.test');
const [, t, k] = h.match(/^vapid t=(.+), k=(.+)$/);
const [a, b, s] = t.split('.');
assert.equal(JSON.parse(new TextDecoder().decode(b64u.dec(b))).aud, 'https://fcm.googleapis.com');
assert.equal(k, b64u.enc(rawPub(jwk)));
assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, kp.publicKey, b64u.dec(s), new TextEncoder().encode(`${a}.${b}`)));
console.log('통과: VAPID 서명');

// 3) Worker: 비밀 값이 틀리면 거절, 모르는 주소 거절, 맞으면 푸시 서버로 보냄, 410 이면 410, 그 밖은 정적 파일
const env = { PUSH_SECRET: 'right-secret', VAPID_JWK: JSON.stringify(jwk), ASSETS: { fetch: () => new Response('site') } };
const ua = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/xyz', p256dh: b64u.enc(await crypto.subtle.exportKey('raw', ua.publicKey)), auth: b64u.enc(crypto.getRandomValues(new Uint8Array(16))), title: '시험', body: '안녕' };
const call = (body, secret = 'right-secret') => worker.fetch(new Request('https://site.test/api/push', { method: 'POST', headers: { Authorization: `Bearer ${secret}` }, body: JSON.stringify(body) }), env);
let sent = null;
globalThis.fetch = async (url, init) => { sent = { url, init }; return new Response(null, { status: url.includes('gone') ? 410 : 201 }); };
assert.equal((await call(sub, 'wrong')).status, 401);
assert.equal((await call(sub, '')).status, 401);
assert.equal(sent, null);
assert.equal((await call({ ...sub, endpoint: 'https://evil.example.com/x' })).status, 400);
assert.equal((await call({ ...sub, endpoint: 'http://fcm.googleapis.com/x' })).status, 400);
assert.equal(sent, null);
assert.equal((await call(sub)).status, 201);
assert.equal(sent.url, sub.endpoint);
assert.equal(sent.init.headers['Content-Encoding'], 'aes128gcm');
assert.match(sent.init.headers.Authorization, /^vapid t=/);
assert.equal((await call({ ...sub, endpoint: 'https://fcm.googleapis.com/fcm/send/gone' })).status, 410);
assert.equal(await (await worker.fetch(new Request('https://site.test/img/a.png'), env)).text(), 'site');
const key = await (await worker.fetch(new Request('https://site.test/api/push/key'), env)).text();
assert.equal(key, b64u.enc(rawPub(jwk)));
assert.equal((await worker.fetch(new Request('https://site.test/api/push/key'), { ...env, VAPID_JWK: undefined })).status, 503);
console.log('통과: Worker 비밀 값·주소 검사·보내기·사이트 그대로');
