// 아이: 집중 타이머 → 제출
// 시작 시각 기준으로 계산하고, 앱을 벗어난 시간은 따로 셉니다(away). 강의 교재(has_lecture)는 같은 폰으로
// 강의를 보니까 앱 밖 시간도 공부 시간에 넣음(한 번에 90분까지). 앱이 닫혔다 다시 열려도 hiddenAt 으로 이어 셈
import { sb, me, $app, esc, check, toast, fmtTime, route, go, offline, NET_MSG } from './db.js';
import { reviewReady, submitStudy, isStudy, photoReady } from './review.js';
import { photoBox, upload } from './proof.js';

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
  let wb = task.workbook_id
    ? await sb.from('workbooks').select('min_minutes,exclude_away,has_lecture').eq('id', task.workbook_id).single().then(check)
    : { min_minutes: 0, exclude_away: false, has_lecture: false };
  const review = task.task_type === 'REVIEW';
  if (review) wb = { ...wb, min_minutes: 0, has_lecture: false }; // 다시 풀기: 최소 시간 없음, 강의 안 봄
  const isKinder = me.profile.level_type === 'KINDER' || task.task_type === 'HOME_ACTIVITY';
  // 밀크T 처럼 과목이 있는 매일 하는 것(셋째 빼고): 다 한 사진 1장 + 오늘 배운 것을 카톡처럼 한 번에 냄
  const proof = task.task_type === 'HOME_ACTIVITY' && !!task.subject_id && me.profile.level_type !== 'KINDER';
  const ph = { blob: null, url: null, path: null, busy: false }; // 사진은 기기에 남기지 않음 (다시 열면 사진만 다시)
  const grade = !isKinder && isStudy(task) && await reviewReady(); // 완료 때 "채점했나요?" (SQL 전이면 안 물음)
  const minSec = isKinder ? 0 : (wb.min_minutes || 0) * 60;
  // 첫째·둘째 교재 공부: 사진 1장(선택). 채점 제출(submit_study)이 사진을 못 받으면(update_photo.sql 전) 칸을 숨김
  const opt = task.task_type === 'MAIN_STUDY' && !isKinder && (!grade || await photoReady());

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
      ${review && task.review_what ? `<div class="card note" style="font-size:20px">🔁 다시 풀 곳: <b>${esc(task.review_what)}</b></div>` : ''}
      ${isKinder ? '' : `<div class="clock" id="clock">0:00</div>
        <div class="muted" id="need">${minSec ? `${wb.min_minutes}분 하면 완료할 수 있어요` : ''}</div>
        <div class="muted small" id="away"></div>`}
      ${proof ? `${task.status === 'REJECTED' && task.parent_note ? `<div class="note">💬 ${esc(task.parent_note)}</div>` : ''}
        <div class="card pfcard"><label class="f">📷 다 한 사진 1장</label><div id="pf" class="pfbox"></div>
        <label class="f" for="note">✏️ 오늘 배운 것</label>
        <textarea id="note" rows="4" maxlength="500" placeholder="예: 수학 분수의 덧셈, 영어 단어 10개">${esc(st.note ?? task.child_note ?? '')}</textarea>
        <p class="small warn" id="miss"></p></div>`
      : `${opt ? '<div class="card pfcard"><label class="f">📷 다 한 사진 1장 (선택)</label><div id="pf" class="pfbox"></div></div>' : ''}
        <textarea id="note" placeholder="선생님(엄마·아빠)에게 한마디 (선택)">${esc(st.note || '')}</textarea>`}
      <button class="btn big" id="done" ${minSec ? 'disabled' : ''}>${proof ? '보내기' : isKinder ? '🙌 다 했어요!' : '완료'}</button>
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
  const btn = document.getElementById('done');
  // 사진·글이 둘 다 있어야 보내기가 켜짐. 빠진 것은 단추 위에 글로
  const ready = () => {
    if (!proof) return;
    const miss = [!ph.blob && '사진', !note.value.trim() && '오늘 배운 것'].filter(Boolean);
    document.getElementById('miss').textContent = miss.length ? `${miss.join('과 ')}이 있어야 보낼 수 있어요` : '';
    if (!busy) btn.disabled = !!miss.length;
  };
  if (proof || opt) photoBox(document.getElementById('pf'), ph, ready, opt);
  const label = btn.textContent;
  note.oninput = () => { st.note = note.value; save(); ready(); }; // 다시 열어도 한마디가 남게
  ready();
  document.getElementById('back').onclick = () => { stop(); go('today'); };
  // 제출: wrong = 틀린 개수(null 채점 안 함, 0 다 맞음), wnote = 틀린 쪽·번호. 실패하면 false (화면·적은 것 그대로)
  const send = async (wrong = null, wnote = null) => {
    if (busy) return false;
    const pic = proof || (opt && !!ph.blob); // 올릴 사진이 있음
    if (pic && document.querySelector('.preview-back')) { toast('👀 미리보기에서는 보내지 않아요'); return false; }
    busy = ph.busy = btn.disabled = true;
    const a = { p_task: task.id, p_active: Math.floor(st.active / 1000), p_away: Math.floor(st.away / 1000), p_note: note.value.trim() || null };
    if (pic && !ph.path) { // 사진 먼저. 올라간 뒤 제출만 실패하면 다시 누를 때 올린 사진을 그대로 씀
      btn.textContent = '사진 올리는 중…';
      try { ph.path = await upload(task, ph.blob); } catch (e) {
        console.error(e);
        busy = ph.busy = false; btn.textContent = label; btn.disabled = false; ready();
        document.getElementById('grade')?.remove(); // 사진 칸이 보이게 (적던 채점은 timer_<id> 에 남음)
        toast(proof ? '인터넷을 확인하고 다시 눌러 주세요' : '사진을 못 올렸어요. 인터넷을 확인하고 다시 누르거나, ✕ 사진 빼기 하고 내 주세요');
        return false;
      }
    }
    if (pic) btn.textContent = '보내는 중…';
    const { error } = grade ? await submitStudy({ ...a, p_wrong: wrong, p_wrong_note: wnote, ...(ph.path ? { p_photo: ph.path } : {}) })
      : await sb.rpc('submit_task', { ...a, p_photo: ph.path });
    if (error) {
      // 저장은 됐는데 답만 못 받았을 수 있음 → 지금 상태를 읽어 보고 이미 냈으면 성공
      const { data: now } = await sb.from('study_tasks').select('status').eq('id', task.id).maybeSingle();
      if (!['SUBMITTED', 'APPROVED'].includes(now?.status)) {
        console.error(error);
        busy = ph.busy = btn.disabled = false; // 화면·시간·한마디는 그대로
        btn.textContent = label; ready();
        toast(offline(error) || !now ? NET_MSG : '문제가 생겼어요: ' + error.message);
        return false;
      }
    }
    localStorage.removeItem(key);
    stop();
    document.getElementById('grade')?.remove();
    toast(proof ? '잘 보냈어요! 확인을 기다려요' : isKinder ? '최고야! 🌟' : '잘했어요! 확인을 기다려요');
    go('today');
    return true;
  };
  btn.onclick = () => grade ? askGrade(st, save, send) : send();
});

// 완료 → 아래에서 올라오는 "채점했나요?" 창. 적던 개수·쪽은 timer_<id> 에 (st.gx 열림, st.gn 개수, st.gw 쪽)
function askGrade(st, save, send) {
  document.getElementById('grade')?.remove();
  $app().insertAdjacentHTML('beforeend', `<div class="sheet-bg" id="grade"><div class="card sheet center ask">
    <div class="ask-q">채점했나요?</div>
    <div class="gmain actions" style="flex-direction:column">
      <button class="btn big" data-g="ok">⭕ 다 맞았어요</button>
      <button class="btn big" data-g="x">✏️ 틀린 게 있어요</button>
      <button class="btn ghost big" data-g="none">아직 채점 안 했어요</button>
    </div>
    <div class="gx">
      <div class="row" style="justify-content:center;gap:16px">
        <button class="btn" data-n="-1" aria-label="하나 빼기" style="flex:0 0 64px">－</button><b id="gn" style="font-size:32px">1</b>개
        <button class="btn" data-n="1" aria-label="하나 더하기" style="flex:0 0 64px">＋</button></div>
      <input id="gw" maxlength="200" placeholder="몇 쪽 몇 번? (예: 35쪽 3번, 7번)">
      <button class="btn big" id="gsend">제출</button>
    </div>
    <button class="link" id="gclose" style="min-height:48px">← 타이머로 돌아가기</button></div></div>`);
  const box = document.getElementById('grade'), q = s => box.querySelector(s);
  st.gn = Math.min(999, Math.max(1, st.gn || 1));
  const show = () => { q('.gmain').style.display = st.gx ? 'none' : ''; q('.gx').style.display = st.gx ? '' : 'none'; q('#gn').textContent = st.gn; };
  q('#gw').value = st.gw || '';
  show();
  const lock = on => box.querySelectorAll('button').forEach(b => { b.disabled = on; });
  const go2 = async (w, n) => { lock(true); if (!await send(w, n)) lock(false); };
  box.onclick = e => {
    const b = e.target.closest('button');
    if (e.target === box || b?.id === 'gclose') { st.gx = false; save(); return box.remove(); }
    if (!b || b.disabled) return;
    if (b.dataset.g === 'ok') return go2(0, null);
    if (b.dataset.g === 'none') return go2(null, null);
    if (b.dataset.g === 'x') { st.gx = true; save(); return show(); }
    if (b.dataset.n) { st.gn = Math.min(999, Math.max(1, st.gn + +b.dataset.n)); save(); return show(); }
    if (b.id === 'gsend') {
      const w = q('#gw').value.trim();
      if (!w) { q('#gw').focus(); return toast('어디를 틀렸는지 적어 주세요'); }
      return go2(st.gn, w);
    }
  };
  q('#gw').oninput = () => { st.gw = q('#gw').value; save(); };
}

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
