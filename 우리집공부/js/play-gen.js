// 셋째 놀이 학습: 문제 재료와 문제 만들기. 화면·DB 없이 순수 함수라 끝없이 새 문제를 만들 수 있음
// 단어를 늘리려면 WORDS 에 [그림, 한글, 영어, 묶음] 한 줄을 더하면 됨
// 영어 이름은 녹음·그림 파일 이름으로도 씀 (audio/play/ko·en/<영어>.mp3, img/word/<영어>.png, 띄어쓰기는 -)
// 같은 한글·같은 영어가 두 번 나오면 안 됨 (예: 과일 '배'와 탈것 '배'). 목록 원본: 학습 컨텐츠 제작\셋째\단어목록.md
export const WORDS = [
  ['🍎', '사과', 'apple', '과일'], ['🍌', '바나나', 'banana', '과일'], ['🍇', '포도', 'grapes', '과일'],
  ['🍓', '딸기', 'strawberry', '과일'], ['🍉', '수박', 'watermelon', '과일'], ['🍊', '귤', 'orange', '과일'],
  ['🍑', '복숭아', 'peach', '과일'], ['🍒', '체리', 'cherry', '과일'], ['🍍', '파인애플', 'pineapple', '과일'],
  ['🥝', '키위', 'kiwi', '과일'],
  ['🥕', '당근', 'carrot', '채소'], ['🌽', '옥수수', 'corn', '채소'], ['🍅', '토마토', 'tomato', '채소'],
  ['🥔', '감자', 'potato', '채소'], ['🥒', '오이', 'cucumber', '채소'], ['🥦', '브로콜리', 'broccoli', '채소'],
  ['🍞', '빵', 'bread', '음식'], ['🍚', '밥', 'rice', '음식'], ['🥛', '우유', 'milk', '음식'],
  ['🥚', '달걀', 'egg', '음식'], ['🍦', '아이스크림', 'ice-cream', '음식'], ['🍪', '과자', 'cookie', '음식'],
  ['🍰', '케이크', 'cake', '음식'], ['🍬', '사탕', 'candy', '음식'], ['🍕', '피자', 'pizza', '음식'],
  ['🐶', '강아지', 'dog', '동물'], ['🐱', '고양이', 'cat', '동물'], ['🐰', '토끼', 'rabbit', '동물'],
  ['🐻', '곰', 'bear', '동물'], ['🐷', '돼지', 'pig', '동물'], ['🐘', '코끼리', 'elephant', '동물'],
  ['🦁', '사자', 'lion', '동물'], ['🐟', '물고기', 'fish', '바다 동물'], ['🐥', '병아리', 'chick', '동물'],
  ['🐮', '소', 'cow', '동물'], ['🐵', '원숭이', 'monkey', '동물'], ['🐸', '개구리', 'frog', '동물'],
  ['🐢', '거북이', 'turtle', '바다 동물'], ['🐯', '호랑이', 'tiger', '동물'], ['🐧', '펭귄', 'penguin', '바다 동물'],
  ['🦋', '나비', 'butterfly', '곤충'], ['🦆', '오리', 'duck', '동물'],
  ['🚗', '자동차', 'car', '탈것'], ['🚌', '버스', 'bus', '탈것'], ['✈️', '비행기', 'airplane', '탈것'],
  ['🚲', '자전거', 'bike', '탈것'], ['🚂', '기차', 'train', '탈것'], ['🚢', '배', 'ship', '탈것'],
  ['🚑', '구급차', 'ambulance', '탈것'], ['🚒', '소방차', 'fire-truck', '탈것'], ['🚓', '경찰차', 'police-car', '탈것'],
  ['🚁', '헬리콥터', 'helicopter', '탈것'], ['🚕', '택시', 'taxi', '탈것'],
  ['🎩', '모자', 'hat', '옷'], ['👟', '신발', 'shoes', '옷'], ['👕', '티셔츠', 't-shirt', '옷'],
  ['👖', '바지', 'pants', '옷'], ['👗', '원피스', 'dress', '옷'], ['🧤', '장갑', 'gloves', '옷'],
  ['🧦', '양말', 'socks', '옷'],
  ['⚽', '공', 'ball', '물건'], ['📕', '책', 'book', '물건'], ['✏️', '연필', 'pencil', '물건'],
  ['☂️', '우산', 'umbrella', '물건'], ['🎒', '가방', 'bag', '물건'], ['🧸', '곰 인형', 'teddy-bear', '물건'],
  ['🎈', '풍선', 'balloon', '물건'], ['🖍️', '크레파스', 'crayon', '물건'], ['✂️', '가위', 'scissors', '물건'],
  ['🛏️', '침대', 'bed', '집'], ['🪑', '의자', 'chair', '집'], ['🚪', '문', 'door', '집'],
  ['🪥', '칫솔', 'toothbrush', '집'], ['🥄', '숟가락', 'spoon', '집'], ['🥢', '젓가락', 'chopsticks', '집'],
  ['📺', '텔레비전', 'tv', '집'], ['🕰️', '시계', 'clock', '집'], ['🧼', '비누', 'soap', '집'],
  ['👂', '귀', 'ear', '몸'], ['👃', '코', 'nose', '몸'], ['👄', '입', 'mouth', '몸'],
  ['✋', '손', 'hand', '몸'], ['🦶', '발', 'foot', '몸'], ['🦵', '다리', 'leg', '몸'], ['🦷', '이빨', 'tooth', '몸'],
  ['👶', '아기', 'baby', '가족'], ['👩', '엄마', 'mom', '가족'], ['👨', '아빠', 'dad', '가족'],
  ['👵', '할머니', 'grandma', '가족'], ['👴', '할아버지', 'grandpa', '가족'],
  ['🔴', '빨강', 'red', '색깔'], ['🟡', '노랑', 'yellow', '색깔'], ['🔵', '파랑', 'blue', '색깔'],
  ['🟢', '초록', 'green', '색깔'], ['🟣', '보라', 'purple', '색깔'], ['⚫', '검정', 'black', '색깔'],
  ['⚪', '하양', 'white', '색깔'],
  ['🌞', '해', 'sun', '자연'], ['🌙', '달', 'moon', '자연'], ['⭐', '별', 'star', '자연'],
  ['🌸', '꽃', 'flower', '자연'], ['🌳', '나무', 'tree', '자연'], ['🌧️', '비', 'rain', '자연'],
  ['☁️', '구름', 'cloud', '자연'], ['❄️', '눈', 'snow', '자연'], ['🌈', '무지개', 'rainbow', '자연'],
  ['🌊', '바다', 'sea', '자연'], ['🍃', '나뭇잎', 'leaf', '자연'],
  // 2026-12-20 추가 92개 (합계 200). 물고기·거북이·펭귄은 '바다 동물', 나비는 '곤충'으로 옮김 (다른 하나 찾기에서 헷갈리지 않게)
  ['🍋', '레몬', 'lemon', '과일'], ['🥭', '망고', 'mango', '과일'], ['🫐', '블루베리', 'blueberry', '과일'],
  ['🥥', '코코넛', 'coconut', '과일'], ['🍈', '멜론', 'melon', '과일'],
  ['🧅', '양파', 'onion', '채소'], ['🧄', '마늘', 'garlic', '채소'], ['🫑', '피망', 'bell-pepper', '채소'],
  ['🍆', '가지', 'eggplant', '채소'], ['🥬', '배추', 'cabbage', '채소'], ['🍄', '버섯', 'mushroom', '채소'],
  ['🍠', '고구마', 'sweet-potato', '채소'],
  ['🍔', '햄버거', 'hamburger', '음식'], ['🌭', '핫도그', 'hot-dog', '음식'], ['🍜', '라면', 'noodles', '음식'],
  ['🍙', '주먹밥', 'rice-ball', '음식'], ['🧀', '치즈', 'cheese', '음식'], ['🍩', '도넛', 'donut', '음식'],
  ['🧃', '주스', 'juice', '음식'], ['🍫', '초콜릿', 'chocolate', '음식'],
  ['🐴', '말', 'horse', '동물'], ['🐑', '양', 'sheep', '동물'], ['🐔', '닭', 'chicken', '동물'],
  ['🦒', '기린', 'giraffe', '동물'], ['🦓', '얼룩말', 'zebra', '동물'], ['🐭', '쥐', 'mouse', '동물'],
  ['🐼', '판다', 'panda', '동물'], ['🦊', '여우', 'fox', '동물'], ['🐿️', '다람쥐', 'squirrel', '동물'],
  ['🦉', '부엉이', 'owl', '동물'],
  ['🐳', '고래', 'whale', '바다 동물'], ['🐙', '문어', 'octopus', '바다 동물'], ['🦀', '게', 'crab', '바다 동물'],
  ['🦈', '상어', 'shark', '바다 동물'], ['🐬', '돌고래', 'dolphin', '바다 동물'], ['🦑', '오징어', 'squid', '바다 동물'],
  ['🐚', '조개', 'shell', '바다 동물'],
  ['🐝', '벌', 'bee', '곤충'], ['🐜', '개미', 'ant', '곤충'], ['🐞', '무당벌레', 'ladybug', '곤충'],
  ['🐛', '애벌레', 'caterpillar', '곤충'], ['🦗', '메뚜기', 'grasshopper', '곤충'], ['🕷️', '거미', 'spider', '곤충'],
  ['🐌', '달팽이', 'snail', '곤충'],
  ['🏍️', '오토바이', 'motorcycle', '탈것'], ['🚜', '트랙터', 'tractor', '탈것'], ['🚀', '로켓', 'rocket', '탈것'],
  ['🚚', '트럭', 'truck', '탈것'], ['🛴', '킥보드', 'scooter', '탈것'], ['🚇', '지하철', 'subway', '탈것'],
  ['🧥', '코트', 'coat', '옷'], ['👓', '안경', 'glasses', '옷'], ['🩳', '반바지', 'shorts', '옷'],
  ['🧣', '목도리', 'scarf', '옷'], ['👢', '장화', 'boots', '옷'], ['🩱', '수영복', 'swimsuit', '옷'],
  ['🔑', '열쇠', 'key', '물건'], ['📱', '휴대폰', 'phone', '물건'], ['🔨', '망치', 'hammer', '물건'],
  ['🪁', '연', 'kite', '물건'], ['🎁', '선물', 'gift', '물건'], ['📷', '사진기', 'camera', '물건'],
  ['🛁', '욕조', 'bathtub', '집'], ['🚽', '변기', 'toilet', '집'], ['🪞', '거울', 'mirror', '집'],
  ['🛋️', '소파', 'sofa', '집'], ['🧹', '빗자루', 'broom', '집'], ['🍽️', '접시', 'plate', '집'],
  ['🪟', '창문', 'window', '집'], ['💡', '전구', 'light-bulb', '집'],
  ['💪', '팔', 'arm', '몸'], ['👅', '혀', 'tongue', '몸'], ['👆', '손가락', 'finger', '몸'], ['🙂', '얼굴', 'face', '몸'],
  ['👦', '남자아이', 'boy', '가족'], ['👧', '여자아이', 'girl', '가족'],
  ['👮', '경찰관', 'police-officer', '직업'], ['🧑‍🚒', '소방관', 'firefighter', '직업'], ['🧑‍⚕️', '의사', 'doctor', '직업'],
  ['🧑‍🍳', '요리사', 'cook', '직업'], ['🧑‍🏫', '선생님', 'teacher', '직업'], ['🧑‍🌾', '농부', 'farmer', '직업'],
  ['🥁', '북', 'drum', '악기'], ['🎹', '피아노', 'piano', '악기'], ['🎸', '기타', 'guitar', '악기'],
  ['🎺', '트럼펫', 'trumpet', '악기'], ['🎻', '바이올린', 'violin', '악기'],
  ['⛰️', '산', 'mountain', '자연'], ['🌵', '선인장', 'cactus', '자연'], ['🔥', '불', 'fire', '자연'],
  ['🪨', '돌', 'rock', '자연'], ['🌻', '해바라기', 'sunflower', '자연'],
].map(([emoji, ko, en, group]) => ({ emoji, ko, en, group }));

export const KINDS = {
  hangul: '🔤 한글', number: '🔢 숫자', // 숫자 문제는 play-num.js
  english: '🔠 영어', think: '🧩 생각', // 영어 문제는 play-en.js
  tens: '🔟 십 더하기', write: '✏️ 글자 만들기', // 문제는 play-gen2.js
  shape: '🔷 도형', clock: '🕐 시계', // 문제는 play-gen3.js
  trace: '☝️ 따라 쓰기', // 문제는 trace-data.js, 화면은 play-trace.js
};

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];

// ── 이번 주 낱말 10개: 월요일(한국 시간)마다 바뀜, 20주에 200개가 한 바퀴. 저장하지 않고 날짜로 계산 ──
// 고정 씨앗으로 섞고, 묶음마다 고르게 퍼뜨려(묶음 크기만큼 간격) 한 주에 한 묶음이 몰리지 않게
const seeded = s => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const ORDER = (() => {
  const r = seeded(20261229), groups = {};
  WORDS.forEach(w => (groups[w.group] ??= []).push(w));
  return Object.values(groups).flatMap(g => {
    const a = g.map(w => [r(), w]).sort((x, y) => x[0] - y[0]).map(x => x[1]), o = r();
    return a.map((w, i) => [(i + o) / a.length, w]);
  }).sort((x, y) => x[0] - y[0]).map(x => x[1]);
})();
export function weekWords(day) { // day: 'YYYY-MM-DD' (db.js today())
  const [y, m, d] = day.split('-').map(Number), n = Math.floor((Date.UTC(y, m - 1, d) / 864e5 - 4) / 7); // 1970-01-05 가 월요일
  const weeks = Math.ceil(ORDER.length / 10), i = ((n % weeks) + weeks) % weeks;
  return ORDER.slice(i * 10, i * 10 + 10);
}
// week = { en: 이번 주 낱말(영어) Set, near: 최근 3문제 word Set }. 약 60% 는 이번 주 낱말에서, 맞는 것이 없으면 null(전체에서 고르기)
export function weekPick(pool, rnd, week, key = x => x.en, en = key) {
  if (!week || rnd() >= 0.6) return null;
  const w = pool.filter(x => week.en.has(en(x)) && !week.near.has(key(x)));
  return w.length ? pick(w, rnd) : null;
}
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

// 문제 하나: { kind, say(읽어 줄 말), lang, prompt(크게 보일 것), choices[], answer(정답 번호),
//   word(정답 단어 영어, 반복 줄이기용), voice(읽을 조각 [녹음 audio/play/<경로>.mp3, 없을 때 기기 목소리로 읽을 말, 앞에 쉴 ms, 언어]),
//   read(글자 답: 처음 누르면 읽어 주기), fx([칸 번호, small·tint·turn] 그 칸만 다르게 보이기) }
// avoid: 최근에 정답이었던 영어 단어들 → 정답으로 안 냄
// 생각 3단계: 헷갈리는 묶음은 한 문제에 같이 안 냄
const CLASH = [['물건', '집'], ['바다 동물', '동물'], ['과일', '채소', '음식']];
const ROUND = new Set(['ball', 'flower', 'sun', 'snow', 'cookie', 'donut', 'plate', 'blueberry']); // 뒤집어도 똑같아 보이는 것 (색깔 동그라미도)
// 낱말을 두 번(0.7초 쉬고) 읽음: 셋째에게 녹음이 빨라서
// 맞힌 뒤 읽을 답(after): 낱말 녹음 ko/<영어>, 한 글자는 say/char-<16진수> (play-gen2.js charVoice 와 같은 이름)
const koV = (w, gap = 0) => [`ko/${w.en.replace(/ /g, '-')}`, w.ko, gap];
const charV = ch => [`say/char-${ch.charCodeAt(0).toString(16).toUpperCase()}`, ch];
const twice = (w, dir, lang) => [[`${dir}/${w.en.replace(/ /g, '-')}`, dir === 'en' ? w.en : w.ko, 0, lang], [`${dir}/${w.en.replace(/ /g, '-')}`, dir === 'en' ? w.en : w.ko, 700, lang]];
export function makeProblem(kind, level = 1, rnd = Math.random, avoid = new Set(), week = null) {
  const p = make(kind, level, rnd, avoid, week);
  if (!p.after) { const x = WORDS.find(w => w.emoji === p.choices[p.answer]); p.after = x ? [koV(x)] : []; } // 생각: 정답 그림의 낱말
  return p;
}
function make(kind, level, rnd, avoid, week) {
  const n = level === 1 ? 3 : 4;
  const fresh = WORDS.filter(x => !avoid.has(x.en));
  const w = (kind === 'hangul' && weekPick(WORDS, rnd, week)) || pick(fresh.length ? fresh : WORDS, rnd);
  const others = WORDS.filter(x => x !== w);

  if (kind === 'hangul') {
    if (level === 1) return { kind, say: `${w.ko}! ${w.ko} 어디 있지?`, lang: 'ko-KR', prompt: '🔊', word: w.en,
      voice: [...twice(w, 'ko'), ['say/q-where', '어디 있지?']], after: [koV(w)], ...choices(w.emoji, others.map(x => x.emoji), n, rnd) };
    if (level === 2) {
      const c = choices(w.ko[0], others.map(x => x.ko[0]), n, rnd);
      return { kind, say: `${w.ko}. 첫 글자는 뭘까?`, lang: 'ko-KR', prompt: w.emoji, word: w.en, read: true,
        voice: [...twice(w, 'ko'), ['say/q-first', '첫 글자는 뭘까?']], ...c, cv: c.choices.map(charV), after: [charV(w.ko[0]), koV(w, 300)] };
    }
    return { kind, say: '이 그림의 이름을 찾아요', lang: 'ko-KR', prompt: w.emoji, word: w.en, read: true, voice: [['say/q-name', '이 그림의 이름을 찾아요']], after: [koV(w)],
      ...choices(w.ko, others.map(x => x.ko), n, rnd) };
  }

  // think: 다른 하나 찾기(1단계 다른 그림, 2단계 크기·색·방향, 3단계 묶음), 다음에 올 것(2단계부터)
  const odd = { kind, say: '다른 친구 하나를 찾아요', lang: 'ko-KR', prompt: '🤔', word: w.en, voice: [['say/q-odd', '다른 친구 하나를 찾아요']] };
  const at = Math.floor(rnd() * 4);
  if (level === 1) {
    const list = Array(4).fill(pick(others, rnd).emoji);
    list[at] = w.emoji;
    return { ...odd, choices: list, answer: at };
  }
  if (rnd() < 0.5) {
    if (level === 2) {
      let fx = pick(['small', 'tint', 'turn'], rnd);
      if (fx === 'turn' && (ROUND.has(w.en) || w.group === '색깔')) fx = 'small';
      return { ...odd, choices: Array(4).fill(w.emoji), answer: at, fx: [at, fx] };
    }
    const groups = [...new Set(WORDS.map(x => x.group))]
      .filter(g => g !== w.group && !CLASH.some(c => c.includes(g) && c.includes(w.group)) && WORDS.filter(x => x.group === g).length >= 3);
    const g = pick(groups, rnd); // 묶음은 한 번만 고름 (예전에는 낱말마다 새로 골라 세 그림이 같은 묶음이 아니었음)
    const same = sample(WORDS.filter(x => x.group === g), 3, rnd).map(x => x.emoji);
    const list = sample([...same, w.emoji], 4, rnd);
    return { ...odd, choices: list, answer: list.indexOf(w.emoji) };
  }
  const len = level === 2 ? 2 : 3;
  const unit = sample(WORDS, len, rnd).map(x => x.emoji);
  const seq = Array.from({ length: len * 2 + 1 }, (_, i) => unit[i % len]);
  const next = unit[(len * 2 + 1) % len];
  // 오답: 줄에 나온 다른 그림 먼저, 모자라면 다른 그림으로 채움
  const wrong = [...unit.filter(x => x !== next), ...sample(WORDS.map(x => x.emoji).filter(x => !unit.includes(x)), n, rnd)]
    .slice(0, n - 1);
  const list = sample([next, ...wrong], n, rnd);
  return { kind, say: '다음에 올 것은 뭘까?', lang: 'ko-KR', prompt: seq.join(' ') + ' ❓', choices: list, answer: list.indexOf(next),
    voice: [['say/q-next', '다음에 올 것은 뭘까?']], word: WORDS.find(x => x.emoji === next)?.en };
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
// rate: 천천히 읽기 배수 (일본어 🐢 = 0.7)
export function say(text, lang = 'ko-KR', onEnd, rate = 1) {
  const s = window.speechSynthesis;
  if (!s) return;
  const id = ++seq;
  if (!voices.length) loadVoices(); // 기기에 따라 목소리 목록이 늦게 채워짐
  const how = localStorage.getItem('tts_' + lang.slice(0, 2));
  const u = utter(text, lang, how);
  u.rate *= rate;
  u.onend = () => { if (id === seq && onEnd) onEnd(); };
  if (s.speaking || s.pending) {
    s.cancel();
    setTimeout(() => { if (id === seq) s.speak(u); }, 80); // cancel 바로 뒤에 말하면 안드로이드에서 소리가 안 남
  } else {
    s.speak(u); // 누른 그 순간에 말해야 하는 기기가 있어 바로
  }
}
