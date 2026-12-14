// voicebox 복제용 Sulafat 샘플을 구글 AI Studio 1회 요청으로 만든다 (무료 하루 약 10회라 한 번에)
// 여러 말투(설명·질문·감탄·슬픔·격려·대사·끝)를 담은 약 40초 → 조용한 틈에서 반으로 잘라 20초 샘플 2개
// 사용: voicebox 를 켜 두고  node 동화책/음성샘플만들기.mjs   (voicebox 가 꺼져 있으면 파일만 만듦)
import { writeFileSync, existsSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { homedir } from 'node:os';

const dir = join(dirname(fileURLToPath(import.meta.url)), '음성샘플');
const API = 'http://127.0.0.1:17493';
const A = '옛날 옛날, 작은 숲속 마을에 아기 곰이 살았어요. "엄마, 오늘은 어디 가요?" 아기 곰이 물었어요. "우아, 정말 예쁜 꽃이다!" 그런데 그만, 꽃이 시들어 버렸어요.';
const B = '"흑흑, 너무 슬퍼." 그때 친구들이 달려왔어요. "괜찮아, 우리가 도와줄게!" 모두 함께 활짝 웃었어요. 끝!';
const master = join(dir, 'master.m4a');

if (!existsSync(master)) {
  const { speakWithGemini } = await import(pathToFileURL(join(homedir(), 'flow-mcp', 'dist', 'gemini.js')));
  try { await speakWithGemini(`${A} ${B}`, 'Sulafat', master, 'slowly and warmly for a young child, with the feeling of each line'); }
  catch (e) { console.log('구글 음성 실패(한도면 한국 시간 오후 5시쯤 다시):', String(e.message).slice(0, 300)); process.exit(1); }
}
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', master], { encoding: 'utf8' }));

// 조용한 틈 중 글자 비율 위치(A 끝)에 가장 가까운 곳에서 자름
const log = spawnSync('ffmpeg', ['-hide_banner', '-i', master, '-af', 'silencedetect=noise=-35dB:d=0.25', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]);
const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
const gaps = starts.map((s, i) => (s + (ends[i] ?? s)) / 2);
const want = dur * A.length / (A.length + B.length);
const cut = gaps.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a), gaps[0] ?? want);
console.log(`전체 ${dur.toFixed(1)}초, 자른 곳 ${cut.toFixed(1)}초 (예상 ${want.toFixed(1)}초)`);

const parts = [['sample-a', A, ['-t', String(cut)]], ['sample-b', B, ['-ss', String(cut)]]];
for (const [name, text, range] of parts) {
  ff(['-y', '-loglevel', 'error', '-i', master, ...range, '-ar', '24000', '-ac', '1', join(dir, `${name}.wav`)]);
  writeFileSync(join(dir, `${name}.txt`), text);
}

// voicebox: Sulafat 프로필의 예전 샘플을 지우고 새 샘플 2개 넣기
const up = await fetch(API + '/health').then((r) => r.ok).catch(() => false);
if (!up) { console.log('voicebox 가 꺼져 있어서 파일만 만들었어요:', dir); process.exit(0); }
const fs = await import('node:fs');
const prof = (await fetch(API + '/profiles').then((r) => r.json())).find((p) => p.name === 'Sulafat');
for (const s of await fetch(`${API}/profiles/${prof.id}/samples`).then((r) => r.json())) await fetch(`${API}/profiles/samples/${s.id}`, { method: 'DELETE' });
for (const [name, text] of parts) {
  const fd = new FormData();
  fd.append('file', new Blob([fs.readFileSync(join(dir, `${name}.wav`))], { type: 'audio/wav' }), `${name}.wav`);
  fd.append('reference_text', text);
  const r = await fetch(`${API}/profiles/${prof.id}/samples`, { method: 'POST', body: fd });
  console.log(`${name} voicebox 등록:`, r.ok ? '완료' : await r.text());
}
