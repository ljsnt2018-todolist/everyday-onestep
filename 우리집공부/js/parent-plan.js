// 부모 📅 일정 탭: 📚 교재(등록·목록·위치 바꾸기는 parent-books.js), 내일로 밀기, 쉬는 날, 🧸 집안 활동
import { sb, me, esc, check, toast, today } from './db.js';
import { drawBooks } from './parent-books.js';

export function drawPlan(el, ctx) {
  el.innerHTML = `
    <h2 data-img="workbook"><i class="ico">📚</i> 교재</h2>
    <button class="btn big" id="addWb">＋ 새 교재 등록</button>
    <div id="books"></div>
    <details class="card set"><summary data-img="push"><i class="ico">⏩</i> <b>오늘 일정 내일로 밀기</b></summary>
      <p class="muted small">오늘과 그 뒤의 남은 일정이 모두 하루씩 뒤로 가요. 끝낸 것은 그대로예요.</p>
      <div class="actions">
        <select id="pushWho"><option value="">모든 아이</option>
          ${ctx.kids.map(k => `<option value="${k.id}">${esc(k.avatar)} ${esc(k.nickname)}</option>`).join('')}</select>
        <button class="btn" id="push">밀기</button>
      </div>
    </details>
    <details class="card set"><summary data-img="rest"><i class="ico">🏖</i> <b>쉬는 날</b> <span class="muted small" id="restN"></span></summary>
      <p class="muted small">쉬는 날은 연속 학습일이 끊기지 않고, 새 교재 일정도 이 날을 건너뛰어요.</p>
      <input type="date" id="restDay" value="${today()}">
      <input id="restMemo" placeholder="메모 (예: 가족 여행)">
      <button class="btn big" id="restAdd">쉬는 날로 정하기</button>
      <div id="rests"></div>
    </details>
    <button class="btn ghost big" id="act" data-img="activity"><i class="ico">🧸</i> 집안 활동</button>`;

  document.getElementById('addWb').onclick = () => ctx.leave('workbook');
  document.getElementById('act').onclick = () => ctx.leave('activity');
  document.getElementById('push').onclick = onPush;
  document.getElementById('restAdd').onclick = onRestAdd;
  document.getElementById('rests').onclick = onRestDel;
  drawBooks(document.getElementById('books'), ctx);
  drawRests();
}

async function onPush() {
  const sel = document.getElementById('pushWho');
  const who = sel.options[sel.selectedIndex].text;
  if (!confirm(`${who}의 오늘부터 남은 일정을 모두 하루씩 미룰까요?`)) return;
  const n = await sb.rpc('push_all_tomorrow', { p_child: sel.value || null }).then(check);
  toast(`${n}개를 하루씩 미뤘어요`);
}

async function onRestAdd() {
  const day = document.getElementById('restDay').value;
  if (!day) return toast('날짜를 골라 주세요');
  if (day < today()) return toast('지난 날은 정할 수 없어요');
  await sb.from('rest_days').upsert({
    family_id: me.profile.family_id, day, memo: document.getElementById('restMemo').value.trim() || null,
  }).then(check);
  document.getElementById('restMemo').value = '';
  const { count } = await sb.from('study_tasks').select('id', { count: 'exact', head: true })
    .eq('family_id', me.profile.family_id).eq('due_date', day).in('status', ['PENDING', 'REJECTED']);
  if (count && confirm(`그날 남은 일정이 ${count}개 있어요. 그날부터 일정을 모두 하루씩 미룰까요?`)) {
    const n = await sb.rpc('push_from_day', { p_day: day }).then(check);
    toast(`쉬는 날로 정하고 ${n}개를 미뤘어요`);
  } else toast('쉬는 날로 정했어요');
  drawRests();
}

async function drawRests() {
  const rows = await sb.from('rest_days').select('day,memo')
    .eq('family_id', me.profile.family_id).gte('day', today()).order('day').then(check);
  const el = document.getElementById('rests');
  if (!el) return;
  document.getElementById('restN').textContent = rows.length ? `${rows.length}일` : '';
  el.innerHTML = rows.map(r => `
    <div class="row small" style="margin-top:8px">
      <span>🏖 ${r.day} ${esc(r.memo || '')}</span>
      <button class="link" data-day="${r.day}">지우기</button>
    </div>`).join('');
}

async function onRestDel(e) {
  const day = e.target.dataset.day;
  if (!day) return;
  await sb.from('rest_days').delete().eq('family_id', me.profile.family_id).eq('day', day).then(check);
  drawRests();
}
