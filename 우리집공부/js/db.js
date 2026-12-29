// 데이터 연결과 공통 도구. 다른 파일은 여기서 가져다 씁니다.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://caabergumpihhzkpeiww.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JBZPqQSx2oKCafeuG1U79g_SNPlavdv'; // 공개용 키

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});

// 로그인한 사람 정보 (app.js 가 채움)
export const me = { profile: null };

// 한국 날짜 'YYYY-MM-DD'
export function today() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
}

// 화면 그리기 도우미
export const $app = () => document.getElementById('app');
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), Math.max(2500, msg.length * 60)); // 긴 글은 읽을 시간만큼
}
export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// 인터넷이 잠깐 끊긴 오류 (크롬 Failed to fetch, 파이어폭스 NetworkError, 사파리 Load failed)
export const offline = e => /Failed to fetch|NetworkError|Load failed/.test(e?.message || String(e ?? ''));
export const NET_MSG = '인터넷이 잠깐 끊겼어요. 조금 뒤 다시 눌러 주세요';

// 오류를 아이도 알아볼 수 있게
export function check({ data, error }) {
  if (error) { console.error(error); toast(offline(error) ? NET_MSG : '문제가 생겼어요: ' + error.message); throw error; }
  return data;
}

// 아이 순서: 초등은 학년 높은 순(첫째·둘째), 유치원(셋째)은 맨 뒤. 유치원 grade 는 나이라서 학년과 섞으면 안 됨
export const byOrder = list => list.sort((a, b) =>
  (a.level_type === 'KINDER') - (b.level_type === 'KINDER') || (b.grade ?? 0) - (a.grade ?? 0));

// 같은 탭에서 화면 이동
const routes = {};
export function route(name, fn) { routes[name] = fn; }
export const nav = { name: null, arg: null, hook: null, show }; // 지금 화면 (dayflip.js 가 봄)
function show(name, arg) { nav.name = name; nav.arg = arg; (routes[name] || routes.home)(arg); window.scrollTo(0, 0); }
export function go(name, arg) { if (!nav.hook?.(name, arg)) show(name, arg); } // hook: 날이 바뀌었으면 새로 읽기
