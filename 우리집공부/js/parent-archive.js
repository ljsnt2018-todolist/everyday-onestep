// 교재 목록 맨 아래 📦 보관함: 끝나서 보관한 교재(workbooks.is_done = true). 비어 있어도 늘 보임
// 기록 보기(한 날짜·별), 다시 꺼내기, 지우기(보관함 안에서만, 확인 창. 공부 기록·별은 남음)
// ✅ 끝냈어요(openFinish): 남은 교재 공부(MAIN_STUDY 의 PENDING·REJECTED)를 지우고 끝낸 날과 함께 보관함으로
import { sb, esc, check, toast, today } from './db.js';
import { who } from './face.js';
import { md, onDelete, hasStopped, hasFinished } from './parent-books.js';

const ymd = s => s ? `${s.slice(0, 4)}/${md(s)}` : '';
export function drawArchive(el, list, ctx) {
  list = list.slice().sort((a, b) => (b.finished_on || '').localeCompare(a.finished_on || '')); // 끝낸 날이 최근인 것부터 (날짜 없는 예전 것은 뒤)
  el.innerHTML = `<details class="card set"><summary><b>📦 보관함</b> <span class="muted small">${list.length}권</span></summary>
    ${list.length ? '' : '<p class="small muted">끝낸 교재를 ✅ 끝냈어요 로 넣으면 여기 모여요</p>'}
    ${list.map(w => `<div class="arcwb" data-w="${w.id}">
      <div class="row"><span><span class="small">${who(ctx.kids.find(k => k.id === w.child_id), ctx.kids)} · ${esc(w.subjects?.name || '')}${w.finished_on ? ` · ${ymd(w.finished_on)} 끝냄` : ''}</span><br><b>${esc(w.title)}</b>${w.stopped ? ' <span class="small muted">⏸ 중간에 멈춤</span>' : ''}</span></div>
      <div class="actions">
        <button class="btn ghost small" data-rec>📖 기록 보기</button>
        <button class="btn ghost small" data-out>다시 꺼내기</button>
        <button class="link" data-rm>지우기</button>
      </div>
      <div class="rec"></div>
    </div>`).join('')}</details>`;
  el.onclick = async e => {
    const b = e.target.closest('button'), box = b?.closest('.arcwb');
    if (!box) return;
    e.stopPropagation(); // 교재 목록 클릭 처리와 섞이지 않게
    const w = list.find(x => x.id === box.dataset.w);
    if (b.dataset.rm !== undefined) return onDelete(w, ctx);
    if (b.dataset.out !== undefined) {
      await sb.from('workbooks').update({ is_done: false, ...(await hasStopped() ? { stopped: false } : {}), ...(await hasFinished() ? { finished_on: null } : {}) }).eq('id', w.id).then(check);
      toast('교재 목록으로 꺼냈어요');
      return ctx.redraw();
    }
    const rec = box.querySelector('.rec');
    if (rec.innerHTML) { rec.innerHTML = ''; return; }
    const rows = await sb.from('study_tasks').select('title,status,due_date,approved_at,points')
      .eq('workbook_id', w.id).order('due_date').then(check);
    const done = rows.filter(t => t.status === 'APPROVED');
    rec.innerHTML = `<p class="small">한 것 ${done.length}개 · ⭐ ${done.reduce((s, t) => s + (t.points || 0), 0)}개</p>`
      + rows.map(t => `<div class="row small"><span>${md(t.approved_at ? new Date(t.approved_at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }) : t.due_date)} ${esc(t.title.replace(`${w.title} - `, ''))}</span>
        <span>${t.status === 'APPROVED' ? `⭐${t.points || 0}` : t.status === 'SUBMITTED' ? '⏳' : '-'}</span></div>`).join('');
  };
}

// ✅ 끝냈어요: 남은 일정이 있어도, 한 기록이 없어도 (앱을 쓰기 전에 이미 끝낸 교재). 낸 것(SUBMITTED)·다시 풀기(REVIEW)는 그대로
// 지우기 → 보관 순서라 중간에 실패해도 다시 누르면 이어서 됨
export async function openFinish(box, w, ctx) {
  if (box.innerHTML) { box.innerHTML = ''; return; }
  const left = () => sb.from('study_tasks').select('id', { count: 'exact', head: true }).eq('workbook_id', w.id).eq('task_type', 'MAIN_STUDY').in('status', ['PENDING', 'REJECTED']);
  const { count } = await left();
  box.innerHTML = `<label class="f">끝낸 날</label><input type="date" class="fday" value="${today()}" max="${today()}">
    <p class="small">${count ? `남은 일정 ${count}개는 지우고 보관함에 넣어요. ` : '보관함에 넣어요. '}한 기록과 별은 남아요</p>
    <button class="btn big fok">✅ 끝냈어요</button>`;
  box.querySelector('.fok').onclick = async e => {
    const day = box.querySelector('.fday').value;
    if (day > today()) return toast('끝낸 날은 오늘이나 지난 날로 골라 주세요');
    e.target.disabled = true;
    try {
      await sb.from('study_tasks').delete().eq('workbook_id', w.id).eq('task_type', 'MAIN_STUDY').in('status', ['PENDING', 'REJECTED']).then(check);
      const [st, fin] = await Promise.all([hasStopped(), hasFinished()]);
      await sb.from('workbooks').update({ is_done: true, ...(st ? { stopped: false } : {}), ...(fin ? { finished_on: day || null } : {}) }).eq('id', w.id).then(check);
      toast('✅ 끝낸 교재로 보관함에 넣었어요');
      ctx.redraw();
    } finally { e.target.disabled = false; }
  };
}
