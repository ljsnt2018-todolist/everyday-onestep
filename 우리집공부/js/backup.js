// 부모: 데이터 내보내기(JSON 파일 저장) / 가져오기(되돌리기)
import { sb, me, $app, check, toast, today, route, go } from './db.js';

const ALL = ['families', 'profiles', 'subjects', 'workbooks', 'study_tasks', 'point_ledger', 'rest_days',
  'chores', 'chore_logs', 'money_ledger', 'kid_progress', 'rewards', 'reward_logs'];
const OPTIONAL = ['chores', 'chore_logs', 'money_ledger', 'kid_progress', 'rewards', 'reward_logs']; // update_money.sql·update_progress.sql·update_reward.sql 을 안 했으면 없는 표 → 건너뜀
// 부모가 되돌릴 수 있는 표 (순서 중요: 과목 → 교재 → 할 일). 사람·별·용돈 기록은 보안상 되돌리지 않음(파일에는 남음)
const RESTORE = ['subjects', 'workbooks', 'study_tasks', 'rest_days', 'chores', 'rewards'];

// 한 번에 1000줄까지만 오므로 나눠서 모두 받기
async function fetchAll(t) {
  const rows = [];
  for (let i = 0; ; i += 1000) {
    const res = await sb.from(t).select('*').order(t === 'rest_days' ? 'day' : 'id').range(i, i + 999);
    if (res.error && OPTIONAL.includes(t)) return rows;
    const r = check(res);
    rows.push(...r);
    if (r.length < 1000) return rows;
  }
}

route('backup', () => {
  $app().innerHTML = `
    <header class="top"><button class="link" id="back">← 부모 홈</button></header>
    <h1>💾 백업</h1>
    <div class="card">
      <b>내보내기</b>
      <p class="muted small">우리 집 기록 전체를 파일 하나로 저장해요. 휴대폰 '다운로드' 폴더에 생겨요.</p>
      <button class="btn big" id="exp">파일로 저장</button>
    </div>
    <div class="card">
      <b>가져오기 (되돌리기)</b>
      <p class="muted small">저장해 둔 파일로 과목·교재·일정·쉬는 날·집안일 목록·별로 바꿀 상을 되돌려요.
        파일에 있는 것은 파일 내용으로 덮어쓰고, 그 뒤에 새로 만든 것은 그대로 남아요.
        별·용돈·별로 바꾸기 기록과 가족 정보는 파일에는 저장되지만 되돌리지는 않아요.</p>
      <input type="file" id="file" accept=".json,application/json">
      <button class="btn big" id="imp">가져오기</button>
      <p id="msg" class="small muted"></p>
    </div>`;

  document.getElementById('back').onclick = () => go('parent');

  document.getElementById('exp').onclick = async e => {
    e.target.disabled = true;
    const tables = {};
    for (const t of ALL) tables[t] = await fetchAll(t);
    const data = { app: '우리집공부', version: 1, exported_at: new Date().toISOString(), family_id: me.profile.family_id, tables };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `우리집공부_백업_${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    e.target.disabled = false;
    toast(`저장했어요 (할 일 ${tables.study_tasks.length}개)`);
  };

  document.getElementById('imp').onclick = async e => {
    const f = document.getElementById('file').files[0];
    if (!f) return toast('파일을 먼저 골라 주세요');
    let data;
    try { data = JSON.parse(await f.text()); } catch { return toast('백업 파일이 아니에요'); }
    if (data?.app !== '우리집공부' || !data.tables) return toast('백업 파일이 아니에요');
    if (data.family_id !== me.profile.family_id) return toast('우리 가족 백업 파일이 아니에요');
    if (!confirm(`${String(data.exported_at).slice(0, 10)} 에 저장한 파일로 되돌릴까요?`)) return;

    e.target.disabled = true;
    const msg = document.getElementById('msg');
    for (const t of RESTORE) {
      const rows = (data.tables[t] || []).filter(r => r.family_id === me.profile.family_id);
      for (let i = 0; i < rows.length; i += 500) {
        msg.textContent = `${t} ${i}/${rows.length}…`;
        await sb.from(t).upsert(rows.slice(i, i + 500)).then(check)
          .catch(err => { e.target.disabled = false; throw err; });
      }
    }
    msg.textContent = '';
    e.target.disabled = false;
    toast('되돌렸어요');
  };
});
