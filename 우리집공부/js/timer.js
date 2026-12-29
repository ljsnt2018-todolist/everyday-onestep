// 아이: 집중 타이머 → 제출
// 시작 시각 기준으로 계산하고, 앱을 벗어난 시간은 따로 셉니다(away). 강의 교재(has_lecture)는 같은 폰으로
// 강의를 보니까 앱 밖 시간도 공부 시간에 넣음(한 번에 90분까지). 앱이 닫혔다 다시 열려도 hiddenAt 으로 이어 셈
import { sb, me, $app, esc, check, toast, fmtTime, route, go, offline, NET_MSG } from './db.js';

const AWAY_MAX = 90 * 60000; // 켜 둔 채 자는 경우

// 앱 밖에 있던 gone 밀리초를 규칙대로 더함 (selfTest 로 검사)
export function addAway(st, gone, wb) {
  gone = Math.max(0, gone);
  if (wb.has_lecture) { st.active += Math.min(gone, AWAY_MAX); st.away += gone; }
  else if (wb.exclude_away) st.away += gone;
  else st.active += gone;
}

let tick = null, wake = null, onVis = null;

route('timer', async (task) => {
  stop();
  const wb = task.workbook_id
    ? await sb.from('workbooks').select('min_minutes,exclude_away,has_lecture').eq('id', task.workbook_id).single().then(check)
    : { min_minutes: 0, exclude_away: false, has_lecture: false };
  const isKinder = me.profile.level_type === 'KINDER' || task.task_type === 'HOME_ACTIVITY';
  const minSec = isKinder ? 0 : (wb.min_minutes || 0) * 60;

  await sb.rpc('start_task', { p_task: task.id });

  // 새로고침해도 이어지도록 기기에 저장
  const key = 'timer_' + task.id;
  const st = JSON.parse(localStorage.getItem(key) || 'null')
    || { active: 0, away: 0, last: Date.now(), hiddenAt: null };
  if (st.hiddenAt) { addAway(st, Date.now() - st.hiddenAt, wb); st.hiddenAt = null; } // 나가 있는 사이 앱이 닫혔던 경우
  st.last = Date.now();
  const save = () => localStorage.setItem(key, JSON.stringify(st));
  save();

  $app().innerHTML = `
    <div class="focus">
      <div class="muted">${esc(task.subjects?.name || '')}</div>
      <h1>${esc(task.title)}</h1>
      ${isKinder ? '' : `<div class="clock" id="clock">0:00</div>
        <div class="muted" id="need">${minSec ? `${wb.min_minutes}분 하면 완료할 수 있어요` : ''}</div>
        <div class="muted small" id="away"></div>`}
      <textarea id="note" placeholder="선생님(엄마·아빠)에게 한마디 (선택)">${esc(st.note || '')}</textarea>
      <button class="btn big" id="done" ${minSec ? 'disabled' : ''}>${isKinder ? '🙌 다 했어요!' : '완료'}</button>
      <button class="link" id="back">← 나중에 할래요</button>
    </div>`;

  let busy = false; // 완료를 보내는 중 (1초마다 다시 그려도 버튼이 살아나지 않게)
  const draw = () => {
    const a = Math.floor(st.active / 1000);
    const c = document.getElementById('clock');
    if (c) c.textContent = fmtTime(a);
    const w = document.getElementById('away');
    if (w && wb.has_lecture) w.textContent = '강의 보는 시간도 세고 있어요';
    else if (w && st.away > 60000) w.textContent = `앱 밖에 있던 시간 ${Math.floor(st.away / 60000)}분은 빼고 셌어요`;
    if (minSec && a >= minSec && !busy) {
      document.getElementById('done').disabled = false;
      document.getElementById('need').textContent = '완료할 수 있어요 👍';
    }
  };

  tick = setInterval(() => {
    if (document.hidden) return;
    const now = Date.now();
    st.active += Math.min(now - st.last, 5000); // 기기가 잠깐 멈췄던 시간은 크게 더하지 않음
    st.last = now;
    save(); draw();
  }, 1000);

  onVis = () => {
    const now = Date.now();
    if (document.hidden) { st.hiddenAt = now; }
    else if (st.hiddenAt) {
      addAway(st, now - st.hiddenAt, wb);
      st.hiddenAt = null; st.last = now;
      keepAwake();
    }
    save(); draw();
  };
  document.addEventListener('visibilitychange', onVis);
  keepAwake();
  draw();

  const note = document.getElementById('note');
  note.oninput = () => { st.note = note.value; save(); }; // 다시 열어도 한마디가 남게
  document.getElementById('back').onclick = () => { stop(); go('today'); };
  document.getElementById('done').onclick = async (e) => {
    const btn = e.currentTarget;
    if (busy) return;
    busy = btn.disabled = true;
    const { error } = await sb.rpc('submit_task', {
      p_task: task.id,
      p_active: Math.floor(st.active / 1000),
      p_away: Math.floor(st.away / 1000),
      p_photo: null,
      p_note: note.value.trim() || null,
    });
    if (error) {
      // 저장은 됐는데 답만 못 받았을 수 있음 → 지금 상태를 읽어 보고 이미 냈으면 성공
      const { data: now } = await sb.from('study_tasks').select('status').eq('id', task.id).maybeSingle();
      if (!['SUBMITTED', 'APPROVED'].includes(now?.status)) {
        console.error(error);
        busy = btn.disabled = false; // 화면·시간·한마디는 그대로
        return toast(offline(error) || !now ? NET_MSG : '문제가 생겼어요: ' + error.message);
      }
    }
    localStorage.removeItem(key);
    stop();
    toast(isKinder ? '최고야! 🌟' : '잘했어요! 확인을 기다려요');
    go('today');
  };
});

async function keepAwake() {
  try { wake = await navigator.wakeLock?.request('screen'); } catch { /* 지원 안 하면 그냥 둠 */ }
}

function stop() {
  clearInterval(tick); tick = null;
  if (onVis) document.removeEventListener('visibilitychange', onVis);
  onVis = null;
  wake?.release?.(); wake = null;
}

// node 검사: 강의 교재는 90분까지 더하고 away 도 남김, 강의 없으면 뺌, 교재 없으면 그대로 더함
export function selfTest() {
  const t = (wb, gone) => { const st = { active: 0, away: 0 }; addAway(st, gone, wb); return [st.active, st.away]; };
  const L = { has_lecture: true }, N = { exclude_away: true }, F = {}, m = 60000;
  const ok = [[t(L, 30 * m), [30 * m, 30 * m]], [t(L, 200 * m), [90 * m, 200 * m]], [t(N, 30 * m), [0, 30 * m]],
    [t(F, 5 * m), [5 * m, 0]], [t(L, -5), [0, 0]]].every(([a, b]) => a[0] === b[0] && a[1] === b[1]);
  return ok ? 'ok' : 'fail';
}
