// 부모 📅 일정 탭: 아이 칩(전체/아이별, 기억) → 이번 주 일정(날짜별 접기), 📚 교재(등록·목록·위치 바꾸기는 parent-books.js),
// 내일로 밀기, 쉬는 날, 🧸 집안 활동. 고른 아이는 교재 목록·교재 등록·내일로 밀기에 미리 들어감
import { sb, me, esc, check, toast, today } from './db.js';
import { drawBooks } from './parent-books.js';
import { who as named } from './face.js';
import { movePanel, moveAttr, bindMove } from './parent-move.js';
import { HOLIDAYS, NEXT_YEAR } from './holidays.js';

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
    <p class="muted small">공부를 누르면 옮길 수 있어요</p>
    <div id="week"></div>
    <h2 data-img="workbook"><i class="ico">📚</i> 교재</h2>
    <button class="btn big" id="addWb">＋ 새 교재 등록</button>
    <div id="books"></div>
    <details class="card set"><summary data-img="push"><i class="ico">⏩</i> <b>오늘 공부 미루기</b></summary>
      <p class="muted small">오늘 남은 교재 공부가 다음 공부하는 날로 가요. 뒤 일정은 겹치는 만큼만 차례로 밀리고, 주말·쉬는 날은 건너뛰어요. 양치·놀이·일본어는 그대로예요.</p>
      <div class="actions">
        <select id="pushWho"><option value="">모든 아이</option>
          ${ctx.kids.map(k => `<option value="${k.id}" ${k.id === pick ? 'selected' : ''}>${esc(k.nickname)}</option>`).join('')}</select>
        <button class="btn" id="push">미루기</button>
      </div>
    </details>
    <details class="card set"><summary data-img="rest"><i class="ico">🏖</i> <b>쉬는 날</b> <span class="muted small" id="restN"></span></summary>
      <p class="muted small">쉬는 날은 연속 학습일이 끊기지 않고, 새 교재 일정도 이 날을 건너뛰어요.</p>
      <input type="date" id="restDay" value="${today()}">
      <input id="restMemo" placeholder="메모 (예: 가족 여행)">
      <button class="btn big" id="restAdd">쉬는 날로 정하기</button>
      <button class="btn ghost big" id="holi">🎌 공휴일 넣기</button>
      <div id="holis"></div>
      <div id="rests"></div>
    </details>
    <button class="btn ghost big" id="act" data-img="activity"><i class="ico">✅</i> 매일 하는 것 (밀크T·집안 활동)</button>`;

  el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { sessionStorage.setItem('pwho', b.dataset.pick); drawPlan(el, ctx); });
  document.getElementById('addWb').onclick = () => ctx.leave('workbook', pick);
  document.getElementById('act').onclick = () => ctx.leave('activity');
  document.getElementById('push').onclick = e => onPush(e, ctx);
  document.getElementById('restAdd').onclick = e => onRestAdd(e, ctx);
  document.getElementById('rests').onclick = onRestDel;
  document.getElementById('holi').onclick = () => drawHolis(ctx, true);
  drawBooks(document.getElementById('books'), ctx);
  drawRests();
  drawWeek(ctx);
}

// 미루기·쉬는 날 뒤: 이번 주와 교재 목록만 다시 (펼친 상자는 그대로)
function after(ctx) { drawWeek(ctx); books(ctx); }
// 교재 목록 다시 (✏️·📍 칸을 펼쳐 두었으면 적던 것이 사라지지 않게 그대로 둠)
function books(ctx) {
  const el = document.getElementById('books');
  if (el && ![...el.querySelectorAll('.repos')].some(x => x.innerHTML)) drawBooks(el, ctx);
}

async function onPush(e, ctx) {
  const sel = document.getElementById('pushWho');
  const who = sel.options[sel.selectedIndex].text;
  if (!confirm(`${who}의 오늘 남은 교재 공부를 다음 공부하는 날로 미룰까요?`)) return;
  e.target.disabled = true; // 두 번 안 밀리게
  try {
    const n = await sb.rpc('push_all_tomorrow', { p_child: sel.value || null }).then(check);
    toast(n ? `${n}개를 미뤘어요` : '오늘 미룰 교재 공부가 없어요');
    after(ctx);
  } finally { e.target.disabled = false; }
}

// 쉬는 날에는 과목이 있는 매일 하는 것(밀크T 등)을 지움: 밀리지 않고 그날은 안 함. 과목 없는 양치 등은 그대로
async function dropDaily(days) {
  const rows = await sb.from('study_tasks').delete().eq('family_id', me.profile.family_id).eq('task_type', 'HOME_ACTIVITY')
    .not('subject_id', 'is', null).in('due_date', days).eq('status', 'PENDING').select('id').then(check);
  return rows?.length || 0;
}

// 그날 남은 교재 공부 개수 (쉬는 날로 정하면 옮겨지는 것)
export async function leftOn(days) {
  const { count } = await sb.from('study_tasks').select('id', { count: 'exact', head: true })
    .eq('family_id', me.profile.family_id).eq('task_type', 'MAIN_STUDY').in('due_date', days).in('status', ['PENDING', 'REJECTED']);
  return count || 0;
}

async function onRestAdd(e, ctx) {
  const day = document.getElementById('restDay').value;
  if (!day) return toast('날짜를 골라 주세요');
  if (day < today()) return toast('지난 날은 정할 수 없어요');
  const count = await leftOn([day]);
  if (count && !confirm(`그날 남은 공부 ${count}개를 다음 공부하는 날로 옮겨요. 쉬는 날로 정할까요?`)) return;
  e.target.disabled = true;
  try {
    await sb.from('rest_days').upsert({
      family_id: me.profile.family_id, day, memo: document.getElementById('restMemo').value.trim() || null,
    }).then(check);
    document.getElementById('restMemo').value = '';
    const n = count ? await sb.rpc('push_from_day', { p_day: day }).then(check) : 0;
    const k = await dropDaily([day]);
    toast((n ? `쉬는 날로 정하고 ${n}개를 옮겼어요` : '쉬는 날로 정했어요') + (k ? ` · 매일 하는 것 ${k}개는 그날 쉬어요` : ''));
    drawRests(); after(ctx);
  } finally { e.target.disabled = false; }
}

// 🎌 공휴일 넣기: 오늘 이후 공휴일 체크 칸(모두 켜짐, 이미 쉬는 날이면 "넣었어요"). 끈 날은 공부하는 날로 남음
async function drawHolis(ctx, toggle) {
  const box = document.getElementById('holis');
  if (toggle && box.innerHTML) { box.innerHTML = ''; return; }
  const have = new Set((await sb.from('rest_days').select('day').eq('family_id', me.profile.family_id).gte('day', today()).then(check)).map(r => r.day));
  const list = HOLIDAYS.filter(([d]) => d >= today());
  const free = list.filter(([d]) => !have.has(d)).length;
  box.innerHTML = list.map(([d, name]) => `<label class="row small" style="min-height:48px;justify-content:flex-start">
      <input type="checkbox" value="${d}" ${have.has(d) ? 'disabled' : 'checked'}>${d.slice(2).replace(/-/g, '/')} (${WD[new Date(d + 'T00:00:00Z').getUTCDay()]}) ${esc(name)}${have.has(d) ? ' <span class="muted">· 넣었어요</span>' : ''}</label>`).join('')
    + `<p class="muted small">${NEXT_YEAR}년 공휴일은 아직 없어요. 기획 메인에 말해 주세요</p>`
    + (free ? '<button class="btn big" id="holiSave">고른 날 쉬는 날로 정하기</button>' : '<p class="small">더 고를 공휴일이 없어요</p>');
  const save = document.getElementById('holiSave');
  if (save) save.onclick = () => onHolis(ctx, save);
}

async function onHolis(ctx, btn) {
  const days = [...document.querySelectorAll('#holis input:checked:not(:disabled)')].map(i => i.value).sort();
  if (!days.length) return toast('고른 날이 없어요');
  const count = await leftOn(days);
  if (!confirm(`공휴일 ${days.length}일을 쉬는 날로 정할까요?${count ? `\n그날 남은 공부 ${count}개를 다음 공부하는 날로 옮겨요` : ''}`)) return;
  btn.disabled = true;
  try {
    const name = Object.fromEntries(HOLIDAYS);
    // 이미 정해 둔 쉬는 날(메모)은 그대로
    await sb.from('rest_days').upsert(days.map(day => ({ family_id: me.profile.family_id, day, memo: name[day] })),
      { onConflict: 'family_id,day', ignoreDuplicates: true }).then(check);
    const n = count ? await sb.rpc('push_from_day', { p_day: days[0] }).then(check) : 0; // 가장 빠른 날부터 한 번만
    const k = await dropDaily(days);
    toast(`공휴일 ${days.length}일을 쉬는 날로 정했어요${n ? ` · ${n}개를 옮겼어요` : ''}${k ? ` · 매일 하는 것 ${k}개는 그날 쉬어요` : ''}`);
    drawRests(); drawHolis(ctx); after(ctx);
  } finally { btn.disabled = false; }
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
  toast('쉬는 날을 지웠어요. 옮긴 일정은 그대로예요');
  drawRests();
}

// 오늘부터 7일: 날짜마다 접는 상자(오늘은 펼침). 전체일 때는 아이 얼굴·이름도
async function drawWeek(ctx) {
  const d = today(), end = addDay(d, 6), pick = ctx.who;
  let q = sb.from('study_tasks').select('id,child_id,title,status,due_date,task_type,workbook_id,subjects(name)')
    .eq('family_id', me.profile.family_id).gte('due_date', d).lte('due_date', end);
  if (pick) q = q.eq('child_id', pick);
  const rows = await q.order('due_date').then(check);
  const el = document.getElementById('week');
  if (!el || ctx.who !== pick) return; // 그사이 다른 칩을 눌렀으면 그만
  const kid = Object.fromEntries(ctx.kids.map(k => [k.id, k]));
  const was = el.children.length ? new Set([...el.querySelectorAll('details[open]')].map(x => x.dataset.day)) : null; // 다시 그려도 펼친 날 그대로
  el.innerHTML = Array.from({ length: 7 }, (_, i) => {
    const day = addDay(d, i), mine = rows.filter(t => t.due_date === day);
    const done = mine.filter(t => t.status === 'APPROVED').length;
    return `<details class="card set day" data-day="${day}" ${(was ? was.has(day) : !i) ? 'open' : ''}><summary class="row">
      <b>${i ? '' : '오늘 · '}${day.slice(5).replace('-', '/')} (${WD[new Date(day + 'T00:00:00Z').getUTCDay()]})</b>
      <span class="muted small">${mine.length ? `${done}/${mine.length}` : '없음'}</span></summary>
      ${mine.map(t => `<div class="row small"${moveAttr(t)}><span>${[pick ? '' : named(kid[t.child_id], ctx.kids), esc(t.subjects?.name || ''), esc(t.title)].filter(Boolean).join(' · ')}</span>
        <span>${STAT[t.status] || ''}</span></div>${movePanel(t)}`).join('') || '<p class="muted small">일정이 없어요</p>'}
    </details>`;
  }).join('');
  bindMove(el, rows, () => drawWeek(ctx), () => books(ctx)); // 할 일을 누르면 옮기기 단추, 옮기면 교재 끝 날도
}
