-- =====================================================================
-- 우리집 학습 관리 앱 - schema.sql (1단계)
-- Supabase > SQL Editor 에 전체를 붙여넣고 Run 을 한 번 누르세요.
-- 여러 번 실행하면 오류가 날 수 있으니 한 번만 실행합니다.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. 표 만들기
-- ---------------------------------------------------------------------

-- 가족
create table families (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  quiet_start        time not null default '21:00',
  quiet_end          time not null default '07:30',
  carryover_limit    int  not null default 3,
  last_rollover_date date,                       -- 자동 이월을 마지막으로 처리한 날
  created_at         timestamptz not null default now()
);

-- 사람 (부모·아이). id 는 Supabase 로그인 계정과 같습니다.
create table profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  family_id       uuid not null references families(id) on delete cascade,
  role            text not null check (role in ('PARENT','CHILD')),
  nickname        text not null,                 -- 실명 대신 별명만 저장
  level_type      text not null default 'ELEM' check (level_type in ('ADULT','ELEM','KINDER')),
  grade           int,                           -- 초등 학년, 유치원은 나이
  avatar          text default '🙂',
  streak_days     int  not null default 0,
  total_points    int  not null default 0,
  created_at      timestamptz not null default now()
);

-- 과목
create table subjects (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null references families(id) on delete cascade,
  name          text not null,
  category_type text not null default 'CORE' check (category_type in ('CORE','LANGUAGE','HANJA','CUSTOM','KINDER')),
  language_code text,
  color_hex     text not null default '#3B82F6',
  review_days   int[] not null default array[1,3,7],
  pass_score    int not null default 80,
  is_active     boolean not null default true
);

-- 교재 (강의 있음/없음)
create table workbooks (
  id              uuid primary key default gen_random_uuid(),
  family_id       uuid not null references families(id) on delete cascade,
  child_id        uuid not null references profiles(id) on delete cascade,
  subject_id      uuid not null references subjects(id) on delete cascade,
  title           text not null,
  has_lecture     boolean not null default false,
  site_url        text,                          -- 강의실 바로가기 (비밀번호는 저장하지 않음)
  unit_label_type text not null default 'DAY' check (unit_label_type in ('LECTURE','DAY','UNIT','PAGE')),
  total_units     int not null default 1,
  require_photo   boolean not null default false,
  min_minutes     int not null default 10,
  exclude_away    boolean not null default true, -- 앱을 벗어난 시간은 학습 시간에서 뺌
  is_done         boolean not null default false,
  created_at      timestamptz not null default now()
);

-- 할 일 (본학습, 복습, 집안 활동, 놀이 학습)
create table study_tasks (
  id             uuid primary key default gen_random_uuid(),
  family_id      uuid not null references families(id) on delete cascade,
  child_id       uuid not null references profiles(id) on delete cascade,
  workbook_id    uuid references workbooks(id) on delete set null,
  subject_id     uuid references subjects(id) on delete set null,
  title          text not null,
  unit_no        int,
  task_type      text not null default 'MAIN_STUDY'
                 check (task_type in ('MAIN_STUDY','REVIEW','HOME_ACTIVITY','KINDER_PLAY')),
  due_date       date not null,
  status         text not null default 'PENDING'
                 check (status in ('PENDING','SUBMITTED','APPROVED','REJECTED')),
  carried_over   boolean not null default false,
  started_at     timestamptz,
  active_seconds int not null default 0,         -- 실제 학습 시간
  away_seconds   int not null default 0,         -- 앱을 벗어난 시간
  photo_path     text,
  child_note     text,
  submitted_at   timestamptz,
  approved_by    uuid references profiles(id),
  approved_at    timestamptz,
  parent_note    text,
  points         int not null default 0,
  created_at     timestamptz not null default now()
);
create index study_tasks_child_due on study_tasks (child_id, due_date);
create index study_tasks_family_status on study_tasks (family_id, status);

-- 별 원장 (적립·사용 기록)
create table point_ledger (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references families(id) on delete cascade,
  child_id   uuid not null references profiles(id) on delete cascade,
  delta      int  not null,
  reason     text not null,
  task_id    uuid references study_tasks(id) on delete set null,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index point_ledger_child on point_ledger (child_id, created_at);

-- 쉬는 날 (이월 안 됨, 연속 학습일 유지)
create table rest_days (
  family_id uuid not null references families(id) on delete cascade,
  day       date not null,
  memo      text,
  primary key (family_id, day)
);

-- ---------------------------------------------------------------------
-- 2. 도우미 함수 (내 가족, 부모 여부, 한국 날짜)
-- ---------------------------------------------------------------------
create or replace function my_family() returns uuid
language sql stable security definer set search_path = public as $$
  select family_id from profiles where id = auth.uid()
$$;

create or replace function is_parent() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'PARENT')
$$;

create or replace function kst_today() returns date
language sql stable as $$
  select (now() at time zone 'Asia/Seoul')::date
$$;

-- ---------------------------------------------------------------------
-- 3. 보안 규칙 (RLS): 우리 가족만 보고, 바꾸는 건 부모만
-- ---------------------------------------------------------------------
alter table families     enable row level security;
alter table profiles     enable row level security;
alter table subjects     enable row level security;
alter table workbooks    enable row level security;
alter table study_tasks  enable row level security;
alter table point_ledger enable row level security;
alter table rest_days    enable row level security;

-- 보기: 같은 가족만
create policy fam_select on families     for select using (id = my_family());
create policy pro_select on profiles     for select using (family_id = my_family());
create policy sub_select on subjects     for select using (family_id = my_family());
create policy wb_select  on workbooks    for select using (family_id = my_family());
create policy tsk_select on study_tasks  for select using (family_id = my_family());
create policy pt_select  on point_ledger for select using (family_id = my_family());
create policy rd_select  on rest_days    for select using (family_id = my_family());

-- 바꾸기: 부모만 (아이는 아래 전용 함수로만 시작·제출 가능)
create policy fam_update on families for update
  using (id = my_family() and is_parent()) with check (id = my_family());
create policy pro_update on profiles for update
  using (family_id = my_family() and is_parent()) with check (family_id = my_family());

create policy sub_write on subjects for all
  using (family_id = my_family() and is_parent()) with check (family_id = my_family() and is_parent());
create policy wb_write on workbooks for all
  using (family_id = my_family() and is_parent()) with check (family_id = my_family() and is_parent());
create policy tsk_write on study_tasks for all
  using (family_id = my_family() and is_parent()) with check (family_id = my_family() and is_parent());
create policy rd_write on rest_days for all
  using (family_id = my_family() and is_parent()) with check (family_id = my_family() and is_parent());
-- point_ledger 는 직접 쓰기 금지. 승인 함수로만 기록됩니다.

-- ---------------------------------------------------------------------
-- 4. 아이용 함수: 시작, 제출
-- ---------------------------------------------------------------------
create or replace function start_task(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update study_tasks
     set started_at = coalesce(started_at, now())
   where id = p_task and child_id = auth.uid()
     and status in ('PENDING','REJECTED');
end $$;

create or replace function submit_task(
  p_task uuid, p_active int, p_away int, p_photo text default null, p_note text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare t study_tasks;
begin
  select * into t from study_tasks
   where id = p_task and child_id = auth.uid() and status in ('PENDING','REJECTED');
  if not found then raise exception '제출할 수 없는 할 일입니다'; end if;

  update study_tasks
     set status = 'SUBMITTED',
         active_seconds = greatest(p_active, 0),
         away_seconds   = greatest(p_away, 0),
         photo_path     = coalesce(p_photo, photo_path),
         child_note     = p_note,
         submitted_at   = now()
   where id = p_task;
end $$;

-- ---------------------------------------------------------------------
-- 5. 부모용 함수: 승인, 반려, 별 사용
-- ---------------------------------------------------------------------
create or replace function approve_task(p_task uuid, p_points int, p_note text default null)
returns void
language plpgsql security definer set search_path = public as $$
declare t study_tasks;
begin
  if not is_parent() then raise exception '부모만 승인할 수 있습니다'; end if;
  select * into t from study_tasks
   where id = p_task and family_id = my_family() and status = 'SUBMITTED';
  if not found then raise exception '승인 대기 중인 할 일이 아닙니다'; end if;

  update study_tasks
     set status = 'APPROVED', approved_by = auth.uid(), approved_at = now(),
         parent_note = p_note, points = p_points
   where id = p_task;

  if p_points <> 0 then
    insert into point_ledger (family_id, child_id, delta, reason, task_id, created_by)
    values (t.family_id, t.child_id, p_points, '학습 승인: ' || t.title, t.id, auth.uid());
    update profiles set total_points = total_points + p_points where id = t.child_id;
  end if;
end $$;

create or replace function reject_task(p_task uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_parent() then raise exception '부모만 반려할 수 있습니다'; end if;
  update study_tasks
     set status = 'REJECTED', parent_note = p_note
   where id = p_task and family_id = my_family() and status = 'SUBMITTED';
end $$;

create or replace function spend_points(p_child uuid, p_amount int, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_parent() then raise exception '부모만 처리할 수 있습니다'; end if;
  if not exists (select 1 from profiles where id = p_child and family_id = my_family()) then
    raise exception '우리 가족 아이가 아닙니다';
  end if;
  insert into point_ledger (family_id, child_id, delta, reason, created_by)
  values (my_family(), p_child, -abs(p_amount), p_reason, auth.uid());
  update profiles set total_points = total_points - abs(p_amount) where id = p_child;
end $$;

-- 오늘 일정 전체를 하루씩 뒤로 미루기 (부모 전용)
create or replace function push_all_tomorrow(p_child uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_parent() then raise exception '부모만 할 수 있습니다'; end if;
  update study_tasks
     set due_date = due_date + 1
   where family_id = my_family()
     and status in ('PENDING','REJECTED')
     and due_date >= kst_today()
     and (p_child is null or child_id = p_child);
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- 6. 하루 한 번 자동 처리 (앱을 열 때 호출, 이미 처리한 날은 건너뜀)
--    - 지난 날의 못 한 일 → 밀린 학습으로 표시
--    - 연속 학습일 계산 (쉬는 날은 끊기지 않음)
-- ---------------------------------------------------------------------
create or replace function daily_rollover() returns void
language plpgsql security definer set search_path = public as $$
declare
  f   uuid := my_family();
  d   date;
  today date := kst_today();
  c   record;
  had int; done int;
begin
  if f is null then return; end if;

  -- 동시에 여러 기기가 열어도 한 번만 처리
  perform 1 from families where id = f for update;
  select coalesce(last_rollover_date, today - 1) into d from families where id = f;
  if d >= today then return; end if;

  -- 처리하지 않은 날짜만 하루씩 (최대 60일)
  -- 마지막 처리한 날(그날 앱을 연 날)은 그때 아직 안 끝나서 안 셌음 → 그날부터 셈
  d := greatest(d, today - 60);
  while d < today loop
    if not exists (select 1 from rest_days where family_id = f and day = d) then
      for c in select id from profiles where family_id = f and role = 'CHILD' loop
        select count(*), count(*) filter (where status in ('SUBMITTED','APPROVED'))
          into had, done
          from study_tasks where child_id = c.id and due_date = d;
        if had > 0 then
          if done > 0 then
            update profiles set streak_days = streak_days + 1 where id = c.id;
          else
            update profiles set streak_days = 0 where id = c.id;
          end if;
        end if;
      end loop;
    end if;
    d := d + 1;
  end loop;

  update study_tasks set carried_over = true
   where family_id = f and due_date < today
     and status in ('PENDING','REJECTED') and carried_over = false;

  update families set last_rollover_date = today where id = f;
end $$;

-- ---------------------------------------------------------------------
-- 7. 사진 보관함 (비공개) - 경로: 가족ID/아이ID/파일명
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('proofs', 'proofs', false);

-- 아이는 자기 폴더에만 올릴 수 있음
create policy proofs_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = my_family()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  );

-- 보기: 부모는 가족 전체, 아이는 자기 사진만
create policy proofs_select on storage.objects for select to authenticated
  using (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = my_family()::text
    and (is_parent() or (storage.foldername(name))[2] = auth.uid()::text)
  );

-- 지우기: 부모만
create policy proofs_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = my_family()::text
    and is_parent()
  );

-- ---------------------------------------------------------------------
-- 8. 실시간 동기화 (아이가 제출하면 부모 화면에 바로 표시)
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table study_tasks;
alter publication supabase_realtime add table profiles;

-- ---------------------------------------------------------------------
-- 9. 로그인한 사용자 기본 권한 (실제 범위는 위 RLS 가 제한)
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;

-- 끝. "Success. No rows returned" 가 나오면 정상입니다.
