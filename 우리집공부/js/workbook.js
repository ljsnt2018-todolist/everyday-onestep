// 부모: 교재 등록 → 목차대로 일정 자동 만들기 (총 쪽수·끝낼 날·이미 하던 교재는 선택). 등록된 목록은 부모 📚 교재 탭(parent-booktab.js·parent-books.js)
import { sb, byOrder, me, $app, esc, check, toast, today, route, go } from './db.js';
import { planDates, planSchedule, parseToc, sameBook } from './plan.js';
import { hasCols, SQL_NOTE, planText, replan } from './parent-books.js';
import { tocTable } from './toc-edit.js';
import { PHOTO_HELP, fillTotal } from './toc-ask.js';
import { photoReady } from './toc-photo.js';

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
export const UNIT = { LECTURE: '강', DAY: '일차', WEEK: '주', UNIT: '단원', PAGE: '쪽' }; // WEEK 는 update_workbook3.sql 뒤에 저장됨

export { planDates }; // 활동 화면이 여기서 가져감 (계산은 plan.js)

// 요일 고르기 (활동 화면도 같이 씀)
export function dayPicker(sel = [1, 2, 3, 4, 5]) {
  return `<div class="days">${DAYS.map((t, i) =>
    `<label><input type="checkbox" value="${i}" ${sel.includes(i) ? 'checked' : ''}>${t}</label>`).join('')}</div>`;
}
export const pickedDays = root => [...root.querySelectorAll('.days input:checked')].map(i => +i.value);

export async function restSet() {
  const rows = await sb.from('rest_days').select('day').eq('family_id', me.profile.family_id)
    .gte('day', today()).then(check);
  return new Set(rows.map(r => r.day));
}

route('workbook', async pick => { // pick: 교재 탭에서 고른 아이 (미리 골라 둠)
  const fid = me.profile.family_id;
  const [kids, subs, rest, ok] = await Promise.all([
    sb.from('profiles').select('id,nickname,avatar,level_type,grade').eq('family_id', fid).eq('role', 'CHILD')
      .then(check).then(byOrder),
    sb.from('subjects').select('id,name').eq('family_id', fid).eq('is_active', true).then(check),
    restSet(), hasCols(),
  ]);

  $app().innerHTML = `
    <header class="top"><button class="link" id="back">← 교재</button></header>
    <h1>📚 교재 등록</h1>
    ${ok ? '' : SQL_NOTE}
    <div class="card" id="form">
      <label class="f">아이</label>
      <select id="kid">${kids.map(k => `<option value="${k.id}" ${k.id === pick ? 'selected' : ''}>${esc(k.nickname)}</option>`).join('')}</select>
      <label class="f">과목</label>
      <select id="sub">${subs.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
      <label class="f">교재 이름</label>
      <input id="title" placeholder="예: 개념원리 6-1">
      <p class="small warn" id="dup"></p>
      <label class="f"><input type="checkbox" id="lec"> 인터넷 강의가 있어요</label>
      <input id="url" type="url" placeholder="강의실 주소 (https://…) — 비밀번호는 적지 마세요" hidden>
      <label class="f">회차 이름</label>
      <select id="unit">${Object.entries(UNIT).map(([k, v]) => `<option value="${k}" ${k === 'DAY' ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <label class="f">목차 붙여넣기 (한 줄에 한 회차, 줄 끝 숫자는 시작 쪽·선택)</label>
      ${PHOTO_HELP}
      <textarea id="toc" rows="5" placeholder="1강 분수의 덧셈 ····· 5&#10;2강 | 분수의 뺄셈 | 13"></textarea>
      <div id="tocT"></div>
      <label class="f">목차가 없으면: 총 회차 수</label>
      <input id="count" type="number" min="1" placeholder="예: 30">
      <div ${ok ? '' : 'hidden'}>
        <label class="f">총 쪽수 (선택, 목차에 쪽이 있을 때 하루 쪽 수를 맞춰요)</label>
        <input id="pages" type="number" min="1" placeholder="예: 180">
        <label class="f" data-img="deadline"><i class="ico">🏁</i> 끝낼 날 (선택, 넣으면 그날까지 하루 양을 계산해요)</label>
        <input id="end" type="date">
        <label class="f"><input type="checkbox" id="was"> 이미 하던 교재예요</label>
        <div class="actions" id="wasBox" hidden>
          <select id="wasMode" style="flex:0 0 auto;width:auto"><option value="unit">지금 몇 회차부터</option><option value="page">지금 몇 쪽부터</option></select>
          <input id="wasN" type="number" min="1" value="1">
        </div>
      </div>
      <label class="f">최소 학습 시간 (분)</label>
      <input id="min" type="number" min="0" value="10">
      <label class="f">시작일</label>
      <input id="start" type="date" value="${today()}">
      <label class="f">공부하는 요일</label>
      ${dayPicker()}
      <label class="f">하루에 몇 회차 (끝낼 날이 없을 때)</label>
      <input id="per" type="number" min="1" value="1">
      <p id="preview" class="small"></p>
      <button class="btn big" id="save">등록하고 일정 만들기</button>
    </div>`;

  const $ = id => document.getElementById(id);
  const form = $('form');
  const table = tocTable($('tocT'));
  photoReady(); // 📷 목차 사진 찍기 버튼 (구글 키가 있을 때만)
  $('toc').oninput = () => { table.set(parseToc($('toc').value)); fillTotal($('toc').value, $('pages')); }; // 붙여 넣으면 표로, 표에서 고침
  const units = () => {
    const toc = table.get();
    if (toc.length) return toc;
    const n = Math.min(parseInt($('count').value) || 0, 1000);
    return Array.from({ length: n }, (_, i) => ({ name: `${i + 1}${UNIT[$('unit').value]}`, p: null }));
  };
  const plan = () => {
    const n = parseInt($('wasN').value) || 1, was = ok && $('was').checked;
    return planSchedule({ units: units(), totalPages: ok ? parseInt($('pages').value) || 0 : 0, start: $('start').value,
      days: pickedDays(form), rest, perDay: parseInt($('per').value) || 1, endDate: ok && $('end').value || null,
      from: !was ? null : $('wasMode').value === 'page' ? { page: n } : { unit: n - 1 } });
  };
  const preview = () => { $('preview').innerHTML = planText(plan()); };
  form.oninput = preview;
  $('lec').onchange = e => { $('url').hidden = !e.target.checked; $('unit').value = e.target.checked ? 'LECTURE' : 'DAY'; preview(); };
  $('was').onchange = e => { $('wasBox').hidden = !e.target.checked; preview(); };
  preview();

  $('back').onclick = () => go('parent', 'wb');
  $('title').onchange = () => dupNote($('title').value, kids, $('dup'));
  $('save').onclick = async e => {
    const title = $('title').value.trim();
    const url = $('lec').checked ? $('url').value.trim() : '';
    const list = units(), r = plan();
    if (!$('kid').value || !$('sub').value) return toast('아이와 과목을 골라 주세요');
    if (!title) return toast('교재 이름을 적어 주세요');
    if (url && !/^https?:\/\//i.test(url)) return toast('강의실 주소는 https:// 로 시작해야 해요');
    if (!r.items.length) return toast(r.warn || '목차(또는 총 회차)와 요일을 확인해 주세요');
    if (r.warn && !confirm(`${r.warn}\n그래도 이대로 만들까요?`)) return;

    e.target.disabled = true;
    const more = ok ? { end_date: $('end').value || null, total_pages: parseInt($('pages').value) || null,
      study_days: pickedDays(form), per_day: parseInt($('per').value) || 1, toc: list } : {};
    const { data: wb, error } = await sb.from('workbooks').insert({
      family_id: fid, child_id: $('kid').value, subject_id: $('sub').value, title,
      has_lecture: !!url, site_url: url || null, unit_label_type: $('unit').value,
      total_units: list.length, min_minutes: Math.max(0, parseInt($('min').value) || 0), ...more,
    }).select('*').single();
    if (error) { e.target.disabled = false; return toast(saveError(error)); }
    if (!ok) r.items.forEach(i => { delete i.page_from; delete i.page_to; }); // 새 칸이 없으면 쪽은 빼고
    try { await replan(wb, [], r.items, {}); } catch (err) { // 일정이 안 만들어졌으면 교재도 지워서 반쪽짜리가 남지 않게
      await sb.from('workbooks').delete().eq('id', wb.id);
      e.target.disabled = false;
      throw err;
    }
    toast(`${r.items.length}개 일정을 만들었어요 (마지막 ${r.last.slice(5)})`);
    go('parent', 'wb');
  };
});

// 우리 가족 교재와 이름이 겹치면 알려 주기 (막지는 않음): "둘째가 2026년 10월에 끝낸 교재와 이름이 같아요"
async function dupNote(title, kids, el) {
  el.textContent = '';
  if (!title.trim()) return;
  const { data } = await sb.from('workbooks').select('*').eq('family_id', me.profile.family_id);
  const w = (data || []).find(x => sameBook(x.title, title));
  if (!w) return;
  const { data: t } = await sb.from('study_tasks').select('status,approved_at').eq('workbook_id', w.id).eq('task_type', 'MAIN_STUDY');
  const left = (t || []).some(x => ['PENDING', 'REJECTED'].includes(x.status));
  let last = (t || []).map(x => x.approved_at).filter(Boolean).sort().at(-1);
  const nick = kids.find(k => k.id === w.child_id)?.nickname || '가족';
  const c = nick.charCodeAt(nick.length - 1) - 0xAC00, ga = c >= 0 && c < 11172 && c % 28 ? '이' : '가';
  if (w.finished_on) last = w.finished_on; // ✅ 끝냈어요로 넣은 날
  const when = w.stopped ? '하다가 멈춘' : (w.finished_on || !left) && last ? `${last.slice(0, 4)}년 ${+last.slice(5, 7)}월에 끝낸` : w.is_done ? '보관함에 있는' : '지금 하고 있는';
  el.textContent = `⚠️ ${nick}${ga} ${when} 교재와 이름이 같아요 (${w.title})`;
}

// 저장 실패 안내: "주" 종류는 update_workbook3.sql 을 실행해야 저장됨
export const saveError = e => e.code === '23514' && /unit_label_type/.test(e.message)
  ? '"주" 종류는 Supabase 에서 update_workbook3.sql 을 실행한 뒤에 쓸 수 있어요' : '문제가 생겼어요: ' + e.message;
