-- =====================================================================
-- update_review.sql - 첫째·둘째: 틀린 것 적기, 다시 풀기(자동 복습) (여러 번 실행해도 괜찮음, 2026-12-29)
-- 하는 일: study_tasks 에 칸 5개, 새 함수 submit_study·approve_study, daily_rollover 한 줄(🔥 에서 다시 풀기 빼기)
-- 하지 않는 일: 가족 데이터 지우기·고치기, submit_task·approve_task 바꾸기 (놀이·일본어·예전 화면이 계속 씀)
-- 앱보다 먼저 실행해도 되고, 실행 전에도 앱은 예전처럼 제출·승인됨
-- =====================================================================

-- 1. 칸 (있으면 건너뜀)
alter table study_tasks add column if not exists wrong_count int;   -- 틀린 개수. null = 채점 안 함, 0 = 다 맞음
alter table study_tasks add column if not exists wrong_note  text;  -- 틀린 쪽·번호
-- 다시 풀기의 처음 공부 id. 외래 키는 걸지 않음: 백업 되돌리기(backup.js)가 줄을 나눠 넣을 때
-- 다시 풀기가 처음 공부보다 먼저 들어가도 막히지 않게 (처음 공부가 지워져도 다시 풀기 기록은 남음)
alter table study_tasks add column if not exists review_of   uuid;
alter table study_tasks add column if not exists review_step int;   -- 몇 번째 다시 풀기 (1·2·3)
alter table study_tasks add column if not exists review_what text;  -- 다시 풀 쪽·번호

alter table study_tasks drop constraint if exists study_tasks_wrong_count_check;
alter table study_tasks add constraint study_tasks_wrong_count_check check (wrong_count is null or wrong_count between 0 and 999);
alter table study_tasks drop constraint if exists study_tasks_wrong_note_check;
alter table study_tasks add constraint study_tasks_wrong_note_check check (wrong_note is null or char_length(wrong_note) <= 200);
alter table study_tasks drop constraint if exists study_tasks_review_step_check;
alter table study_tasks add constraint study_tasks_review_step_check check (review_step is null or review_step between 1 and 3);

-- 같은 공부의 같은 차례 다시 풀기는 하나만 (승인을 두 번 눌러도, 돌려보냈다 다시 승인해도)
create unique index if not exists study_tasks_review_once on study_tasks (review_of, review_step) where review_of is not null;

-- 하다 만 교재 ⏸ 그만하기: 보관함에 넣되 "중간에 멈춤" 으로 보이게 (앱이 남은 일정을 지우고 is_done·stopped 를 켬)
alter table workbooks add column if not exists stopped boolean not null default false;

-- 2. 아이: 제출하면서 틀린 것 적기. 제출 규칙(내 것인지, 낼 수 있는 상태인지)은 지금 있는 submit_task 가 검사
create or replace function submit_study(
  p_task uuid, p_active int, p_away int, p_note text default null,
  p_wrong int default null, p_wrong_note text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare w text := nullif(left(btrim(coalesce(p_wrong_note, '')), 200), '');
begin
  if p_wrong is not null and (p_wrong < 0 or p_wrong > 999) then raise exception '틀린 개수는 0~999 만 적을 수 있어요'; end if;
  perform submit_task(p_task, p_active, p_away, null, p_note);
  update study_tasks
     set wrong_count = p_wrong,
         wrong_note  = case when coalesce(p_wrong, 0) > 0 then w end
   where id = p_task and child_id = auth.uid();
end $$;

-- 3. 부모: 승인하면서 틀린 것을 부모가 고친 값으로 적고, 틀린 게 있으면 다음 다시 풀기를 만듦
--    승인 규칙(부모인지, 승인 기다리는 것인지, 별)은 지금 있는 approve_task 가 함
--    다시 풀기 날짜: 낸 날(한국 날짜) + 과목의 review_days[차례] (기본 1·3·7일)
--      → 오늘이거나 지났으면 내일 → 쉬는 날이거나 그 아이 다시 풀기가 이미 2개인 날이면 다음 날 (60일까지)
--    교재 공부에서 틀림 → 1차, 1차에서 또 틀림 → 2차(틀린 것만), 2차에서 또 틀림 → 3차, 3차에서 또 틀리면 더 안 만듦
create or replace function approve_study(
  p_task uuid, p_points int, p_note text default null,
  p_wrong int default null, p_wrong_note text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  t     study_tasks;
  w     text := nullif(left(btrim(coalesce(p_wrong_note, '')), 200), '');
  step  int;
  days  int[];
  nd    date;
  i     int;
begin
  if p_wrong is not null and (p_wrong < 0 or p_wrong > 999) then raise exception '틀린 개수는 0~999 만 적을 수 있어요'; end if;
  -- 두 기기에서 동시에 눌러도 한 번만 (먼저 잠근 쪽만 승인 기다리는 상태를 봄)
  select * into t from study_tasks where id = p_task and family_id = my_family() for update;
  perform approve_task(p_task, p_points, p_note); -- 부모가 아니거나 이미 승인했으면 여기서 오류 → 아무것도 안 바뀜

  if coalesce(p_wrong, 0) = 0 then w := null; end if;
  update study_tasks set wrong_count = p_wrong, wrong_note = w where id = p_task;

  if t.task_type not in ('MAIN_STUDY', 'REVIEW') or coalesce(p_wrong, 0) = 0 then return; end if;
  if w is null then raise exception '틀린 쪽·번호를 적어 주세요'; end if; -- 승인도 되돌려짐

  step := case when t.task_type = 'REVIEW' then coalesce(t.review_step, 1) + 1 else 1 end;
  if step > 3 then return; end if; -- 세 번째에도 틀림: 내역에 "아직 어려워요"

  select review_days into days from subjects where id = t.subject_id;
  nd := coalesce((t.submitted_at at time zone 'Asia/Seoul')::date, kst_today())
      + coalesce(days[step], (array[1, 3, 7])[step]);
  if nd <= kst_today() then nd := kst_today() + 1; end if;
  for i in 1..60 loop
    exit when not exists (select 1 from rest_days where family_id = t.family_id and day = nd)
          and (select count(*) from study_tasks where child_id = t.child_id and task_type = 'REVIEW' and due_date = nd) < 2;
    nd := nd + 1;
  end loop;

  insert into study_tasks (family_id, child_id, workbook_id, subject_id, title, unit_no, task_type, due_date,
                           review_of, review_step, review_what)
  values (t.family_id, t.child_id, t.workbook_id, t.subject_id,
          case when t.task_type = 'REVIEW' then t.title else '다시 풀기 · ' || t.title end,
          t.unit_no, 'REVIEW', nd,
          case when t.task_type = 'REVIEW' then coalesce(t.review_of, t.id) else t.id end, step, w)
  on conflict (review_of, review_step) where review_of is not null do nothing;
end $$;

-- 4. 🔥 연속 학습일: 다시 풀기(REVIEW)는 세지 않음 (update_streak.sql 의 것에서 한 줄만 바꿈)
--    안 그러면 공부 없는 날에 다시 풀기만 있고 안 했을 때 🔥 이 0 이 됨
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
          from study_tasks where child_id = c.id and due_date = d and task_type <> 'REVIEW'; -- 다시 풀기는 빼고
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

-- 5. 권한: 새 함수는 로그인한 사람만
revoke execute on function submit_study(uuid, int, int, text, int, text) from public, anon;
revoke execute on function approve_study(uuid, int, text, int, text) from public, anon;
grant  execute on function submit_study(uuid, int, int, text, int, text) to authenticated;
grant  execute on function approve_study(uuid, int, text, int, text) to authenticated;

-- 끝. "Success. No rows returned" 가 나오면 정상
