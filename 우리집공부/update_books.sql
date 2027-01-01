-- 추가분: 교재 써 보고 고치기 (2027-01-01, ../../요청서-교재수정.md)
-- Supabase SQL Editor 에서 실행. 여러 번 실행해도 안전, 가족 데이터를 지우거나 바꾸지 않음
-- 실행 전에도 앱은 그대로 됨 (사진 읽기는 하루 20장, 끝낸 날은 저장 안 함)

-- 1) 목차 사진 읽기: 이제 한 장씩 따로 읽으므로 가족당 하루 20번 → 60번 (장마다 셈). update_toc.sql 의 것을 숫자만 바꿔 다시 만듦
create or replace function toc_quota() returns int
language plpgsql security definer set search_path = public as $$
declare
  fam uuid := my_family();
  used int;
begin
  if fam is null or not is_parent() then raise exception 'not_parent'; end if;
  insert into private.toc_usage as t (family_id, day, n) values (fam, kst_today(), 1)
  on conflict (family_id, day) do update set n = t.n + 1 where t.n < 60
  returning n into used;
  if used is null then raise exception 'limit'; end if;
  return 60 - used; -- 오늘 남은 횟수
end $$;

revoke execute on function toc_quota() from public, anon;
grant execute on function toc_quota() to authenticated;

-- 2) ✅ 끝냈어요: 끝낸 날 (비어 있으면 예전에 보관한 교재). 열만 추가, 있는 줄은 그대로 (null)
alter table workbooks add column if not exists finished_on date;

notify pgrst, 'reload schema';
