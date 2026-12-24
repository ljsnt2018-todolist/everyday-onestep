-- 추가분: 목차 사진 읽기 하루 횟수 (2026-12-25)
-- Supabase SQL Editor 에서 실행. 여러 번 실행해도 안전, 가족 데이터를 지우거나 바꾸지 않음
-- Worker(/api/toc)가 구글을 부르기 전에 부모의 로그인 토큰으로 toc_quota() 를 부름: 부모인지 확인 + 오늘 횟수 +1 을 한 번에
-- 횟수 표는 private 영역(API 에 안 보임). 가족 기록이 아니라 쓴 횟수라 백업에 넣지 않음

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.toc_usage (
  family_id uuid not null references families(id) on delete cascade,
  day       date not null,
  n         int  not null default 0,
  primary key (family_id, day)
);

-- 가족당 하루 20번까지. 한도가 끝나면 'limit', 부모가 아니면 'not_parent' 오류 (Worker 가 쉬운 안내로 바꿈)
create or replace function toc_quota() returns int
language plpgsql security definer set search_path = public as $$
declare
  fam uuid := my_family();
  used int;
begin
  if fam is null or not is_parent() then raise exception 'not_parent'; end if;
  insert into private.toc_usage as t (family_id, day, n) values (fam, kst_today(), 1)
  on conflict (family_id, day) do update set n = t.n + 1 where t.n < 20
  returning n into used;
  if used is null then raise exception 'limit'; end if;
  return 20 - used; -- 오늘 남은 횟수
end $$;

revoke execute on function toc_quota() from public, anon;
grant execute on function toc_quota() to authenticated;

notify pgrst, 'reload schema';
