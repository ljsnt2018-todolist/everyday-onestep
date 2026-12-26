// 셋째 놀이 학습 🔢 숫자(number). 화면·DB 없는 순수 함수 (play-gen3.js 와 같은 모양)
// 1 쉬움: 몇 개일까(1~5)·어느 쪽이 더 많을까(1~5, 차이 2 이상)
// 2 보통: 몇 개일까(1~10)·더 많을까/더 적을까(1~10)·빠진 숫자(1~10)
// 3 어려움: 더하기(5+5까지)·빼기(10까지, 답 1 이상)·11~20 세기·빠진 숫자(1~20)
// 녹음 audio/play/say/: q-count · num-1~10 · q-plus · numq-1~9 · q-more · q-less · q-missing · q-minus (없으면 기기 목소리)

const EMO = ['🍎', '⭐', '🐥', '🚗', '🌸', '⚽'];
const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
const int = (lo, hi, rnd) => lo + Math.floor(rnd() * (hi - lo + 1));
// 받침: 1·3·6·7·8·10 은 "은", 2·4·5·9 는 "는"
const eun = b => `${b}${[2, 4, 5, 9].includes(b) ? '는' : '은'}?`;
const shuffle = (arr, rnd) => arr.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
// 정답 + 가까운 숫자 오답 (lo~hi 안, ban 에 있는 숫자는 빼고)
function near(ans, n, lo, hi, rnd, ban = []) {
  const wrong = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].map(d => ans + d).filter(x => x >= lo && x <= hi && !ban.includes(x));
  const list = shuffle([ans, ...wrong.slice(0, n - 1)], rnd);
  return { choices: list.map(String), answer: list.indexOf(ans) };
}
// 그림 c개를 5개씩 줄로. off: 뒤에서 몇 개를 흐리게 ✕ (빼기)
const dots = (e, c, off = 0) => `<span class="nset">${Array.from({ length: c }, (_, i) =>
  i >= c - off ? `<i class="off"><u>${e}</u></i>` : `<i>${e}</i>`).join('')}</span>`;

function count(lv, rnd, lo, hi) {
  const e = pick(EMO, rnd), c = int(lo, hi, rnd), n = lv === 1 ? 3 : 4;
  // 11~20: 10개 묶음(5개씩 두 줄, 테두리) + 나머지
  const pic = c > 10 ? `<span class="nten">${dots(e, 10)}</span>${dots(e, c - 10)}` : dots(e, c);
  return { word: `count-${c}`, say: '몇 개일까?', prompt: `<span class="npic">${pic}</span>`,
    voice: [['say/q-count', '몇 개일까?']], ...near(c, n, lo > 10 ? 10 : 1, hi, rnd) };
}
function compare(lv, rnd, max, gap, less) {
  const e = pick(EMO, rnd);
  let a, b;
  do { a = int(1, max, rnd); b = int(1, max, rnd); } while (Math.abs(a - b) < gap);
  const ans = less ? (a < b ? 0 : 1) : (a > b ? 0 : 1);
  const q = less ? '어느 쪽이 더 적을까?' : '어느 쪽이 더 많을까?';
  return { word: `${less ? 'less' : 'more'}-${a}-${b}`, say: q, prompt: '🔊', cmp: [a, b],
    voice: [[less ? 'say/q-less' : 'say/q-more', q]], choices: [dots(e, a), dots(e, b)], answer: ans, wide: true };
}
function missing(lv, rnd, max) {
  const s = int(1, max - 3, rnd), k = int(0, 3, rnd), ans = s + k;
  const row = [0, 1, 2, 3].map(i => s + i);
  return { word: `miss-${s}-${k}`, say: '빠진 숫자는 뭘까?', line: row,
    prompt: `<span class="nline">${row.map(x => x === ans ? '<b>❓</b>' : `<b>${x}</b>`).join('')}</span>`,
    voice: [['say/q-missing', '빠진 숫자는 뭘까?']], ...near(ans, 4, 1, max, rnd, row.filter(x => x !== ans)) };
}
function plus(rnd) {
  const e = pick(EMO, rnd), a = int(1, 5, rnd), b = int(1, 5, rnd);
  return { word: `plus-${a}-${b}`, say: `${a} 더하기 ${eun(b)}`,
    prompt: `<span class="npic">${dots(e, a)}<span class="nop">➕</span>${dots(e, b)}</span>`,
    voice: [[`say/num-${a}`, String(a)], ['say/q-plus', '더하기'], [`say/numq-${b}`, eun(b)]], ...near(a + b, 4, 1, 10, rnd) };
}
function minus(rnd) {
  const e = pick(EMO, rnd), a = int(2, 10, rnd), b = int(1, a - 1, rnd);
  return { word: `minus-${a}-${b}`, say: `${a} 빼기 ${eun(b)}`, prompt: `<span class="npic">${dots(e, a, b)}</span>`,
    voice: [[`say/num-${a}`, String(a)], ['say/q-minus', '빼기'], [`say/numq-${b}`, eun(b)]], ...near(a - b, 4, 1, 10, rnd) };
}

const MAKERS = {
  1: [r => count(1, r, 1, 5), r => compare(1, r, 5, 2, false)],
  2: [r => count(2, r, 1, 10), r => compare(2, r, 10, 1, r() < 0.5), r => missing(2, r, 10)],
  3: [plus, minus, r => count(3, r, 11, 20), r => missing(3, r, 20)],
};
// last: 바로 앞 문제의 word → 같은 문제를 이어서 안 냄
export function makeNumber(level = 1, rnd = Math.random, last = null) {
  const lv = MAKERS[level] ? level : 1;
  let p;
  for (let i = 0; i < 20; i++) { p = pick(MAKERS[lv], rnd)(rnd); if (p.word !== last) break; }
  return { kind: 'number', html: true, lang: 'ko-KR', ...p };
}

// node -e "import('./js/play-num.js').then(m=>console.log(m.selfTest()))"
export function selfTest() {
  const bad = (lv, p, why) => `틀림 ${lv} ${why} ${JSON.stringify(p)}`;
  for (const lv of [1, 2, 3]) {
    let last = null;
    for (let i = 0; i < 2000; i++) {
      const p = makeNumber(lv, Math.random, last);
      if (p.word === last) return bad(lv, p, '같은 문제 이어짐');
      last = p.word;
      if (p.answer < 0 || p.answer >= p.choices.length || new Set(p.choices).size !== p.choices.length) return bad(lv, p, '보기');
      if (p.cmp) {
        const [a, b] = p.cmp, lo = lv === 1 ? 2 : 1;
        if (Math.abs(a - b) < lo || Math.max(a, b) > (lv === 1 ? 5 : 10) || Math.min(a, b) < 1) return bad(lv, p, '많고 적음');
        if (lv === 1 && p.word.startsWith('less')) return bad(lv, p, '쉬움에 적을까');
        continue;
      }
      const ans = +p.choices[p.answer], nums = p.choices.map(Number);
      if (nums.some(x => !(x >= 1))) return bad(lv, p, '0 이하');
      if (p.line && (p.line.filter(x => x === ans).length !== 1 || nums.some((x, j) => j !== p.answer && p.line.includes(x)))) return bad(lv, p, '빠진 숫자');
      if (p.line && Math.max(...p.line) > (lv === 2 ? 10 : 20)) return bad(lv, p, '빠진 숫자 범위');
      const [kind, a, b] = p.word.split('-');
      const want = { count: +a, plus: +a + +b, minus: +a - +b, miss: +a + +b }[kind];
      if (want !== ans) return bad(lv, p, '정답');
      if (kind === 'count' && (lv === 1 ? ans > 5 : lv === 2 ? ans > 10 : ans < 11 || ans > 20)) return bad(lv, p, '세기 범위');
      if (kind === 'minus' && (ans < 1 || +a > 10)) return bad(lv, p, '빼기 범위');
      if (kind === 'plus' && (+a > 5 || +b > 5)) return bad(lv, p, '더하기 범위');
      if (lv === 1 && !['count'].includes(kind)) return bad(lv, p, '쉬움 종류');
    }
  }
  return 'ok';
}
