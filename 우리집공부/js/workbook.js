// 부모: 교재 등록 → 목차대로 일정 자동 만들기
import { sb, byOrder, me, $app, esc, check, toast, today, route, go } from './db.js';

const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const UNIT = { LECTURE: '강', DAY: '일차', UNIT: '단원', PAGE: '쪽' };

// 시작일부터 고른 요일마다 perDay 개씩, 모두 n 개의 날짜 (쉬는 날 건너뜀)
export function planDates(start, days, n, perDay = 1, rest = new Set()) {
  const out = [];
  if (!start || !days.length || n < 1 || perDay < 1) return out;
  const d = new Date(start + 'T00:00:00Z');
  for (let guard = 0; out.length < n && guard < 3660; guard++) {
    const s = d.toISOString().slice(0, 10);
    if (days.includes(d.getUTCDay()) && !rest.has(s))
      for (let i = 0; i < perDay && out.length < n; i++) out.push(s);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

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

// "1강 | 분수의 덧셈" → "1강 분수의 덧셈"
function parseToc(text) {
  return text.split('\n').map(l => l.trim()).filter(Boolean)
    .map(l => l.split('|').map(s => s.trim()).filter(Boolean).join(' '));
}

route('workbook', async () => {
  const fid = me.profile.family_id;
  const [kids, subs, rest] = await Promise.all([
    sb.from('profiles').select('id,nickname,avatar,level_type,grade').eq('family_id', fid).eq('role', 'CHILD')
      .then(check).then(byOrder),
    sb.from('subjects').select('id,name').eq('family_id', fid).eq('is_active', true).then(check),
    restSet(),
  ]);

  $app().innerHTML = `
    <header class="top"><button class="link" id="back">← 부모 홈</button></header>
    <h1>📚 교재 등록</h1>
    <div class="card" id="form">
      <label class="f">아이</label>
      <select id="kid">${kids.map(k => `<option value="${k.id}">${esc(k.avatar)} ${esc(k.nickname)}</option>`).join('')}</select>
      <label class="f">과목</label>
      <select id="sub">${subs.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
      <label class="f">교재 이름</label>
      <input id="title" placeholder="예: 개념원리 6-1">
      <label class="f"><input type="checkbox" id="lec"> 인터넷 강의가 있어요</label>
      <input id="url" type="url" placeholder="강의실 주소 (https://…) — 비밀번호는 적지 마세요" hidden>
      <label class="f">회차 이름</label>
      <select id="unit">${Object.entries(UNIT).map(([k, v]) => `<option value="${k}" ${k === 'DAY' ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <label class="f">목차 붙여넣기 (한 줄에 한 회차)</label>
      <textarea id="toc" rows="6" placeholder="1강 | 분수의 덧셈&#10;2강 | 분수의 뺄셈"></textarea>
      <label class="f">목차가 없으면: 총 회차 수</label>
      <input id="count" type="number" min="1" placeholder="예: 30">
      <label class="f">최소 학습 시간 (분)</label>
      <input id="min" type="number" min="0" value="10">
      <label class="f">시작일</label>
      <input id="start" type="date" value="${today()}">
      <label class="f">공부하는 요일</label>
      ${dayPicker()}
      <label class="f">하루에 몇 회차</label>
      <input id="per" type="number" min="1" value="1">
      <p id="preview" class="muted small"></p>
      <button class="btn big" id="save">등록하고 일정 만들기</button>
    </div>
    <h2>등록된 교재</h2><div id="list"></div>`;

  const $ = id => document.getElementById(id);
  const form = $('form');
  const units = () => {
    const toc = parseToc($('toc').value);
    if (toc.length) return toc;
    const n = Math.min(parseInt($('count').value) || 0, 1000);
    return Array.from({ length: n }, (_, i) => `${i + 1}${UNIT[$('unit').value]}`);
  };
  const plan = () => planDates($('start').value, pickedDays(form), units().length, parseInt($('per').value) || 1, rest);
  const preview = () => {
    const ds = plan();
    $('preview').textContent = ds.length
      ? `총 ${ds.length}회차 · ${ds[0].slice(5)} ~ ${ds.at(-1).slice(5)}${rest.size ? ' (쉬는 날 빼고)' : ''}`
      : '목차나 총 회차, 요일을 넣으면 일정이 미리 보여요';
  };
  form.oninput = preview;
  $('lec').onchange = e => { $('url').hidden = !e.target.checked; $('unit').value = e.target.checked ? 'LECTURE' : 'DAY'; preview(); };
  preview();

  $('back').onclick = () => go('parent');
  $('list').onclick = onDelete;
  $('save').onclick = async e => {
    const title = $('title').value.trim();
    const url = $('lec').checked ? $('url').value.trim() : '';
    const list = units(), ds = plan();
    if (!$('kid').value || !$('sub').value) return toast('아이와 과목을 골라 주세요');
    if (!title) return toast('교재 이름을 적어 주세요');
    if (url && !/^https?:\/\//i.test(url)) return toast('강의실 주소는 https:// 로 시작해야 해요');
    if (!ds.length) return toast('목차(또는 총 회차)와 요일을 확인해 주세요');

    e.target.disabled = true;
    const wb = await sb.from('workbooks').insert({
      family_id: fid, child_id: $('kid').value, subject_id: $('sub').value, title,
      has_lecture: !!url, site_url: url || null, unit_label_type: $('unit').value,
      total_units: list.length, min_minutes: Math.max(0, parseInt($('min').value) || 0),
    }).select('id').single().then(check).catch(err => { e.target.disabled = false; throw err; });

    const { error } = await sb.from('study_tasks').insert(list.map((u, i) => ({
      family_id: fid, child_id: $('kid').value, workbook_id: wb.id, subject_id: $('sub').value,
      title: `${title} - ${u}`, unit_no: i + 1, task_type: 'MAIN_STUDY', due_date: ds[i],
    })));
    if (error) { // 일정이 안 만들어졌으면 교재도 지워서 반쪽짜리가 남지 않게
      await sb.from('workbooks').delete().eq('id', wb.id);
      e.target.disabled = false;
      return check({ error });
    }
    toast(`${list.length}개 일정을 만들었어요 (마지막 ${ds.at(-1).slice(5)})`);
    go('workbook');
  };

  drawList(kids);
});

async function drawList(kids) {
  const kid = Object.fromEntries(kids.map(k => [k.id, k]));
  const rows = await sb.from('workbooks').select('id,child_id,title,total_units,has_lecture,subjects(name,color_hex)')
    .eq('family_id', me.profile.family_id).eq('is_done', false).order('created_at', { ascending: false }).then(check);
  const el = document.getElementById('list');
  if (!el) return;
  el.innerHTML = rows.length ? rows.map(w => `
    <div class="card task row" style="border-left-color:${esc(w.subjects?.color_hex || '#999')}">
      <span>
        <span class="muted small">${esc(kid[w.child_id]?.avatar)} ${esc(kid[w.child_id]?.nickname)} · ${esc(w.subjects?.name || '')}</span><br>
        <b>${esc(w.title)}</b> <span class="muted small">${w.total_units}회차${w.has_lecture ? ' · 🎬' : ''}</span>
      </span>
      <button class="link" data-del="${w.id}" data-title="${esc(w.title)}">지우기</button>
    </div>`).join('') : '<p class="card center muted">아직 없어요</p>';
}

async function onDelete(e) {
  const id = e.target.dataset.del;
  if (!id) return;
  if (!confirm(`'${e.target.dataset.title}' 교재와 아직 안 한 일정을 지울까요?\n(이미 한 공부 기록과 별은 남아요)`)) return;
  await sb.from('study_tasks').delete().eq('workbook_id', id).in('status', ['PENDING', 'REJECTED']).then(check);
  await sb.from('workbooks').delete().eq('id', id).then(check);
  toast('지웠어요');
  go('workbook');
}
