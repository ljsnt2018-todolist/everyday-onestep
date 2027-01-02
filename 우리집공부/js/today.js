// 아이: 오늘의 학습 (홈). 맨 위 줄 → 캐릭터 말풍선 → 할 일 길(밀린 교재 → 오늘 → 그 밖의 밀린 것, 이월 상한) → 아래 메뉴 줄
// 메뉴: 첫째·둘째 [오늘][더 하기][내 기록], 셋째 [오늘][놀이방][동화책]. 길·시트·메뉴 그림은 home-path.js
import { sb, me, $app, esc, check, today, route, go } from './db.js';
import { logout, themeOf } from './app.js';
import { isDone, bubbleText, mascot, showMascot, pathHtml, sheetHtml, navHtml, askOut, sentHtml } from './home-path.js';
import { drawPush } from './push.js';
import { rewardShown } from './reward.js';
import { latePhoto } from './proof.js';

route('today', async (tab = 'today') => {
  const p = me.profile;
  const d = today();
  // 나를 다시 불러와 별·연속일을 최신으로
  const fresh = await sb.from('profiles').select('streak_days,total_points').eq('id', p.id).single().then(check);
  const fam = await sb.from('families').select('carryover_limit').eq('id', p.family_id).single().then(check);
  const kinder = p.level_type === 'KINDER';
  if (kinder) await sb.rpc('ensure_play_task'); // 매일 오늘의 놀이 학습 만들기 (SQL 이 없으면 그냥 넘어감)
  if (p.jp_enabled) await sb.rpc('ensure_jp_task'); // 일본어 켠 아이: 오늘의 일본어 할 일
  const rw = (tab === 'me' || tab === 'room') && await rewardShown(p); // 🎁 별로 바꾸기 (상이 없거나 SQL 전이면 단추 없음)

  const tasks = await sb.from('study_tasks')
    .select('*, workbooks(has_lecture,site_url), subjects(name,color_hex)')
    .eq('child_id', p.id)
    // 오늘 한 다시 풀기도 (밀린 것을 했어도 하루 2개에 셈). 첫째·둘째는 오늘 낸 밀린 교재 공부도 (✓ 로 남아 그날 밤까지 사진 보내기)
    .or(`due_date.eq.${d},and(carried_over.eq.true,status.in.(PENDING,REJECTED)),and(task_type.eq.REVIEW,submitted_at.gte.${d}T00:00:00+09:00)${kinder ? '' : `,and(task_type.eq.MAIN_STUDY,submitted_at.gte.${d}T00:00:00+09:00)`}`)
    .order('due_date').order('created_at')
    .then(check);

  const rv = tasks.filter(t => t.task_type === 'REVIEW'), rest = tasks.filter(t => t.task_type !== 'REVIEW');
  // 다시 풀기: 하루 2개까지 (오늘 이미 한 것 포함, 오래된 것부터). 밀린 공부 수(carryover_limit)와 따로 셈
  const rvDone = rv.filter(isDone), reviews = [...rvDone, ...rv.filter(t => !isDone(t)).slice(0, Math.max(0, 2 - rvDone.length))];
  const todays = rest.filter(t => t.due_date === d);
  // 순서: 밀린 교재 공부(오래된 것부터) → 오늘 할 일 → 그 밖의 밀린 것(양치 등). 보이는 밀린 것은 carryover_limit 개까지
  // 지난 날의 매일 하는 것(밀크T·양치 등)은 쌓지 않음 (화면에서만 뺌, 기록은 그대로 → 부모가 안 한 날로 봄). 다시 하라고 돌려보낸 것은 보임
  // 오늘 낸 밀린 교재 공부: 맨 앞에 ✓ 로, 이월 상한·"밀린 공부 N개" 에 안 셈
  const lateDone = rest.filter(t => t.due_date < d && isDone(t));
  const old = rest.filter(t => t.due_date < d && !isDone(t) && !(t.task_type === 'HOME_ACTIVITY' && t.status !== 'REJECTED'));
  const late = [...old.filter(t => t.workbook_id), ...old.filter(t => !t.workbook_id)].slice(0, fam.carryover_limit);
  const list = [...lateDone, ...late.filter(t => t.workbook_id), ...reviews, ...todays, ...late.filter(t => !t.workbook_id)];
  const study = l => l.filter(x => x.task_type === 'MAIN_STUDY').length; // "밀린 공부" 는 공부만 셈 (양치 등 빼고)
  const more = !kinder && study(old) > study(late)
    ? `<p class="card center small">밀린 공부 ${study(old)}개 중 ${study(late)}개만 보여요. 하나씩 하면 돼요</p>` : '';
  const next = list.find(t => !isDone(t)); // 지금 할 것 (순서는 강제하지 않음)
  const allDone = todays.length + reviews.length > 0 && [...reviews, ...todays].every(isDone); // 안 보이는 다시 풀기는 🎁 을 막지 않음
  const t = themeOf(p) !== 'plain' ? themeOf(p) : '';
  const say = bubbleText([...reviews.filter(t => t.due_date === d), ...todays], next);
  const tabs = kinder ? [['🏠', '오늘', 'today'], ['🎈', '놀이방', 'room'], ['📖', '동화책', 'books']]
    : [['🏠', '오늘', 'today'], ...(p.jp_enabled ? [['➕', '더 하기', 'more']] : []), ['🏅', '내 기록', 'me']];

  const big = (id, ico, img, label, w = ' wide') => `<button class="btn tile ghost${w}" id="${id}" data-img="${img}"><i class="ico">${ico}</i> ${label}</button>`;
  const body = {
    today: () => mascot(t, say) + pathHtml(list, next, allDone) + more,
    room: () => `<h2>🎈 놀이방</h2><div class="grid2">
      ${big('play', '🎈', 'play', '놀이 학습', '')}${big('color', '🎨', 'color', '색칠 놀이', '')}${p.jp_enabled ? big('jp', '🇯🇵', 'jp', '일본어', '') : ''}${big('sticker', '📒', 'sticker', '스티커북', '')}${p.money_enabled ? big('money', '💰', 'money', '내 용돈', '') : ''}${rw ? big('reward', '🎁', 'gift', '별로 바꾸기', '') : ''}
      </div><button class="btn ghost out" id="out" data-img="door"><i class="ico">🚪</i> 나가기</button>`,
    more: () => `<h2>➕ 더 하기</h2>${big('jp', '🇯🇵', 'jp', '일본어 회화')}`,
    me: () => `<h2>🏅 내 기록</h2><div class="card center"><div class="recs">
        <span data-img="streak"><i class="ico">🔥</i><b>${fresh.streak_days}일</b><small class="muted">연속</small></span>
        <span data-img="star"><i class="ico">⭐</i><b>${fresh.total_points}</b><small class="muted">별</small></span></div></div>
      ${rw ? big('reward', '🎁', 'gift', '별로 바꾸기') : ''}
      ${p.money_enabled ? big('money', '💰', 'money', '내 용돈') : ''}
      ${kinder ? '' : '<div class="card"><b>🔔 알림</b><div id="push"></div></div>'}
      <button class="btn ghost out" id="out" data-img="door"><i class="ico">🚪</i> 나가기</button>`,
  }[tab];

  $app().innerHTML = `
    <header class="top">
      <span class="avatar" data-img="avatar"><i class="ico">${esc(p.avatar)}</i></span>
      <b class="who">${esc(p.nickname)}</b>
      <span class="chips"><span data-img="streak"><i class="ico">🔥</i> ${fresh.streak_days}일</span><span data-img="star"><i class="ico">⭐</i> ${fresh.total_points}</span></span>
      <button class="door" id="door" aria-label="나가기" data-img="door"><i class="ico">🚪</i></button>
    </header>
    ${body()}
    ${navHtml(tabs, tab)}`;

  showMascot($app());
  const on = (id, fn) => document.getElementById(id)?.addEventListener('click', fn);
  if (tab === 'me') drawPush(document.getElementById('push'));
  on('door', () => askOut(logout));
  on('out', () => askOut(logout));
  on('money', () => go('money'));
  on('reward', () => go('reward'));
  on('jp', () => go('jp'));
  on('play', () => go('play'));
  on('color', () => go('color'));
  on('sticker', () => go('sticker'));
  // 말풍선 소리는 뺌(기기 목소리가 딱딱함, 2026-12-18). 나중에 voicebox 나레이션 녹음을 넣으면 여기서 speak 로 틀기
  $app().querySelectorAll('[data-tab]').forEach(b => b.onclick = () =>
    b.dataset.tab === 'books' ? go('books') : go('today', b.dataset.tab));
  $app().querySelectorAll('[data-task]').forEach(b => b.onclick = () => {
    const task = tasks.find(x => x.id === b.dataset.task);
    if (task.task_type === 'KINDER_PLAY') return go('play', task);
    if (task.task_type === 'JAPANESE') return go('jp', task);
    $app().insertAdjacentHTML('beforeend', sheetHtml(task));
    const sheet = document.getElementById('sheet');
    sheet.onclick = e => (e.target === sheet || e.target.id === 'close') && sheet.remove();
    document.getElementById('go')?.addEventListener('click', () => go('timer', task));
    // 낸 뒤 사진 보내기: 성공하면 시트 칸과 길 동그라미를 바로 "보냄"으로
    latePhoto(document.getElementById('latepf'), task, path => {
      document.getElementById('latepf').innerHTML = sentHtml(path);
      b.insertAdjacentHTML('afterbegin', '<b class="pmark pcam">📷</b>');
      b.setAttribute('aria-label', b.getAttribute('aria-label') + ', 사진 보냄');
    });
  });
});
