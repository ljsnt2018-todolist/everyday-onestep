// 알림 비밀 값 만들기 (사용자가 직접 한 번 실행). 화면에만 보여 주고 파일로 남기지 않음
//   node worker/make-keys.mjs
// 나온 값은 Cloudflare Secret 과 Supabase SQL 에만 붙여 넣고, 채팅·파일·사진으로 남기지 마세요.
const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', kp.privateKey);
const secret = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url');
console.log('\n① Cloudflare Secret 이름 VAPID_JWK 의 값 (중괄호 { } 까지 한 줄 전부):\n');
console.log(JSON.stringify({ kty, crv, x, y, d }));
console.log('\n② Cloudflare Secret 이름 PUSH_SECRET 의 값이자, Supabase SQL 의 비밀 값:\n');
console.log(secret);
console.log('\n이 창을 닫으면 값은 사라져요. 다 넣은 뒤 닫으세요.\n');
