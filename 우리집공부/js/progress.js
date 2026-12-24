// 셋째 스티커·동화책 읽은 횟수를 인터넷(kid_progress, update_progress.sql)에도 저장
// 기기 기록(sticker_<아이>, book_<아이>_<책>)이 원본. 보내고 → 합친 결과를 받아 → 기기에도 합쳐 저장. 절대 줄지 않음
// SQL 실행 전·인터넷 끊김이면 조용히 넘어가고, 다음에 열 때 다시 보냄
import { sb, me } from './db.js';

const ST = /^[a-z0-9_-]{1,40}$/, BK = /^[A-Za-z0-9_-]{1,60}$/;
const okN = n => Number.isInteger(n) && n >= 0 && n <= 100000;

// 합치기: 스티커는 a 순서 그대로 + b 에만 있는 것 뒤에, 책은 큰 값
export function merge(a, b) {
  const stickers = [...new Set([...(a.stickers || []), ...(b.stickers || [])])];
  const books = { ...(a.books || {}) };
  for (const [k, n] of Object.entries(b.books || {})) books[k] = Math.max(books[k] || 0, n);
  return { stickers, books };
}

function local(id) {
  const stickers = JSON.parse(localStorage.getItem(`sticker_${id}`) || '[]').filter(s => ST.test(s));
  const books = {}, pre = `book_${id}_`;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k.startsWith(pre) || !BK.test(k.slice(pre.length))) continue;
    const n = +localStorage.getItem(k);
    if (okN(n)) books[k.slice(pre.length)] = n;
  }
  return { stickers: stickers.slice(0, 200), books };
}

function save(id, server) {
  const now = local(id); // 기다리는 사이 새로 받은 것도 지키려고 다시 읽어서 합침
  const m = merge(now, server);
  if (m.stickers.length !== now.stickers.length) localStorage.setItem(`sticker_${id}`, JSON.stringify(m.stickers));
  for (const [k, n] of Object.entries(m.books)) if (n !== now.books[k]) localStorage.setItem(`book_${id}_${k}`, n);
}

let busy = null;
export function syncProgress() {
  const p = me.profile;
  if (p?.level_type !== 'KINDER') return;
  busy = (busy || Promise.resolve()).then(async () => {
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (session?.user.id !== p.id) return; // 부모의 👀 미리보기에서는 안 보냄
      const l = local(p.id);
      const { data, error } = await sb.rpc('progress_sync', { p_stickers: l.stickers, p_books: l.books });
      if (error || !data) return;
      save(p.id, {
        stickers: (data.stickers || []).filter(s => ST.test(s)),
        books: Object.fromEntries(Object.entries(data.books || {}).filter(([k, n]) => BK.test(k) && okN(n))),
      });
    } catch { /* 인터넷 끊김: 다음에 다시 */ }
  });
}

// 합치기 검사: 미리보기 콘솔에서 (await import('./js/progress.js')).selfTest()
export function selfTest() {
  const eq = (x, y, why) => { if (JSON.stringify(x) !== JSON.stringify(y)) throw new Error(why + ' ' + JSON.stringify(x)); };
  const dev = { stickers: ['cake', 'fox'], books: { axe: 3, race: 1 } };
  eq(merge(dev, { stickers: [], books: {} }), dev, '기기만');
  eq(merge({ stickers: [], books: {} }, dev), dev, '서버만(새 기기)');
  eq(merge(dev, { stickers: ['fox', 'owl'], books: { axe: 1, ant: 2 } }),
    { stickers: ['cake', 'fox', 'owl'], books: { axe: 3, race: 1, ant: 2 } }, '둘이 다름');
  eq(merge({}, {}), { stickers: [], books: {} }, '빈 값');
  console.log('progress ok');
}
