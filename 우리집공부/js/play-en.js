// 셋째 놀이 학습 🔠 영어(english). 화면·DB 없는 순수 함수 (play-num.js 와 같은 모양). 요청서 ../../요청서-영어단계.md
// 1 쉬움: ① 낱말 듣고 그림 찾기 · ② 알파벳 듣고 대문자 찾기 (3개 중)
// 2 보통: ① 그림 찾기 · ③ 그림과 낱말 듣고 첫 글자 찾기 · ④ 대문자 보고 소문자 찾기 (4개 중)
// 3 어려움: ⑤ 짧은 문장 듣고 그림 찾기(4) · ⑥ 그림과 낱말 듣고 낱말 글자 찾기(3) · ⑦ 영어 글자 보고 그림 찾기(4)
// 녹음 audio/play/en/: <낱말>·letter-a~z·is-a~z(Q·X 없음)·s-<낱말> / say/: q-where·q-first·q-small·q-word (없으면 기기 목소리)
// 문제 모양은 play-gen.js makeProblem 과 같음. 더한 것: after(맞힌 뒤 칭찬 전에 읽을 조각), show(그때 위 칸에 보여 줄 그림 이모지), en(영어 글자 글꼴)
import { weekPick, WORDS } from './play-gen.js';

const BYEN = new Map(WORDS.map(w => [w.en, w]));
const ABC = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
const shuffle = (arr, rnd) => arr.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const words = s => s.split(' ').map(en => BYEN.get(en));
const text = en => en.replace(/-/g, ' ');
// 같은 묶음 안의 둘은 같은 문제에 같이 안 냄
const clash = groups => (a, b) => groups.some(g => g.includes(a) && g.includes(b));
const NAME = clash(['BCDEGPTVZ', 'MN', 'AJK', 'FSX', 'IY', 'QU']); // 이름 소리가 비슷한 글자
const SOUND = clash(['CKQ', 'CS', 'GJ', 'SZ']); // 같은 소리를 내는 글자
const SMALL = clash(['bdpq', 'il']); // 모양이 헷갈리는 소문자
// 문장 그림에서 사람이 헷갈릴 것 (오답에서 뺌)
const LOOK = ['mom grandma girl', 'dad grandpa boy', 'bear teddy-bear panda', 'sun sunflower flower', 'chick chicken duck',
  'melon watermelon', 'lemon orange mango', 'cherry tomato', 'juice milk', 'cookie cake donut chocolate', 'hand finger arm',
  'nose face', 'foot leg shoes boots', 'moon star', 'tree leaf', 'rain cloud umbrella', 'cat tiger', 'rabbit mouse', 'ice-cream candy']
  .map(s => s.split(' '));
const looks = (a, b) => LOOK.some(g => g.includes(a) && g.includes(b));

// 첫 글자와 소리가 맞는 낱말 (③)
export const FIRST = Object.fromEntries(Object.entries({
  A: 'apple ant ambulance', B: 'ball banana bear bus book bag bed baby bee boy',
  C: 'cat car cake candy cow carrot corn cookie camera', D: 'dog duck doctor dolphin', E: 'egg elephant',
  F: 'fish fox foot finger farmer', G: 'girl gift guitar', H: 'hat hand horse hammer helicopter hamburger', J: 'juice',
  K: 'key kite kiwi', L: 'lion leg leaf lemon ladybug', M: 'milk monkey moon mango mouse melon mom', N: 'nose noodles',
  O: 'octopus', P: 'pig panda pants pencil pizza penguin peach', R: 'rabbit rain red rocket rice', S: 'sun soap socks sofa',
  T: 'tiger tomato taxi turtle', U: 'umbrella', V: 'violin', W: 'watermelon window', Y: 'yellow', Z: 'zebra',
}).map(([l, s]) => [l, words(s)]));
// 대표 낱말 "B is for ball" (Q·X 없음)
export const REP = Object.fromEntries(Object.entries({
  A: 'apple', B: 'ball', C: 'cat', D: 'dog', E: 'egg', F: 'fish', G: 'girl', H: 'hat', I: 'ice-cream', J: 'juice', K: 'kite',
  L: 'lion', M: 'moon', N: 'nose', O: 'octopus', P: 'pig', R: 'rabbit', S: 'sun', T: 'tiger', U: 'umbrella', V: 'violin',
  W: 'watermelon', Y: 'yellow', Z: 'zebra',
}).map(([l, en]) => [l, BYEN.get(en)]));
// 문장 40개: [그림 낱말, 문장]
export const SENT = [
  ...'apple:apples banana:bananas grapes:grapes pizza:pizza milk:milk cookie:cookies cake:cake cheese:cheese carrot:carrots ice-cream:ice_cream strawberry:strawberries juice:juice'
    .split(' ').map(s => s.split(':')).map(([en, t]) => [en, `I like ${t.replace('_', ' ')}.`]),
  ...'cat dog rabbit lion frog bear pig butterfly giraffe'.split(' ').map(en => [en, `I see a ${en}.`]), ['elephant', 'I see an elephant.'],
  ...'ball book bag balloon hat pencil teddy-bear'.split(' ').map(en => [en, `I have a ${text(en)}.`]), ['umbrella', 'I have an umbrella.'],
  ...'nose hand mom dad bed'.split(' ').map(en => [en, `This is my ${en}.`]),
  ...'moon star rainbow tree sun'.split(' ').map(en => [en, `Look at the ${en}!`]),
].map(([en, t]) => ({ w: BYEN.get(en), t }));

const EN = (path, t, gap = 0) => [`en/${path}`, t, gap, 'en-US'];
const twice = (path, t) => [EN(path, t), EN(path, t, 700)];
const letter = (L, gap = 0) => EN(`letter-${L.toLowerCase()}`, L, gap);
// 맞힌 뒤: "B is for ball" + 그 그림 (Q·X 는 글자 이름만)
const after = L => REP[L]
  ? { after: [EN(`is-${L.toLowerCase()}`, `${L} is for ${text(REP[L].en)}.`, 300)], show: REP[L].emoji }
  : { after: [letter(L, 300)] };

// 정답 + 서로 안 부딪히는 오답 (n개, 순서 섞음)
function set(ans, pool, n, rnd, bad = () => false) {
  const out = [ans];
  for (const x of shuffle(pool, rnd)) if (out.length < n && !out.some(y => y === x || bad(x, y))) out.push(x);
  const list = shuffle(out, rnd);
  return { choices: list, answer: list.indexOf(ans) };
}
const fresh = (arr, key, avoid) => { const f = arr.filter(x => !avoid.has(key(x))); return f.length ? f : arr; };
const KIND = { 1: ['pic', 'abc'], 2: ['pic', 'first', 'small'], 3: ['sent', 'spell', 'read'] };

// week: 이번 주 낱말 (play-gen.js weekPick). 낱말을 쓰는 종류(①③⑤⑥⑦)만 약 60% 이번 주에서
export function makeEnglish(level = 1, rnd = Math.random, avoid = new Set(), week = null) {
  const kind = 'english', t = pick(KIND[level] || KIND[1], rnd);
  if (t === 'pic' || t === 'read') { // ①·⑦ (예전 그대로)
    const w = weekPick(WORDS, rnd, week) || pick(fresh(WORDS, x => x.en, avoid), rnd);
    return { kind, type: t, say: w.en, lang: 'en-US', prompt: t === 'read' ? w.en : '🔊', word: w.en, voice: twice(w.en, w.en), after: [EN(w.en, w.en, 300)],
      ...set(w.emoji, WORDS.map(x => x.emoji), level === 1 ? 3 : 4, rnd), ...(t === 'read' && { en: true }) };
  }
  if (t === 'abc') { // ② 글자 이름 두 번 + 어디 있지? (말 줄에 글자를 쓰면 답이 보여서 안 씀)
    const L = pick(fresh(ABC, l => `letter-${l}`, avoid), rnd);
    return { kind, type: t, say: '어디 있지?', lang: 'en-US', prompt: '🔊', word: `letter-${L}`, en: true,
      voice: [letter(L), letter(L, 700), ['say/q-where', '어디 있지?']], ...set(L, ABC, 3, rnd, NAME), ...after(L) };
  }
  if (t === 'first') { // ③ 글자를 먼저 고르고 그 글자의 낱말
    const ok = Object.keys(FIRST).filter(l => FIRST[l].some(x => !avoid.has(x.en)));
    const ww = weekPick(Object.values(FIRST).flat(), rnd, week); // 이번 주 낱말이면 그 글자로
    const L = ww ? ww.en[0].toUpperCase() : pick(ok.length ? ok : Object.keys(FIRST), rnd), w = ww || pick(fresh(FIRST[L], x => x.en, avoid), rnd);
    const s = set(L, ABC, 4, rnd, SOUND);
    return { kind, type: t, say: '첫 글자는 뭘까?', lang: 'en-US', prompt: w.emoji, word: w.en, en: true, read: true,
      voice: [...twice(w.en, w.en), ['say/q-first', '첫 글자는 뭘까?']], ...s, cv: s.choices.map(c => letter(c)), after: after(L).after };
  }
  if (t === 'small') { // ④ 위에 대문자, 소문자 고르기
    const L = pick(fresh(ABC, l => `small-${l}`, avoid), rnd);
    return { kind, type: t, say: `${L} 작은 글자를 찾아요`, lang: 'en-US', prompt: L, word: `small-${L}`, en: true,
      voice: [letter(L), ['say/q-small', '작은 글자를 찾아요', 300]], ...set(L.toLowerCase(), ABC.map(l => l.toLowerCase()), 4, rnd, SMALL), ...after(L) };
  }
  if (t === 'sent') { // ⑤ 문장 두 번, 헷갈리는 그림은 오답에서 뺌
    const s = weekPick(SENT, rnd, week, x => `s-${x.w.en}`, x => x.w.en) || pick(fresh(SENT, x => `s-${x.w.en}`, avoid), rnd), path = `s-${s.w.en}`;
    return { kind, type: t, say: s.t, lang: 'en-US', prompt: '🔊', word: path, voice: twice(path, s.t), after: [EN(path, s.t, 300)],
      ...set(s.w.emoji, WORDS.filter(x => !looks(x.en, s.w.en)).map(x => x.emoji), 4, rnd) };
  }
  // ⑥ 낱말 글자: 8글자 이하, 오답은 첫 글자가 다른 낱말 (서로도 다름). 읽어 주면 답이 드러나 한 번에 고르기
  const short = WORDS.filter(x => x.en.length <= 8), w = weekPick(short, rnd, week) || pick(fresh(short, x => x.en, avoid), rnd);
  return { kind, type: t, say: '이 낱말 글자를 찾아요', lang: 'en-US', prompt: w.emoji, word: w.en, en: 'words',
    voice: [...twice(w.en, w.en), ['say/q-word', '이 낱말 글자를 찾아요']], after: [EN(w.en, w.en, 300)], ...set(text(w.en), short.map(x => text(x.en)), 3, rnd, (a, b) => a[0] === b[0]) };
}

// 검사: node -e "globalThis.window={};globalThis.navigator={};import('./js/play-en.js').then(m=>console.log(m.selfTest()))"
export function selfTest() {
  for (const [L, ws] of Object.entries(FIRST)) for (const w of ws) if (!w || w.en[0] !== L.toLowerCase()) return `첫 글자 낱말 ${L}`;
  if (Object.values(REP).some(w => !w) || SENT.some(s => !s.w) || SENT.length !== 40) return '낱말이 WORDS 에 없음';
  for (const level of [1, 2, 3]) {
    const recent = [], kinds = {}, pos = {}, abc = new Set(), N = 3000;
    for (let i = 0; i < N; i++) {
      const avoid = new Set(recent), p = makeEnglish(level, Math.random, avoid), c = p.choices;
      if (avoid.has(p.word)) return `${level}단계 최근 문제 ${p.word}`;
      recent.push(p.word); recent.splice(0, recent.length - 10);
      kinds[p.type] = (kinds[p.type] || 0) + 1;
      (pos[c.length] ??= [])[p.answer] = (pos[c.length][p.answer] || 0) + 1; // 보기 수마다 따로
      if (new Set(c).size !== c.length || c[p.answer] === undefined) return `${level}단계 보기 겹침 ${c}`;
      const n = { pic: level === 1 ? 3 : 4, abc: 3, first: 4, small: 4, sent: 4, spell: 3, read: 4 }[p.type];
      if (c.length !== n) return `${level}단계 ${p.type} 보기 수 ${c.length}`;
      const any = bad => c.some((a, i) => c.some((b, j) => i < j && bad(a, b)));
      if (p.type === 'abc' && (any(NAME) || c[p.answer] !== p.word.slice(7))) return `② ${c}`;
      if (p.type === 'abc') abc.add(c[p.answer]);
      if (p.type === 'first' && (any(SOUND) || p.word[0] !== c[p.answer].toLowerCase())) return `③ ${p.word} ${c}`;
      if (p.type === 'small' && (any(SMALL) || c[p.answer] !== p.word.slice(6).toLowerCase())) return `④ ${c}`;
      if (p.type === 'sent' && c.some((e, i) => i !== p.answer && looks(WORDS.find(x => x.emoji === e).en, p.word.slice(2)))) return `⑤ ${p.say} ${c}`;
      if (p.type === 'spell' && (any((a, b) => a[0] === b[0]) || c.some(x => x.length > 8))) return `⑥ ${c}`;
      if (!p.after?.length) return '맞힌 뒤 말 없음';
    }
    const k = Object.values(kinds);
    if (k.length !== KIND[level].length || k.some(v => Math.abs(v / N - 1 / k.length) > 0.04)) return `${level}단계 종류 쏠림 ${JSON.stringify(kinds)}`;
    if (Object.entries(pos).some(([n, ps]) => ps.length != n || Math.min(...ps) < 0.8 * Math.max(...ps))) return `${level}단계 정답 자리 쏠림 ${JSON.stringify(pos)}`;
    if (level === 1 && abc.size !== 26) return `② 글자 ${abc.size}개만`;
  }
  return 'ok';
}
