// 셋째 놀이 학습 새 과목: 🔟 십 더하기(tens), ✏️ 글자 만들기(write). 화면·DB 없는 순수 함수
// 녹음 이름 규칙은 학습 컨텐츠 제작\셋째\새문제-10단위-한글쓰기.md 맨 아래. 녹음이 없으면 기기 목소리로 읽음
import { WORDS } from './play-gen.js';

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
const shuffle = (arr, rnd) => arr.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

// ── 🔟 십 더하기: 1단계 10~80+10 또는 10+10~80 (15가지), 2단계 몇십+몇십(합 90 이하), 3단계 몇십+몇 ──
// 숫자 뒤 은/는: 읽는 소리 끝에 받침이 있으면 "은" (십·일·삼·육·칠·팔)
const eun = n => '013678'.includes(String(n).slice(-1)) ? '은' : '는';

export function makeTens(level = 1, rnd = Math.random) {
  let a, b;
  if (level === 1) { a = 10 * (1 + Math.floor(rnd() * 8)); b = 10; if (rnd() < 0.5) [a, b] = [b, a]; }
  else if (level === 2) { a = 10 * (1 + Math.floor(rnd() * 8)); b = 10 * (1 + Math.floor(rnd() * (9 - a / 10))); }
  else { a = 10 * (1 + Math.floor(rnd() * 5)); b = 1 + Math.floor(rnd() * 9); }
  const sum = a + b, n = level === 1 ? 3 : 4;
  // 틀린 답: 헷갈리는 수(±10, 3단계는 ±1·±2)
  const near = (level === 3 ? [10, -10, 1, -1, 2, -2] : [10, -10, 20, -20, 30, -30]).map(d => sum + d).filter(x => x > 0 && x < 100);
  const list = shuffle([sum, ...shuffle([...new Set(near)], rnd).slice(0, n - 1)], rnd).map(String);
  return {
    kind: 'tens', word: `tens-${a}-${b}`, say: `${a} 더하기 ${b}${eun(b)}?`, lang: 'ko-KR',
    prompt: `${'🔟'.repeat(a / 10)} ➕ ${level === 3 ? '🍎'.repeat(b) : '🔟'.repeat(b / 10)}`,
    voice: [[`say/num-${a}`, String(a)], ['say/q-plus', '더하기'], [`say/numq-${b}`, `${b}${eun(b)}?`]],
    choices: list, answer: list.indexOf(String(sum)), after: [[`say/num-${sum}`, String(sum)]],
  };
}

// ── ✏️ 글자 만들기: 빈 글자 칸에 자음 → 모음 → (받침) 조각을 골라 완성 ──
// 한글 조합: 0xAC00 + (초성×21 + 중성)×28 + 종성
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
// 셋째가 배우는 기본 자음 14개·모음 10개, 받침 보기 후보
const BCHO = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ', BJUNG = 'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ', BJONG = 'ㄱㄴㄷㄹㅁㅂㅅㅇ';
const JA = ['giyeok', 'nieun', 'digeut', 'rieul', 'mieum', 'bieup', 'siot', 'ieung', 'jieut', 'chieut', 'kieuk', 'tieut', 'pieup', 'hieut'];
const JA_KO = ['기역', '니은', '디귿', '리을', '미음', '비읍', '시옷', '이응', '지읒', '치읓', '키읔', '티읕', '피읖', '히읗'];
const MO = ['a', 'ya', 'eo', 'yeo', 'o', 'yo', 'u', 'yu', 'eu', 'i'], MO_KO = '아야어여오요우유으이';

export const split = ch => {
  const c = ch.charCodeAt(0) - 0xAC00;
  return [CHO[Math.floor(c / 588)], JUNG[Math.floor(c % 588 / 28)], JONG[c % 28]];
};
// 고른 조각까지만 합침: 자음만 있으면 자음 그대로(ㄴ), 모음까지면 글자(나), 받침까지면 (난)
export const join = (cho, jung, jong = '') =>
  !jung ? cho : String.fromCharCode(0xAC00 + (CHO.indexOf(cho) * 21 + JUNG.indexOf(jung)) * 28 + JONG.indexOf(jong));

// 조각·글자를 읽을 녹음 [경로, 기기 목소리 말]
export const pieceVoice = j => BCHO.includes(j)
  ? [`say/ja-${JA[BCHO.indexOf(j)]}`, JA_KO[BCHO.indexOf(j)]]
  : [`say/mo-${MO[BJUNG.indexOf(j)]}`, MO_KO[BJUNG.indexOf(j)]];
export const charVoice = ch => [`say/char-${ch.charCodeAt(0).toString(16).toUpperCase()}`, ch];

// 받침 유무는 글자에서 계산 (shortcut: 단어 목록에 받침 표시가 생기면 그걸 써도 됨)
const isSyl = ch => ch >= '가' && ch <= '힣';
const easy = w => [...w.ko].every(ch => {
  if (!isSyl(ch)) return false; // 띄어쓰기 있는 단어(곰 인형) 빼기
  const [a, b, c] = split(ch);
  return BCHO.includes(a) && BJUNG.includes(b) && (!c || BCHO.includes(c));
});
const hasJong = w => [...w.ko].some(ch => split(ch)[2]);
const opts = (ans, set, n, rnd) => shuffle([ans, ...shuffle([...set].filter(x => x !== ans), rnd).slice(0, n - 1)], rnd);

// 1단계: 받침 없는 두 글자 단어에서 한 글자만 / 2단계: 받침 없는 단어 전부 / 3단계: 받침 있는 단어 전부
export function makeWrite(level = 1, rnd = Math.random, avoid = new Set()) {
  let ok = WORDS.filter(w => easy(w) && w.ko.length <= 3 && (level === 3 ? hasJong(w) : !hasJong(w) && (level > 1 || w.ko.length === 2)));
  if (!ok.length) ok = WORDS.filter(easy);
  const fresh = ok.filter(w => !avoid.has(w.en));
  const w = pick(fresh.length ? fresh : ok, rnd);
  const chars = [...w.ko], n = 3;
  const blanks = level === 1 ? [Math.floor(rnd() * chars.length)] : chars.map((_, i) => i);
  const slots = blanks.map(i => {
    const [a, b, c] = split(chars[i]);
    return { i, steps: [['자음', a, opts(a, BCHO, n, rnd)], ['모음', b, opts(b, BJUNG, n, rnd)], ...(c ? [['받침', c, opts(c, BJONG, n, rnd)]] : [])] };
  });
  const ko = [`ko/${w.en.replace(/ /g, '-')}`, w.ko];
  return {
    kind: 'write', say: '글자를 만들어 봐요', lang: 'ko-KR', prompt: w.emoji, word: w.en, chars, slots,
    voice: [ko, [...ko, 700], ['say/q-write', '글자를 만들어 봐요']], done: [ko, [...ko, 700]],
  };
}
