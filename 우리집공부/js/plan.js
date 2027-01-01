// 교재 일정 계산 (화면·DB 없음). 목차 줄 "3강 | 분수의 덧셈 | 25" = 25쪽부터 (셋째 칸 쪽수는 선택)
// planSchedule: 남은 회차를 공부하는 날에 나눔. 쪽수를 알면 하루 쪽 수를 맞춰 짧은 회차는 묶고 긴 회차는 나눔

const md = s => s.slice(5).replace('-', '/');
const addDay = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// 시작일부터 고른 요일마다 perDay 개씩, 모두 n 개의 날짜 (쉬는 날 건너뜀)
export function planDates(start, days, n, perDay = 1, rest = new Set()) {
  const out = [];
  if (!start || !days.length || n < 1 || perDay < 1) return out;
  const d = new Date(start + 'T00:00:00Z');
  for (let guard = 0; out.length < n && guard < 3660; guard++) {
    const s = d.toISOString().slice(0, 10);
    if (days.includes(d.getUTCDay()) && !rest.has(s))
      for (let i = 0; i < perDay && out.length < n; i++) out.push(s);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

// start~end 사이 공부하는 날 수
export function countDays(start, end, days, rest = new Set()) {
  let n = 0;
  for (let s = start, g = 0; s <= end && g < 3660; s = addDay(s, 1), g++)
    if (days.includes(new Date(s + 'T00:00:00Z').getUTCDay()) && !rest.has(s)) n++;
  return n;
}

// 목차 → [{ name, p(시작 쪽 또는 null) }]
// "1강 | 덧셈 | 25" 형식, 또는 카메라·구글 렌즈로 복사한 줄("1강 덧셈 ······ 25", "Day 3 곱셈 p.40", 쪽만 다음 줄)
const LABEL = /^(\d+\s*(강|단원|일차|일|주|차시|과|장|회|차)|\d+[.)]?\s|(day|unit|lesson|chapter|part|week)\s*\d|제\s*\d)|평가|연습\s*문제|마무리|복습|서술형|심화|특강|부록/i; // 뒤쪽: 쪽 없는 단원평가·연습문제 줄도 남김
const SKIP = /^(머리말|머릿말|차례|목차|contents|이 책의|정답|찾아보기|해설)/i;
// Claude 앱이 준 목록 맨 위 "총 쪽수: 220" → 220 (없으면 null)
export const tocTotal = text => +(text.match(/^\s*총\s*쪽\s*수\s*[:：]?\s*(\d+)/m)?.[1] || 0) || null;
export function parseToc(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    if (/^\s*(```|총\s*쪽\s*수)/.test(raw)) continue; // 코드 블록 표시, 총 쪽수 줄 (tocTotal 이 읽음)
    if (raw.includes('|')) { // 예전 형식 그대로
      const c = raw.split('|').map(s => s.trim()).filter(Boolean);
      if (c.length) out.push(c.length >= 2 && /^\d+$/.test(c.at(-1)) ? { name: c.slice(0, -1).join(' '), p: +c.at(-1) } : { name: c.join(' '), p: null });
      continue;
    }
    const l = raw.replace(/(\s*[.·…‥・_~\-]\s*){2,}|[…‥]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!l || SKIP.test(l)) continue;
    if (/^(p\.?\s*)?\d{1,4}(쪽|p)?$/i.test(l)) { // 쪽 숫자만 있는 줄 → 바로 앞 줄의 쪽
      const prev = out.at(-1);
      if (prev && prev.p === null) prev.p = +l.match(/\d+/)[0];
      continue;
    }
    const m = l.match(/^(.*?)\s*(?:p\.?\s*)?(\d{1,4})\s*(?:쪽|p)?$/i);
    const name = m?.[1].trim(), withPage = m && /\s|p|쪽/i.test(l.slice(m[1].length)) && name && !/^(day|unit|lesson|chapter|part|week|제)?$/i.test(name) && !/^\d+$/.test(name);
    if (withPage) out.push({ name, p: +m[2] });
    else if (LABEL.test(l)) out.push({ name: l, p: null });
  }
  return out;
}

const pages = x => x.b - x.a + 1;
const sum = c => c.reduce((s, x) => s + pages(x), 0);
function chunkTitle(c, known) {
  if (!known) return c[0].name;
  const pg = `p.${c[0].a}~${c.at(-1).b}`;
  if (c.length === 1 && c[0].part) return `${c[0].name} (${c[0].part[0]}/${c[0].part[1]}, ${pg})`;
  return `${c.map(x => x.name).join(' · ')} (${pg})`;
}

// o: { units:[{name,p}], totalPages?, from?: {unit: 0부터 번호} | {page: 이 쪽부터}, start, days, rest?, perDay?, endDate?,
//      done?: [{unit_no, page_from, page_to}] 이미 한 것 (쪽 범위에 다 들어가는 조각, 쪽이 없으면 같은 회차 번호는 뺌) }
// 반환: { items:[{unit_no, title, page_from, page_to, due}], first, last, daily, warn, note }
export function planSchedule(o) {
  const U = o.units || [], rest = o.rest || new Set(), per = Math.max(1, o.perDay || 1);
  const known = o.totalPages > 0 && U.length > 0 && U.every(u => u.p > 0);
  let pieces = U.map((u, i) => ({ i, name: u.name, a: u.p, b: Math.max(u.p, (U[i + 1]?.p ?? o.totalPages + 1) - 1) }));
  if (o.from?.page && !known) return { items: [], warn: '쪽으로 정하려면 목차 셋째 칸(시작 쪽)과 총 쪽수가 있어야 해요' };
  if (known && o.from?.page) pieces = pieces.filter(x => x.b >= o.from.page).map(x => x.a < o.from.page ? { ...x, a: o.from.page } : x);
  else pieces = pieces.slice(Math.max(0, o.from?.unit || 0));
  if (o.done?.length) { // 미뤄 둔 사이 먼저 한 회차는 또 만들지 않음
    const got = p => o.done.some(d => d.page_from > 0 && d.page_from <= p && p <= (d.page_to || d.page_from));
    const cover = x => { for (let p = x.a; p <= x.b; p++) if (!got(p)) return false; return true; };
    pieces = pieces.filter(x => !(known && x.a > 0 && cover(x)) && !o.done.some(d => !(known && d.page_from > 0) && d.unit_no === x.i + 1));
  }
  if (!pieces.length) return { items: [], warn: '남은 회차가 없어요' };
  if (!o.days?.length) return { items: [], warn: '공부하는 요일을 골라 주세요' };
  const D = o.endDate ? countDays(o.start, o.endDate, o.days, rest) : 0;
  if (o.endDate && !D) return { items: [], warn: '끝낼 날까지 공부하는 날이 없어요' };

  let chunks, dates, daily, warn = '';
  if (known) {
    const avg = (o.totalPages - U[0].p + 1) / U.length, total = pieces.reduce((s, x) => s + pages(x), 0);
    const target = Math.max(1, D ? total / D : per * avg);
    const split = [];
    for (const x of pieces) {
      if (pages(x) <= target * 1.5) { split.push(x); continue; }
      const size = Math.ceil(pages(x) / Math.round(pages(x) / target)), n = Math.ceil(pages(x) / size);
      for (let k = 0; k < n; k++) split.push({ ...x, a: x.a + k * size, b: Math.min(x.b, x.a + (k + 1) * size - 1), part: [k + 1, n] });
    }
    chunks = [];
    for (const x of split) { // 목표의 절반보다 짧으면 다음 회차와 같은 날에
      const c = chunks.at(-1);
      if (c && !x.part && !c.at(-1).part && sum(c) < target * 0.5 && sum(c) + pages(x) <= target * 1.5) c.push(x);
      else chunks.push([x]);
    }
    const c2 = chunks.at(-1), c1 = chunks.at(-2); // 마지막 날이 너무 짧으면 앞날에 붙임
    if (c1 && sum(c2) < target * 0.5 && !c2[0].part && !c1.at(-1).part && sum(c1) + sum(c2) <= target * 1.5) chunks.splice(-2, 2, [...c1, ...c2]);
    dates = planDates(o.start, o.days, chunks.length, 1, rest);
    daily = `하루 약 ${Math.round(target)}쪽`;
    if (target > 2 * per * avg) warn = `하루 ${Math.round(target)}쪽이 돼요. 끝낼 날을 늦출까요?`;
  } else {
    const perDate = D ? Math.ceil(pieces.length / D) : per;
    chunks = pieces.map(x => [x]);
    dates = planDates(o.start, o.days, chunks.length, perDate, rest);
    daily = `하루 ${perDate}회차`;
    if (perDate > 2 * per) warn = `하루 ${perDate}회차가 돼요. 끝낼 날을 늦출까요?`;
  }
  if (dates.length < chunks.length) return { items: [], warn: '날짜를 만들 수 없어요. 요일·시작일을 확인해 주세요' };
  const items = chunks.map((c, k) => ({ unit_no: c[0].i + 1, title: chunkTitle(c, known),
    page_from: known ? c[0].a : null, page_to: known ? c.at(-1).b : null, due: dates[k] }));
  const first = dates[0], last = dates.at(-1);
  let note = '';
  if (o.endDate && last > o.endDate) warn = warn || `끝낼 날(${md(o.endDate)})보다 늦은 ${md(last)}에 끝나요`;
  else if (o.endDate && addDay(last, 7) < o.endDate) note = `${md(last)}에 끝나요 (끝낼 날보다 일찍)`;
  return { items, first, last, daily, warn, note };
}

// 같은 교재인지 (교재 등록 겹침 알림): 띄어쓰기·대소문자·기호 빼고 같거나 한쪽이 다른 쪽을 포함. 숫자가 다르면(6-1·6-2) 다른 교재
export function sameBook(a, b) {
  const key = s => String(s || '').toLowerCase().replace(/[^0-9a-z가-힣]/g, ''), num = s => (String(s || '').match(/\d+/g) || []).join('-');
  const x = key(a), y = key(b);
  return !!x && !!y && num(a) === num(b) && (x.includes(y) || y.includes(x));
}

// 자체 검사: node 로 import('./plan.js').then(m => m.selfTest()) → 'ok'
export function selfTest() {
  const ok = (c, m) => { if (!c) throw new Error('plan.js 검사 실패: ' + m); };
  const days = [1, 2, 3, 4, 5], start = '2026-12-21'; // 월요일
  ok(planDates(start, days, 6).at(-1) === '2026-12-28', '주말 건너뛰기');
  ok(countDays(start, '2026-12-27', days) === 5, '공부 날 세기');
  const toc = parseToc('1강 | 덧셈 | 1\n2강 | 뺄셈 | 3\n3강 | 곱셈 | 5\n4강 | 나눗셈 | 21');
  ok(toc[1].p === 3 && toc[3].name === '4강 나눗셈', '목차 쪽수');
  ok(parseToc('1강 | 덧셈')[0].p === null, '쪽수 없는 목차');
  // 렌즈로 복사한 지저분한 목차: 책 제목·머리말 빼기, 점선, 쪽만 다음 줄, 이름 앞 "3주 2일차"·"Day 3" 남기기
  const lens = parseToc('개념원리 수학 6-1\n머리말 ..... 3\n\n1. 분수의 나눗셈 ··········· 8\n2 소수의 나눗셈 … 24\n3주 2일차 비와 비율\n40\nDay 3 원의 넓이 p.52\nDay 4\n5단원 직육면체 64쪽');
  ok(lens.length === 6, '렌즈 줄 수 ' + JSON.stringify(lens));
  ok(lens[0].name === '1. 분수의 나눗셈' && lens[0].p === 8 && lens[1].p === 24, '렌즈 점선');
  ok(lens[2].name === '3주 2일차 비와 비율' && lens[2].p === 40, '렌즈 쪽 다음 줄');
  ok(lens[3].name === 'Day 3 원의 넓이' && lens[3].p === 52 && lens[4].name === 'Day 4' && lens[4].p === null, '렌즈 Day');
  ok(lens[5].name === '5단원 직육면체' && lens[5].p === 64, '렌즈 쪽 글자');
  // Claude 앱이 정리한 글: 총 쪽수 줄, 빈 쪽 칸, 코드 블록 표시
  const cl = '```\n총 쪽수: 220\n\n1강 | 분수의 덧셈 | 12\n4강 | 소수의 뺄셈 |\n2단원 | 곱셈 - 올림이 있는 곱셈 | 30\n```\n';
  const ct = parseToc(cl);
  ok(tocTotal(cl) === 220 && tocTotal('1강 | 덧셈 | 3') === null, '총 쪽수 줄');
  ok(ct.length === 3 && ct[0].p === 12, 'Claude 목록 ' + JSON.stringify(ct));
  ok(ct[1].name === '4강 소수의 뺄셈' && ct[1].p === null, '빈 쪽 칸');
  ok(ct[2].name === '2단원 곱셈 - 올림이 있는 곱셈' && ct[2].p === 30, '단원 - 차시');
  // 번호 칸이 빈 줄(단원평가 등): 쪽을 읽음
  const ev = parseToc(' | 1단원 평가 | 30\n단원 평가 | 30\n단원평가 | 1단원 분수 | 30\n1강 | 덧셈');
  ok(ev[0].name === '1단원 평가' && ev[0].p === 30 && ev[1].name === '단원 평가' && ev[1].p === 30, '번호 빈 칸 ' + JSON.stringify(ev));
  ok(ev[2].name === '단원평가 1단원 분수' && ev[2].p === 30 && ev[3].p === null, '평가 줄');
  const lv = parseToc('1. 분수 8\n단원 평가\n연습문제 20\n부록 놀이 수학 90');
  ok(lv.length === 4 && lv[1].name === '단원 평가' && lv[1].p === null && lv[2].p === 20 && lv[3].p === 90, '렌즈 평가 ' + JSON.stringify(lv));
  // 하루 4쪽: 1·2강(2쪽씩) 묶고, 3강(16쪽) 나누기
  const r = planSchedule({ units: toc, totalPages: 24, start, days, perDay: 1, endDate: '2026-12-25' });
  ok(r.items[0].title === '1강 덧셈 · 2강 뺄셈 (p.1~4)', '묶기 ' + r.items[0].title);
  ok(r.items.some(x => x.title.startsWith('3강 곱셈 (1/')), '나누기');
  ok(r.items.at(-1).page_to === 24, '끝 쪽');
  // 13쪽부터 (3강 중간)
  const r2 = planSchedule({ units: toc, totalPages: 24, from: { page: 13 }, start, days, perDay: 1 });
  ok(r2.items[0].page_from === 13 && r2.items[0].unit_no === 3, '쪽 위치');
  // 쪽수 모름: 회차로만, 끝낼 날 맞추기 (10회차 ÷ 5일 = 하루 2)
  const u = Array.from({ length: 10 }, (_, i) => ({ name: `${i + 1}일차`, p: null }));
  const r3 = planSchedule({ units: u, from: { unit: 0 }, start, days, perDay: 1, endDate: '2026-12-25' });
  ok(r3.daily === '하루 2회차' && r3.last === '2026-12-25' && !r3.warn, '회차 나누기');
  ok(planSchedule({ units: u, start, days, endDate: '2026-12-23' }).warn.startsWith('하루 4회차'), '많으면 경고');
  ok(planSchedule({ units: u, from: { unit: 4 }, start, days }).items[0].unit_no === 5, '회차 위치');
  // 이미 한 것 빼기: 5강을 미루고 6강을 했으면 5강부터 다시 짜도 6강은 안 생김
  const skip = planSchedule({ units: u, from: { unit: 4 }, start, days, done: [{ unit_no: 6 }] }).items.map(x => x.unit_no);
  ok(skip.join() === '5,7,8,9,10', '한 회차 빼기 ' + skip);
  ok(planSchedule({ units: u, from: { unit: 0 }, start, days }).items.length === 10, '빼기 끄면 모두');
  const pg = planSchedule({ units: toc, totalPages: 24, start, days, perDay: 1, endDate: '2026-12-25', done: [{ unit_no: 1, page_from: 1, page_to: 4 }] }).items;
  ok(pg[0].page_from === 5 && pg.at(-1).page_to === 24, '한 쪽 빼기 ' + JSON.stringify(pg[0]));
  const half = planSchedule({ units: toc, totalPages: 24, start, days, done: [{ unit_no: 3, page_from: 5, page_to: 10 }] }).items;
  ok(half.some(x => x.unit_no === 3), '조각 일부만 했으면 남김');
  ok(planSchedule({ units: u, start, days, done: u.map((_, i) => ({ unit_no: i + 1 })) }).warn === '남은 회차가 없어요', '다 했음');
  ok(sameBook('개념원리 6-1', '개념원리6-1') && sameBook('쎈 수학 6-1', '쎈수학6-1') && sameBook('Wonder Skills', 'wonder skills!'), '같은 교재');
  ok(!sameBook('개념원리 6-1', '개념원리 6-2') && sameBook('개념원리 수학 6-1', '수학 6-1') && !sameBook('', '수학'), '다른 교재');
  return 'ok';
}
