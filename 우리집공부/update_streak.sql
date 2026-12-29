-- =====================================================================
-- update_streak.sql - 🔥 연속 학습일이 늘 0일인 것 고치기 (여러 번 실행해도 괜찮음, 2026-12-29)
-- 원인: 하루 처리(daily_rollover)가 마지막 처리일 "다음 날"부터 세서, 앱을 연 날은 영영 안 세어짐.
-- daily_rollover() 함수 하나만 다시 만듭니다. 바뀐 줄은 하나(d + 1 → d). 표와 가족 데이터는 바꾸지 않습니다.
-- 지난 기록으로 되살리지 않고, 실행한 뒤부터 셉니다.
-- =====================================================================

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
