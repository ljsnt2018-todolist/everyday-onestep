// 부모: 🎁 별로 바꾸기 관리 (확인할 신청 승인·다음에, 아이별 별과 별 기록, 상 목록 켜기·끄기·고치기·추가)
// 승인은 SQL 함수 review_reward 로만 (승인할 때 별이 한 번 줄어듦). 상 목록은 부모 권한으로 직접. 지우기는 없고 끄기만
import { sb, byOrder, me, $app, esc, check, toast, route, go, nav, offline, NET_MSG } from './db.js';
import { who } from './face.js';

route('rewardp', async () => {
  const fid = me.profile.family_id;
  const [kids, rw, logs, fam] = await Promise.all([
    sb.from('profiles').select('*').eq('family_id', fid).eq('role', 'CHILD'),
    sb.from('rewards').select('*').order('is_active', { ascending: false }).order('cost').order('created_at'),
    sb.from('reward_logs').select('*').eq('status', 'SUBMITTED').order('created_at'),
    sb.from('families').select('star_per_task').eq('id', fid).single(),
  ]);
  if (nav.name !== 'rewardp') return; // 읽는 사이 다른 화면으로 갔으면 그리지 않음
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
    <div class="row small"><label><input type="checkbox" data-on ${r.is_active ? 'checked' : ''}> <span data-ontxt>${r.is_active ? '켜짐' : '꺼짐'}</span></label>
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

    <h2>확인할 것 <span class="muted" id="nlog">${logs.data.length ? `${logs.data.length}개` : ''}</span></h2>
    ${logs.data.map(l => `<div class="card" data-log="${l.id}">
      <b>${nick(l.child_id)} · ${esc(l.reward_name)} · ⭐${l.cost}</b> <span class="muted small">(지금 별 <span data-pts="${l.child_id}">${pts(l.child_id)}</span>개)</span>
      <input data-note maxlength="60" placeholder="한마디 (선택)" style="width:100%;margin-top:8px">
      <div class="actions"><button class="btn" data-ok>✅ 승인</button><button class="btn ghost" data-no>↩️ 다음에</button></div>
    </div>`).join('')}<p class="card muted" id="nolog" ${logs.data.length ? 'hidden' : ''}>확인할 것이 없어요</p>

    <h2>아이별 별</h2>
    ${K.map(k => `<details class="card" data-kid="${k.id}"><summary class="row"><b>${who(k, K)}</b><b>⭐ <span data-pts="${k.id}">${k.total_points}</span></b></summary>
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

  const app = $app();
  document.getElementById('back').onclick = () => go('parent');

  // 아이 별 숫자만 새로 (신청 카드 "지금 별"·아이별 별·펼친 별 기록). 화면 전체는 다시 그리지 않음: 적던 값·스크롤 그대로
  const kidStars = async id => {
    const { data } = await sb.from('profiles').select('total_points').eq('id', id).maybeSingle();
    if (data) { app.querySelectorAll(`[data-pts="${id}"]`).forEach(x => { x.textContent = data.total_points; }); const k = K.find(x => x.id === id); if (k) k.total_points = data.total_points; }
    const dt = app.querySelector(`details[data-kid="${id}"]`);
    if (dt) { delete dt.dataset.got; if (dt.open) loadLed(dt); }
  };
  const loadLed = async dt => {
    const box = dt.querySelector('[data-led]');
    const { data, error } = await sb.from('point_ledger').select('delta,reason,created_at').eq('child_id', dt.dataset.kid)
      .order('created_at', { ascending: false }).limit(20);
    if (error) { box.textContent = offline(error) ? NET_MSG : '불러오지 못했어요'; return; }
    dt.dataset.got = 1;
    box.className = '';
    box.innerHTML = data.map(r => `<div class="row small"><span>${esc(r.created_at.slice(5, 10))} ${esc(r.reason)}</span>
      <b class="${r.delta < 0 ? 'minus' : 'plus'}">${r.delta > 0 ? '+' : ''}${r.delta}</b></div>`).join('') || '<p class="muted small">기록 없음</p>';
  };

  // 확인할 것: 누르는 동안 그 카드 단추 잠금. 끝나면(또는 이미 처리됐으면) 그 카드만 빼고 개수·별 숫자 새로
  app.querySelectorAll('[data-log]').forEach(card => {
    const btns = card.querySelectorAll('button'), kid = logs.data.find(l => l.id === card.dataset.log).child_id;
    const done = () => {
      card.remove();
      const n = app.querySelectorAll('[data-log]').length;
      document.getElementById('nlog').textContent = n ? `${n}개` : '';
      document.getElementById('nolog').hidden = n > 0;
      kidStars(kid);
    };
    const review = async ok => {
      if (card.dataset.busy) return;
      card.dataset.busy = 1; btns.forEach(b => { b.disabled = true; });
      const { error } = await sb.rpc('review_reward', { p_log: card.dataset.log, p_ok: ok, p_note: card.querySelector('[data-note]').value.trim() || null });
      if (!error) { toast(ok ? '승인했어요. 별이 줄었어요' : '다음에 하도록 돌려보냈어요'); return done(); }
      toast(offline(error) ? NET_MSG : error.message);
      if (/이미 확인/.test(error.message)) return done();
      delete card.dataset.busy; btns.forEach(b => { b.disabled = false; });
    };
    card.querySelector('[data-ok]').onclick = () => review(true);
    card.querySelector('[data-no]').onclick = () => review(false);
  });

  // 아이별 별 기록: 펼칠 때 최근 20개
  app.querySelectorAll('details[data-kid]').forEach(dt => dt.addEventListener('toggle', () => dt.open && !dt.dataset.got && loadLed(dt)));

  // 상 카드: 켜기/끄기는 누르는 즉시 그것만 저장(실패하면 되돌림), [저장]은 이름·별·누가만, 그 카드만
  const bindCard = el => {
    const on = el.querySelector('[data-on]'), b = el.querySelector('[data-save]');
    on.onchange = async () => {
      on.disabled = true;
      const { error } = await sb.from('rewards').update({ is_active: on.checked }).eq('id', el.dataset.rw);
      on.disabled = false;
      if (error) { on.checked = !on.checked; return toast(offline(error) ? NET_MSG : '저장하지 못했어요: ' + error.message); }
      el.querySelector('[data-ontxt]').textContent = on.checked ? '켜짐' : '꺼짐';
      el.classList.toggle('rdim', !on.checked);
      toast(on.checked ? '켰어요. 아이에게 보여요' : '껐어요');
    };
    b.onclick = async () => {
      const v = fields(el);
      if (!v || b.disabled) return;
      b.disabled = true;
      const { error } = await sb.from('rewards').update(v).eq('id', el.dataset.rw);
      b.disabled = false;
      toast(error ? (offline(error) ? NET_MSG : '저장하지 못했어요: ' + error.message) : '저장했어요');
    };
  };
  app.querySelectorAll('[data-rw]').forEach(bindCard);

  const add = document.getElementById('addRw'), box = document.getElementById('newRw');
  add.onclick = async () => {
    const v = fields(box);
    if (!v || add.disabled) return;
    add.disabled = true;
    const { data, error } = await sb.from('rewards').insert({ family_id: fid, is_active: true, ...v }).select().single();
    add.disabled = false;
    if (error) return toast(offline(error) ? NET_MSG : '추가하지 못했어요: ' + error.message);
    box.insertAdjacentHTML('beforebegin', item(data)); // 새 상은 목록 끝(새 상 칸 위)에, 화면은 그대로
    bindCard(box.previousElementSibling);
    box.querySelector('[data-n]').value = ''; box.querySelector('[data-c]').value = '';
    toast('추가했어요. 아이에게 바로 보여요');
  };
});
