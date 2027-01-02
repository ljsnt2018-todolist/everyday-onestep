-- =====================================================================
-- 추가분: 첫째·둘째 교재 공부에 사진 1장(선택) — 2027-01-02
-- 하는 일: submit_study 가 사진 경로(p_photo)도 받게 다시 만듦 (맨 뒤 칸, 비우면 예전과 똑같음)
-- 하지 않는 일: 가족 데이터 지우기·고치기, 표·칸 만들기(photo_path 는 schema.sql 에 이미 있음), submit_task 바꾸기
-- 여러 번 실행해도 됨. 앱 배포보다 먼저 실행. 실행 전 새 앱은 사진 칸을 숨기고 예전처럼 냄
-- update_review.sql 을 먼저 실행한 뒤에 실행 (submit_study 가 거기서 생김)
-- =====================================================================

-- 예전 함수(칸 6개)를 지워야 새 함수(칸 7개)와 이름이 겹쳐 헷갈리지 않음. 예전 앱이 사진 없이 부르는 것은 새 함수가 받음
drop function if exists submit_study(uuid, int, int, text, int, text);

create or replace function submit_study(
  p_task uuid, p_active int, p_away int, p_note text default null,
  p_wrong int default null, p_wrong_note text default null, p_photo text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare w text := nullif(left(btrim(coalesce(p_wrong_note, '')), 200), '');
begin
  if p_wrong is not null and (p_wrong < 0 or p_wrong > 999) then raise exception '틀린 개수는 0~999 만 적을 수 있어요'; end if;
  perform submit_task(p_task, p_active, p_away, p_photo, p_note); -- 사진이 비면 예전 사진 그대로 (coalesce)
  update study_tasks
     set wrong_count = p_wrong,
         wrong_note  = case when coalesce(p_wrong, 0) > 0 then w end
   where id = p_task and child_id = auth.uid();
end $$;

-- 권한은 예전과 같게: 로그인한 사람만
revoke execute on function submit_study(uuid, int, int, text, int, text, text) from public, anon;
grant  execute on function submit_study(uuid, int, int, text, int, text, text) to authenticated;

notify pgrst, 'reload schema';
