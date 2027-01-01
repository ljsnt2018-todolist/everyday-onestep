// 부모 📚 교재 탭 교재 ✏️ 고치기: 이름·종류·총 쪽수·끝낼 날·요일·하루 개수·최소 학습 시간 + 목차 표(toc-edit.js)
// 목차 다시 붙여넣기 → 예전 목차와 비교해 고른 것만 반영. 저장하면 이미 한 것(승인·제출·별)은 그대로, 남은 PENDING·REJECTED 만 다시 짬
import { sb, esc, check, toast, today } from './db.js';
import { planSchedule, parseToc } from './plan.js';
import { tocTable, diffView } from './toc-edit.js';
import { dayPicker, pickedDays, restSet, UNIT, saveError } from './workbook.js';
import { PHOTO_HELP, fillTotal } from './toc-ask.js';
import { photoReady } from './toc-photo.js';
import { unitsOf, planText, replan, onDelete, onStop, hasStopped, byUnit } from './parent-books.js';

const key = s => s.replace(/\s+/g, '');

export async function openEdit(box, w, ctx) {
  if (box.innerHTML) { box.innerHTML = ''; return; }
  const [tasks, rest, canStop] = await Promise.all([
    sb.from('study_tasks').select('id,unit_no,title,status,due_date,page_from,page_to').eq('workbook_id', w.id).eq('task_type', 'MAIN_STUDY').order('due_date').then(check), // 다시 풀기는 빼고
    restSet(), hasStopped(),
  ]);
  const oldU = unitsOf(w, tasks);
  const todo = tasks.filter(t => ['PENDING', 'REJECTED'].includes(t.status)).sort(byUnit); // 옮겨서 날짜 순서가 바뀌어도 회차가 가장 앞선 것이 지금 위치
  const stop = canStop && todo.length && tasks.some(t => ['SUBMITTED', 'APPROVED'].includes(t.status)); // 한 것도 남은 것도 있음
  const did = tasks.filter(t => !todo.includes(t)).sort((x, y) => x.unit_no - y.unit_no).at(-1); // 이미 한 것 중 마지막
  const days = w.study_days?.length ? w.study_days : [...new Set(todo.map(t => new Date(t.due_date + 'T00:00:00Z').getUTCDay()))];
  box.innerHTML = `
    <label class="f">교재 이름</label><input class="et" value="${esc(w.title)}">
    <label class="f">회차 이름</label>
    <select class="eu">${Object.entries(UNIT).map(([k, v]) => `<option value="${k}" ${k === w.unit_label_type ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <label class="f">총 쪽수 (선택)</label><input type="number" class="ep" min="1" value="${w.total_pages || ''}">
    <label class="f">끝낼 날 (선택)</label><input type="date" class="ee" value="${w.end_date || ''}">
    <label class="f">공부하는 요일</label>${dayPicker(days.length ? days : [1, 2, 3, 4, 5])}
    <label class="f">하루에 몇 회차 (끝낼 날이 없을 때)</label><input type="number" class="en" min="1" value="${w.per_day || 1}">
    <label class="f">최소 학습 시간 (분)</label><input type="number" class="em" min="0" value="${w.min_minutes ?? 10}">
    <label class="f">목차 (이름 · 시작 쪽)</label><div class="etoc"></div>
    <details class="card set"><summary><b>📋 목차 다시 붙여넣기</b> <span class="muted small">예전 목차와 비교</span></summary>
      ${PHOTO_HELP}
      <textarea class="epaste" rows="4" placeholder="새 목차를 붙여 넣으세요"></textarea>
      <div class="ediff"></div>
      <button type="button" class="btn ghost small eapply" hidden>고른 것 목차에 반영</button>
    </details>
    <p class="small eprev"></p>
    <button class="btn big esave">저장하기</button>
    ${stop ? '<button type="button" class="btn ghost estop" data-img="rest"><i class="ico">⏸</i> 그만하기</button>'
      : '<button type="button" class="link edel">🗑 이 교재 지우기</button>'}`;
  const q = s => box.querySelector(s);
  const table = tocTable(q('.etoc'), oldU);
  // 일정에 닿는 칸만 (최소 학습 시간만 바꾸면 일정을 다시 짜지 않고 그것만 저장)
  const snap = () => JSON.stringify([q('.et').value, q('.eu').value, q('.ep').value, q('.ee').value, pickedDays(box), q('.en').value, table.get()]);
  const first = snap();
  photoReady();

  // 다시 짤 위치: 지금 할 회차(목차가 바뀌어도 이름으로 찾음), 다 했으면 마지막으로 한 것 다음
  const from = nu => {
    const known = (parseInt(q('.ep').value) || 0) > 0 && nu.every(u => u.p > 0);
    const find = no => { const nm = oldU[no - 1]?.name, i = nm ? nu.findIndex(u => key(u.name) === key(nm)) : -1; return i >= 0 ? i : no - 1; };
    if (todo[0]) return known && todo[0].page_from ? { page: todo[0].page_from } : { unit: find(todo[0].unit_no) };
    if (!did?.unit_no) return { unit: 0 };
    return known && did.page_to ? { page: did.page_to + 1 } : { unit: find(did.unit_no) + 1 };
  };
  // 이미 한 것을 새 목차 번호로 (이름으로 찾음). 쪽을 아는 기록은 쪽 그대로. 이름을 못 찾으면 빼지 않음
  // (남은 공부가 사라지는 것보다 한 번 더 생기는 편이 나음)
  const doneIn = nu => {
    const known = (parseInt(q('.ep').value) || 0) > 0 && nu.every(u => u.p > 0);
    return tasks.filter(t => !todo.includes(t)).flatMap(t => {
      if (known && t.page_from > 0) return [t];
      const nm = oldU[t.unit_no - 1]?.name, i = nm ? nu.findIndex(u => key(u.name) === key(nm)) : -1;
      return i >= 0 ? [{ unit_no: i + 1 }] : [];
    });
  };
  const plan = () => {
    const nu = table.get();
    return planSchedule({ units: nu, totalPages: parseInt(q('.ep').value) || 0, start: today(), days: pickedDays(box), rest,
      perDay: parseInt(q('.en').value) || 1, endDate: q('.ee').value || null, from: from(nu), done: doneIn(nu) }); // 이미 한 것은 빼고
  };
  const show = () => {
    const r = plan();
    q('.eprev').innerHTML = `<b>이렇게 바뀌어요</b> · 남은 일정 ${todo.length}개 → ${r.items.length}개<br>`
      + (r.items.length || todo.length ? planText(r) : '<span class="muted">남은 회차가 없어서 교재 정보만 바꿔요</span>');
  };
  box.oninput = e => { if (!e.target.closest('.epaste')) show(); };

  let pick = null;
  q('.epaste').oninput = () => {
    const nu = parseToc(q('.epaste').value);
    fillTotal(q('.epaste').value, q('.ep'));
    pick = nu.length ? diffView(q('.ediff'), table.get(), nu) : null;
    if (!nu.length) q('.ediff').innerHTML = '';
    q('.eapply').hidden = !pick;
  };
  q('.eapply').onclick = () => {
    table.set(pick());
    q('.epaste').value = ''; q('.ediff').innerHTML = ''; q('.eapply').hidden = true;
    toast('목차에 반영했어요. 저장해야 바뀌어요');
    show();
  };
  if (stop) q('.estop').onclick = () => onStop(w, ctx);
  else q('.edel').onclick = () => onDelete(w, ctx);

  q('.esave').onclick = async e => {
    const nu = table.get(), title = q('.et').value.trim(), r = plan();
    const min = Math.max(0, parseInt(q('.em').value) || 0);
    if (snap() === first) {
      if (min === w.min_minutes) return toast('바뀐 것이 없어요');
      e.target.disabled = true;
      try {
        const { error } = await sb.from('workbooks').update({ min_minutes: min }).eq('id', w.id);
        if (error) return toast(saveError(error));
        toast(`최소 학습 시간을 ${min}분으로 고쳤어요`);
        return ctx.redraw();
      } finally { e.target.disabled = false; }
    }
    if (!title) return toast('교재 이름을 적어 주세요');
    if (!nu.length) return toast('목차가 비어 있어요');
    if (!r.items.length && todo.length) return toast(r.warn || '일정을 만들 수 없어요');
    if (!confirm(`교재를 고치고 남은 일정 ${todo.length}개를 ${r.items.length}개로 다시 짤까요?\n(이미 한 것과 별은 그대로예요)`)) return;
    const patch = { title, unit_label_type: q('.eu').value, total_pages: parseInt(q('.ep').value) || null,
      end_date: q('.ee').value || null, study_days: pickedDays(box), per_day: parseInt(q('.en').value) || 1, toc: nu, total_units: nu.length, min_minutes: min };
    e.target.disabled = true;
    try {
      const { error } = await sb.from('workbooks').update(patch).eq('id', w.id); // 교재 먼저 (실패하면 일정은 그대로)
      if (error) return toast(saveError(error));
      if (r.items.length) await replan({ ...w, ...patch }, todo.map(t => t.id), r.items, {});
      toast(r.items.length ? `고쳤어요: 남은 일정 ${r.items.length}개, 마지막 ${r.last.slice(5)}` : '고쳤어요');
      ctx.redraw();
    } finally { e.target.disabled = false; }
  };
  show();
}
