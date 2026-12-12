// 아이: 집중 타이머 → 제출
// 시작 시각 기준으로 계산하고, 앱을 벗어난 시간은 따로 셉니다.
import { sb, me, $app, esc, check, toast, fmtTime, route, go } from './db.js';

let tick = null, wake = null, onVis = null;

route('timer', async (task) => {
  stop();
  const wb = task.workbook_id
    ? await sb.from('workbooks').select('min_minutes,exclude_away').eq('id', task.workbook_id).single().then(check)
    : { min_minutes: 0, exclude_away: false };
  const isKinder = me.profile.level_type === 'KINDER' || task.task_type === 'HOME_ACTIVITY';
  const minSec = isKinder ? 0 : (wb.min_minutes || 0) * 60;

  await sb.rpc('start_task', { p_task: task.id });

  // 새로고침해도 이어지도록 기기에 저장
  const key = 'timer_' + task.id;
  const st = JSON.parse(localStorage.getItem(key) || 'null')
    || { active: 0, away: 0, last: Date.now(), hiddenAt: null };
  st.last = Date.now();
  const save = () => localStorage.setItem(key, JSON.stringify(st));

  $app().innerHTML = `
    <div class="focus">
      <div class="muted">${esc(task.subjects?.name || '')}</div>
      <h1>${esc(task.title)}</h1>
      ${isKinder ? '' : `<div class="clock" id="clock">0:00</div>
        <div class="muted" id="need">${minSec ? `${wb.min_minutes}분 하면 완료할 수 있어요` : ''}</div>
        <div class="muted small" id="away"></div>`}
      <textarea id="note" placeholder="선생님(엄마·아빠)에게 한마디 (선택)"></textarea>
      <button class="btn big" id="done" ${minSec ? 'disabled' : ''}>${isKinder ? '🙌 다 했어요!' : '완료'}</button>
      <button class="link" id="back">← 나중에 할래요</button>
    </div>`;

  const draw = () => {
    const a = Math.floor(st.active / 1000);
    const c = document.getElementById('clock');
    if (c) c.textContent = fmtTime(a);
    const w = document.getElementById('away');
    if (w && st.away > 60000) w.textContent = `앱 밖에 있던 시간 ${Math.floor(st.away / 60000)}분은 빼고 셌어요`;
    if (minSec && a >= minSec) {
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
      const gone = now - st.hiddenAt;
      if (wb.exclude_away) st.away += gone; else st.active += gone;
      st.hiddenAt = null; st.last = now;
      keepAwake();
    }
    save(); draw();
  };
  document.addEventListener('visibilitychange', onVis);
  keepAwake();
  draw();

  document.getElementById('back').onclick = () => { stop(); go('today'); };
  document.getElementById('done').onclick = async (e) => {
    e.target.disabled = true;
    await sb.rpc('submit_task', {
      p_task: task.id,
      p_active: Math.floor(st.active / 1000),
      p_away: Math.floor(st.away / 1000),
      p_photo: null,
      p_note: document.getElementById('note').value.trim() || null,
    }).then(check);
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
