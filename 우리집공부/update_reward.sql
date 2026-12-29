-- =====================================================================
-- update_reward.sql - 🎁 별로 바꾸기 (여러 번 실행해도 괜찮음, 2026-12-29)
-- 하는 일
--   · rewards: 부모가 정하는 상(이름·별 개수·누가). 지우기 없이 끄기만
--   · reward_logs: 아이 신청 기록. 이름·별 개수는 신청할 때 베껴 둠 (나중에 상을 고쳐도 신청은 그대로)
--   · request_reward(아이): 쓸 수 있는 별 = 모은 별 − 기다리는 신청의 별
--   · review_reward(부모): 승인할 때만 spend_points 로 별이 한 번 줄어듦, 돌려보내면 그대로
--   · 알림(신청 → 부모, 승인·다음에 → 아이). update_push.sql 을 안 했어도 이 파일은 끝까지 됨
--   · 처음 예시 5개: 그 가족의 상이 하나도 없을 때만, 모두 꺼진 채로
-- 있는 표의 줄은 고치거나 지우지 않음. 별·용돈 기록(point_ledger·money_ledger)은 그대로
-- =====================================================================

create table if not exists rewards (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references families(id) on delete cascade,
  name       text not null check (length(name) between 1 and 40),
  cost       int  not null check (cost between 1 and 9999),
  for_kids   uuid[],                       -- 비어 있으면(null) 모든 아이
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists reward_logs (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references families(id) on delete cascade,
  child_id    uuid not null references profiles(id) on delete cascade,
  reward_id   uuid references rewards(id) on delete set null,
  reward_name text not null,
  cost        int  not null,
  status      text not null default 'SUBMITTED' check (status in ('SUBMITTED','APPROVED','REJECTED')),
  parent_note text,
  created_at  timestamptz not null default now(),
  approved_by uuid references profiles(id),
  approved_at timestamptz
);
create index if not exists reward_logs_child on reward_logs (child_id, created_at);
create index if not exists reward_logs_fam on reward_logs (family_id, status);

alter table rewards     enable row level security;
alter table reward_logs enable row level security;

drop policy if exists rw_select on rewards;
drop policy if exists rw_write  on rewards;
drop policy if exists rl_select on reward_logs;
create policy rw_select on rewards     for select using (family_id = my_family());
create policy rl_select on reward_logs for select using (family_id = my_family());
create policy rw_write on rewards for all
  using (family_id = my_family() and is_parent()) with check (family_id = my_family() and is_parent());
-- reward_logs 는 아래 함수로만 씁니다 (쓰기 정책 없음)

revoke all on rewards, reward_logs from anon;
grant select, insert, update, delete on rewards to authenticated;
grant select on reward_logs to authenticated;
revoke insert, update, delete on reward_logs from authenticated;

-- 아이: 바꾸기 신청. 내 profiles 줄을 잡아서 두 번 누르거나 두 기기에서 눌러도 하나씩
create or replace function public.request_reward(p_reward uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare p profiles; r rewards; waiting int; free int; nid uuid;
begin
  select * into p from profiles where id = auth.uid() for update;
  if not found or p.role <> 'CHILD' then raise exception '아이만 바꿀 수 있어요'; end if;
  select * into r from rewards where id = p_reward and family_id = p.family_id and is_active
    and (for_kids is null or cardinality(for_kids) = 0 or p.id = any(for_kids));
  if not found then raise exception '없는 상이에요'; end if;
  if exists (select 1 from reward_logs where child_id = p.id and reward_id = r.id and status = 'SUBMITTED') then
    raise exception '이미 확인을 기다리고 있어요';
  end if;
  select coalesce(sum(cost), 0) into waiting from reward_logs where child_id = p.id and status = 'SUBMITTED';
  free := p.total_points - waiting;
  if free < r.cost then raise exception '별이 %개 더 필요해요', r.cost - greatest(free, 0); end if;
  insert into reward_logs (family_id, child_id, reward_id, reward_name, cost)
  values (p.family_id, p.id, r.id, r.name, r.cost) returning id into nid;
  return nid;
end $$;

-- 부모: 승인(별 빼기)·다음에(그대로). 신청 줄을 잡아서 두 부모가 함께 눌러도 한 번만
create or replace function public.review_reward(p_log uuid, p_ok boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare l reward_logs; pts int;
begin
  if not is_parent() then raise exception '부모만 할 수 있어요'; end if;
  select * into l from reward_logs where id = p_log and family_id = my_family() for update;
  if not found or l.status <> 'SUBMITTED' then raise exception '이미 확인했거나 확인할 신청이 아니에요'; end if;
  if p_ok then
    select total_points into pts from profiles where id = l.child_id for update;
    if pts < l.cost then raise exception '별이 모자라요 (지금 %개, 필요 %개)', pts, l.cost; end if;
    perform spend_points(l.child_id, l.cost, '별로 바꾸기: ' || l.reward_name);
  end if;
  update reward_logs set status = case when p_ok then 'APPROVED' else 'REJECTED' end,
         parent_note = nullif(trim(coalesce(p_note, '')), ''), approved_by = auth.uid(), approved_at = now()
   where id = p_log;
end $$;

revoke execute on function public.request_reward(uuid), public.review_reward(uuid, boolean, text) from public, anon;
grant execute on function public.request_reward(uuid), public.review_reward(uuid, boolean, text) to authenticated;

-- 알림 (update_push.sql 의 집안일 알림과 같은 방식). 알림 함수가 없거나 실패해도 저장은 그대로
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.on_reward_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare nick text; n text := new.reward_name;
begin
  begin
    if tg_op = 'INSERT' then
      select nickname into nick from profiles where id = new.child_id;
      perform private.push_parents(new.family_id, '🎁 별로 바꾸기',
        format('%s: %s (별 %s개). 확인해 주세요', nick, n, new.cost));
    elsif old.status = 'SUBMITTED' and new.status = 'APPROVED' then
      perform private.push_send(new.child_id, '🎁 별로 바꾸기', n || ' 받았어요!');
    elsif old.status = 'SUBMITTED' and new.status = 'REJECTED' then
      perform private.push_send(new.child_id, '🎁 별로 바꾸기', n
        || case when right(n, 1) between '가' and '힣' and (ascii(right(n, 1)) - 44032) % 28 <> 0 then '은' else '는' end
        || ' 다음에 해요' || coalesce(' ' || new.parent_note, ''));
    end if;
  exception when others then
    raise warning '별로 바꾸기 알림 실패: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists push_reward_log on reward_logs;
create trigger push_reward_log after insert or update of status on reward_logs
  for each row execute function private.on_reward_log();
revoke all on function private.on_reward_log() from public, anon, authenticated;

-- 처음 예시: 그 가족의 상이 하나도 없을 때만, 모두 꺼진 채로 (부모가 켜야 아이에게 보임)
insert into rewards (family_id, name, cost, is_active)
select f.id, x.name, x.cost, false
  from families f
 cross join (values ('🍦 간식 고르기', 10), ('🎮 게임 30분 더', 30), ('🍕 저녁 메뉴 고르기', 40),
                    ('🌙 30분 늦게 자기', 40), ('🎬 영화 고르기', 60)) as x(name, cost)
 where not exists (select 1 from rewards r where r.family_id = f.id);

notify pgrst, 'reload schema';
-- 끝. 아래 표에 상 5개(꺼짐)가 나오면 성공
select name, cost, is_active from rewards order by cost;
