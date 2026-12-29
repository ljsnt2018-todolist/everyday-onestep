// 부모: 🎁 별로 바꾸기 관리 (확인할 신청 승인·다음에, 아이별 별과 별 기록, 상 목록 켜기·끄기·고치기·추가)
// 승인은 SQL 함수 review_reward 로만 (승인할 때 별이 한 번 줄어듦). 상 목록은 부모 권한으로 직접. 지우기는 없고 끄기만
import { sb, byOrder, me, $app, esc, check, toast, route, go, offline, NET_MSG } from './db.js';
import { who } from './face.js';

route('rewardp', async () => {
  const fid = me.profile.family_id;
  const [kids, rw, logs, fam] = await Promise.all([
    sb.from('profiles').select('*').eq('family_id', fid).eq('role', 'CHILD'),
    sb.from('rewards').select('*').order('is_active', { ascending: false }).order('cost').order('created_at'),
    sb.from('reward_logs').select('*').eq('status', 'SUBMITTED').order('created_at'),
    sb.from('families').select('star_per_task').eq('id', fid).single(),
  ]);
  if (rw.error || logs.error) {
    $app().innerHTML = `<div class="card"><b>별로 바꾸기를 쓰려면</b>
      <p class="small">Supabase → SQL Editor 에서 <b>update_reward.sql</b> 을 한 번 실행해 주세요.</p>
      <p class="muted small">${esc(offline(rw.error || logs.error) ? NET_MSG : (rw.error || logs.error).message)}</p>
      <button class="btn" id="back">⬅️ 부모 홈</button></div>`;
    document.getElementById('back').onclick = () => go('parent');
    return;
  }
  const K = byOrder(check(kids)), nick = id => { const k = K.find(x => x.id === id); return k ? who(k, K) : ''; };
  const pts = id => K.find(x => x.id === id)?.total_points ?? 0;
  // 누가 받을 수 있는지 (용돈 집안일과 같은 모양): 다 고르면 비움, 아무도 안 고르면 막음
  const pick = r => `<div class="row small chkids">${K.map(k => `<label><input type="checkbox" data-k="${k.id}"
    ${!r?.for_kids?.length || r.for_kids.includes(k.id) ? 'checked' : ''}> ${nick(k.id)}</label>`).join(' ')}</div>`;
  const kidsOf = el => {
    const on = [...el.querySelectorAll('[data-k]')].filter(x => x.checked).map(x => x.dataset.k);
    return on.length === K.length ? { for_kids: null } : on.length ? { for_kids: on } : false;
  };
  const fields = el => { // 이름·별 개수 확인
    const name = el.querySelector('[data-n]').value.trim(), cost = Number(el.querySelector('[data-c]').value);
    if (!name) return toast('이름을 적어 주세요'), false;
    if (!Number.isInteger(cost) || cost < 1 || cost > 9999) return toast('별 개수는 1~9999 사이 숫자로 적어 주세요'), false;
    const sel = kidsOf(el);
    if (!sel) return toast('누가 받을 수 있는지 한 명 이상 골라 주세요'), false;
    return { name: name.slice(0, 40), cost, ...sel };
  };
  const item = r => `<div class="card${r.is_active ? '' : ' rdim'}" data-rw="${r.id}">
    <div class="row small"><label><input type="checkbox" data-on ${r.is_active ? 'checked' : ''}> ${r.is_active ? '켜짐' : '꺼짐'}</label>
      <input data-n value="${esc(r.name)}" maxlength="40" style="flex:1;min-width:0">
      <span>⭐</span><input type="number" min="1" max="9999" step="1" data-c value="${r.cost}" style="width:80px"></div>
    ${pick(r)}<button class="btn ghost small" data-save>저장</button></div>`;

  $app().innerHTML = `<style>.rdim { opacity: .55; } .rwp label { min-height: 48px; display: inline-flex; align-items: center; gap: 4px; }
    .rwp :is(.btn, input:not([type=checkbox])) { min-height: 48px; }</style><div class="rwp">
    <header class="top">
      <button class="btn ghost small" id="back">⬅️ 부모 홈</button>
      <b>🎁 별로 바꾸기</b>
    </header>
    <p class="muted small">아이가 [바꾸기]를 누르면 여기에 와요. 승인할 때 별이 줄고, [다음에]면 별은 그대로예요. 별은 용돈과 따로예요.</p>

    <h2>확인할 것 ${logs.data.length ? `<span class="muted">${logs.data.length}개</span>` : ''}</h2>
    ${logs.data.map(l => `<div class="card" data-log="${l.id}">
      <b>${nick(l.child_id)} · ${esc(l.reward_name)} · ⭐${l.cost}</b> <span class="muted small">(지금 별 ${pts(l.child_id)}개)</span>
      <input data-note maxlength="60" placeholder="한마디 (선택)" style="width:100%;margin-top:8px">
      <div class="actions"><button class="btn" data-ok>✅ 승인</button><button class="btn ghost" data-no>↩️ 다음에</button></div>
    </div>`).join('') || '<p class="card muted">확인할 것이 없어요</p>'}

    <h2>아이별 별</h2>
    ${K.map(k => `<details class="card" data-kid="${k.id}"><summary class="row"><b>${who(k, K)}</b><b>⭐ ${k.total_points}</b></summary>
      <div data-led class="small muted">…</div></details>`).join('')}

    <h2>상 목록</h2>
    <div class="card">
      <p class="muted small">지금 할 일 하나에 별 ${fam.data?.star_per_task ?? 1}개를 줘요. 켠 상만 아이에게 보여요. 셋째용은 이름 앞에 이모지를 붙이면 그림으로 보여요 (예: 🍦 간식 고르기)</p>
    </div>
    ${rw.data.map(item).join('')}
    <div class="card" id="newRw"><b>새 상</b>
      <div class="row small"><input data-n maxlength="40" placeholder="예: 📚 책 한 권 고르기" style="flex:1;min-width:0">
        <span>⭐</span><input type="number" min="1" max="9999" step="1" data-c placeholder="별" style="width:80px"></div>
      ${pick(null)}<button class="btn small" id="addRw">추가</button></div></div>`;

  const app = $app(), again = () => go('rewardp');
  document.getElementById('back').onclick = () => go('parent');

  // 확인할 것: 누르는 동안 그 카드 단추 잠금. 실패하면 다시 누를 수 있음 (이미 처리됐으면 새로 읽음)
  app.querySelectorAll('[data-log]').forEach(card => {
    const btns = card.querySelectorAll('button');
    const review = async ok => {
      if (card.dataset.busy) return;
      card.dataset.busy = 1; btns.forEach(b => { b.disabled = true; });
      const { error } = await sb.rpc('review_reward', { p_log: card.dataset.log, p_ok: ok, p_note: card.querySelector('[data-note]').value.trim() || null });
      if (!error) { toast(ok ? '승인했어요. 별이 줄었어요' : '다음에 하도록 돌려보냈어요'); return again(); }
      toast(offline(error) ? NET_MSG : error.message);
      if (/이미 확인/.test(error.message)) return again();
      delete card.dataset.busy; btns.forEach(b => { b.disabled = false; });
    };
    card.querySelector('[data-ok]').onclick = () => review(true);
    card.querySelector('[data-no]').onclick = () => review(false);
  });

  // 아이별 별 기록: 펼칠 때 최근 20개
  app.querySelectorAll('details[data-kid]').forEach(dt => dt.addEventListener('toggle', async () => {
    if (!dt.open || dt.dataset.got) return;
    const box = dt.querySelector('[data-led]');
    const { data, error } = await sb.from('point_ledger').select('delta,reason,created_at').eq('child_id', dt.dataset.kid)
      .order('created_at', { ascending: false }).limit(20);
    if (error) { box.textContent = offline(error) ? NET_MSG : '불러오지 못했어요'; return; }
    dt.dataset.got = 1;
    box.className = '';
    box.innerHTML = data.map(r => `<div class="row small"><span>${esc(r.created_at.slice(5, 10))} ${esc(r.reason)}</span>
      <b class="${r.delta < 0 ? 'minus' : 'plus'}">${r.delta > 0 ? '+' : ''}${r.delta}</b></div>`).join('') || '<p class="muted small">기록 없음</p>';
  }));

  app.querySelectorAll('[data-save]').forEach(b => b.onclick = async () => {
    const el = b.closest('[data-rw]'), v = fields(el);
    if (!v || b.disabled) return;
    b.disabled = true;
    try {
      await sb.from('rewards').update({ ...v, is_active: el.querySelector('[data-on]').checked }).eq('id', el.dataset.rw).then(check);
      toast('저장했어요');
      again();
    } catch { b.disabled = false; }
  });
  const add = document.getElementById('addRw');
  add.onclick = async () => {
    const v = fields(document.getElementById('newRw'));
    if (!v || add.disabled) return;
    add.disabled = true;
    try {
      await sb.from('rewards').insert({ family_id: fid, ...v }).then(check);
      toast('추가했어요. 아이에게 바로 보여요');
      again();
    } catch { add.disabled = false; }
  };
});
