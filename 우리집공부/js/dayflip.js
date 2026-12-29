// 앱을 켜 둔 채 날이 바뀌면 새로 읽기 (이월·연속일·용돈 처리가 다시 되고 새 버전도 받음)
// 아이 [오늘]·부모 [오늘]·[승인] 화면이면 1분마다·다시 보일 때 확인해 바로, 그 밖의 화면(타이머·놀이·동화책·교재 등록…)은
// 홈·오늘·부모 화면으로 돌아올 때. 적던 글이 있으면 기다림. 인터넷이 안 되면 그대로 두고 1분 뒤 다시
import { today, nav, $app } from './db.js';

const start = today();
const BACK = new Set(['home', 'today', 'parent']); // 여기로 갈 때 새로 읽음
const safe = () => (nav.name === 'today' && (nav.arg || 'today') === 'today')
  || (nav.name === 'parent' && ['today', 'approve'].includes(nav.arg || sessionStorage.getItem('ptab') || 'today'));
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')
  || [...($app()?.querySelectorAll('textarea,input:not([type=checkbox]):not([type=radio])') || [])].some(i => i.value !== i.defaultValue);
let busy = false;

async function reload() {
  if (busy) return false;
  busy = true;
  try {
    if (Date.now() - (+sessionStorage.getItem('dayflip') || 0) < 5 * 60e3) return false; // 끝없이 되풀이하지 않게
    // 3초 안에 답이 없으면 안 되는 것으로 (아주 느린 인터넷에서 화면이 멈춰 있지 않게, 옛 크롬도 되게 Promise.race)
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const ok = await Promise.race([
      fetch('manifest.json?d=' + Date.now(), { cache: 'no-store', signal: ac?.signal }).then(r => r.ok, () => false),
      new Promise(r => setTimeout(() => { ac?.abort(); r(false); }, 3000)),
    ]);
    if (!ok) return false; // 인터넷이 안 되면 빈 오류 화면이 되니 그대로
    sessionStorage.setItem('dayflip', Date.now());
    location.reload();
    return true;
  } finally { busy = false; }
}

const changed = () => today() !== start;
function tick() { if (changed() && safe() && !typing()) reload(); }
nav.hook = (name, arg) => {
  if (!changed() || !BACK.has(name)) return false;
  if (name === 'parent' && arg) sessionStorage.setItem('ptab', arg); // 새로 읽은 뒤 가려던 탭
  reload().then(ok => ok || nav.show(name, arg));
  return true;
};
setInterval(tick, 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
