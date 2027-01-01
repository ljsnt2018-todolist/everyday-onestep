// 부모 📚 교재 탭의 교재 목록: "지금 12회차 · 남은 18개 · 끝 3/15" + [📍 위치 바꾸기] → 남은 일정 다시 짜기
// 다시 짤 때 PENDING·REJECTED 만 바꿈 (끝낸 기록·별은 그대로). 계산은 plan.js planSchedule
import { sb, me, esc, check, toast, today } from './db.js';
import { planSchedule } from './plan.js';
import { who } from './face.js';
import { dayPicker, pickedDays, restSet, UNIT } from './workbook.js';
import { openEdit } from './parent-edit.js';
import { drawArchive, openFinish } from './parent-archive.js';

export const md = s => s ? s.slice(5).replace('-', '/') : '';
// 회차 번호·시작 쪽 순서 (하나만 옮기면 날짜 순서와 달라질 수 있음)
export const byUnit = (x, y) => (x.unit_no || 0) - (y.unit_no || 0) || (x.page_from || 0) - (y.page_from || 0) || x.due_date.localeCompare(y.due_date);
let cols = null; // update_workbook2.sql 을 실행했는지 (새 칸이 있는지)

export async function hasCols() {
  if (cols === null) cols = !(await sb.from('workbooks').select('end_date,toc').limit(1)).error;
  return cols;
}
const col = {}; // 그 열이 있는지: stopped = update_review.sql, finished_on = update_books.sql
const hasCol = async c => col[c] ??= !(await sb.from('workbooks').select(c).limit(1)).error;
export const hasStopped = () => hasCol('stopped');
export const hasFinished = () => hasCol('finished_on');
// ⏸ 그만하기: 남은 일정(다시 풀기 포함)을 지우고 보관함에 "중간에 멈춤" 으로. 중간에 실패해도 다시 누르면 이어서 됨
export async function onStop(w, ctx) {
  const { count } = await sb.from('study_tasks').select('id', { count: 'exact', head: true }).eq('workbook_id', w.id).in('status', ['PENDING', 'REJECTED']);
  if (!confirm(`남은 일정 ${count ?? 0}개를 지우고 보관함에 넣을까요?\n한 공부 기록과 별은 남아요`)) return;
  await sb.from('study_tasks').delete().eq('workbook_id', w.id).in('status', ['PENDING', 'REJECTED']).then(check);
  await sb.from('workbooks').update({ is_done: true, stopped: true }).eq('id', w.id).then(check);
  toast('⏸ 그만하고 보관함에 넣었어요');
  ctx.redraw();
}
export const SQL_NOTE = '<p class="card note small">📍 위치 바꾸기·쪽수·끝낼 날을 쓰려면 Supabase SQL Editor 에서 <b>update_workbook2.sql</b> 을 먼저 실행해 주세요.</p>';

// 미리보기 글 (등록 화면도 같이 씀)
export function planText(r) {
  if (!r.items.length) return `<span class="warn">${esc(r.warn || '목차나 총 회차, 요일을 넣으면 일정이 미리 보여요')}</span>`;
  return `총 ${r.items.length}번 · ${md(r.first)} ~ ${md(r.last)} · ${r.daily}
    ${r.warn ? `<br><span class="warn">⚠️ ${esc(r.warn)}</span>` : ''}${r.note ? `<br>✅ ${esc(r.note)}` : ''}
    <br><span class="muted">${r.items.slice(0, 3).map(i => `${md(i.due)} ${esc(i.title)}`).join('<br>')}${r.items.length > 3 ? '<br>…' : ''}</span>`;
}

export async function drawBooks(el, ctx) {
  const ok = await hasCols();
  const kid = Object.fromEntries(ctx.kids.map(k => [k.id, k]));
  const fid = me.profile.family_id;
  const all = await sb.from('workbooks').select(`*,subjects(name,color_hex)`)
    .eq('family_id', fid).order('created_at', { ascending: false }).then(check);
  const left = await sb.from('study_tasks').select(`workbook_id,unit_no,due_date${ok ? ',page_from' : ''}`)
    .eq('family_id', fid).not('workbook_id', 'is', null).eq('task_type', 'MAIN_STUDY').in('status', ['PENDING', 'REJECTED']).order('due_date').then(check);
  const mineOf = x => !ctx.who || x.child_id === ctx.who; // 교재·일정 탭에서 고른 아이만
  const list = all.filter(w => !w.is_done && mineOf(w));
  el.innerHTML = (ok ? '' : SQL_NOTE) + (list.length ? list.map(w => {
    const mine = left.filter(t => t.workbook_id === w.id).sort(byUnit), now = mine[0], end = mine.map(t => t.due_date).sort().at(-1);
    const pos = now ? (now.page_from ? `p.${now.page_from}` : `${now.unit_no}${UNIT[w.unit_label_type] || '회차'}`) : null;
    return `<div class="card task wb" data-wb="${w.id}" style="border-left-color:${esc(w.subjects?.color_hex || '#999')}">
      <div class="row"><span class="muted small">${who(kid[w.child_id], ctx.kids)} · ${esc(w.subjects?.name || '')}${w.has_lecture ? ' · 🎬' : ''}</span>
        ${ok ? `<button class="link" data-edit="${w.id}">✏️ 고치기</button>` : ''}</div>
      <b>${esc(w.title)}</b>
      ${pos ? `<div class="small">지금 ${pos} · 남은 ${mine.length}개 · 끝 ${md(end)}${w.end_date ? (end > w.end_date ? ` <span class="warn">목표(${md(w.end_date)})보다 늦어요</span>` : ` (목표 ${md(w.end_date)})`) : ''}</div>
      <div class="actions">${ok ? `<button class="btn ghost small" data-pos="${w.id}" data-img="pin"><i class="ico">📍</i> 위치 바꾸기</button>` : ''}
        <button class="btn ghost small" data-fin="${w.id}">✅ 끝냈어요</button></div>`
      : `<div class="small">🎉 남은 일정이 없어요</div><div class="actions"><button class="btn ghost small" data-fin="${w.id}">✅ 끝냈어요</button>
        ${ok ? `<button class="btn ghost small" data-pos="${w.id}" data-img="pin"><i class="ico">📍</i> 이어서 일정 짜기</button>` : ''}</div>`}
      <div class="repos"></div>
    </div>`;
  }).join('') : '<p class="card center muted">아직 없어요</p>') + '<div id="arc"></div>';
  drawArchive(el.querySelector('#arc'), all.filter(w => w.is_done && mineOf(w)), ctx);

  el.onclick = async e => {
    const p = e.target.closest('[data-pos]'), ed = e.target.closest('[data-edit]'), f = e.target.closest('[data-fin]');
    const box = (p || ed || f)?.closest('.wb').querySelector('.repos');
    if (p) return openRepos(box, list.find(w => w.id === p.dataset.pos), ctx);
    if (ed) return openEdit(box, list.find(w => w.id === ed.dataset.edit), ctx);
    if (f) return openFinish(box, list.find(w => w.id === f.dataset.fin), ctx);
  };
}

export async function onDelete(w, ctx) {
  // 한 공부가 있는 교재는 지우지 않음 (지우면 이름을 잃어 공부 내역에서 사라짐) → 보관함으로
  const { count, error } = await sb.from('study_tasks').select('id', { count: 'exact', head: true }).eq('workbook_id', w.id).in('status', ['SUBMITTED', 'APPROVED']);
  if (error) return toast('문제가 생겼어요: ' + error.message);
  if (count) return toast(`한 공부가 ${count}개 있는 교재는 지울 수 없어요 (지우면 공부 내역에서 사라져요). 다 끝나면 ✅ 끝냈어요로 보관함에 넣어 두세요`);
  if (!confirm(`'${w.title}' 교재와 아직 안 한 일정을 지울까요?\n(이미 한 공부 기록과 별은 남아요)`)) return;
  await sb.from('study_tasks').delete().eq('workbook_id', w.id).in('status', ['PENDING', 'REJECTED']).then(check);
  await sb.from('workbooks').delete().eq('id', w.id).then(check);
  toast('지웠어요');
  ctx.redraw();
}

// 교재 회차 목록: 저장된 목차(toc), 없으면(예전 교재) 일정 제목에서 찾기
export function unitsOf(w, tasks) {
  if (Array.isArray(w.toc) && w.toc.length) return w.toc;
  const name = {};
  for (const t of tasks) if (t.unit_no && !name[t.unit_no]) name[t.unit_no] = t.title.replace(`${w.title} - `, '').replace(/ \(p\..*$/, '');
  return Array.from({ length: w.total_units }, (_, i) => ({ name: name[i + 1] || `${i + 1}${UNIT[w.unit_label_type] || ''}`, p: null }));
}

async function openRepos(box, w, ctx) {
  if (box.innerHTML) { box.innerHTML = ''; return; }
  const [tasks, rest] = await Promise.all([
    sb.from('study_tasks').select('*').eq('workbook_id', w.id).eq('task_type', 'MAIN_STUDY').order('due_date').then(check), // 다시 풀기는 빼고 (다시 짜도 남음)
    restSet(),
  ]);
  const units = unitsOf(w, tasks), todo = tasks.filter(t => ['PENDING', 'REJECTED'].includes(t.status)), done = tasks.filter(t => !todo.includes(t));
  // 남은 것이 없으면(다 했거나 ⏸ 그만했다 꺼냄) 마지막으로 한 것 다음부터
  const at = todo.slice().sort(byUnit)[0]?.unit_no || Math.min(units.length, Math.max(0, ...tasks.map(t => t.unit_no || 0)) + 1);
  const pages = w.total_pages > 0 && units.every(u => u.p > 0);
  // 예전 교재는 요일·하루 회차가 비어 있음 → 남은 일정 날짜에서 짐작 (부모가 고칠 수 있음)
  const days = w.study_days?.length ? w.study_days : [...new Set(todo.map(t => new Date(t.due_date + 'T00:00:00Z').getUTCDay()))];
  const per = w.per_day || Math.max(1, ...Object.values(todo.reduce((m, t) => (m[t.due_date] = (m[t.due_date] || 0) + 1, m), {})));
  box.innerHTML = `
    <div class="actions">
      <select class="rmode" style="flex:0 0 auto;width:auto">
        <option value="unit">이것부터</option>${pages ? '<option value="page">이 쪽까지 했어요</option>' : ''}</select>
      <select class="ru">${units.map((u, i) => `<option value="${i + 1}" ${i + 1 === at ? 'selected' : ''}>${esc(u.name)}${u.p ? ` (${u.p}쪽)` : ''}</option>`).join('')}</select>
      <input type="number" class="rn" min="1" placeholder="다 한 쪽" hidden>
    </div>
    <label class="f">끝낼 날 (선택)</label><input type="date" class="rend" value="${w.end_date || ''}">
    <label class="f">다시 시작할 날</label><input type="date" class="rstart" value="${today()}">
    <label class="f">공부하는 요일</label>${dayPicker(days.length ? days : [1, 2, 3, 4, 5])}
    <label class="f">하루에 몇 회차 (끝낼 날이 없을 때)</label><input type="number" class="rper" min="1" value="${per}">
    ${done.length ? '<label class="small" style="display:flex;align-items:center;min-height:48px"><input type="checkbox" class="rskip" checked>이미 한 것은 빼기 (끄면 처음부터 다시 풀어요)</label>' : ''}
    <p class="small rprev"></p>
    <button class="btn big rsave">이대로 남은 일정 다시 짜기</button>`;
  const q = s => box.querySelector(s);
  const plan = () => {
    const page = q('.rmode').value === 'page', n = parseInt(q(page ? '.rn' : '.ru').value) || 1;
    return planSchedule({ units, totalPages: w.total_pages, start: q('.rstart').value, days: pickedDays(box), rest,
      perDay: parseInt(q('.rper').value) || 1, endDate: q('.rend').value || null,
      from: page ? { page: n + 1 } : { unit: n - 1 }, done: q('.rskip')?.checked ? done : [] });
  };
  const show = () => { q('.rprev').innerHTML = planText(plan()); };
  q('.rmode').onchange = () => { const page = q('.rmode').value === 'page'; q('.rn').hidden = !page; q('.ru').hidden = page; q('.rn').value = (units[q('.ru').value - 1]?.p || 1) - 1; show(); };
  box.oninput = show;
  show();
  q('.rsave').onclick = async e => {
    const r = plan();
    if (!r.items.length) return toast(r.warn || '일정을 만들 수 없어요');
    if (!confirm(`남은 일정 ${todo.length}개를 지우고 ${r.items.length}개로 다시 짤까요?\n(끝낸 기록과 별은 그대로예요)`)) return;
    e.target.disabled = true;
    try {
      await replan(w, todo.map(t => t.id), r.items, { end_date: q('.rend').value || null, study_days: pickedDays(box), per_day: parseInt(q('.rper').value) || 1 });
      toast(`다시 짰어요: ${r.items.length}개, 마지막 ${md(r.last)}`);
      ctx.redraw();
    } finally { e.target.disabled = false; }
  };
}

// 새 일정을 먼저 넣고, 그다음 예전 남은 일정을 지움 (중간에 실패해도 일정이 사라지지 않게)
export async function replan(w, oldIds, items, wbPatch) {
  await sb.from('study_tasks').insert(items.map(it => ({
    family_id: w.family_id, child_id: w.child_id, workbook_id: w.id, subject_id: w.subject_id,
    title: `${w.title} - ${it.title}`, unit_no: it.unit_no, task_type: 'MAIN_STUDY', due_date: it.due,
    page_from: it.page_from, page_to: it.page_to,
  }))).then(check);
  for (let i = 0; i < oldIds.length; i += 100)
    await sb.from('study_tasks').delete().in('id', oldIds.slice(i, i + 100)).in('status', ['PENDING', 'REJECTED']).then(check);
  if (Object.keys(wbPatch).length) await sb.from('workbooks').update(wbPatch).eq('id', w.id).then(check);
}
