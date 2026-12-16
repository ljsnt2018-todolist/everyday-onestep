// 부모 홈: 아이별 오늘 현황, 승인 대기함(실시간), 일정 밀기·쉬는 날, 설정
import { sb, byOrder, me, $app, esc, check, toast, today, route, go } from './db.js';
import { logout, themeOf, preview } from './app.js';

const THEMES = { block: '⛏️ 블록 세상', racing: '🏁 레이싱', ping: '💖 하트 요정', plain: '기본' };

let ch = null;   // 실시간 구독
let fam = null;  // 우리 가족 설정

route('parent', async () => {
  const p = me.profile;
  fam = await sb.from('families').select('*').eq('id', p.family_id).single().then(check);
  const kids = await sb.from('profiles').select('*')
    .eq('family_id', p.family_id).eq('role', 'CHILD').then(check).then(byOrder);

  $app().innerHTML = `
    <header class="top">
      <span class="avatar">${esc(p.avatar)}</span><b>${esc(p.nickname)}</b>
      <button class="link" id="out" style="margin-left:auto">로그아웃</button>
    </header>
    <div class="nav">
      <button class="btn ghost" data-go="workbook">📚 교재 등록</button>
      <button class="btn ghost" data-go="activity">🧸 집안 활동</button>
      <button class="btn ghost" data-go="moneyp" id="moneyBtn">💰 용돈</button>
      <button class="btn ghost" data-go="backup">💾 백업</button>
    </div>
    <h2>아이들 오늘</h2><div id="kids"></div>
    <h2>승인 대기 <span id="cnt" class="muted"></span></h2><div id="inbox"></div>

    <h2>일정 바꾸기</h2>
    <div class="card">
      <b>오늘 일정 내일로 밀기</b>
      <p class="muted small">오늘과 그 뒤의 남은 일정이 모두 하루씩 뒤로 가요. 끝낸 것은 그대로예요.</p>
      <div class="actions">
        <select id="pushWho"><option value="">모든 아이</option>
          ${kids.map(k => `<option value="${k.id}">${esc(k.avatar)} ${esc(k.nickname)}</option>`).join('')}</select>
        <button class="btn" id="push">밀기</button>
      </div>
    </div>
    <div class="card">
      <b>쉬는 날</b>
      <p class="muted small">쉬는 날은 연속 학습일이 끊기지 않고, 새 교재 일정도 이 날을 건너뛰어요.</p>
      <input type="date" id="restDay" value="${today()}">
      <input id="restMemo" placeholder="메모 (예: 가족 여행)">
      <button class="btn big" id="restAdd">쉬는 날로 정하기</button>
      <div id="rests"></div>
    </div>

    <h2>설정</h2>
    <div class="card row">
      <span>승인할 때 기본 별</span>
      <input type="number" id="star" min="0" value="${fam.star_per_task ?? 1}" style="width:90px">
    </div>
    <div class="card">
      <b>아이 화면 테마</b>
      ${kids.map(k => `<div class="row"><span>${esc(k.avatar)} ${esc(k.nickname)}</span>
        <select data-th="${k.id}" style="width:auto">${Object.entries(THEMES).map(([v, t]) =>
          `<option value="${v}" ${themeOf(k) === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <button class="btn ghost small" data-pv="${k.id}" aria-label="미리보기">👀</button></div>`).join('')}
      <p class="muted small">👀 를 누르면 그 아이 화면을 여기서 볼 수 있어요. 아이 기기에서는 앱을 다시 열면 바뀌어요.</p>
    </div>
    <div class="card">
      <b>🇯🇵 일본어 회화 놀이</b>
      ${kids.map(k => `<label class="row"><span>${esc(k.avatar)} ${esc(k.nickname)}</span>
        <input type="checkbox" data-jp="${k.id}" ${k.jp_enabled ? 'checked' : ''}></label>`).join('')}
      <p class="muted small">켜면 아이 홈에 🇯🇵 버튼과 "오늘의 일본어" 할 일이 생겨요. 다 하면 승인함으로 와요. 따라 말하기 녹음은 아이 기기 안에만 있고 어디에도 올라가지 않아요.</p>
    </div>
    ${kids.filter(k => k.level_type === 'KINDER').map(k => `
      <div class="card">
        <b>${esc(k.avatar)} ${esc(k.nickname)} 놀이 학습</b>
        <div class="row"><span>하루 문제 수</span>
          <input type="number" min="1" max="50" data-pd="${k.id}" value="${k.play_daily ?? 10}" style="width:90px"></div>
        <div class="row"><span>난이도</span>
          <select data-pl="${k.id}" style="width:auto">${['쉬움', '보통', '어려움'].map((t, i) =>
            `<option value="${i + 1}" ${(k.play_level ?? 1) === i + 1 ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <p class="muted small">쉬움: 듣고 그림 찾기·5까지 세기 / 보통: 첫 글자 찾기·10까지 세기·다음 그림 찾기 /
          어려움: 낱말 읽기·덧셈. 아이 기기에서 앱을 다시 열면 적용돼요. 목표를 채운 뒤에도 아이는 계속 더 할 수 있어요.</p>
        <button class="btn ghost" data-voice>🔊 이 기기 목소리 시험·고르기</button>
      </div>`).join('')}`;

  document.getElementById('out').onclick = () => { stopListen(); logout(); };
  $app().querySelectorAll('[data-go]').forEach(b => b.onclick = () => { stopListen(); go(b.dataset.go); });
  document.getElementById('inbox').onclick = onInbox;
  // 집안일 확인할 것이 있으면 용돈 버튼에 숫자 (용돈 SQL 이 없으면 그냥 넘어감)
  sb.from('chore_logs').select('id', { count: 'exact', head: true }).eq('status', 'SUBMITTED').then(({ count }) => {
    const b = document.getElementById('moneyBtn');
    if (b && count) b.textContent = `💰 용돈 (${count})`;
  });
  document.getElementById('push').onclick = onPush;
  document.getElementById('restAdd').onclick = onRestAdd;
  document.getElementById('rests').onclick = onRestDel;
  document.getElementById('star').onchange = async e => {
    const v = Math.max(0, parseInt(e.target.value) || 0);
    await sb.from('families').update({ star_per_task: v }).eq('id', p.family_id).then(check);
    fam.star_per_task = v;
    toast(`기본 별을 ${v}개로 바꿨어요`);
  };
  const setPlay = async (id, col, v) => {
    await sb.from('profiles').update({ [col]: v }).eq('id', id).then(check);
    toast('놀이 학습 설정을 바꿨어요');
  };
  $app().querySelectorAll('[data-pd]').forEach(el => el.onchange = () =>
    setPlay(el.dataset.pd, 'play_daily', Math.min(50, Math.max(1, parseInt(el.value) || 10))));
  $app().querySelectorAll('[data-jp]').forEach(el => el.onchange = async () => {
    await sb.from('profiles').update({ jp_enabled: el.checked }).eq('id', el.dataset.jp).then(check);
    toast(el.checked ? '일본어를 켰어요. 아이 기기에서 앱을 다시 열면 보여요' : '일본어를 껐어요');
  });
  $app().querySelectorAll('[data-voice]').forEach(b => b.onclick = () => { stopListen(); go('voice'); });
  $app().querySelectorAll('[data-pl]').forEach(el => el.onchange = () =>
    setPlay(el.dataset.pl, 'play_level', +el.value));
  $app().querySelectorAll('[data-th]').forEach(el => el.onchange = async () => {
    await sb.from('profiles').update({ theme: el.value }).eq('id', el.dataset.th).then(check);
    kids.find(k => k.id === el.dataset.th).theme = el.value;
    toast('테마를 바꿨어요');
  });
  $app().querySelectorAll('[data-pv]').forEach(b => b.onclick = () => {
    stopListen();
    preview(kids.find(k => k.id === b.dataset.pv));
  });

  await Promise.all([refresh(), drawRests()]);
  listen();
});

const STAT = { PENDING: '아직', SUBMITTED: '⏳ 확인 대기', APPROVED: '✅ 완료', REJECTED: '↩️ 다시' };

// 아이 현황 + 승인 대기 목록 다시 그리기
async function refresh() {
  if (!document.getElementById('inbox')) return stopListen(); // 다른 화면으로 갔으면 그만
  const fid = me.profile.family_id, d = today();
  const [kids, tasks] = await Promise.all([
    sb.from('profiles').select('id,nickname,avatar,streak_days,total_points,level_type,grade')
      .eq('family_id', fid).eq('role', 'CHILD').then(check).then(byOrder),
    sb.from('study_tasks')
      .select('id,child_id,title,status,due_date,active_seconds,away_seconds,child_note,submitted_at,subjects(name,color_hex)')
      .eq('family_id', fid).or(`due_date.eq.${d},status.eq.SUBMITTED`)
      .order('submitted_at').then(check),
  ]);
  const inbox = document.getElementById('inbox');
  if (!inbox) return;
  const kid = Object.fromEntries(kids.map(k => [k.id, k]));

  document.getElementById('kids').innerHTML = kids.map(k => {
    const mine = tasks.filter(t => t.child_id === k.id && t.due_date === d);
    const done = mine.filter(t => ['SUBMITTED', 'APPROVED'].includes(t.status)).length;
    // 누르면 오늘 할 일 목록과 상태가 펼쳐짐
    return `<details class="card kid-today"><summary class="row">
      <span><span class="avatar">${esc(k.avatar)}</span> <b>${esc(k.nickname)}</b></span>
      <span class="small">오늘 ${done}/${mine.length} · 🔥${k.streak_days} · ⭐${k.total_points}</span></summary>
      ${mine.map(t => `<div class="row small"><span>${esc(t.subjects?.name || '')} · ${esc(t.title)}</span>
        <span class="muted">${STAT[t.status] || ''}</span></div>`).join('') || '<p class="muted small">오늘 할 일이 없어요</p>'}
    </details>`;
  }).join('');

  const wait = tasks.filter(t => t.status === 'SUBMITTED');
  document.getElementById('cnt').textContent = wait.length ? `${wait.length}개` : '';
  if (inbox.contains(document.activeElement)) return; // 적고 있는 한마디가 지워지지 않게
  inbox.innerHTML = wait.length ? wait.map(t => {
    const k = kid[t.child_id] || {};
    const min = Math.round(t.active_seconds / 60), away = Math.round(t.away_seconds / 60);
    return `<div class="card task" style="border-left-color:${esc(t.subjects?.color_hex || '#999')}">
      <div class="muted small">${esc(k.avatar)} ${esc(k.nickname)} · ${esc(t.subjects?.name || '')} · ${t.due_date.slice(5)}</div>
      <div class="title">${esc(t.title)}</div>
      <div class="small muted">⏱ ${min}분${away ? ` (앱 밖 ${away}분 뺌)` : ''}</div>
      ${t.child_note ? `<div class="note">💬 ${esc(t.child_note)}</div>` : ''}
      <div class="actions">
        <input type="number" class="pts" min="0" value="${fam.star_per_task ?? 1}" style="flex:0 0 80px" aria-label="별 개수">
        <input class="pnote" placeholder="한마디 (다시 하기는 꼭 적어요)">
      </div>
      <div class="actions">
        <button class="btn" data-act="ok" data-id="${t.id}">⭐ 승인</button>
        <button class="btn ghost" data-act="no" data-id="${t.id}">↩️ 다시 하기</button>
      </div>
    </div>`;
  }).join('') : '<p class="card center muted">기다리는 것이 없어요 👍</p>';
}

async function onInbox(e) {
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  const c = b.closest('.task');
  const note = c.querySelector('.pnote').value.trim();
  if (b.dataset.act === 'no' && !note) return toast('다시 해야 하는 이유를 적어 주세요');
  b.disabled = true;
  if (b.dataset.act === 'ok') {
    const pts = Math.max(0, parseInt(c.querySelector('.pts').value) || 0);
    await sb.rpc('approve_task', { p_task: b.dataset.id, p_points: pts, p_note: note || null }).then(check);
    toast(pts ? `승인! 별 ${pts}개 ⭐` : '승인했어요');
  } else {
    await sb.rpc('reject_task', { p_task: b.dataset.id, p_note: note }).then(check);
    toast('다시 하기로 돌려보냈어요');
  }
  document.activeElement?.blur();
  refresh();
}

async function onPush() {
  const sel = document.getElementById('pushWho');
  const who = sel.options[sel.selectedIndex].text;
  if (!confirm(`${who}의 오늘부터 남은 일정을 모두 하루씩 미룰까요?`)) return;
  const n = await sb.rpc('push_all_tomorrow', { p_child: sel.value || null }).then(check);
  toast(`${n}개를 하루씩 미뤘어요`);
  refresh();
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
  refresh();
}

async function drawRests() {
  const rows = await sb.from('rest_days').select('day,memo')
    .eq('family_id', me.profile.family_id).gte('day', today()).order('day').then(check);
  const el = document.getElementById('rests');
  if (el) el.innerHTML = rows.map(r => `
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

// 아이가 제출하면 바로 목록이 바뀌게
function listen() {
  stopListen();
  ch = sb.channel('parent-tasks')
    .on('postgres_changes',
      { event: '*', schema: 'public', table: 'study_tasks', filter: `family_id=eq.${me.profile.family_id}` },
      () => refresh())
    .subscribe();
}
function stopListen() {
  if (ch) sb.removeChannel(ch);
  ch = null;
}
