// 우리집공부 💾 구글 드라이브 자동 백업 (구글 Apps Script, 무료)
// - 매일 새벽 3시대: 백업용 계정으로 로그인 → backup_export() → 드라이브 "우리집공부 백업" 폴더에 저장
// - 파일 모양은 부모 [백업] 화면의 [파일로 저장]과 같음 → 앱의 [가져오기]로 되돌릴 수 있음
// - 드라이브 권한은 drive.file 만: 이 스크립트가 만든 파일만 보고 지울 수 있음 (DriveApp 안 씀)
// - 이메일·비밀번호는 스크립트 속성 BACKUP_EMAIL·BACKUP_PASSWORD 에만. 코드·기록·오류 글에 안 찍음
// 설치는 README.md

const SB_URL = 'https://caabergumpihhzkpeiww.supabase.co';
const SB_KEY = 'sb_publishable_JBZPqQSx2oKCafeuG1U79g_SNPlavdv'; // 앱의 공개 키 (js/db.js 와 같음)
const FOLDER_NAME = '우리집공부 백업';
const TABLES = ['families', 'profiles', 'subjects', 'workbooks', 'study_tasks', 'point_ledger', 'rest_days',
  'chores', 'chore_logs', 'money_ledger', 'kid_progress', 'rewards', 'reward_logs'];
const NAME_RE = /^우리집공부_백업_(\d{4}-\d{2}-\d{2})\.json$/;

// 처음 한 번 누르기: 매일 새벽 3시대 자동 실행 하나만 만들고, 바로 한 번 백업
function setup() {
  for (const t of ScriptApp.getProjectTriggers()) {
    if (t.getHandlerFunction() === 'backup') ScriptApp.deleteTrigger(t);
  }
  ScriptApp.newTrigger('backup').timeBased().everyDays(1).atHour(3).inTimezone('Asia/Seoul').create();
  backup();
}

// 어디서든 실패하면 오류를 그대로 냄(구글이 실패 메일을 보냄). 실패한 날은 옛 파일을 하나도 지우지 않음
function backup() {
  const token = login_();
  try {
    const data = rpc_(token, 'backup_export', {});
    check_(data);
    const text = JSON.stringify(data);
    const blob = Utilities.newBlob(text, 'application/json');
    const bytes = blob.getBytes().length;
    const day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
    const folder = folder_();
    const file = Drive.Files.create({ name: '우리집공부_백업_' + day + '.json', parents: [folder], mimeType: 'application/json' },
      blob, { fields: 'id' });
    const saved = Number(Drive.Files.get(file.id, { fields: 'size' }).size);
    if (saved !== bytes) {
      Drive.Files.update({ trashed: true }, file.id); // 잘못 저장된 새 파일만 휴지통으로
      throw new Error('저장된 파일 크기가 달라요 (' + saved + ' / ' + bytes + ')');
    }
    rpc_(token, 'backup_done', { p_task_rows: data.tables.study_tasks.length, p_bytes: bytes });
    cleanup_(folder, file.id); // 여기까지 다 됐을 때만
    console.log('저장했어요: ' + day + ', 할 일 ' + data.tables.study_tasks.length + '개, ' + bytes + '바이트');
  } finally {
    logout_(token);
  }
}

// 받은 것이 맞는지: 앱 이름, 가족 번호, profiles 1줄 이상, 표 목록이 다 있음
function check_(d) {
  if (!d || d.app !== '우리집공부' || d.version !== 1) throw new Error('백업 모양이 아니에요');
  if (!/^[0-9a-f-]{36}$/.test(String(d.family_id))) throw new Error('가족 번호가 없어요');
  if (!d.tables) throw new Error('표가 없어요');
  for (const t of TABLES) {
    if (!Array.isArray(d.tables[t])) throw new Error('표가 빠졌어요: ' + t);
  }
  if (d.tables.profiles.length < 1) throw new Error('가족 사람이 0명이에요');
  if (!d.tables.families.some(f => f.id === d.family_id)) throw new Error('가족 정보가 안 맞아요');
}

function login_() {
  const p = PropertiesService.getScriptProperties();
  const email = p.getProperty('BACKUP_EMAIL');
  const password = p.getProperty('BACKUP_PASSWORD');
  if (!email || !password) throw new Error('스크립트 속성에 BACKUP_EMAIL·BACKUP_PASSWORD 를 넣어 주세요');
  const res = UrlFetchApp.fetch(SB_URL + '/auth/v1/token?grant_type=password', {
    method: 'post', contentType: 'application/json', headers: { apikey: SB_KEY },
    payload: JSON.stringify({ email: email, password: password }), muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) throw new Error('백업용 계정 로그인 실패 (' + res.getResponseCode() + ')');
  return JSON.parse(res.getContentText()).access_token;
}

function logout_(token) {
  try {
    UrlFetchApp.fetch(SB_URL + '/auth/v1/logout', {
      method: 'post', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token }, muteHttpExceptions: true,
    });
  } catch (e) { /* 로그아웃 실패는 백업과 상관없음 */ }
}

function rpc_(token, name, args) {
  const res = UrlFetchApp.fetch(SB_URL + '/rest/v1/rpc/' + name, {
    method: 'post', contentType: 'application/json',
    headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token },
    payload: JSON.stringify(args), muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  const body = res.getContentText();
  if (code < 200 || code >= 300) {
    let msg = '';
    try { msg = JSON.parse(body).message || ''; } catch (e) { /* 글이 JSON 이 아님 */ }
    throw new Error(name + ' 실패 (' + code + ') ' + String(msg).slice(0, 200));
  }
  return body ? JSON.parse(body) : null;
}

// 폴더 번호는 스크립트 속성 FOLDER_ID 에. 없거나 휴지통에 있으면 새로 만듦
function folder_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('FOLDER_ID');
  if (id) {
    try {
      const f = Drive.Files.get(id, { fields: 'id,trashed' });
      if (!f.trashed) return f.id;
    } catch (e) { /* 지워진 폴더 → 새로 만듦 */ }
  }
  const f = Drive.Files.create({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' });
  p.setProperty('FOLDER_ID', f.id);
  return f.id;
}

// 오래된 백업을 휴지통으로 (완전히 지우지 않음). 이름이 백업 파일 모양인 것만, 방금 만든 파일은 꼭 남김
function cleanup_(folder, newId) {
  const files = [];
  let page;
  do {
    const r = Drive.Files.list({
      q: "'" + folder + "' in parents and trashed = false", pageSize: 1000, pageToken: page,
      fields: 'nextPageToken, files(id, name, createdTime)',
    });
    files.push(...(r.files || []));
    page = r.nextPageToken;
  } while (page);
  const ok = files.filter(f => NAME_RE.test(f.name));
  if (!ok.some(f => f.id === newId)) throw new Error('방금 저장한 파일이 목록에 없어요'); // 목록이 이상하면 아무것도 안 지움
  const keep = keepDates(ok.map(f => NAME_RE.exec(f.name)[1]));
  // 같은 날짜가 둘이면 방금 만든 것 → 나중에 만든 것 하나만 남김
  ok.sort((a, b) => (b.id === newId) - (a.id === newId) || String(b.createdTime).localeCompare(String(a.createdTime)));
  const seen = new Set();
  for (const f of ok) {
    const d = NAME_RE.exec(f.name)[1];
    if (f.id === newId || (keep.has(d) && !seen.has(d))) { seen.add(d); continue; }
    Drive.Files.update({ trashed: true }, f.id);
  }
}

// 남길 날짜 고르기 (날짜 'YYYY-MM-DD' 목록만 받음, 검사: node backup/test-keep.mjs)
// 가장 새 날짜 기준: 최근 7일은 매일, 이번 주 포함 4주는 주마다 가장 새 것, 12개월은 달마다 가장 새 것
// 주·달은 달력으로 고정(주는 월요일 시작): 매일 지우며 돌려도 지난 주의 마지막 파일이 계속 남음
function keepDates(dates) {
  const keep = new Set();
  if (!dates.length) return keep;
  const all = [...new Set(dates)].sort().reverse(); // 새 것부터
  const ref = all[0];
  const dayN = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5;
  const weekN = s => Math.floor((dayN(s) + 3) / 7); // 1970-01-01 은 목요일 → +3 이면 월요일에 바뀜
  const monN = s => +s.slice(0, 4) * 12 + +s.slice(5, 7);
  const week = new Set();
  const mon = new Set();
  for (const d of all) {
    const ago = dayN(ref) - dayN(d);
    const w = weekN(ref) - weekN(d);
    const m = monN(ref) - monN(d);
    if (ago < 7) keep.add(d);
    if (w < 4 && !week.has(w)) { week.add(w); keep.add(d); }
    if (m < 12 && !mon.has(m)) { mon.add(m); keep.add(d); }
  }
  return keep;
}
