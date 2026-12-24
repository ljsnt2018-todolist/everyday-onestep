// Cloudflare Worker: 정적 사이트(우리집공부 폴더)는 그대로, /api/push·/api/toc 만 여기서 처리
// - GET  /api/toc/ready : 목차 사진 읽기 준비됐는지(GEMINI_API_KEY 있음)만. POST /api/toc 는 toc.js
// - GET  /api/push/key : 앱이 알림을 켤 때 쓰는 VAPID 공개 키
// - POST /api/push     : DB(pg_net)가 보낸 알림 하나를 기기의 푸시 서버로 전달. 비밀 값(PUSH_SECRET)이 맞을 때만
// 비밀 값 두 개(VAPID_JWK, PUSH_SECRET)는 Cloudflare 의 Secret 으로만 넣음. 만드는 법: node worker/make-keys.mjs
import { encrypt, vapid, b64u, rawPub } from './webpush.js';
import { toc } from './toc.js';

// 알려진 푸시 서버만 (구글·삼성 크롬·엣지·파이어폭스·애플)
const HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/];
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

// 길이가 달라도 시간 차이로 비밀 값이 새지 않게 해시끼리 비교
async function same(a, b) {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0;
}
const okEndpoint = s => {
  try { const u = new URL(s); return u.protocol === 'https:' && HOSTS.some(r => r.test(u.hostname)); } catch { return false; }
};

async function push(req, env) {
  const got = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!env.PUSH_SECRET || !env.VAPID_JWK || !got || !(await same(got, env.PUSH_SECRET))) return json({ error: 'secret' }, 401);
  let m;
  try { m = await req.json(); } catch { return json({ error: 'json' }, 400); }
  const str = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n;
  if (!okEndpoint(m?.endpoint) || !str(m.p256dh, 200) || !str(m.auth, 50) || !str(m.title, 100) || !str(m.body, 500)) return json({ error: 'bad' }, 400);
  let body;
  try { body = await encrypt(JSON.stringify({ title: m.title, body: m.body }), m.p256dh, m.auth); } catch { return json({ error: 'key' }, 400); }
  const r = await fetch(m.endpoint, {
    method: 'POST', body,
    headers: {
      Authorization: await vapid(m.endpoint, JSON.parse(env.VAPID_JWK), new URL(req.url).origin),
      'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal',
    },
  });
  // 404·410 = 그 기기 등록이 사라짐 → 410 으로 알려 주면 DB 가 등록을 지움
  return json({ status: r.status }, r.status === 404 || r.status === 410 ? 410 : r.ok ? 201 : 502);
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (pathname === '/api/push/key') {
      if (!env.VAPID_JWK) return json({ error: 'not ready' }, 503);
      return new Response(b64u.enc(rawPub(JSON.parse(env.VAPID_JWK))));
    }
    if (pathname === '/api/push' && req.method === 'POST') return push(req, env);
    if (pathname === '/api/toc/ready') return json({ ok: !!env.GEMINI_API_KEY }, env.GEMINI_API_KEY ? 200 : 503);
    if (pathname === '/api/toc' && req.method === 'POST') return toc(req, env);
    if (pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
    return env.ASSETS.fetch(req);
  },
};
