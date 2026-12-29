// 일본어 진도: 다 한 회(기기 jp_<아이>_<회> + 낸 일본어 할 일의 한마디 "일본어 3회 …"), 하루 새 회 하나, 틀린 문제(기기 jp_<아이>_wrong)
import { sb, me, today } from './db.js';
import { ALL } from './jp-quiz.js';

const id = () => me.profile.id;
export const doneKey = n => `jp_${id()}_${n}`; // 다 한 회 (예전 그대로, [다음] 만 눌러 끝낸 회도 한 회)
const NEW = () => `jp_${id()}_new`, WRONG = () => `jp_${id()}_wrong`, USED = () => `jp_${id()}_used`;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

// 폰을 바꿔도 이어지게: 낸·승인된 일본어 할 일의 한마디에서 회 번호를 읽어 기기에 합침. 실패하면 기기 것만
export async function syncDone() {
  try {
    const { data, error } = await sb.from('study_tasks').select('child_note').eq('child_id', id())
      .eq('task_type', 'JAPANESE').in('status', ['SUBMITTED', 'APPROVED']);
    if (error) return;
    for (const r of data || []) for (const m of (r.child_note || '').matchAll(/일본어 (\d+)회/g)) localStorage.setItem(doneKey(+m[1]), '1');
  } catch { /* 인터넷이 안 되면 기기 기록만 */ }
}
export const isDone = n => !!localStorage.getItem(doneKey(n));

// 회 상태: done(다 함) / next(오늘 할 것) / tomorrow(오늘 새 회를 끝내서 내일 열림) / lock
export function states() {
  const fresh = localStorage.getItem(NEW()) === today();
  let first = true;
  return Object.fromEntries(ALL.map(e => {
    if (isDone(e.n)) return [e.n, 'done'];
    const s = first ? (fresh ? 'tomorrow' : 'next') : 'lock';
    first = false;
    return [e.n, s];
  }));
}
export const allDone = () => ALL.every(e => isDone(e.n));

// 회를 끝냄: 새 회였으면 오늘은 더 안 열림
export function markDone(n) {
  if (!isDone(n)) localStorage.setItem(NEW(), today());
  localStorage.setItem(doneKey(n), '1');
}

// 틀린 문제 (복습에 먼저). 한 번에 맞히면 뺌, 많아야 30개
export const wrongList = () => read(WRONG(), []).filter(x => typeof x === 'string');
export function settle(qid, firstTry) {
  const a = wrongList().filter(x => x !== qid);
  if (!firstTry) a.push(qid);
  localStorage.setItem(WRONG(), JSON.stringify(a.slice(-30)));
}
// 섞어서 복습: 같은 날 같은 문제 두 번 없게 (오늘 낸 id)
export const usedToday = () => { const u = read(USED(), {}); return new Set(u.day === today() ? u.ids : []); };
export function addUsed(ids) {
  const u = usedToday();
  ids.forEach(x => u.add(x));
  localStorage.setItem(USED(), JSON.stringify({ day: today(), ids: [...u] }));
}
