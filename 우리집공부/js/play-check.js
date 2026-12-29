// 셋째 놀이 문제 검사 (화면 없음). node 로:
// node -e "globalThis.window={};globalThis.navigator={};import('./js/play-check.js').then(m=>console.log(m.selfTest()))"
import { makeProblem, weekWords, WORDS } from './play-gen.js';
import { makeTens } from './play-gen2.js';
import { makeShape, makeClock } from './play-gen3.js';
import { makeNumber } from './play-num.js';
import { makeEnglish } from './play-en.js';
import { loadAgain, saveAgain, takeAgain, settleAgain, reshuffle, avoidRecent, AGAIN_V } from './play-again.js';

// 고르는 과목 전부 (글자 만들기·따라 쓰기는 이미 읽고 넘어가서 빠짐)
export const MAKE = {
  hangul: lv => makeProblem('hangul', lv), think: lv => makeProblem('think', lv), number: lv => makeNumber(lv),
  english: lv => makeEnglish(lv), tens: lv => makeTens(lv), shape: lv => makeShape(lv), clock: lv => makeClock(lv),
};

// 이번 주 낱말: 20주에 200개 한 번씩, 일요일 → 월요일에 바뀜, 한 주에 한 묶음 3개 넘지 않음, 정답 55~65% 가 이번 주
function weekTest() {
  const seen = new Set(), day = i => new Date(Date.UTC(2026, 11, 28) + i * 864e5).toISOString().slice(0, 10); // 2026-12-28 월요일
  for (let w = 0; w < 20; w++) {
    const ws = weekWords(day(w * 7));
    if (ws.length !== 10) return `${w}주 ${ws.length}개`;
    if (weekWords(day(w * 7 + 6)).some((x, i) => x !== ws[i])) return `${w}주 일요일이 다름`;
    const g = {}; for (const x of ws) if ((g[x.group] = (g[x.group] || 0) + 1) > 3) return `${w}주 ${x.group} 몰림`;
    ws.forEach(x => seen.add(x.en));
  }
  if (seen.size !== WORDS.length) return `20주 ${seen.size}개만`;
  if (weekWords(day(140))[0] !== weekWords(day(0))[0] || weekWords(day(-1))[0] === weekWords(day(0))[0]) return '바퀴·월요일';
  for (const [k, make] of [['hangul', (a, w) => makeProblem('hangul', 2, Math.random, a, w)], ['english', (a, w) => MAKE_EN(a, w)]]) {
    const en = new Set(weekWords(day(3)).map(x => x.en)), recent = []; let hit = 0, n = 0;
    for (let i = 0; i < 4000; i++) {
      const p = make(new Set(recent), { en, near: new Set(recent.slice(-3)) });
      if (recent.slice(-3).includes(p.word)) return `${k} 최근 3문제 ${p.word}`;
      recent.push(p.word); recent.splice(0, recent.length - 10);
      const word = p.word.replace(/^s-/, '');
      if (WORDS.some(x => x.en === word)) { n++; if (en.has(word)) hit++; }
    }
    if (k === 'hangul' && (hit / n < 0.55 || hit / n > 0.65)) return `${k} 이번 주 ${Math.round(hit / n * 100)}%`;
    if (k === 'english' && hit / n < 0.45) return `${k} 이번 주 ${Math.round(hit / n * 100)}%`;
  }
  return 'ok';
}
const MAKE_EN = (a, w) => makeEnglish(3, Math.random, a, w);

// 다시 내기: 섞은 뒤에도 정답이 같은 것, 저장·버리기, 3문제 뒤, 같은 문제 연달아 없음. 가짓수: 십 더하기 15·최근 피하기·생각 묶음
function againTest() {
  for (const [k, make] of Object.entries(MAKE)) for (const lv of [1, 2, 3]) for (let i = 0; i < 200; i++) {
    const p = make(lv), q = reshuffle(p);
    if (q.choices[q.answer] !== p.choices[p.answer] || (p.cv && q.cv[q.answer] !== p.cv[p.answer]) || (p.cmp && q.cmp[q.answer] !== p.cmp[p.answer])) return `${k} 섞은 뒤 정답 다름`;
    if (p.fx && q.choices[q.fx[0]] !== p.choices[p.fx[0]]) return `${k} 섞은 뒤 fx`;
  }
  const mem = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
  const lvOf = k => (k === 'shape' ? 2 : 1), P = w => ({ word: w, choices: ['a', 'b'], answer: 1 });
  const a = [], L1 = () => 1;
  settleAgain(a, null, false, { k: 'hangul', lv: 1, day: '2026-12-29', p: P('cat') });
  settleAgain(a, null, true, { k: 'hangul', lv: 1, day: '2026-12-29', p: P('dog') }); // 한 번에 맞힘 → 안 넣음
  if (a.length !== 1 || takeAgain(a, 'hangul', null, L1)) return '다시 내기 넣기·기다림';
  for (let i = 0; i < 3; i++) a.forEach(x => x.wait--);
  if (takeAgain(a, 'hangul', 'cat', L1) || takeAgain(a, 'number', null, L1) || takeAgain(a, 'mix', null, L1) !== a[0]) return '다시 내기 과목·연달아';
  settleAgain(a, a[0], false); if (a.length !== 1 || a[0].wait !== 3) return '또 틀림';
  settleAgain(a, a[0], true); if (a.length) return '맞히면 뺌';
  settleAgain(a, null, false, { k: 'hangul', lv: 1, day: '2026-12-29', p: P('cat') }); a[0].wait = 0;
  if (takeAgain(a, 'hangul', null, () => 2) || a.length) return '단계 바뀌면 버림';
  mem.setItem('playagain_x', JSON.stringify([
    { v: AGAIN_V, k: 'hangul', lv: 1, day: '2026-12-28', wait: 3, p: P('ok1') }, { v: AGAIN_V, k: 'hangul', lv: 1, day: '2026-12-21', wait: 0, p: P('old') },
    { v: AGAIN_V, k: 'hangul', lv: 3, day: '2026-12-29', wait: 0, p: P('lv') }, { v: 0, k: 'hangul', lv: 1, day: '2026-12-29', p: P('v0') },
    { v: AGAIN_V, k: 'hangul', lv: 1, day: '2026-12-29', wait: 2, p: { word: 'bad', choices: ['a'], answer: 3 } }, null, 'x',
    ...Array.from({ length: 12 }, (_, i) => ({ v: AGAIN_V, k: 'shape', lv: 2, day: '2026-12-29', wait: 2, p: P('s' + i) }))]));
  let b = loadAgain('x', '2026-12-29', lvOf, mem);
  if (b.length !== 10 || b.some(x => ['old', 'lv', 'v0', 'bad'].includes(x.p.word))) return `저장 읽기 ${b.map(x => x.p.word)}`;
  saveAgain('x', b, mem); b = loadAgain('x', '2026-12-29', lvOf, mem);
  if (b.length !== 10) return '저장 다시 읽기';
  mem.setItem('playagain_y', '{고장'); if (loadAgain('y', '2026-12-29', lvOf, mem).length) return '고장 난 저장';
  mem.setItem('playagain_z', JSON.stringify([{ v: AGAIN_V, k: 'hangul', lv: 1, day: '2026-12-28', wait: 3, p: P('y') }]));
  if (loadAgain('z', '2026-12-29', lvOf, mem)[0].wait !== 0) return '지난 날 것은 바로';
  // 십 더하기 쉬움 15가지, 최근 피하기
  const t1 = new Set(); for (let i = 0; i < 3000; i++) t1.add(makeTens(1).word);
  if (t1.size !== 15) return `십 더하기 쉬움 ${t1.size}가지`;
  for (const [k, lvs] of [['tens', [1, 2, 3]], ['shape', [1, 2, 3]], ['clock', [1, 2, 3]]]) for (const lv of lvs) {
    const recent = [];
    for (let i = 0; i < 400; i++) {
      const p = avoidRecent(() => MAKE[k](lv), k, lv, recent), n = Math.min(5, Math.floor({ tens: [15, 36, 45], shape: [6, 26, 6], clock: [12, 12, 24] }[k][lv - 1] / 2));
      if (recent.slice(-n).includes(p.word)) return `${k} ${lv} 최근 문제 ${p.word}`;
      recent.push(p.word);
    }
  }
  const CL = [['물건', '집'], ['바다 동물', '동물'], ['과일', '채소', '음식']], G = new Map(WORDS.map(w => [w.emoji, w.group]));
  for (let i = 0; i < 3000; i++) {
    const p = makeProblem('think', 3);
    if (p.voice[0][0] !== 'say/q-odd') continue;
    const gs = [...new Set(p.choices.map(e => G.get(e)))];
    if (gs.length !== 2 || CL.some(c => gs.filter(g => c.includes(g)).length > 1)) return `생각 다른 하나 묶음 ${gs}`;
  }
  return 'ok';
}

export function selfTest() {
  const wt = weekTest(), at = againTest();
  if (wt !== 'ok') return wt;
  if (at !== 'ok') return at;
  for (const [k, make] of Object.entries(MAKE)) for (const lv of [1, 2, 3]) for (let i = 0; i < 500; i++) {
    const p = make(lv);
    if (!p.after?.length || p.after.some(a => !a[1])) return `${k} ${lv}단계 맞힌 뒤 읽을 답 없음 ${p.say}`;
    if (p.read && p.cv && p.cv.length !== p.choices.length) return `${k} ${lv}단계 보기 소리 수`;
    // 읽는 답이 정답과 맞는지: 숫자 답은 그 숫자, 시계 글자 답은 그 시각
    const c = p.choices[p.answer];
    if (/^\d+$/.test(c) && p.after[0][1] !== c) return `${k} ${lv}단계 답 ${c} ≠ ${p.after[0][1]}`;
    if (k === 'clock' && lv !== 2 && p.after[0][1] !== c) return `시계 답 ${c} ≠ ${p.after[0][1]}`;
    if (k === 'hangul' && lv === 2 && p.after[0][1] !== c) return `한글 첫 글자 ${c} ≠ ${p.after[0][1]}`;
  }
  return 'ok';
}
