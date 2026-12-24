// 🔔 이 기기 알림 켜기·끄기·시험 (부모 ⚙️ 설정, 첫째·둘째 내 기록). 셋째 화면에는 없음
// 보내는 쪽: update_push.sql(DB) → worker/push.js(/api/push). SQL·비밀 값 전이면 안내만 나오고 다른 화면은 그대로
import { sb, toast, esc } from './db.js';

const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const key = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const current = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;
const save = sub => { const j = sub.toJSON(); return sb.rpc('push_register', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }); };
const NOT_READY = '알림 준비가 아직 안 됐어요. 부모님이 설정을 마치면 쓸 수 있어요';

export async function drawPush(el) {
  if (!el) return;
  try { await draw(el); } catch (e) { el.innerHTML = `<p class="muted small">알림 상태를 못 읽었어요: ${esc(e.message)}</p>`; }
}

async function draw(el) {
  if (!can()) { el.innerHTML = '<p>🔕 이 기기(브라우저)는 알림을 받을 수 없어요.</p><p class="muted small">크롬으로 열거나, 홈 화면에 앱으로 설치하면 될 수 있어요.</p>'; return; }
  if (Notification.permission === 'denied') {
    el.innerHTML = `<p>🚫 <b>막힘</b> — 이 기기에서 알림을 막아 두었어요.</p>
      <p class="muted small">푸는 법: 주소창 왼쪽 동그란 아이콘(🔒 또는 ⓘ)을 누르고 → 권한 → 알림 → 허용.<br>
      홈 화면 앱으로 쓰면: 휴대폰 설정 → 애플리케이션 → 우리집 공부 → 알림 → 켜기. 그다음 이 화면을 다시 여세요.</p>`;
    return;
  }
  const sub = await current();
  if (sub) save(sub).then(() => {}, () => {}); // 이 기기 등록이 지금 계정으로 되어 있게 (조용히)
  el.innerHTML = sub
    ? `<p>✅ <b>켜짐</b> — 이 기기로 알림이 와요.</p>
       <button class="btn ghost" data-p="test">🔔 시험 알림 보내기</button> <button class="link" data-p="off">알림 끄기</button>`
    : `<p>⭕ <b>꺼짐</b></p><button class="btn" data-p="on">🔔 이 기기 알림 켜기</button>`;
  el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => act(b.dataset.p, el).catch(e => toast('알림 문제: ' + e.message)));
}

async function act(what, el) {
  if (what === 'on') {
    if (await Notification.requestPermission() !== 'granted') return draw(el); // 누를 때만 허용 창
    const r = await fetch('/api/push/key');
    if (!r.ok) return toast(NOT_READY);
    const reg = await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(await r.text()) });
    const { error } = await save(sub);
    if (error) { await sub.unsubscribe(); return toast(NOT_READY); }
    toast('알림을 켰어요');
  } else if (what === 'off') {
    await pushOff();
    toast('알림을 껐어요');
  } else {
    const { data, error } = await sb.rpc('push_test');
    toast(error || data < 0 ? NOT_READY : data === 0 ? '이 기기 등록이 없어요. 알림을 껐다가 다시 켜 주세요' : '보냈어요. 잠시 뒤 알림이 와요');
  }
  return draw(el);
}

// 알림 끄기·로그아웃: 이 기기 등록을 지움 (다른 사람 알림이 오지 않게). 실패해도 넘어감
export async function pushOff() {
  try {
    if (!can()) return;
    const sub = await current();
    if (!sub) return;
    await sb.rpc('push_unregister', { p_endpoint: sub.endpoint });
    await sub.unsubscribe();
  } catch { /* 알림 문제로 로그아웃이 막히면 안 됨 */ }
}
