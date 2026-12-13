// 셋째 놀이 학습: 문제 재료와 문제 만들기. 화면·DB 없이 순수 함수라 끝없이 새 문제를 만들 수 있음
// 단어를 늘리려면 WORDS 에 [그림, 한글, 영어, 묶음] 한 줄을 더하면 됨
export const WORDS = [
  ['🍎', '사과', 'apple', '과일'], ['🍌', '바나나', 'banana', '과일'], ['🍇', '포도', 'grapes', '과일'],
  ['🍓', '딸기', 'strawberry', '과일'], ['🍉', '수박', 'watermelon', '과일'], ['🍊', '귤', 'orange', '과일'],
  ['🐶', '강아지', 'dog', '동물'], ['🐱', '고양이', 'cat', '동물'], ['🐰', '토끼', 'rabbit', '동물'],
  ['🐻', '곰', 'bear', '동물'], ['🐷', '돼지', 'pig', '동물'], ['🐘', '코끼리', 'elephant', '동물'],
  ['🦁', '사자', 'lion', '동물'], ['🐟', '물고기', 'fish', '동물'], ['🐥', '병아리', 'chick', '동물'],
  ['🚗', '자동차', 'car', '탈것'], ['🚌', '버스', 'bus', '탈것'], ['✈️', '비행기', 'airplane', '탈것'],
  ['🚲', '자전거', 'bike', '탈것'], ['🚂', '기차', 'train', '탈것'], ['🚢', '배', 'ship', '탈것'],
  ['⚽', '공', 'ball', '물건'], ['📕', '책', 'book', '물건'], ['✏️', '연필', 'pencil', '물건'],
  ['🎩', '모자', 'hat', '물건'], ['👟', '신발', 'shoes', '물건'], ['☂️', '우산', 'umbrella', '물건'],
  ['🌞', '해', 'sun', '자연'], ['🌙', '달', 'moon', '자연'], ['⭐', '별', 'star', '자연'],
  ['🌸', '꽃', 'flower', '자연'], ['🌳', '나무', 'tree', '자연'], ['🌧️', '비', 'rain', '자연'],
].map(([emoji, ko, en, group]) => ({ emoji, ko, en, group }));

export const KINDS = {
  hangul: '🔤 한글', number: '🔢 숫자', english: '🔠 영어', think: '🧩 생각',
};
const COUNT_EMOJI = ['🍎', '⭐', '🐥', '🚗', '🌸', '⚽'];

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
function sample(arr, n, rnd) {
  const a = [...arr], out = [];
  while (out.length < n && a.length) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]);
  return out;
}
// 정답 1개 + 서로 다른 오답 n-1개를 섞어서
function choices(correct, pool, n, rnd) {
  const wrong = sample([...new Set(pool)].filter(x => x !== correct), n - 1, rnd);
  const list = sample([correct, ...wrong], wrong.length + 1, rnd);
  return { choices: list, answer: list.indexOf(correct) };
}

// 문제 하나: { kind, say(읽어 줄 말), lang, prompt(크게 보일 것), choices[], answer(정답 번호) }
export function makeProblem(kind, level = 1, rnd = Math.random) {
  const n = level === 1 ? 3 : 4;
  const w = pick(WORDS, rnd);
  const others = WORDS.filter(x => x !== w);

  if (kind === 'hangul') {
    if (level === 1) return { kind, say: `${w.ko}! ${w.ko} 어디 있지?`, lang: 'ko-KR', prompt: '🔊',
      ...choices(w.emoji, others.map(x => x.emoji), n, rnd) };
    if (level === 2) return { kind, say: `${w.ko}. 첫 글자는 뭘까?`, lang: 'ko-KR', prompt: w.emoji,
      ...choices(w.ko[0], others.map(x => x.ko[0]), n, rnd) };
    return { kind, say: '이 그림의 이름을 찾아요', lang: 'ko-KR', prompt: w.emoji,
      ...choices(w.ko, others.map(x => x.ko), n, rnd) };
  }

  if (kind === 'number') {
    const e = pick(COUNT_EMOJI, rnd);
    const nums = max => Array.from({ length: max }, (_, i) => String(i + 1));
    if (level === 3) {
      const a = 1 + Math.floor(rnd() * 5), b = 1 + Math.floor(rnd() * 5);
      return { kind, say: `${a} 더하기 ${b}는?`, lang: 'ko-KR', prompt: `${e.repeat(a)} ➕ ${e.repeat(b)}`,
        ...choices(String(a + b), nums(10), n, rnd) };
    }
    const max = level === 1 ? 5 : 10;
    const c = 1 + Math.floor(rnd() * max);
    return { kind, say: '몇 개일까?', lang: 'ko-KR', prompt: e.repeat(c), ...choices(String(c), nums(max), n, rnd) };
  }

  if (kind === 'english') {
    return { kind, say: w.en, lang: 'en-US', prompt: level === 3 ? w.en : '🔊',
      ...choices(w.emoji, others.map(x => x.emoji), n, rnd) };
  }

  // think: 다른 하나 찾기, 다음에 올 것 찾기(2단계부터)
  if (level === 1 || rnd() < 0.5) {
    const groups = [...new Set(WORDS.map(x => x.group))];
    const g = pick(groups, rnd);
    const same = sample(WORDS.filter(x => x.group === g), n - 1, rnd).map(x => x.emoji);
    const odd = pick(WORDS.filter(x => x.group !== g), rnd).emoji;
    const list = sample([...same, odd], n, rnd);
    return { kind, say: '다른 친구 하나를 찾아요', lang: 'ko-KR', prompt: '🤔', choices: list, answer: list.indexOf(odd) };
  }
  const len = level === 2 ? 2 : 3;
  const unit = sample(WORDS, len, rnd).map(x => x.emoji);
  const seq = Array.from({ length: len * 2 + 1 }, (_, i) => unit[i % len]);
  const next = unit[(len * 2 + 1) % len];
  // 오답: 줄에 나온 다른 그림 먼저, 모자라면 다른 그림으로 채움
  const wrong = [...unit.filter(x => x !== next), ...sample(WORDS.map(x => x.emoji).filter(x => !unit.includes(x)), n, rnd)]
    .slice(0, n - 1);
  const list = sample([next, ...wrong], n, rnd);
  return { kind, say: '다음에 올 것은 뭘까?', lang: 'ko-KR', prompt: seq.join(' ') + ' ❓', choices: list, answer: list.indexOf(next) };
}

// 읽어 주기 (브라우저·기기의 기본 음성 기능, 무료)
// 기기마다 되는 방법이 달라서, 부모가 "목소리 시험"(voice.js)에서 고른 방법을 기기에 저장해 씀
// 저장 값 tts_ko / tts_en: 'plain'(아무 설정 없이) | 'lang'(언어만) | 'voice:<이름>'. 없으면 자동
const GOOD = /natural|neural|online|google|samsung|sunhi|injoon|hyunsu|yuna|premium|enhanced/i;
const ANDROID = /Android/i.test(navigator.userAgent);
let voices = [];
export const loadVoices = () => (voices = window.speechSynthesis?.getVoices() || []);
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

export function pickVoice(lang) {
  const two = lang.slice(0, 2).toLowerCase();
  const same = voices.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(two));
  const local = same.filter(v => v.localService && !/network/i.test(v.name + v.voiceURI));
  return ANDROID ? local[0] || null : same.find(v => GOOD.test(v.name)) || same[0] || null;
}

// 문장 하나를 정한 방법대로 만듦
export function utter(text, lang, how) {
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.95;
  if (how === 'plain') return u;
  const v = how?.startsWith('voice:') ? voices.find(x => x.name === how.slice(6)) : how === 'lang' ? null : pickVoice(lang);
  if (v) u.voice = v;
  u.lang = v ? v.lang.replace('_', '-') : lang;
  return u;
}

let seq = 0;
// 읽던 것 멈추기 (화면을 옮길 때)
export function hush() { seq++; window.speechSynthesis?.cancel(); }

// onEnd: 다 읽으면 부름 (동화책 문장 넘기기용)
export function say(text, lang = 'ko-KR', onEnd) {
  const s = window.speechSynthesis;
  if (!s) return;
  const id = ++seq;
  if (!voices.length) loadVoices(); // 기기에 따라 목소리 목록이 늦게 채워짐
  const how = localStorage.getItem('tts_' + lang.slice(0, 2));
  const u = utter(text, lang, how);
  u.onend = () => { if (id === seq && onEnd) onEnd(); };
  if (s.speaking || s.pending) {
    s.cancel();
    setTimeout(() => { if (id === seq) s.speak(u); }, 80); // cancel 바로 뒤에 말하면 안드로이드에서 소리가 안 남
  } else {
    s.speak(u); // 누른 그 순간에 말해야 하는 기기가 있어 바로
  }
}
