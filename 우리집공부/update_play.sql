-- =====================================================================
-- update_play.sql - 셋째 놀이 학습 추가분 (update_parent.sql 실행 뒤, 한 번만)
-- Supabase > SQL Editor 에 붙여넣고 Run. 여러 번 실행해도 괜찮습니다.
-- =====================================================================

-- 놀이 학습: 하루 목표 문제 수, 난이도(1 쉬움, 2 보통, 3 어려움). 부모 화면 '설정'에서 바꿈
alter table profiles add column if not exists play_daily int not null default 10;
alter table profiles add column if not exists play_level int not null default 1;

-- 아이 하나당 하루에 놀이 학습 할 일은 하나만
create unique index if not exists one_play_per_day
  on study_tasks (child_id, due_date) where task_type = 'KINDER_PLAY';

-- 유치원 아이가 앱을 열면 오늘의 놀이 학습 할 일을 만들어 줌 (주말·쉬는 날 상관없이 매일)
-- 지난날 안 한 놀이 학습은 밀린 학습에 쌓이지 않게 지움
create or replace function ensure_play_task() returns uuid
language plpgsql security definer set search_path = public as $$
declare p profiles; t uuid;
begin
  select * into p from profiles where id = auth.uid();
  if not found or p.level_type <> 'KINDER' then return null; end if;

  delete from study_tasks
   where child_id = p.id and task_type = 'KINDER_PLAY'
     and status = 'PENDING' and due_date < kst_today();

  insert into study_tasks (family_id, child_id, subject_id, title, task_type, due_date)
  values (p.family_id, p.id,
          (select id from subjects where family_id = p.family_id and category_type = 'KINDER' limit 1),
          '🎈 오늘의 놀이 학습', 'KINDER_PLAY', kst_today())
  on conflict (child_id, due_date) where task_type = 'KINDER_PLAY' do nothing;

  select id into t from study_tasks
   where child_id = p.id and task_type = 'KINDER_PLAY' and due_date = kst_today();
  return t;
end $$;
grant execute on function ensure_play_task() to authenticated;

-- 끝. "Success. No rows returned" 가 나오면 정상입니다.
