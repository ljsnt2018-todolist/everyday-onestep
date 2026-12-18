// 부모 📅 일정 탭: 아이 칩(전체/아이별, 기억) → 이번 주 일정(날짜별 접기), 📚 교재(등록·목록·위치 바꾸기는 parent-books.js),
// 내일로 밀기, 쉬는 날, 🧸 집안 활동. 고른 아이는 교재 목록·교재 등록·내일로 밀기에 미리 들어감
import { sb, me, esc, check, toast, today } from './db.js';
import { drawBooks } from './parent-books.js';
import { who as named } from './face.js';

const STAT = { PENDING: '', SUBMITTED: '⏳', APPROVED: '✅', REJECTED: '↩️' };
const WD = '일월화수목금토';
const addDay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export function drawPlan(el, ctx) {
  let pick = sessionStorage.getItem('pwho') || '';
  if (pick && !ctx.kids.some(k => k.id === pick)) pick = '';
  ctx.who = pick;
  const chip = (id, label) => `<button class="chip ${pick === id ? 'on' : ''}" data-pick="${id}">${label}</button>`;
  el.innerHTML = `
    <div class="chiprow">${chip('', '전체')}${ctx.kids.map(k => chip(k.id, named(k, ctx.kids))).join('')}</div>
    <h2 data-img="nav-plan"><i class="ico">📅</i> 이번 주</h2>
    <div id="week"></div>
    <h2 data-img="workbook"><i class="ico">📚</i> 교재</h2>
    <button class="btn big" id="addWb">＋ 새 교재 등록</button>
    <div id="books"></div>
    <details class="card set"><summary data-img="push"><i class="ico">⏩</i> <b>오늘 일정 내일로 밀기</b></summary>
      <p class="muted small">오늘과 그 뒤의 남은 일정이 모두 하루씩 뒤로 가요. 끝낸 것은 그대로예요.</p>
      <div class="actions">
        <select id="pushWho"><option value="">모든 아이</option>
          ${ctx.kids.map(k => `<option value="${k.id}" ${k.id === pick ? 'selected' : ''}>${esc(k.nickname)}</option>`).join('')}</select>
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

  el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { sessionStorage.setItem('pwho', b.dataset.pick); drawPlan(el, ctx); });
  document.getElementById('addWb').onclick = () => ctx.leave('workbook', pick);
  document.getElementById('act').onclick = () => ctx.leave('activity');
  document.getElementById('push').onclick = onPush;
  document.getElementById('restAdd').onclick = onRestAdd;
  document.getElementById('rests').onclick = onRestDel;
  drawBooks(document.getElementById('books'), ctx);
  drawRests();
  drawWeek(ctx);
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

// 오늘부터 7일: 날짜마다 접는 상자(오늘은 펼침). 전체일 때는 아이 얼굴·이름도
async function drawWeek(ctx) {
  const d = today(), end = addDay(d, 6), pick = ctx.who;
  let q = sb.from('study_tasks').select('id,child_id,title,status,due_date,subjects(name)')
    .eq('family_id', me.profile.family_id).gte('due_date', d).lte('due_date', end);
  if (pick) q = q.eq('child_id', pick);
  const rows = await q.order('due_date').then(check);
  const el = document.getElementById('week');
  if (!el || ctx.who !== pick) return; // 그사이 다른 칩을 눌렀으면 그만
  const kid = Object.fromEntries(ctx.kids.map(k => [k.id, k]));
  el.innerHTML = Array.from({ length: 7 }, (_, i) => {
    const day = addDay(d, i), mine = rows.filter(t => t.due_date === day);
    const done = mine.filter(t => t.status === 'APPROVED').length;
    return `<details class="card set day" ${i ? '' : 'open'}><summary class="row">
      <b>${i ? '' : '오늘 · '}${day.slice(5).replace('-', '/')} (${WD[new Date(day + 'T00:00:00Z').getUTCDay()]})</b>
      <span class="muted small">${mine.length ? `${done}/${mine.length}` : '없음'}</span></summary>
      ${mine.map(t => `<div class="row small"><span>${[pick ? '' : named(kid[t.child_id], ctx.kids), esc(t.subjects?.name || ''), esc(t.title)].filter(Boolean).join(' · ')}</span>
        <span>${STAT[t.status] || ''}</span></div>`).join('') || '<p class="muted small">일정이 없어요</p>'}
    </details>`;
  }).join('');
}
