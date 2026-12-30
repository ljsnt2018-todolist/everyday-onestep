-- =====================================================================
-- update_backup.sql - 💾 구글 드라이브 자동 백업용 (여러 번 실행해도 괜찮음, 2026-12-30)
-- 하는 일
--   · private.backup_users: 백업용 계정 ↔ 가족 (앱에서는 읽지도 쓰지도 못함)
--   · backup_status: 마지막 자동 백업 시각 (우리 가족 부모만 읽기, 쓰기는 backup_done 으로만)
--   · backup_export(): 백업용 계정만. 부모 [백업] 화면의 [파일로 저장]과 같은 모양의 JSON
--   · backup_done(): 백업용 계정만. 저장이 끝났다고 적기
-- 백업용 계정은 profiles 에 넣지 않음 → my_family() 가 비어 있어 표·다른 함수는 0줄 또는 오류
-- 있는 표의 줄은 고치거나 지우지 않음
-- 새 표를 만들면 js/backup.js 의 ALL 과 아래 backup_export() 의 목록에 같이 넣기
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.backup_users (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  family_id uuid not null references families(id) on delete cascade
);
alter table private.backup_users enable row level security;
revoke all on private.backup_users from public, anon, authenticated;

create table if not exists backup_status (
  family_id uuid primary key references families(id) on delete cascade,
  last_at   timestamptz not null,
  task_rows int not null,
  bytes     int not null
);
alter table backup_status enable row level security;
drop policy if exists bs_select on backup_status;
create policy bs_select on backup_status for select using (family_id = my_family() and is_parent());
revoke all on backup_status from public, anon, authenticated;
grant select on backup_status to authenticated;

-- 가족 기록 전체 (js/backup.js 의 ALL 과 같은 표, 같은 순서). 줄이 없거나 표가 없으면 []
-- 넣지 않는 것: push_subs(알림 기기), private 영역(비밀 값·사용 횟수), auth(로그인 계정)
create or replace function public.backup_export() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  fam uuid;
  t text;
  r jsonb;
  tabs jsonb := '{}';
begin
  select family_id into fam from private.backup_users where user_id = auth.uid();
  if fam is null then raise exception '백업용 계정이 아니에요'; end if;
  foreach t in array array['families', 'profiles', 'subjects', 'workbooks', 'study_tasks', 'point_ledger', 'rest_days',
    'chores', 'chore_logs', 'money_ledger', 'kid_progress', 'rewards', 'reward_logs'] loop
    if to_regclass('public.' || t) is null then
      r := '[]';
    else
      execute format('select coalesce(jsonb_agg(to_jsonb(x) order by x.%I), ''[]''::jsonb) from public.%I x where x.%I = $1',
        case when t = 'rest_days' then 'day' else 'id' end, t,
        case when t = 'families' then 'id' else 'family_id' end)
        into r using fam;
    end if;
    tabs := tabs || jsonb_build_object(t, r);
  end loop;
  return jsonb_build_object('app', '우리집공부', 'version', 1, 'exported_at', now(), 'family_id', fam, 'tables', tabs);
end $$;

create or replace function public.backup_done(p_task_rows int, p_bytes int) returns void
language plpgsql security definer set search_path = public as $$
declare fam uuid;
begin
  select family_id into fam from private.backup_users where user_id = auth.uid();
  if fam is null then raise exception '백업용 계정이 아니에요'; end if;
  if p_task_rows is null or p_task_rows < 0 or p_bytes is null or p_bytes <= 0 then raise exception '숫자가 이상해요'; end if;
  insert into backup_status (family_id, last_at, task_rows, bytes) values (fam, now(), p_task_rows, p_bytes)
  on conflict (family_id) do update set last_at = excluded.last_at, task_rows = excluded.task_rows, bytes = excluded.bytes;
end $$;

revoke execute on function public.backup_export(), public.backup_done(int, int) from public, anon;
grant execute on function public.backup_export(), public.backup_done(int, int) to authenticated;

-- ---------------------------------------------------------------------
-- 백업용 계정 이어 주기 (기획 메인이 실행할 때 이메일을 채워서, 주석을 풀고 한 번만)
-- 먼저 Authentication → Users → Add user 로 백업용 계정을 만들어 둔다. profiles 에는 넣지 않는다
-- insert into private.backup_users (user_id, family_id)
--   select u.id, (select family_id from profiles where role = 'PARENT' limit 1)
--   from auth.users u where u.email = '백업용-이메일@여기에'
--   on conflict (user_id) do nothing;
-- ---------------------------------------------------------------------

notify pgrst, 'reload schema';

select (select count(*) from private.backup_users) as backup_accounts,
       (select count(*) from backup_status) as status_rows;
