// 앱 시작: 로그인 확인 → 부모/아이 화면으로 나눔
import { sb, me, $app, esc, check, toast, route, go } from './db.js';
import './today.js';
import './timer.js';
import './parent.js';
import './workbook.js';
import './activity.js';
import './backup.js';
import './play.js';
import './color.js';

route('home', () => {
  if (!me.profile) return showLogin();
  go(me.profile.role === 'PARENT' ? 'parent' : 'today');
});

function showLogin() {
  $app().innerHTML = `
    <div class="card login">
      <h1>📚 우리집 공부</h1>
      <input id="em" type="email" placeholder="이메일" autocomplete="username">
      <input id="pw" type="password" placeholder="비밀번호" autocomplete="current-password">
      <button id="go" class="btn big">로그인</button>
    </div>`;
  document.getElementById('go').onclick = async () => {
    const { error } = await sb.auth.signInWithPassword({
      email: document.getElementById('em').value.trim(),
      password: document.getElementById('pw').value,
    });
    if (error) return toast('이메일이나 비밀번호를 확인해 주세요');
    $app().innerHTML = '<p class="center muted">불러오는 중…</p>';
    await start().catch(showError);
  };
}

export async function logout() {
  await sb.auth.signOut();
  me.profile = null;
  go('home');
}

async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return showLogin();
  const p = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle().then(check);
  if (!p) {
    $app().innerHTML = `<div class="card"><p>이 계정은 가족에 연결되지 않았어요.<br>setup_family.sql 의 이메일을 확인해 주세요.</p>
      <button class="btn" id="out">로그아웃</button></div>`;
    document.getElementById('out').onclick = logout;
    return;
  }
  me.profile = p;
  document.body.dataset.level = p.level_type; // 유치원은 글씨를 더 크게
  await sb.rpc('daily_rollover'); // 하루 한 번 이월·연속 학습일 처리
  go('home');
}

// 어떤 오류든 화면에 보여 주기 (원인을 알 수 있게)
function showError(e) {
  console.error(e);
  $app().innerHTML = `
    <div class="card">
      <h1>⚠️ 문제가 생겼어요</h1>
      <p class="small" style="word-break:break-all">${esc(e?.message || e)}</p>
      <p class="muted small">이 화면을 캡처해서 보내 주세요.</p>
      <button class="btn" id="retry">다시 시도</button>
      <button class="link" id="out2">로그아웃</button>
    </div>`;
  document.getElementById('retry').onclick = () => location.reload();
  document.getElementById('out2').onclick = logout;
}
window.addEventListener('error', e => showError(e.error || e.message));
window.addEventListener('unhandledrejection', e => showError(e.reason));

// 10초 넘게 멈춰 있으면 알려 주기
setTimeout(() => {
  if ($app().textContent.includes('불러오는 중')) showError('10초가 지나도 시작되지 않았어요 (인터넷 연결 또는 Supabase 접속 문제)');
}, 10000);

start().catch(showError);
