-- =====================================================================
-- update_push_days.sql - 오늘 공부 미루기·쉬는 날 옮기기를 "공부하는 날" 기준으로 (2026-12-29)
-- Supabase > SQL Editor 에 붙여넣고 Run. 여러 번 실행해도 괜찮습니다.
-- 표·칸은 더하지 않고 함수만 다시 만듭니다. 실행하는 것만으로는 가족 기록이 바뀌지 않습니다
-- (일정은 부모가 앱에서 "오늘 공부 미루기"·"쉬는 날" 을 누를 때만 움직임).
--
-- 규칙 (교재마다 따로, 같은 날짜 일정을 한 묶음으로, 날짜 순서대로):
--   · 옮기는 것: 교재 공부(MAIN_STUDY), 안 했거나 돌려보낸 것, 기준일 이후. 양치·놀이·일본어·다시 풀기는 그대로
--   · 꼭 옮길 묶음(미루기: 오늘 것 / 쉬는 날: 쉬는 날에 있는 것) → 그다음 공부하는 날
--   · 앞 묶음이 옮겨져 같은 날이 되거나 순서가 뒤집히면 → 앞 묶음의 그다음 공부하는 날 (빈 날이 있으면 거기서 멈춤)
--   · 공부하는 날 = 교재 study_days 요일이면서 쉬는 날이 아닌 날 (비었으면 남은 일정의 요일, 그것도 없으면 월~금)
--   · 400일 안에 못 찾으면 오류로 멈추고 아무것도 안 바뀜. 돌려주는 값 = 날짜가 바뀐 일정 개수
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 계산은 여기 한 곳 (앱에서 직접 못 부름). p_rest = true 면 쉬는 날 묶음을, false 면 p_from 날 묶음을 옮김
create or replace function private.push_study(p_family uuid, p_from date, p_rest boolean, p_child uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  b record; g record;
  wdays int[];
  rests date[];
  prev date; tgt date; i int;
  n int := 0; k int;
begin
  select coalesce(array_agg(day), '{}') into rests from rest_days where family_id = p_family and day >= p_from;
  for b in
    select t.child_id, t.workbook_id, w.study_days
      from study_tasks t left join workbooks w on w.id = t.workbook_id
     where t.family_id = p_family and t.task_type = 'MAIN_STUDY' and t.status in ('PENDING','REJECTED')
       and t.due_date >= p_from and (p_child is null or t.child_id = p_child)
     group by t.child_id, t.workbook_id, w.study_days
  loop
    wdays := b.study_days;
    if coalesce(array_length(wdays, 1), 0) = 0 then
      select array_agg(distinct extract(dow from due_date)::int) into wdays
        from study_tasks where family_id = p_family and child_id = b.child_id and workbook_id is not distinct from b.workbook_id
         and task_type = 'MAIN_STUDY' and status in ('PENDING','REJECTED');
    end if;
    if coalesce(array_length(wdays, 1), 0) = 0 then wdays := array[1,2,3,4,5]; end if;
    prev := null;
    -- 묶음마다 id 를 먼저 모아 둠 (앞 묶음을 옮긴 날에 원래 있던 묶음과 섞이지 않게)
    for g in
      select due_date as d, array_agg(id) as ids
        from study_tasks
       where family_id = p_family and child_id = b.child_id and workbook_id is not distinct from b.workbook_id
         and task_type = 'MAIN_STUDY' and status in ('PENDING','REJECTED') and due_date >= p_from
       group by due_date order by due_date
    loop
      tgt := g.d;
      if (p_rest and g.d = any(rests)) or (not p_rest and g.d = p_from) or (prev is not null and tgt <= prev) then
        tgt := greatest(g.d, coalesce(prev, g.d));
        i := 0;
        loop
          tgt := tgt + 1; i := i + 1;
          exit when extract(dow from tgt)::int = any(wdays)
                and not exists (select 1 from rest_days where family_id = p_family and day = tgt);
          if i >= 400 then raise exception '다음 공부하는 날을 400일 안에 못 찾았어요. 요일·쉬는 날을 확인해 주세요'; end if;
        end loop;
      end if;
      if tgt <> g.d then
        update study_tasks set due_date = tgt, carried_over = false
         where id = any(g.ids) and status in ('PENDING','REJECTED');
        get diagnostics k = row_count;
        n := n + k;
      end if;
      prev := tgt;
    end loop;
  end loop;
  return n;
end $$;
revoke all on function private.push_study(uuid, date, boolean, uuid) from public, anon, authenticated;

-- 오늘 공부 미루기 (부모 전용, 이름·받는 값 그대로)
create or replace function push_all_tomorrow(p_child uuid default null) returns int
language plpgsql security definer set search_path = public as $$
begin
  if not is_parent() then raise exception '부모만 할 수 있습니다'; end if;
  return private.push_study(my_family(), kst_today(), false, p_child);
end $$;

-- 쉬는 날을 정한 뒤: 그날부터 쉬는 날에 있는 공부를 옮김 (부모 전용, 이름·받는 값 그대로)
create or replace function push_from_day(p_day date, p_child uuid default null) returns int
language plpgsql security definer set search_path = public as $$
begin
  if not is_parent() then raise exception '부모만 할 수 있습니다'; end if;
  return private.push_study(my_family(), greatest(p_day, kst_today()), true, p_child);
end $$;

revoke all on function push_all_tomorrow(uuid) from public, anon;
revoke all on function push_from_day(date, uuid) from public, anon;
grant execute on function push_all_tomorrow(uuid) to authenticated;
grant execute on function push_from_day(date, uuid) to authenticated;

-- 끝. "Success. No rows returned" 가 나오면 정상입니다.
