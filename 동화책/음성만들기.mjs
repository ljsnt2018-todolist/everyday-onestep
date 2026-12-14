// 동화책 쪽마다 음성(구글 AI Studio 목소리 Sulafat)을 만들어 우리집공부/audio/book/<id>/<쪽>.mp3 로 저장
// 사용: node 동화책/음성만들기.mjs [id ...]   (이미 있는 mp3 는 건너뜀. 다시 만들려면 그 파일을 지우고 실행)
// flow-mcp 의 speakWithGemini 를 그대로 씀 (키는 ~/.flow-mcp/gemini-key 를 그 도구가 읽음)
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { homedir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..', '우리집공부');
const { BOOKS } = await import(pathToFileURL(join(app, 'js', 'books.js')));
const { speakWithGemini } = await import(pathToFileURL(join(homedir(), 'flow-mcp', 'dist', 'gemini.js')));
const VOICE = 'Sulafat', STYLE = 'slowly and warmly, for a young child';
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const ids = process.argv.slice(2);

let made = 0;
for (const b of BOOKS.filter((b) => !ids.length || ids.includes(b.id))) {
  for (const [i, pg] of b.pages.entries()) {
    const dst = join(app, 'audio', 'book', b.id, `${i + 1}.mp3`);
    if (existsSync(dst)) continue;
    mkdirSync(dirname(dst), { recursive: true });
    const tmp = dst.replace(/\.mp3$/, '.m4a');
    // 무료 키는 1분·하루 한도가 있어 429 가 자주 남 → 70초 쉬고 다시. 연속 6번이면 하루 한도로 보고 멈춤
    for (let fail = 0; ; fail++) {
      try { await speakWithGemini(pg.t, VOICE, tmp, STYLE); break; }
      catch (e) {
        const msg = String(e.message);
        if (!/\b429\b|quota|RESOURCE_EXHAUSTED/i.test(msg)) { console.log(`오류 ${b.id} ${i + 1}쪽: ${msg}`); process.exit(1); }
        if (fail >= 5) { console.log(`한도 소진으로 멈춤: ${b.id} ${i + 1}쪽부터 남음 (이번에 ${made}개 만듦). 구글 메시지: ${msg.slice(0, 300)}`); process.exit(2); }
        console.log(`${b.id} ${i + 1}쪽 한도(429), 70초 뒤 다시 (${fail + 1}/6)`);
        await wait(70);
      }
    }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-ac', '1', '-codec:a', 'libmp3lame', '-q:a', '5', dst]);
    rmSync(tmp, { force: true });
    made++;
    console.log(`완료 ${b.id} ${i + 1}쪽`);
    await wait(25);
  }
}
console.log(`끝: 이번에 ${made}개 만듦`);
