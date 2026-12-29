// 일본어 문제 만들기 (화면·DB 없음). 지금 있는 대본과 녹음으로: 뜻 고르기·말 고르기·대답 고르기·글자(낱말)·순서 맞추기(첫째)·그림 고르기(셋째)
// 문제: { id, kind, n, k, prompt:{path,text}, show, opts:[{label, sub, path, text, pic}], answer, after:{path,text}, reveal, pieces }
// 답이 두 개가 되지 않게: 뜻(괄호 앞)이 같거나 일본어 앞부분이 같은 말, 소리가 같은 글자(お·を …)는 같이 안 냄. ○○·' / ' 가 든 말은 안 씀
import { EPS } from './jp-data.js';
import { EPS2 } from './jp-data2.js';

export const ALL = [...EPS, ...EPS2].sort((x, y) => x.n - y.n);
export const TODAY = { a: 6, b: 5, c: 1 }, REVIEW = { a: 3, b: 2, c: 1 }, MIX = { a: 10, b: 8, c: 3 };

const bad = s => /○○|\//.test(s || '');
const plain = s => String(s || '').replace(/[\s、。!?！？・,.~ー-]/g, '');
const mean0 = s => String(s || '').split('(')[0].trim();
const meanLabel = s => String(s || '').replace(/\s*\([^)]*바꿔 말해요\)/, ''); // 보기에는 "내 이름으로 바꿔 말해요" 를 뺌
const shuffle = (a, rnd) => a.map(x => [rnd(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
const ep = n => ALL.find(e => e.n === n);

// 소리가 있는 말 (줄·오늘의 표현·낱말·대답 보기)
export function items(n, k) {
  const d = ep(n)?.[k];
  if (!d || k === 'c') return [];
  const out = [], add = (src, i, jp, hira, ko, mean, path) => {
    if (!bad(jp) && !bad(hira) && !out.some(x => plain(x.hira) === plain(hira || jp))) out.push({ n, k, src, i, jp, hira: hira || jp, ko, mean, path, key: `${src}${i}` });
  };
  (d.lines || []).forEach((l, i) => add('l', i, l[1], l[2], l[3], l[4], `${n}-${k}-${i + 1}`));
  if (d.key) add('k', 0, d.key[0], d.key[1], d.key[2], d.key[3], `${n}-${k}-key`);
  (d.w || []).forEach((w, i) => add('w', i, w[0], w[0], w[1], w[2], `${n}-${k}-w${i + 1}`));
  (d.q?.[1] || []).forEach((o, i) => add('q', i, o[0], o[0], o[1], o[2], `${n}-${k}-q${i + 1}`));
  return out;
}

// 셋째 그림 고르기: 뜻이 비슷해 헷갈리는 회끼리는 같이 안 냄 (ありがとう–どうぞ·おめでとう, こんにちは–おはよう·はじめまして·またね, いってきます–ただいま·またね, ごめんね–だいじょうぶ)
const NEAR = [[5, 6], [5, 14], [1, 3], [1, 2], [1, 15], [9, 10], [9, 15], [11, 13]];
const picNear = (x, y) => NEAR.some(([p, q]) => (p === x && q === y) || (p === y && q === x));
// 같이 보기로 내면 안 되는 두 말
// 맨 앞 맞장구(はい、 / 네,)는 빼고 비교: "はい、たのしかったです" 는 "…たのしかったです" 안에 든 것으로 봄
const core = s => plain(String(s || '').replace(/^\s*(はい|ええ|いいえ|うん|네|아니요|응)[、,]\s*/, ''));
const inside = (a, b) => !!a && !!b && (a.includes(b) || b.includes(a));
function clash(x, y, kind) {
  const a = plain(x.hira), b = plain(y.hira);
  if (a === b) return true;
  if (kind === 'kana') return x.ko.replace(/[-\s]/g, '') === y.ko.replace(/[-\s]/g, ''); // 소리가 같은 글자 (お·を, じ·ぢ, ず·づ)
  if (inside(plain(mean0(x.mean)), plain(mean0(y.mean))) || inside(core(mean0(x.mean)), core(mean0(y.mean)))) return true; // 한쪽 뜻이 다른 쪽에 통째로
  if (inside(a, b) || inside(core(x.hira), core(y.hira))) return true; // 한쪽 말이 다른 쪽에 통째로
  const same = (u, v) => { const m = Math.min(4, u.length, v.length); return m >= 2 && u.slice(0, m) === v.slice(0, m); };
  return same(a, b) || same(core(x.hira), core(y.hira)); // 앞이 같은 말 (はい、いいですよ / いいですね 도)
}

// 정답과 겹치지 않는 보기 n-1 개: 그 회 먼저, 모자라면 다른 회
function pickOthers(right, pool, n, kind, rnd) {
  const got = [right];
  for (const x of pool) {
    if (got.length >= n) break;
    if (got.every(y => !clash(x, y, kind))) got.push(x);
  }
  return got.length === n ? got : null;
}
const poolOf = (it, k, rnd, pick) => {
  const same = shuffle(items(it.n, k).filter(pick), rnd);
  const other = shuffle(ALL.filter(e => e.n !== it.n).flatMap(e => items(e.n, k).filter(pick)), rnd);
  return [...same, ...other];
};
const isWord = it => it.src !== 'w'; // 둘째 낱말 칸은 한 글자(뜻이 "あ행")라 뜻·말 문제에서 뺌
const wordOk = (k, it) => k === 'a' || isWord(it);

// 문제 재료 목록 (그 회·그 아이): [{ id, kind, it }]
export function specs(n, k) {
  const d = ep(n)?.[k];
  if (!d) return [];
  if (k === 'c') return d.pic && d.line ? [{ id: `${n}-c-pic`, kind: 'pic', n }] : [];
  const its = items(n, k), out = [];
  if (d.q) out.push({ id: `${n}-${k}-answer`, kind: 'answer', n });
  for (const it of its.filter(x => x.src === 'w')) out.push({ id: `${n}-${k}-kana-${it.key}`, kind: 'kana', n, it });
  for (const it of its.filter(x => x.src !== 'q' && wordOk(k, x))) {
    out.push({ id: `${n}-${k}-mean-${it.key}`, kind: 'mean', n, it });
    out.push({ id: `${n}-${k}-word-${it.key}`, kind: 'word', n, it });
  }
  if (k === 'a') for (const it of its.filter(x => x.src === 'l')) {
    const c = it.hira.trim().split(/\s+/);
    if (c.length >= 3 && c.length <= 5) out.push({ id: `${n}-${k}-order-${it.key}`, kind: 'order', n, it });
  }
  return out;
}

// 재료 하나 → 문제 (보기를 못 채우면 null)
export function build(s, k, rnd = Math.random) {
  const d = ep(s.n)?.[k];
  if (!d) return null;
  const q = { id: s.id, kind: s.kind, n: s.n, k };
  if (s.kind === 'pic') {
    const others = shuffle(ALL.filter(e => e.n !== s.n && e.c?.pic && e.c.pic !== d.pic && !picNear(s.n, e.n)), rnd);
    if (!others.length) return null;
    const opts = shuffle([d.pic, others[0].c.pic], rnd);
    const say = { path: `${s.n}-c-1`, text: d.line[1] };
    return { ...q, prompt: say, after: say, opts: opts.map(p => ({ pic: p })), answer: opts.indexOf(d.pic) };
  }
  if (s.kind === 'answer') {
    const l = d.lines[d.q[0] - 1], ord = shuffle([0, 1, 2], rnd);
    return { ...q, prompt: { path: `${s.n}-${k}-${d.q[0]}`, text: l[1] }, show: l, ask: d.q[2],
      opts: ord.map(o => ({ label: d.q[1][o][0], sub: d.q[1][o][1], mean: d.q[1][o][2], path: `${s.n}-${k}-q${o + 1}`, text: d.q[1][o][0] })),
      answer: ord.indexOf(0), after: { path: `${s.n}-${k}-q1`, text: d.q[1][0][0] }, listen: true };
  }
  const it = s.it, say = { path: it.path, text: it.hira };
  if (s.kind === 'order') {
    const pieces = it.hira.trim().split(/\s+/);
    return { ...q, prompt: say, after: say, mean: meanLabel(it.mean), pieces, opts: shuffle(pieces.map((p, i) => ({ label: p, i })), rnd), answer: -1 };
  }
  const kana = s.kind === 'kana';
  const pool = poolOf(it, k, rnd, x => (kana ? x.src === 'w' : x.src !== 'q' && wordOk(k, x)));
  const got = pickOthers(it, pool, 3, kana ? 'kana' : s.kind, rnd);
  if (!got) return null;
  const opts = shuffle(got, rnd), answer = opts.indexOf(it);
  if (s.kind === 'mean') return { ...q, prompt: say, after: say, opts: opts.map(x => ({ label: meanLabel(x.mean) })), answer };
  if (kana) return { ...q, prompt: say, after: say, reveal: it.ko, opts: opts.map(x => ({ label: x.hira })), answer };
  return { ...q, prompt: null, mean: meanLabel(it.mean), after: say, listen: true, // word: 한글 뜻 → 일본어 고르기 (누르면 소리)
    opts: opts.map(x => ({ label: x.hira, path: x.path, text: x.hira, sub: x.ko })), answer };
}
export const fromId = (id, k, rnd) => { const n = +id.split('-')[0], s = specs(n, k).find(x => x.id === id); return s ? build(s, k, rnd) : null; };

// 오늘 문제: 대답 고르기·글자 먼저, 그다음 종류를 돌아가며 (같은 말은 한 번만). 모자라면 다른 종류로
export function todaySet(n, k, rnd = Math.random) {
  const all = shuffle(specs(n, k), rnd), out = [], used = new Set();
  const take = kind => {
    for (const s of all) {
      if (kind && s.kind !== kind) continue;
      const key = s.it?.key || s.kind;
      if (out.some(q => q.id === s.id) || (s.it && used.has(key))) continue;
      const q = build(s, k, rnd);
      if (!q) continue;
      if (s.it) used.add(key);
      out.push(q);
      return true;
    }
    return false;
  };
  if (k !== 'c') { take('answer'); take('kana'); }
  const turn = k === 'a' ? ['order', 'mean', 'word', 'kana'] : ['mean', 'word', 'kana'];
  for (let i = 0; out.length < TODAY[k] && i < 40; i++) take(turn[i % turn.length]) || take(null);
  return out.slice(0, TODAY[k]);
}

// 복습: 전에 틀린 것 먼저(wrong: 문제 id 목록), 없으면 섞어서. eps: 고를 수 있는 회, skip: 같은 날 이미 낸 id
export function reviewSet(eps, k, count, wrong = [], skip = new Set(), rnd = Math.random) {
  const ok = new Set(eps), out = [], taken = new Set(skip);
  const add = q => { if (q && !taken.has(q.id) && out.length < count) { taken.add(q.id); out.push(q); } };
  for (const id of wrong) if (ok.has(+id.split('-')[0])) add(fromId(id, k, rnd));
  const all = shuffle(eps.flatMap(n => specs(n, k)), rnd);
  for (const s of all) { if (out.length >= count) break; if (!taken.has(s.id)) add(build(s, k, rnd)); }
  skip.forEach(x => taken.delete(x)); // 모자라면 오늘 낸 것도 다시 써서 채움
  for (const s of all) { if (out.length >= count) break; if (!taken.has(s.id)) add(build(s, k, rnd)); }
  return out;
}

// 검사: node -e "import('./js/jp-quiz.js').then(m=>console.log(m.selfTest()))"
export function selfTest() {
  const ok = (c, m) => { if (!c) throw new Error('jp-quiz.js 검사 실패: ' + m); };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const check = (q, k) => {
    ok(q.answer === -1 ? q.pieces.length >= 3 && q.pieces.length <= 5 : q.opts.length === (k === 'c' ? 2 : 3), '보기 개수 ' + q.id);
    if (q.answer >= 0) ok(q.opts[q.answer] && new Set(q.opts.map(o => o.pic || plain(o.label))).size === q.opts.length, '보기 겹침 ' + q.id);
    if (q.kind === 'mean') ok(new Set(q.opts.map(o => mean0(o.label))).size === 3, '뜻 겹침 ' + q.id);
    if (q.kind === 'kana') { const its = items(q.n, k).filter(x => x.src === 'w'); ok(q.opts.every(o => o.label), '글자 ' + q.id); ok(its.length, '글자 재료 ' + q.id); }
    ok(![q.prompt?.text, q.after?.text, ...q.opts.map(o => o.label)].some(bad), '○○ · / ' + q.id);
  };
  for (let r = 0; r < 60; r++) for (const e of ALL) for (const k of ['a', 'b', 'c']) {
    const t = todaySet(e.n, k, rnd);
    if (k === 'c') ok(t.length === (e.c?.pic ? 1 : 0), '셋째 오늘 ' + e.n); else {
      ok(t.length === TODAY[k], `오늘 개수 ${e.n}${k} ${t.length}`);
      ok(t.some(q => q.kind === 'answer') && t.some(q => q.kind === 'kana'), '대답·글자 꼭 ' + e.n + k);
    }
    t.forEach(q => check(q, k));
    const prev = ALL.filter(x => x.n < e.n).map(x => x.n);
    const rv = reviewSet(prev, k, REVIEW[k], [`${prev[0]}-${k}-answer`], new Set(), rnd);
    if (prev.length) ok(rv.length === REVIEW[k] && rv.every(q => q.n < e.n), '복습 ' + e.n + k);
    rv.forEach(q => check(q, k));
  }
  for (const k of ['a', 'b', 'c']) {
    const mix = reviewSet(ALL.map(e => e.n), k, MIX[k], [], new Set(), rnd);
    ok(mix.length === MIX[k] && new Set(mix.map(q => q.id)).size === mix.length, '섞어서 ' + k);
    const again = reviewSet(ALL.map(e => e.n), k, MIX[k], [], new Set(mix.map(q => q.id)), rnd);
    ok(again.every(q => !mix.some(x => x.id === q.id)), '같은 날 같은 문제 ' + k);
    const ids = new Set(ALL.flatMap(e => specs(e.n, k).map(x => x.id)));
    ok(reviewSet(ALL.map(e => e.n), k, MIX[k], [], ids, rnd).length === Math.min(MIX[k], ids.size), '다 쓴 날도 채움 ' + k);
  }
  ok(clash({ hira: 'ありがとうございます。', mean: '감사합니다', ko: '' }, { hira: 'ありがとうございました!', mean: '감사합니다! (가게)', ko: '' }, 'mean'), '앞부분 같은 말');
  ok(clash({ hira: 'また あした!', mean: '내일 또 봐요!', ko: '' }, { hira: 'さようなら。また あした。', mean: '잘 가요. 내일 또 만나요', ko: '' }, 'word')
    && clash({ hira: 'はい、たのしかったです!', mean: '네, 즐거웠어요', ko: '' }, { hira: 'きょうは とても たのしかったです。', mean: '오늘은 정말 즐거웠어요.', ko: '' }, 'word'), '통째로 든 말');
  ok(clash({ hira: 'はい、いいですよ!', mean: '네, 좋아요!', ko: '' }, { hira: 'いいですね!', mean: '좋네요!', ko: '' }, 'word'), '맞장구 빼고 앞이 같은 말');
  for (let t = 0; t < 40; t++) for (const e of ALL) { const q = fromId(`${e.n}-c-pic`, 'c', rnd); if (q) ok(!q.opts.some(o => o.pic !== e.c.pic && picNear(e.n, ALL.find(x => x.c?.pic === o.pic).n)), '헷갈리는 그림 ' + e.n); }
  ok(clash({ hira: 'お', ko: '오' }, { hira: 'を', ko: '오' }, 'kana') && !clash({ hira: 'か', ko: '카' }, { hira: 'き', ko: '키' }, 'kana'), '소리 같은 글자');
  ok(todaySet(2, 'a', rnd).every(q => q.kind !== 'order') && todaySet(1, 'a', rnd).length === 6, '순서 맞추기 없는 회');
  return 'ok';
}
