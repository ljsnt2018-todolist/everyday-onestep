-- =====================================================================
-- 추가분: 첫째·둘째 교재 공부를 낸 뒤에도 그날 밤까지 사진 1장 보내기 — 2027-01-02
-- 하는 일: add_study_photo(p_task, p_photo) 함수 하나. 아이가 자기 교재 공부(MAIN_STUDY)에 사진이 없을 때만 photo_path 를 채움
-- 하지 않는 일: 가족 데이터 지우기, 상태·공부 시간·채점·별·낸 시각 바꾸기, 표·칸 만들기, 이미 있는 사진 바꾸기
-- 여러 번 실행해도 됨. 앱 배포보다 먼저 실행. 실행 전 새 앱은 [📷 사진 보내기] 단추만 숨김
-- =====================================================================

create or replace function add_study_photo(p_task uuid, p_photo text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me profiles%rowtype;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception '로그인이 필요해요'; end if;
  -- 사진 경로: 내 가족ID/내 아이ID/그 할일ID- 로 시작 (proof.js upload 와 같은 모양)
  if p_photo is null or p_photo not like me.family_id || '/' || me.id || '/' || p_task || '-%' or p_photo like '%..%' then
    raise exception '사진 주소가 맞지 않아요';
  end if;
  update study_tasks
     set photo_path = p_photo
   where id = p_task
     and child_id = me.id
     and task_type = 'MAIN_STUDY'
     and status in ('SUBMITTED', 'APPROVED')
     and coalesce(photo_path, '') = ''
     and (submitted_at at time zone 'Asia/Seoul')::date = kst_today();
  if not found then raise exception '이 공부에는 지금 사진을 보낼 수 없어요 (오늘 낸 교재 공부에 한 장만 보낼 수 있어요)'; end if;
end $$;

-- 로그인한 사람만
revoke execute on function add_study_photo(uuid, text) from public, anon;
grant  execute on function add_study_photo(uuid, text) to authenticated;

notify pgrst, 'reload schema';
