-- =====================================================================
-- update_jp.sql - 일본어 회화 놀이 추가분 (2026-12-16)
-- Supabase > SQL Editor 에 붙여넣고 Run. 여러 번 실행해도 괜찮습니다.
-- 가족 기록은 지우거나 바꾸지 않습니다 (지난날 "안 한" 일본어 할 일만 정리).
-- =====================================================================

-- 아이별로 켜기 (부모 화면 '설정' > 🇯🇵 일본어 회화 놀이). 처음에는 모두 꺼짐
alter table profiles add column if not exists jp_enabled boolean not null default false;

-- 할 일 종류에 일본어(JAPANESE) 더하기 (기존 4가지는 그대로)
alter table study_tasks drop constraint if exists study_tasks_task_type_check;
alter table study_tasks add constraint study_tasks_task_type_check
  check (task_type in ('MAIN_STUDY','REVIEW','HOME_ACTIVITY','KINDER_PLAY','JAPANESE'));

-- 아이 하나당 하루에 일본어 할 일은 하나만
create unique index if not exists one_jp_per_day
  on study_tasks (child_id, due_date) where task_type = 'JAPANESE';

-- 일본어를 켠 아이가 앱을 열면 오늘의 일본어 할 일을 만들어 줌 (매일)
-- 지난날 안 한 일본어 할 일은 밀린 학습에 쌓이지 않게 지움
create or replace function ensure_jp_task() returns uuid
language plpgsql security definer set search_path = public as $$
declare p profiles; t uuid;
begin
  select * into p from profiles where id = auth.uid();
  if not found or not p.jp_enabled then return null; end if;

  delete from study_tasks
   where child_id = p.id and task_type = 'JAPANESE'
     and status = 'PENDING' and due_date < kst_today();

  insert into study_tasks (family_id, child_id, subject_id, title, task_type, due_date)
  values (p.family_id, p.id,
          (select id from subjects where family_id = p.family_id and language_code = 'ja' limit 1),
          '🇯🇵 오늘의 일본어', 'JAPANESE', kst_today())
  on conflict (child_id, due_date) where task_type = 'JAPANESE' do nothing;

  select id into t from study_tasks
   where child_id = p.id and task_type = 'JAPANESE' and due_date = kst_today();
  return t;
end $$;
revoke execute on function ensure_jp_task() from anon, public;
grant execute on function ensure_jp_task() to authenticated;

-- 끝. "Success. No rows returned" 가 나오면 정상입니다.
