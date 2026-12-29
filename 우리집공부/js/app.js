// 앱 시작: 로그인 확인 → 부모/아이 화면으로 나눔
import { sb, me, $app, esc, check, toast, route, go, offline, NET_MSG } from './db.js';
import './today.js';
import './timer.js';
import './parent.js';
import './workbook.js';
import './activity.js';
import './backup.js';
import './play.js';
import './color.js';
import './book.js';
import './sticker.js';
import { pushOff } from './push.js';
import { syncProgress } from './progress.js';
import './voice.js';
import './money.js';
import './money-parent.js';
import './reward.js';
import './reward-parent.js';
import './history.js';
import './jp.js';
import './dayflip.js';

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

// 아이별 테마 (css/themes.css). 부모가 정하지 않았으면 나이로 기본값
const THEME_FONT = {
  block: 'https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/galmuri.css',
  racing: 'https://fonts.googleapis.com/css2?family=Black+Han+Sans&display=swap',
  ping: 'https://fonts.googleapis.com/css2?family=Jua&display=swap',
};
// 예전에 저장된 모르는 이름(pixel 등)은 무시하고 나이로
export const themeOf = p => (['block', 'racing', 'ping', 'plain'].includes(p.theme) && p.theme) || (p.level_type === 'KINDER' ? 'ping' : p.grade >= 6 ? 'block' : 'racing');
function applyTheme(p) {
  const t = p.role === 'PARENT' ? 'parent' : themeOf(p) !== 'plain' ? themeOf(p) : ''; // 부모는 그림 테마 parent (꾸밈 글꼴 없음)
  document.body.dataset.theme = t;
  if (THEME_FONT[t]) document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${THEME_FONT[t]}">`);
  themeImages(t);
}

// 가족이 img/theme/<테마>/ 에 넣은 그림(PNG)이 있으면 data-img 자리의 이모지 대신 보여 줌. 없으면 이모지 그대로
const IMG_SLOTS = ['avatar', 'play', 'color', 'book', 'start', 'party', 'hangul', 'number', 'english', 'think', 'mix',
  'subj-kor', 'subj-math', 'subj-eng', 'subj-sci', 'subj-soc', 'subj-art', 'subj-etc',
  'gift', 'jp', 'money', 'nav-today', 'nav-more', 'nav-me', 'nav-room', 'streak', 'star', 'door', 'timer', 'tens', 'write', 'book',
  'nav-approve', 'nav-plan', 'nav-set', 'workbook', 'activity', 'backup', 'ok', 'redo', 'push', 'rest', 'pin', 'deadline', 'theme', 'voice',
  'shape', 'clock', 'sticker', 'trace'];
const TILE = ['gift', 'play', 'color', 'book', 'hangul', 'number', 'english', 'think', 'mix', 'tens', 'write', 'jp', 'money', 'shape', 'clock', 'sticker', 'trace']; // 셋째 큰 버튼은 그림도 크게
function themeImages(t) {
  document.getElementById('theme-img')?.remove();
  if (!t) return;
  const st = Object.assign(document.createElement('style'), { id: 'theme-img' });
  document.head.append(st);
  for (const n of IMG_SLOTS) {
    const url = `img/theme/${t}/${n}.png`, img = new Image(), big = n === 'party', size = big ? 'min(60vw,260px)' : n.startsWith('subj-') ? '2.4em' : TILE.includes(n) ? '2.6em' : '1.8em';
    img.onload = () => st.textContent += `[data-img="${n}"] .ico{display:none}
      [data-img="${n}"]::before{content:"";display:${big ? 'block' : 'inline-block'};width:var(--img,${size});height:var(--img,${size});vertical-align:middle;margin:0 auto;background:url(${url}) center/contain no-repeat}`;
    img.src = url;
  }
}

// 부모가 아이 화면을 테마 그대로 보기 (아이 화면에서 버튼을 눌러도 부모 계정이라 저장은 안 될 수 있음)
export function preview(kid) {
  const parent = me.profile;
  me.profile = kid;
  document.body.dataset.level = kid.level_type;
  applyTheme(kid);
  const back = Object.assign(document.createElement('button'), { className: 'btn preview-back', textContent: '👀 미리보기 끝내기' });
  back.onclick = () => {
    back.remove();
    me.profile = parent;
    document.body.dataset.level = parent.level_type;
    applyTheme(parent);
    go('parent');
  };
  document.body.append(back);
  go('today');
}

export async function logout() {
  document.querySelector('.preview-back')?.remove();
  await pushOff(); // 이 기기 알림 등록 지우기 (다음 사람에게 내 알림이 안 오게)
  await sb.auth.signOut();
  me.profile = null;
  document.body.dataset.theme = '';
  themeImages('');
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
  applyTheme(p);
  await sb.rpc('daily_rollover'); // 하루 한 번 이월·연속 학습일 처리
  await sb.rpc('pay_due_allowances'); // 지급일 지난 이번 달 기본 용돈 기록 (SQL 이 없으면 그냥 넘어감)
  syncProgress(); // 셋째 스티커·동화책 ⭐ 올리고 받기 (기다리지 않음)
  go('home');
}

// 어떤 오류든 화면에 보여 주기 (원인을 알 수 있게)
function showError(e) {
  console.error(e);
  // 이미 화면이 떠 있는데 인터넷이 잠깐 끊긴 것이면 화면은 그대로 두고 짧게 알림 (처음 시작 실패는 아래 오류 화면)
  if (offline(e) && me.profile && !$app().textContent.includes('불러오는 중')) {
    if (![...document.querySelectorAll('.toast')].some(t => t.textContent === NET_MSG)) toast(NET_MSG);
    return;
  }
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
