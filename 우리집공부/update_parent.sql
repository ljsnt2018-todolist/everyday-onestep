-- =====================================================================
-- update_parent.sql - 1단계 부모 화면 추가분 (schema.sql 실행 뒤, 한 번만)
-- Supabase > SQL Editor 에 붙여넣고 Run. 여러 번 실행해도 괜찮습니다.
-- =====================================================================

-- 승인할 때 기본으로 주는 별 개수 (부모 화면 '설정'에서 바꿈)
alter table families add column if not exists star_per_task int not null default 1;

-- 쉬는 날을 정할 때: 그날부터 남은 일정을 하루씩 뒤로 (부모 전용)
create or replace function push_from_day(p_day date, p_child uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_parent() then raise exception '부모만 할 수 있습니다'; end if;
  update study_tasks
     set due_date = due_date + 1
   where family_id = my_family()
     and status in ('PENDING','REJECTED')
     and due_date >= greatest(p_day, kst_today())
     and (p_child is null or child_id = p_child);
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function push_from_day(date, uuid) to authenticated;

-- 끝. "Success. No rows returned" 가 나오면 정상입니다.
