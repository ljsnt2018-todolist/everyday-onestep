// 검사: node backup/test-keep.mjs  (구글 없이 가짜 드라이브·가짜 Supabase 로 Code.gs 를 돌려 봄)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const code = readFileSync(new URL('./Code.gs', import.meta.url), 'utf8');
const iso = n => new Date(Date.UTC(2026, 11, 31) - n * 864e5).toISOString().slice(0, 10); // n일 전

function load(env = {}) {
  const ctx = vm.createContext({ console: { log() {} }, ...env });
  vm.runInContext(code + '\n;globalThis.keepDates = keepDates; globalThis.backup = backup;', ctx);
  return ctx;
}

// ── 1. 남길 날짜 고르기 ──
const { keepDates } = load();
const days400 = Array.from({ length: 400 }, (_, i) => iso(i));
const k = [...keepDates(days400)].sort();
const want = [
  ...Array.from({ length: 7 }, (_, i) => iso(i)),         // 최근 7일 12-25 ~ 12-31
  '2026-12-20', '2026-12-13',                             // 달력 주(월요일 시작): 12-21~27 주는 위 12-27, 그 앞 두 주의 일요일
  '2026-11-30', '2026-10-31', '2026-09-30', '2026-08-31', '2026-07-31', '2026-06-30',
  '2026-05-31', '2026-04-30', '2026-03-31', '2026-02-28', '2026-01-31', // 12개월 (12월은 위에 있음)
].sort();
assert.deepEqual(k, want, '400일치');
// 며칠씩 빠진 날이 있어도: 가장 새 것은 꼭 남고, 남기는 것은 있는 날짜만, 많아야 7+4+12
for (let s = 1; s <= 200; s++) {
  let r = s;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const ds = days400.filter(() => rnd() > 0.4).slice(0, 300);
  const kk = keepDates(ds);
  assert.ok(kk.has(ds[0]), '가장 새 것');
  for (const d of kk) assert.ok(ds.includes(d));
  assert.ok(kk.size <= 23);
  // 지난 7일 안에 있는 날짜는 모두 남음
  for (const d of ds) if (d >= iso(6)) assert.ok(kk.has(d));
}
// 매일 하나 넣고 keepDates 로 지우며 돌리기 (진짜로 쓰는 모양): 400일, 그리고 며칠씩 빠진 날
const dayN = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
const weekN = s => Math.floor((dayN(s) + 3) / 7);
const monN = s => +s.slice(0, 4) * 12 + +s.slice(5, 7);
for (const skip of [0, 0.3, 0.6]) {
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  let have = [];
  const made = [];
  for (let i = 399; i >= 0; i--) {
    if (i > 0 && rnd() < skip) continue; // 이날은 백업 실패
    const d = iso(i);
    made.push(d);
    have = [...keepDates([...have, d])];
    const has = new Set(have);
    // 최근 7일 + 지난 3주의 마지막 파일 + 지난 11달의 마지막 파일이 남아 있어야 함
    const last = (key, k) => made.filter(x => key(x) === k).at(-1);
    for (const x of made) if (dayN(d) - dayN(x) < 7) assert.ok(has.has(x), `${skip} ${d}: 7일 ${x}`);
    for (let w = 1; w < 4; w++) { const x = last(weekN, weekN(d) - w); if (x) assert.ok(has.has(x), `${skip} ${d}: ${w}주 전 ${x}`); }
    for (let m = 1; m < 12; m++) { const x = last(monN, monN(d) - m); if (x) assert.ok(has.has(x), `${skip} ${d}: ${m}달 전 ${x}`); }
    assert.ok(has.size <= 7 + 4 + 12);
  }
  if (!skip) assert.deepEqual(have.sort(), want, '하루씩 400일 = 한꺼번에 400일');
}
assert.equal(keepDates([]).size, 0);
assert.deepEqual([...keepDates(['2026-12-31', '2026-12-31'])], ['2026-12-31']);

// ── 2. backup(): 가짜 Supabase + 가짜 드라이브 ──
const FAM = '11111111-2222-3333-4444-555555555555';
const goodData = () => ({
  app: '우리집공부', version: 1, exported_at: '2026-12-30T18:00:00+00:00', family_id: FAM,
  tables: Object.fromEntries(['families', 'profiles', 'subjects', 'workbooks', 'study_tasks', 'point_ledger', 'rest_days',
    'chores', 'chore_logs', 'money_ledger', 'kid_progress', 'rewards', 'reward_logs'].map(t => [t, []])),
});

function world(opts = {}) {
  const props = { BACKUP_EMAIL: 'x@x', BACKUP_PASSWORD: 'secret-pw', FOLDER_ID: 'fold', ...opts.props };
  const files = new Map(); // id → {name, size, trashed, createdTime, parent}
  // 옛 백업 40일치 + 백업 모양이 아닌 파일
  for (let i = 1; i <= 40; i++) files.set('old' + i, { name: `우리집공부_백업_${iso(i)}.json`, size: 10, trashed: false, createdTime: iso(i), parent: 'fold' });
  files.set('memo', { name: '메모.txt', size: 3, trashed: false, createdTime: iso(50), parent: 'fold' });
  files.set('fold', { name: '우리집공부 백업', trashed: false });
  if (opts.sameDay) files.set('today0', { name: `우리집공부_백업_${iso(0)}.json`, size: 10, trashed: false, createdTime: iso(0) + 'T00', parent: 'fold' });
  const calls = [];
  let n = 0;
  const data = opts.data || goodData();
  data.tables.families = [{ id: FAM }];
  data.tables.profiles = opts.noProfiles ? [] : [{ id: 'p1', family_id: FAM }];
  data.tables.study_tasks = Array.from({ length: 1500 }, (_, i) => ({ id: 't' + i }));
  const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => body });
  const env = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: key => props[key] ?? null, setProperty: (key, v) => { props[key] = v; } }) },
    Utilities: {
      newBlob: text => ({ getBytes: () => Buffer.from(text) }),
      formatDate: () => iso(0),
    },
    UrlFetchApp: {
      fetch(url, o) {
        calls.push(url.replace(/^.*\/v1\//, ''));
        if (o.payload && o.payload.includes('secret-pw') && !url.includes('/auth/v1/token')) throw new Error('비밀번호가 다른 곳으로 감');
        if (url.includes('/auth/v1/token')) return opts.badLogin ? res(400, '{"error":"invalid_grant"}') : res(200, '{"access_token":"tok"}');
        if (url.includes('/auth/v1/logout')) return res(204, '');
        if (url.endsWith('backup_export')) return opts.exportFail ? res(500, '{"message":"서버 오류"}') : res(200, JSON.stringify(data));
        if (url.endsWith('backup_done')) return res(204, '');
        throw new Error('모르는 주소 ' + url);
      },
    },
    Drive: {
      Files: {
        create(meta, blob) {
          if (opts.saveFail && blob) throw new Error('드라이브 저장 실패');
          const id = 'new' + ++n;
          files.set(id, { name: meta.name, size: blob ? blob.getBytes().length + (opts.sizeBad ? 1 : 0) : 0, trashed: false, createdTime: iso(0) + 'T03', parent: meta.parents?.[0] });
          return { id };
        },
        get(id) { const f = files.get(id); if (!f) throw new Error('없음'); return { id, trashed: f.trashed, size: String(f.size) }; },
        list(o) { const fid = /'([^']+)'/.exec(o.q)[1]; return { files: [...files].filter(([, f]) => f.parent === fid && !f.trashed).map(([id, f]) => ({ id, ...f })) }; },
        update(meta, id) { if (meta.trashed) files.get(id).trashed = true; },
      },
    },
  };
  return { env, files, calls, props };
}

// 잘 될 때
{
  const w = world();
  load(w.env).backup();
  assert.ok(w.calls.includes('rpc/backup_done'));
  const live = [...w.files].filter(([, f]) => !f.trashed && f.parent === 'fold').map(([, f]) => f.name);
  assert.ok(live.includes(`우리집공부_백업_${iso(0)}.json`));
  assert.ok(live.includes('메모.txt'), '백업 모양이 아닌 파일은 안 건드림');
  const kept = live.filter(x => x.startsWith('우리집공부_백업_')).map(x => x.slice(9, 19)).sort();
  assert.deepEqual(kept, [...keepDates([iso(0), ...Array.from({ length: 40 }, (_, i) => iso(i + 1))])].sort());
  const saved = [...w.files.values()].find(f => f.name === `우리집공부_백업_${iso(0)}.json`);
  assert.ok(saved.size > 1500 * 10, '1000줄 넘는 표도 다 들어감');
  assert.equal(w.calls.at(-1), 'logout');
}
// 같은 날 다시: 새 파일을 먼저 만들고 앞 파일은 휴지통
{
  const w = world({ sameDay: true });
  load(w.env).backup();
  assert.equal(w.files.get('today0').trashed, true);
  assert.equal(w.files.get('new1').trashed, false);
}
// 실패할 때: 옛 파일 그대로, backup_done 안 부름, 오류를 그대로 냄
for (const [why, o] of [['로그인', { badLogin: true }], ['내려받기', { exportFail: true }], ['저장', { saveFail: true }],
  ['크기', { sizeBad: true }], ['사람 0명', { noProfiles: true }], ['표 빠짐', { data: (d => (delete d.tables.rewards, d))(goodData()) }],
  ['앱 이름', { data: { ...goodData(), app: '남의앱' } }], ['비밀번호 없음', { props: { BACKUP_PASSWORD: null } }]]) {
  const w = world(o);
  assert.throws(() => load(w.env).backup(), err => !String(err.message).includes('secret-pw'), why);
  assert.ok(!w.calls.includes('rpc/backup_done'), why + ': backup_done 안 부름');
  for (let i = 1; i <= 40; i++) assert.equal(w.files.get('old' + i).trashed, false, why + ': 옛 파일 그대로');
  if (o.sizeBad) assert.equal(w.files.get('new1').trashed, true, '잘못 저장된 새 파일만 휴지통');
}
// 폴더가 지워졌으면 새로 만들고 번호를 적어 둠
{
  const w = world({ props: { FOLDER_ID: 'gone' } });
  load(w.env).backup();
  assert.equal(w.props.FOLDER_ID, 'new1');
}
console.log('test-keep: 모두 통과');
