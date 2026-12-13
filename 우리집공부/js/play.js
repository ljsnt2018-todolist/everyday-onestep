// 셋째: 놀이 학습. 하루 목표(부모가 정한 문제 수)를 채우면 승인함으로 가고, 그 뒤로도 끝없이 더 할 수 있음
import { sb, me, $app, esc, today, route, go } from './db.js';
import { makeProblem, KINDS, say } from './play-gen.js';

const key = () => `play_${me.profile.id}_${today()}`;
const load = () => JSON.parse(localStorage.getItem(key()) || 'null') || { done: 0, right: 0, sec: 0, sent: false, by: {} };
const save = st => localStorage.setItem(key(), JSON.stringify(st));
const goal = () => me.profile.play_daily ?? 10;
const level = () => me.profile.play_level ?? 1;
const PRAISE = ['딩동댕!', '잘했어!', '최고야!', '멋져!', '정답!'];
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
  say(st.done >= g ? '오늘 놀이를 다 했어요. 더 하고 싶으면 골라 봐요' : '무엇을 하고 놀까?');
});

let last = 0; // 마지막으로 맞힌 시각 (놀이 시간 어림용)

route('playgame', kind => next(kind));

function next(kind) {
  const k = kind === 'mix' ? rand(Object.keys(KINDS)) : kind;
  const p = makeProblem(k, level());
  let firstTry = true;
  const st = load();
  $app().innerHTML = `
    <header class="top">
      <button class="btn ghost small" id="back" aria-label="놀이 고르기">⬅️</button>
      <span class="stars small">${stars(st.done, goal())}</span>
    </header>
    <button class="prompt" id="again" aria-label="다시 듣기">${esc(p.prompt)}</button>
    <div class="choices">
      ${p.choices.map((c, i) => `<button class="choice" data-i="${i}">${esc(c)}</button>`).join('')}
    </div>`;
  say(p.say, p.lang);
  document.getElementById('again').onclick = () => say(p.say, p.lang);
  document.getElementById('back').onclick = () => go('play');
  $app().querySelector('.choices').onclick = e => {
    const b = e.target.closest('.choice');
    if (!b || b.disabled) return;
    if (+b.dataset.i !== p.answer) {
      b.classList.add('wrong');
      b.disabled = true;
      firstTry = false;
      return say('다시 해 볼까?');
    }
    b.classList.add('right');
    $app().querySelectorAll('.choice').forEach(x => x.disabled = true);
    say(rand(PRAISE));
    record(k, firstTry);
    setTimeout(() => { if (document.getElementById('again')) next(kind); }, 1300);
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
  setTimeout(() => say('오늘 놀이를 다 했어요! 최고야!'), 900);
}
