-- =====================================================================
-- update_money2.sql - 집안일을 아이마다 다르게 (여러 번 실행해도 괜찮음, 2026-12-29)
-- chores.for_kids: 이 집안일을 하는 아이 id 목록. 비어 있으면(null) 지금처럼 모든 아이.
-- report_chore 를 다시 만들어 그 아이 것이 아니면 "없는 집안일이에요".
-- 열 하나 추가와 함수 다시 만들기만. 있는 집안일·기록·금액은 바꾸지 않습니다. update_money.sql 다음에 실행.
-- =====================================================================

alter table chores add column if not exists for_kids uuid[];

create or replace function report_chore(p_chore uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare c chores; p profiles;
begin
  select * into p from profiles where id = auth.uid();
  if p.role <> 'CHILD' or not p.money_enabled then raise exception '용돈 기능이 꺼져 있어요'; end if;
  select * into c from chores where id = p_chore and family_id = p.family_id and is_active
    and (for_kids is null or cardinality(for_kids) = 0 or p.id = any(for_kids));
  if not found then raise exception '없는 집안일이에요'; end if;
  if exists (select 1 from chore_logs where child_id = p.id and chore_id = c.id
             and done_date = kst_today() and status = 'SUBMITTED') then
    raise exception '이미 확인을 기다리고 있어요';
  end if;
  insert into chore_logs (family_id, child_id, chore_id, chore_name, amount, child_note)
  values (p.family_id, p.id, c.id, c.name, c.amount, p_note);
end $$;
