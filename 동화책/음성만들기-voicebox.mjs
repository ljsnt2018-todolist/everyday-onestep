// voicebox(내 PC, 한도 없음)로 동화책 쪽마다 음성을 만들어 우리집공부/audio/book/<id>/<쪽>.mp3 로 저장
// 사용: voicebox 를 켜 두고  node 동화책/음성만들기-voicebox.mjs <id> [쪽,쪽]   (있는 mp3 는 건너뜀)
// 목소리: voicebox 의 "Sulafat" 프로필 (동화책/음성샘플/sulafat.wav 로 복제), 엔진 qwen 1.7B (그래픽카드)
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const API = 'http://127.0.0.1:17493';
const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..', '우리집공부');
const { BOOKS } = await import(pathToFileURL(join(app, 'js', 'books.js')));
const [id, only] = process.argv.slice(2);
const pages = only ? only.split(',').map(Number) : null;
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const get = async (p) => { const r = await fetch(API + p); if (!r.ok) throw new Error(`${p} ${r.status} ${await r.text()}`); return r; };

const profile = (await (await get('/profiles')).json()).find((p) => p.name === 'Sulafat');
if (!profile) { console.log('voicebox 에 Sulafat 프로필이 없어요'); process.exit(1); }

for (const b of BOOKS.filter((b) => !id || b.id === id)) {
  for (const [i, pg] of b.pages.entries()) {
    if (pages && !pages.includes(i + 1)) continue;
    const dst = join(app, 'audio', 'book', b.id, `${i + 1}.mp3`);
    if (existsSync(dst)) continue;
    mkdirSync(dirname(dst), { recursive: true });
    const t0 = Date.now();
    const r = await fetch(API + '/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile_id: profile.id, text: pg.t, language: 'ko', engine: 'qwen', model_size: '1.7B' }) });
    let g = await r.json();
    if (!r.ok) { console.log(`오류 ${b.id} ${i + 1}쪽: ${JSON.stringify(g)}`); process.exit(1); }
    while (!['completed', 'complete', 'failed', 'error'].includes(g.status)) { await wait(3); g = await (await get(`/history/${g.id}`)).json(); }
    if (g.status === 'failed' || g.status === 'error') { console.log(`실패 ${b.id} ${i + 1}쪽: ${g.error}`); process.exit(1); }
    const wav = dst.replace(/\.mp3$/, '.wav');
    writeFileSync(wav, Buffer.from(await (await get(`/audio/${g.id}`)).arrayBuffer()));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-codec:a', 'libmp3lame', '-q:a', '5', dst]);
    rmSync(wav, { force: true });
    console.log(`완료 ${b.id} ${i + 1}쪽 (${g.duration?.toFixed?.(1)}초, 만드는 데 ${Math.round((Date.now() - t0) / 1000)}초)`);
  }
}
