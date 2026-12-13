// 그림설명.md 를 읽어 agy(제미나이 구독)로 동화책 그림을 만들어 우리집공부/img/book/<id>/<쪽>.jpg 로 저장
// 쓰는 법:  node 동화책/그림만들기.mjs <id> [쪽,쪽]   예) ant 2,3   (--다시: 있어도 다시 만듦)
// agy 는 그림을 자기 brain 폴더에 만들어서, 새로 생긴 파일을 여기서 복사함 (이 PC 는 --mode auto 불가)
import { readFileSync, mkdirSync, existsSync, copyFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const AGY = process.env.AGY || 'C:\\Users\\lhs19\\agy\\bin\\agy.exe';
const MODEL = process.env.AGY_MODEL || 'gemini-4-neon-low';
const BRAIN = join(process.env.USERPROFILE, '.gemini', 'antigravity-cli', 'brain');
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const redo = args.includes('--다시');
const [id, only] = args.filter(a => !a.startsWith('--'));
if (!id) { console.log('쓰는 법: node 동화책/그림만들기.mjs <id> [쪽,쪽]'); process.exit(1); }

const md = readFileSync(join(here, '그림설명.md'), 'utf8');
const common = md.match(/^> (.+)$/m)[1];
const sec = md.split(/^## /m).find(s => s.includes('폴더 `' + id + '`'));
if (!sec) { console.log('그림설명.md 에 폴더 `' + id + '` 가 없어요'); process.exit(1); }
const pages = [...sec.slice(sec.indexOf('\n')).matchAll(/^(\d+)\. (.+)$/gm)].map(m => [+m[1], m[2]]);
const out = join(here, '..', '우리집공부', 'img', 'book', id);
mkdirSync(out, { recursive: true });
const file = n => join(out, n + '.jpg');
const want = only ? only.split(',').map(Number) : pages.map(p => p[0]);

function images(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name);
    // .system_generated 안엔 agy 가 받은 참고 그림(1쪽) 복사본이 있어서 건너뜀
    if (f.isDirectory()) { if (f.name !== '.system_generated') images(p, acc); } else if (/\.(png|jpe?g)$/i.test(f.name)) acc.push([p, statSync(p).mtimeMs]);
  }
  return acc;
}

for (const [n, text] of pages) {
  if (!want.includes(n)) continue;
  if (!redo && existsSync(file(n))) { console.log(n + '쪽 이미 있음'); continue; }
  const ref = n !== 1 && existsSync(file(1)) && !args.includes('--참고없이')
    ? `먼저 ${file(1)} 그림을 보고, 같은 캐릭터 모습·같은 그림체로 그려 줘. ` : '';
  const prompt = `${ref}generate_image 도구로 그림 1장만 만들어 줘. 그림: ${common}. 장면: ${text}. 파일을 따로 저장하거나 옮기지 말고 만들기만 해.`;
  const t0 = Date.now();
  const r = spawnSync(AGY, ['-p', prompt, '--model', MODEL], { encoding: 'utf8', timeout: 600000 });
  if (/RESOURCE_EXHAUSTED|429/.test((r.stdout || '') + (r.stderr || ''))) { console.log(n + '쪽: 그림 한도 소진(429), 멈춤'); break; }
  const fresh = images(BRAIN).filter(x => x[1] >= t0).sort((a, b) => b[1] - a[1])[0];
  if (!fresh) { console.log(n + '쪽 실패: 새 그림이 없어요'); continue; }
  copyFileSync(fresh[0], file(n));
  console.log(n + '쪽 완료');
}
