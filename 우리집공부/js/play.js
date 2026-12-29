// 셋째: 놀이 학습. 하루 목표(부모가 정한 문제 수)를 채우면 승인함으로 가고, 그 뒤로도 끝없이 더 할 수 있음
import { sb, me, $app, esc, today, route, go } from './db.js';
import { makeProblem, KINDS, WORDS, weekWords } from './play-gen.js';
import { loadAgain, saveAgain, takeAgain, settleAgain, reshuffle, avoidRecent } from './play-again.js';
import { speak, quiet } from './sound.js';
import { makeTens, makeWrite } from './play-gen2.js';
import { writeScreen } from './play-write.js';
import { makeShape, makeClock } from './play-gen3.js';
import { makeNumber } from './play-num.js';
import { makeEnglish } from './play-en.js';
import { makeTrace } from './trace-data.js';
import { traceScreen } from './play-trace.js';
import { earn } from './sticker.js';

const key = () => `play_${me.profile.id}_${today()}`;
const load = () => JSON.parse(localStorage.getItem(key()) || 'null') || { done: 0, right: 0, sec: 0, sent: false, by: {} };
const save = st => localStorage.setItem(key(), JSON.stringify(st));
const goal = () => me.profile.play_daily ?? 10;
// 과목별 단계 play_levels[과목] → 없으면 기본 play_level → 1 (update_play2.sql 전에는 play_levels 가 없음)
export const levelOf = (p, k) => p.play_levels?.[k] ?? p.play_level ?? 1;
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
const recent = []; // 최근 10문제의 정답 단어 (반복 줄이기, 이번 주 낱말은 최근 3문제만)
let view = 0; // 문제가 바뀌면 늘어남
let wrongs = 0; // 틀린 답을 고를 때마다 늘어남 (늦게 오는 "다시 해 볼까?" 막기)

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

// 다시 낼 문제 (play-again.js, 기기 저장). 아이가 바뀌면 다시 읽음
let agains = null;
const againList = () => (agains?.id === me.profile.id ? agains : (agains = Object.assign(loadAgain(me.profile.id, today(), k => levelOf(me.profile, k)), { id: me.profile.id })));
let missRun = 0; // 연달아 한 번에 못 맞힌 문제 수. 3 이상이면 질문을 끝까지 들은 뒤에 누를 수 있음

const make = (k, lv, avoid, week) => k === 'trace' ? makeTrace(lv, Math.random, avoid) : k === 'number' ? makeNumber(lv, Math.random, recent.at(-1))
  : k === 'english' ? makeEnglish(lv, Math.random, avoid, week) : k === 'write' ? makeWrite(lv, Math.random, avoid)
  : ['tens', 'shape', 'clock'].includes(k) ? avoidRecent(() => ({ tens: makeTens, shape: makeShape, clock: makeClock })[k](lv), k, lv, recent)
  : makeProblem(k, lv, Math.random, avoid, week);

function next(kind) {
  const my = ++view;
  quiet();
  const list = againList(), again = takeAgain(list, kind, recent.at(-1), x => levelOf(me.profile, x)); // 못 맞힌 문제는 3문제쯤 뒤·다음 날 첫머리에 다시
  if (!again) list.forEach(x => x.wait--);
  const k = again ? again.k : kind === 'mix' ? rand(Object.keys(KINDS)) : kind;
  const lv = levelOf(me.profile, k);
  const week = { en: new Set(weekWords(today()).map(w => w.en)), near: new Set(recent.slice(-3)) }; // 이번 주 낱말은 최근 3문제만 피함
  const p = again ? reshuffle(again.p) : make(k, lv, new Set(recent), week);
  recent.push(p.word ?? null);
  recent.splice(0, recent.length - 10);
  let firstTry = true, miss = 0, armed = null, reading = null; // reading: 글자 답을 읽는 중인 소리 (끝나면 풀림)
  // 마구 누르기 막기: 나온 뒤 0.8초, 틀린 뒤 "다시 해 볼까?" 동안(많아야 3초), 연달아 3번 못 맞혔으면 질문을 다 들을 때까지
  const born = Date.now();
  let heard = missRun < 3, lock = 0;
  const st = load();
  const head = `
    <header class="top">
      <button class="btn ghost small" id="back" aria-label="놀이 고르기">⬅️</button>
      <span class="stars small">${stars(st.done, goal())}</span>
    </header>`;
  // 맞힘: 별 기록 → 답(after, 문제가 넘김)을 처음부터 끝까지 → 0.4초 → 칭찬(right1 은 딩동댕, right2·3 은 칭찬 말) → 다음 문제
  // 답을 읽는 규칙은 여기 한 곳. 읽던 글자 답은 끊고 처음부터 다시 읽음 (칭찬이 답 위에 겹치지 않게)
  // 🔊 는 막음: 답·칭찬을 읽는 중에 질문을 다시 읽으면 칭찬이 묻힘
  // helped: 두 번 틀려 정답을 알려 준 뒤 누름 → 다음으로 가되 ⭐ 은 안 늘어남
  const win = (ft, helped = false) => {
    if (my !== view) return;
    record(k, ft, helped);
    missRun = ft ? 0 : missRun + 1;
    if (p.kind !== 'write' && p.kind !== 'trace') { settleAgain(list, again, ft, { k, lv, day: today(), p }); saveAgain(me.profile.id, list); }
    document.getElementById('again').onclick = null;
    if (p.show) { document.querySelector('#again .say-text')?.insertAdjacentHTML('beforebegin', `<span class="tpop">${face(p.show)}</span>`); loadPics(); }
    const ans = p.after || [];
    speak([...ans, [`say/right${dice(3)}`, rand(PRAISE), ans.length ? 400 : 0]]).then(() => { if (my === view) setTimeout(() => my === view && next(kind), 300); });
  };
  if (p.kind === 'write') writeScreen(p, { head, face, speak, win });
  else if (p.kind === 'trace') traceScreen(p, { head, speak, win });
  else $app().innerHTML = `${head}
    <button class="prompt${p.en ? ' en' : ''}" id="again" aria-label="다시 듣기">${p.html ? p.prompt : p.prompt.split(' ').map(face).join(' ')}<span class="say-text">🔊 ${esc(p.say)}</span></button>
    <div class="choices${p.wide ? ' two' : ''}${p.en ? ' en' : ''}${p.en === 'words' ? ' words' : ''}">
      ${p.choices.map((c, i) => `<button class="choice${p.fx?.[0] === i ? ' fx-' + p.fx[1] : ''}" data-i="${i}"><span class="in">${p.html && c.startsWith('<') ? c : face(c)}</span></button>`).join('')}
    </div>`;
  loadPics();
  const listen = () => ask(p).then(() => { heard = true; });
  listen();
  document.getElementById('again').onclick = listen;
  document.getElementById('back').onclick = () => { view++; quiet(); go('play'); };
  if (p.kind === 'write' || p.kind === 'trace') return;
  $app().querySelector('.choices').onclick = e => {
    const b = e.target.closest('.choice');
    if (!b || b.disabled || Date.now() < born + 800 || !heard || Date.now() < lock) return;
    const c = p.choices[+b.dataset.i];
    // 글자 답: 처음 누르면 읽어 주고, 같은 칸을 한 번 더 누르면 고르기
    if (p.read && armed !== b) {
      armed?.classList.remove('armed');
      armed = b;
      b.classList.add('armed');
      const w = BYKO.get(c);
      const r = reading = speak([p.cv?.[+b.dataset.i] || [w ? `ko/${file(w.en)}` : '', c]]);
      r.then(() => { if (reading === r) reading = null; }); // 다 읽었거나 멈췄으면 기다릴 것 없음
      return;
    }
    armed?.classList.remove('armed');
    armed = null;
    const wait = reading; // 글자 답을 읽는 중이면 그 답은 끝까지 읽고 나서 "다시 해 볼까?"
    reading = null;
    if (+b.dataset.i !== p.answer) {
      b.classList.add('wrong'); // ✗·흔들림은 바로
      b.disabled = true;
      firstTry = false;
      const t = ++wrongs, two = ++miss >= 2;
      if (two) st2(s => s.redo = (s.redo || 0) + 1); // 승인함 글 "다시 볼 것 N개"
      lock = Date.now() + 3000; // 잠금은 많아야 3초씩
      if (!wait) quiet();
      (wait || Promise.resolve(true)).then(ok => {
        if (my !== view || t !== wrongs) return; // 그사이 다른 것을 눌렀으면 그쪽을 따름
        // 두 번 틀림: 정답을 반짝이고 답을 읽어 줌. 한 번: "다시 해 볼까?" 뒤 질문 다시
        if (two) $app().querySelectorAll('.choice')[p.answer].classList.add('hint');
        if (!ok) { lock = 0; return; } // 읽던 답을 🔊 로 끊음: 질문을 듣는 중이니 "다시 해 볼까?"는 안 함
        lock = Date.now() + 3000;
        speak(two ? (p.after?.length ? p.after : [['', p.choices[p.answer]]]) : [[`say/wrong${dice(2)}`, '다시 해 볼까?']]).then(ok => {
          if (t === wrongs) lock = 0;
          if (ok && my === view && t === wrongs && !two) ask(p);
        });
      });
      return;
    }
    wrongs++;
    lock = 0;
    b.classList.add('right');
    $app().querySelectorAll('.choice').forEach(x => x.disabled = true);
    win(firstTry, miss >= 2);
  };
}

const st2 = fn => { const st = load(); fn(st); save(st); };

function record(k, firstTry, helped) {
  const st = load(), now = Date.now();
  if (last) st.sec += Math.min((now - last) / 1000, 60); // 오래 쉬었던 시간은 빼고
  last = now;
  if (helped) return save(st); // 알려 준 정답을 누른 것: ⭐·문제 수는 그대로
  st.done++;
  if (firstTry) st.right++;
  st.by[k] = (st.by[k] || 0) + 1;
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
  const note = `놀이 ${st.done}문제 (한 번에 맞힘 ${st.right}) · ${st.redo ? `다시 볼 것 ${st.redo}개 · ` : ''}`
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
  earn('play', 1); // 스티커 1장 (🎉 위에 뜸)
}
