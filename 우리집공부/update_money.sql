-- =====================================================================
-- update_money.sql - 용돈 (매달 기본 용돈 + 집안일 용돈 + 용돈 기입장)
-- 다른 채팅에서 만든 money.sql 과 같은 내용. 여러 번 실행해도 괜찮게 고침
-- (이미 money.sql 을 실행했어도 다시 실행해도 됨. 부모가 바꾼 금액은 그대로 둠)
-- 실제 돈은 지금처럼 직접 주고, 앱은 기록만 합니다 (계좌·카드 정보 저장 안 함).
-- =====================================================================

-- 아이별 용돈 설정
alter table profiles add column if not exists money_enabled     boolean not null default false;
alter table profiles add column if not exists monthly_allowance int     not null default 0;
alter table profiles add column if not exists allowance_day     int     not null default 25
  check (allowance_day between 1 and 31);
alter table profiles add column if not exists goal_name   text;  -- 모으는 목표 (예: 레고)
alter table profiles add column if not exists goal_amount int;

-- 집안일 목록과 금액
create table if not exists chores (
  id        uuid primary key default gen_random_uuid(),
  family_id uuid not null references families(id) on delete cascade,
  name      text not null,
  amount    int  not null check (amount >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 아이가 "했어요" 한 기록 (부모 승인 필요)
create table if not exists chore_logs (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references families(id) on delete cascade,
  child_id    uuid not null references profiles(id) on delete cascade,
  chore_id    uuid references chores(id) on delete set null,
  chore_name  text not null,
  amount      int  not null,
  status      text not null default 'SUBMITTED' check (status in ('SUBMITTED','APPROVED','REJECTED')),
  child_note  text,
  parent_note text,
  done_date   date not null default kst_today(),
  created_at  timestamptz not null default now(),
  approved_by uuid references profiles(id),
  approved_at timestamptz
);
create index if not exists chore_logs_fam on chore_logs (family_id, status);

-- 용돈 기입장 (+ 들어온 돈, - 쓴 돈)
create table if not exists money_ledger (
  id              uuid primary key default gen_random_uuid(),
  family_id       uuid not null references families(id) on delete cascade,
  child_id        uuid not null references profiles(id) on delete cascade,
  delta           int  not null,
  kind            text not null check (kind in ('ALLOWANCE','CHORE','SPEND','EXTRA')),
  reason          text not null,
  allowance_month text,                         -- 'YYYY-MM' (기본 용돈 중복 방지)
  chore_log_id    uuid references chore_logs(id) on delete set null,
  created_by      uuid references profiles(id),
  created_at      timestamptz not null default now(),
  unique (child_id, allowance_month)
);
create index if not exists money_ledger_child on money_ledger (child_id, created_at);

alter table chores       enable row level security;
alter table chore_logs   enable row level security;
alter table money_ledger enable row level security;

drop policy if exists ch_select on chores;
drop policy if exists cl_select on chore_logs;
drop policy if exists ml_select on money_ledger;
drop policy if exists ch_write  on chores;
create policy ch_select on chores       for select using (family_id = my_family());
create policy cl_select on chore_logs   for select using (family_id = my_family());
create policy ml_select on money_ledger for select using (family_id = my_family());
create policy ch_write on chores for all
  using (family_id = my_family() and is_parent()) with check (family_id = my_family() and is_parent());
-- chore_logs, money_ledger 는 아래 함수로만 씁니다.

grant select, insert, update, delete on chores, chore_logs, money_ledger to authenticated;

-- 아이: 집안일 했어요
create or replace function report_chore(p_chore uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare c chores; p profiles;
begin
  select * into p from profiles where id = auth.uid();
  if p.role <> 'CHILD' or not p.money_enabled then raise exception '용돈 기능이 꺼져 있어요'; end if;
  select * into c from chores where id = p_chore and family_id = p.family_id and is_active;
  if not found then raise exception '없는 집안일이에요'; end if;
  if exists (select 1 from chore_logs where child_id = p.id and chore_id = c.id
             and done_date = kst_today() and status = 'SUBMITTED') then
    raise exception '이미 확인을 기다리고 있어요';
  end if;
  insert into chore_logs (family_id, child_id, chore_id, chore_name, amount, child_note)
  values (p.family_id, p.id, c.id, c.name, c.amount, p_note);
end $$;

-- 부모: 집안일 승인/반려
create or replace function review_chore(p_log uuid, p_ok boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare l chore_logs;
begin
  if not is_parent() then raise exception '부모만 할 수 있어요'; end if;
  select * into l from chore_logs where id = p_log and family_id = my_family() and status = 'SUBMITTED';
  if not found then raise exception '확인할 기록이 아니에요'; end if;
  update chore_logs set status = case when p_ok then 'APPROVED' else 'REJECTED' end,
         parent_note = p_note, approved_by = auth.uid(), approved_at = now()
   where id = p_log;
  if p_ok and l.amount <> 0 then
    insert into money_ledger (family_id, child_id, delta, kind, reason, chore_log_id, created_by)
    values (l.family_id, l.child_id, l.amount, 'CHORE', l.chore_name, l.id, auth.uid());
  end if;
end $$;

-- 부모: 쓴 돈(SPEND)·추가 지급(EXTRA) 기록
create or replace function money_record(p_child uuid, p_delta int, p_kind text, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_parent() then raise exception '부모만 할 수 있어요'; end if;
  if p_kind not in ('SPEND','EXTRA') then raise exception '종류가 잘못됐어요'; end if;
  if not exists (select 1 from profiles where id = p_child and family_id = my_family()) then
    raise exception '우리 가족 아이가 아니에요';
  end if;
  insert into money_ledger (family_id, child_id, delta, kind, reason, created_by)
  values (my_family(), p_child,
          case when p_kind = 'SPEND' then -abs(p_delta) else abs(p_delta) end,
          p_kind, p_reason, auth.uid());
end $$;

-- 부모: 잘못 적은 기록 지우기
create or replace function money_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_parent() then raise exception '부모만 할 수 있어요'; end if;
  delete from money_ledger where id = p_id and family_id = my_family();
end $$;

-- 매달 기본 용돈: 앱을 열 때 호출. 이번 달 지급일이 지났고 아직 없으면 기록 (지난 달은 채우지 않음)
create or replace function pay_due_allowances() returns int
language plpgsql security definer set search_path = public as $$
declare today date := kst_today(); m text := to_char(kst_today(), 'YYYY-MM');
        last_day int := extract(day from (date_trunc('month', kst_today()) + interval '1 month - 1 day'));
        n int := 0; c record;
begin
  for c in select * from profiles
           where family_id = my_family() and role = 'CHILD' and money_enabled and monthly_allowance > 0
             and extract(day from today) >= least(allowance_day, last_day) loop
    insert into money_ledger (family_id, child_id, delta, kind, reason, allowance_month)
    values (c.family_id, c.id, c.monthly_allowance, 'ALLOWANCE',
            extract(month from today) || '월 기본 용돈', m)
    on conflict (child_id, allowance_month) do nothing;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;

-- 아이가 승인 결과를 바로 받고, 부모가 신청을 바로 보게 (이미 들어 있으면 건너뜀)
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'chore_logs') then
    alter publication supabase_realtime add table chore_logs;
  end if;
end $$;

-- 기본값 (처음 한 번만): 초등 아이 월 1만원(25일), 집안일 4개. 금액은 앱의 부모 용돈 화면에서 바꿈
do $$
declare f uuid := (select id from families order by created_at limit 1);
begin
  update profiles set money_enabled = true, monthly_allowance = 10000, allowance_day = 25
   where family_id = f and role = 'CHILD' and level_type = 'ELEM'
     and not money_enabled and monthly_allowance = 0;
  if not exists (select 1 from chores where family_id = f) then
    insert into chores (family_id, name, amount) values
      (f, '청소', 1000), (f, '설거지', 1000), (f, '빨래 개기', 500), (f, '음료 만들기', 500);
  end if;
end $$;

-- 끝. 아래 표에 아이들의 용돈 설정이 나오면 성공
select nickname, money_enabled, monthly_allowance, allowance_day from profiles where role = 'CHILD';
