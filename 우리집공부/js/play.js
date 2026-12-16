// 셋째: 놀이 학습. 하루 목표(부모가 정한 문제 수)를 채우면 승인함으로 가고, 그 뒤로도 끝없이 더 할 수 있음
import { sb, me, $app, esc, today, route, go } from './db.js';
import { makeProblem, KINDS, WORDS, say, hush } from './play-gen.js';
import { makeTens, makeWrite } from './play-gen2.js';
import { writeScreen } from './play-write.js';

const key = () => `play_${me.profile.id}_${today()}`;
const load = () => JSON.parse(localStorage.getItem(key()) || 'null') || { done: 0, right: 0, sec: 0, sent: false, by: {} };
const save = st => localStorage.setItem(key(), JSON.stringify(st));
const goal = () => me.profile.play_daily ?? 10;
const level = () => me.profile.play_level ?? 1;
const rand = arr => arr[Math.floor(Math.random() * arr.length)];

function stars(done, g) {
  return '⭐'.repeat(Math.min(done, g)) + '☆'.repeat(Math.max(g - done, 0)) + (done > g ? ` +${done - g}` : '');
}

route('play', () => {
  const st = load(), g = goal();
  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="home" aria-label="처음 화면">🏠</button>
      <span class="avatar" data-img="avatar"><i class="ico">${esc(me.profile.avatar)}</i></span><b>${esc(me.profile.nickname)}</b>
    </header>
    <div class="card center">
      <div class="stars">${stars(st.done, g)}</div>
      <div class="muted">${st.done >= g ? '오늘 놀이 다 했어요! 더 해도 돼요 🎉' : `오늘 ${st.done} / ${g}`}</div>
    </div>
    <div class="grid2">
      ${Object.entries(KINDS).map(([k, t]) => `<button class="btn tile" data-k="${k}" data-img="${k}">${t.replace(/^(\S+) /, '<i class="ico">$1</i> ')}</button>`).join('')}
      <button class="btn tile" data-k="mix" data-img="mix"><i class="ico">🎲</i> 섞어서</button>
      <button class="btn tile ghost" id="color" data-img="color"><i class="ico">🎨</i> 색칠</button>
    </div>`;
  document.getElementById('home').onclick = () => go('today');
  document.getElementById('color').onclick = () => go('color');
  $app().querySelectorAll('[data-k]').forEach(b => b.onclick = () => go('playgame', b.dataset.k));
});

let last = 0; // 마지막으로 맞힌 시각 (놀이 시간 어림용)

route('playgame', kind => next(kind));

// 녹음: audio/play/<ko·en·say>/<이름>.mp3 (영어 단어의 띄어쓰기는 -). 없으면 기기 목소리
// 그림: img/word/<영어단어>.png. 없으면 이모지
const BY = new Map(WORDS.map(w => [w.emoji, w])), BYKO = new Map(WORDS.map(w => [w.ko, w]));
const file = en => en.replace(/ /g, '-');
const pics = new Map(); // 영어단어 → true(그림 있음) / false(없음). 한 번 알면 다시 안 기다림
const PRAISE = ['잘했어요!', '맞았어요!', '최고예요!'];
const recent = []; // 최근 10문제의 정답 단어 (반복 줄이기)
let view = 0, snd = null, talk = 0; // view: 문제가 바뀜, talk: 읽던 소리를 멈춤

function quiet() { talk++; snd?.pause(); snd = null; hush(); }

// 조각 하나: 녹음을 틀고, 없거나 못 틀면 기기 목소리. 끝 알림이 안 오는 기기 대비로 시간 상한
function one(a, text, lang) {
  return new Promise(done => {
    let over = false, fell = false, t = setTimeout(() => end(), a ? 8000 : 4000);
    const end = () => { if (!over) { over = true; clearTimeout(t); done(); } };
    const tts = () => {
      if (fell || over) return;
      fell = true; snd = null;
      clearTimeout(t); t = setTimeout(end, 4000);
      say(text, lang, end);
    };
    if (!a) return tts();
    snd = a;
    a.onended = end;
    a.onerror = tts;
    a.play().catch(tts);
  });
}

// 조각들을 차례로 이어 읽기 [경로, 기기 목소리 말, 앞에 쉴 ms, 언어]. 미리 다 받아 두어 사이가 덜 끊김
// 끝까지 읽으면 true, 중간에 멈추면(다른 걸 누름) false
function speak(parts) {
  quiet();
  const t = talk;
  const auds = parts.map(([path]) => {
    if (!path) return null;
    const a = new Audio(`audio/play/${path}.mp3`);
    a.preload = 'auto';
    return a;
  });
  return new Promise(done => {
    const step = i => {
      if (t !== talk) return done(false);
      if (i >= parts.length) return done(true);
      const [, text, gap = 0, lang = 'ko-KR'] = parts[i];
      setTimeout(() => { if (t !== talk) return done(false); one(auds[i], text, lang).then(() => step(i + 1)); }, gap);
    };
    step(0);
  });
}

const ask = p => speak(p.voice || [['', p.say, 0, p.lang]]);
const dice = n => 1 + Math.floor(Math.random() * n);

// 단어 그림이면 그림 카드(받는 동안 빈칸), 아니면 글자 그대로
function face(t) {
  const w = BY.get(t);
  if (!w || pics.get(w.en) === false) return esc(t);
  if (pics.get(w.en)) return `<img class="wimg" src="img/word/${esc(file(w.en))}.png" alt="${esc(w.ko)}">`;
  return `<span class="wcard" data-en="${esc(w.en)}"></span>`;
}
function loadPics() {
  $app().querySelectorAll('.wcard').forEach(el => {
    const w = WORDS.find(x => x.en === el.dataset.en), img = new Image();
    img.className = 'wimg';
    img.alt = w.ko;
    img.onload = () => { pics.set(w.en, true); el.replaceWith(img); };
    img.onerror = () => { pics.set(w.en, false); el.replaceWith(w.emoji); };
    img.src = `img/word/${file(w.en)}.png`;
  });
}

function next(kind) {
  const my = ++view;
  quiet();
  const k = kind === 'mix' ? rand(Object.keys(KINDS)) : kind;
  const avoid = new Set(recent);
  const p = k === 'tens' ? makeTens(level()) : k === 'write' ? makeWrite(level(), Math.random, avoid) : makeProblem(k, level(), Math.random, avoid);
  recent.push(p.word ?? null);
  recent.splice(0, recent.length - 10);
  let firstTry = true, armed = null;
  const st = load();
  const head = `
    <header class="top">
      <button class="btn ghost small" id="back" aria-label="놀이 고르기">⬅️</button>
      <span class="stars small">${stars(st.done, goal())}</span>
    </header>`;
  // 맞힘: 별 기록, 칭찬(right1 은 딩동댕 소리, right2·3 은 칭찬 말) 뒤 다음 문제
  const win = ft => {
    if (my !== view) return;
    record(k, ft);
    speak([[`say/right${dice(3)}`, rand(PRAISE)]]).then(() => { if (my === view) setTimeout(() => my === view && next(kind), 300); });
  };
  if (p.kind === 'write') writeScreen(p, { head, face, speak, win });
  else $app().innerHTML = `${head}
    <button class="prompt" id="again" aria-label="다시 듣기">${p.prompt.split(' ').map(face).join(' ')}<span class="say-text">🔊 ${esc(p.say)}</span></button>
    <div class="choices">
      ${p.choices.map((c, i) => `<button class="choice${p.fx?.[0] === i ? ' fx-' + p.fx[1] : ''}" data-i="${i}"><span class="in">${face(c)}</span></button>`).join('')}
    </div>`;
  loadPics();
  ask(p);
  document.getElementById('again').onclick = () => ask(p);
  document.getElementById('back').onclick = () => { view++; quiet(); go('play'); };
  if (p.kind === 'write') return;
  $app().querySelector('.choices').onclick = e => {
    const b = e.target.closest('.choice');
    if (!b || b.disabled) return;
    const c = p.choices[+b.dataset.i];
    // 글자 답: 처음 누르면 읽어 주고, 같은 칸을 한 번 더 누르면 고르기
    if (p.read && armed !== b) {
      armed?.classList.remove('armed');
      armed = b;
      b.classList.add('armed');
      const w = BYKO.get(c);
      return speak([[w ? `ko/${file(w.en)}` : '', c]]);
    }
    armed?.classList.remove('armed');
    armed = null;
    quiet(); // "다시 해 볼까?"를 읽는 중에 눌러도 바로 멈추고 그 답을 봄
    if (+b.dataset.i !== p.answer) {
      b.classList.add('wrong');
      b.disabled = true;
      firstTry = false;
      speak([[`say/wrong${dice(2)}`, '다시 해 볼까?']]).then(ok => { if (ok && my === view) ask(p); });
      return;
    }
    b.classList.add('right');
    $app().querySelectorAll('.choice').forEach(x => x.disabled = true);
    win(firstTry);
  };
}

function record(k, firstTry) {
  const st = load(), now = Date.now();
  st.done++;
  if (firstTry) st.right++;
  st.by[k] = (st.by[k] || 0) + 1;
  if (last) st.sec += Math.min((now - last) / 1000, 60); // 오래 쉬었던 시간은 빼고
  last = now;
  save(st);
  if (st.done === goal()) party();
  if (st.done >= goal() && !st.sent) finishDay(st);
}

// 하루 목표를 채우면 오늘의 놀이 학습을 제출 → 부모 승인함에 뜸
async function finishDay(st) {
  st.sent = true;
  save(st);
  const retry = () => { const s = load(); s.sent = false; save(s); }; // 그사이 푼 문제 수는 지키면서
  const { data: id, error } = await sb.rpc('ensure_play_task');
  if (error || !id) return retry(); // 연결 문제면 다음 문제 때 다시
  const note = `놀이 ${st.done}문제 (한 번에 맞힘 ${st.right}) · `
    + Object.entries(st.by).map(([k, v]) => `${KINDS[k]} ${v}`).join(', ');
  const r = await sb.rpc('submit_task', { p_task: id, p_active: Math.round(st.sec), p_away: 0, p_note: note });
  if (r.error && r.error.code !== 'P0001') retry(); // P0001: 이미 제출됨 → 다시 안 보냄
}

function party() {
  const d = document.createElement('div');
  d.className = 'party';
  d.dataset.img = 'party';
  d.textContent = '🎉 오늘 놀이 완료! 🎉';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2500);
}
