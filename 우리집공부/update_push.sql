-- =====================================================================
-- update_push.sql - 알림(웹 푸시) 추가분. 여러 번 실행해도 괜찮음. 가족 데이터는 지우거나 바꾸지 않음
-- 하는 일
--   · push_subs: 알림 받을 기기 등록 (기기 정보라 백업에 안 넣음)
--   · private 영역: 비밀 값·보낸 기록 (로그인한 사람도 못 봄, 앱 API 에도 안 보임)
--   · 집안일 했어요 / 승인 / 다시, 용돈 기록 → 그때그때 알림
--   · 매일 저녁 7시(아이: 남은 공부), 밤 9시(부모: 오늘 요약·확인할 것)
--   · 셋째(유치원)에게는 어떤 알림도 안 감. 알림이 실패해도 원래 저장은 그대로 됨
-- 실행 전에 맨 아래 "③ 비밀 값 넣기" 두 줄의 '여기에' 를 바꿔야 알림이 실제로 나감 (안 바꿔도 다른 기능은 정상)
-- =====================================================================

-- ① 확장 기능 (Supabase 무료 플랜에서 켜짐)
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.push_config (key text primary key, value text not null);
create table if not exists private.push_sent (request_id bigint primary key, sub_id uuid not null, sent_at timestamptz not null default now());

create table if not exists public.push_subs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security; -- 정책 없음 = 앱에서 직접 못 읽고 못 씀 (아래 함수로만)
revoke all on public.push_subs from public, anon, authenticated;

-- 글 끝 받침에 맞는 을/를
create or replace function private.eul(t text) returns text language sql immutable as $$
  select t || case when right(t, 1) between '가' and '힣' and (ascii(right(t, 1)) - 44032) % 28 = 0 then '를' else '을' end $$;
create or replace function private.won(n int) returns text language sql immutable as $$
  select to_char(abs(n), 'FM999,999,999') || '원' $$;

-- 한 사람의 모든 기기에 알림 하나. 유치원·설정 전이면 그냥 끝. 어떤 오류도 밖으로 안 냄
create or replace function private.push_send(p_user uuid, p_title text, p_body text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare u text; k text; s record; rid bigint;
begin
  if exists (select 1 from profiles where id = p_user and level_type = 'KINDER') then return; end if;
  select value into u from private.push_config where key = 'url';
  select value into k from private.push_config where key = 'secret';
  if u is null or k is null or k = '여기에' then return; end if;
  for s in select * from push_subs where user_id = p_user loop
    rid := net.http_post(url := u,
      body := jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'title', left(p_title, 100), 'body', left(p_body, 500)),
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || k));
    insert into private.push_sent (request_id, sub_id) values (rid, s.id) on conflict do nothing;
  end loop;
exception when others then
  raise warning 'push_send 실패: %', sqlerrm;
end $$;

create or replace function private.push_parents(p_family uuid, p_title text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  for pid in select id from profiles where family_id = p_family and role = 'PARENT' loop
    perform private.push_send(pid, p_title, p_body);
  end loop;
end $$;

-- ② 그때그때 알림 (트리거). 트리거 안에서도 오류를 삼켜 원래 저장은 꼭 됨
create or replace function private.on_chore_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare nick text;
begin
  begin
    if tg_op = 'INSERT' then
      select nickname into nick from profiles where id = new.child_id;
      perform private.push_parents(new.family_id, '🧹 집안일',
        format('%s: %s 했어요 (%s). 확인해 주세요', nick, new.chore_name, private.won(new.amount)));
    elsif old.status = 'SUBMITTED' and new.status = 'APPROVED' then
      perform private.push_send(new.child_id, '🧹 집안일', case when new.amount <> 0
        then format('%s 확인했어요. 용돈 %s이 들어왔어요', new.chore_name, private.won(new.amount))
        else format('%s 확인했어요', new.chore_name) end);
    elsif old.status = 'SUBMITTED' and new.status = 'REJECTED' then
      perform private.push_send(new.child_id, '🧹 집안일',
        private.eul(new.chore_name) || ' 다시 해 볼까요?' || coalesce(' ' || nullif(new.parent_note, ''), ''));
    end if;
  exception when others then
    raise warning '집안일 알림 실패: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists push_chore_log on chore_logs;
create trigger push_chore_log after insert or update of status on chore_logs
  for each row execute function private.on_chore_log();

-- 용돈 기록. 집안일 승인(CHORE)은 위 승인 알림 하나로 끝 → 여기서는 건너뜀
create or replace function private.on_money() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    if new.kind = 'CHORE' then return null; end if;
    perform private.push_send(new.child_id, '💰 용돈', case
      when new.kind = 'SPEND' then format('%s %s을 적었어요', new.reason, private.won(new.delta))
      when new.kind = 'ALLOWANCE' then format('용돈 %s이 들어왔어요', private.won(new.delta))
      else format('용돈 %s이 들어왔어요 (%s)', private.won(new.delta), new.reason) end);
  exception when others then
    raise warning '용돈 알림 실패: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists push_money on money_ledger;
create trigger push_money after insert on money_ledger
  for each row execute function private.on_money();

-- 저녁 7시: 오늘 공부가 남은 아이(유치원 빼고)
create or replace function private.push_kids_evening() returns void
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  for c in select p.id, count(t.id) n from profiles p
             join study_tasks t on t.child_id = p.id and t.due_date = kst_today() and t.status in ('PENDING', 'REJECTED')
            where p.role = 'CHILD' and p.level_type <> 'KINDER' and exists (select 1 from push_subs s where s.user_id = p.id)
            group by p.id loop
    perform private.push_send(c.id, '📚 오늘 공부', format('오늘 공부가 %s개 남았어요', c.n));
  end loop;
end $$;

-- 밤 9시: 부모에게 "첫째 3/4, 둘째 2/2 · 확인할 것 2개". 오늘 할 일도 확인할 것도 없으면 안 보냄
create or replace function private.push_parents_evening() returns void
language plpgsql security definer set search_path = public as $$
declare f uuid; kids text; chk int;
begin
  for f in select distinct p.family_id from profiles p join push_subs s on s.user_id = p.id where p.role = 'PARENT' loop
    select string_agg(format('%s %s/%s', nickname, done, total), ', ' order by (level_type = 'KINDER'), grade desc nulls last)
      into kids
      from (select p.nickname, p.level_type, p.grade, count(*) total, count(*) filter (where t.status in ('SUBMITTED', 'APPROVED')) done
              from profiles p join study_tasks t on t.child_id = p.id and t.due_date = kst_today()
             where p.family_id = f and p.role = 'CHILD' group by p.id) x;
    select (select count(*) from study_tasks where family_id = f and status = 'SUBMITTED')
         + (select count(*) from chore_logs where family_id = f and status = 'SUBMITTED') into chk;
    if kids is null and chk = 0 then continue; end if;
    perform private.push_parents(f, '🌙 오늘 정리',
      concat_ws(' · ', kids, case when chk > 0 then format('확인할 것 %s개', chk) end));
  end loop;
end $$;

-- 매시간: 푸시 서버가 "없는 기기"(410)라고 한 등록을 지움, 하루 지난 보낸 기록 정리
create or replace function private.push_cleanup() returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  delete from push_subs where id in (
    select s.sub_id from private.push_sent s join net._http_response r on r.id = s.request_id where r.status_code = 410);
  delete from private.push_sent where sent_at < now() - interval '1 day';
end $$;

revoke all on all functions in schema private from public, anon, authenticated;

-- ③ 앱에서 부르는 함수 (로그인한 사람만)
-- 이 기기 등록: 같은 기기가 다른 계정에 있던 등록은 지우고 지금 사람으로
create or replace function public.push_register(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from profiles where id = auth.uid()) then raise exception '로그인이 필요해요'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 50 then raise exception '기기 정보가 이상해요'; end if;
  delete from push_subs where endpoint = p_endpoint;
  insert into push_subs (user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth);
end $$;

-- 이 기기 등록 지우기 (알림 끄기·로그아웃). 자기 등록만 지움
create or replace function public.push_unregister(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = p_endpoint and user_id = auth.uid() $$;

-- 시험 알림: 내 기기 수를 돌려줌. 비밀 값을 아직 안 넣었으면 -1
create or replace function public.push_test() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not exists (select 1 from private.push_config where key = 'secret' and value <> '여기에') then return -1; end if;
  select count(*) into n from push_subs where user_id = auth.uid();
  perform private.push_send(auth.uid(), '🔔 시험 알림', '알림이 잘 와요!');
  return n;
end $$;

revoke execute on function public.push_register(text, text, text), public.push_unregister(text), public.push_test() from public, anon;
grant execute on function public.push_register(text, text, text), public.push_unregister(text), public.push_test() to authenticated;

-- ④ 예약 작업 (pg_cron 은 UTC: 한국 19시 = 10:00, 21시 = 12:00). 같은 이름이 있으면 지우고 다시 만들어 겹치지 않음
select cron.unschedule(jobid) from cron.job where jobname in ('push_kids_19', 'push_parents_21', 'push_cleanup');
select cron.schedule('push_kids_19', '0 10 * * *', 'select private.push_kids_evening()');
select cron.schedule('push_parents_21', '0 12 * * *', 'select private.push_parents_evening()');
select cron.schedule('push_cleanup', '30 * * * *', 'select private.push_cleanup()');

-- ⑤ 비밀 값 넣기: 아래 '여기에' 를 make-keys 로 만든 PUSH_SECRET 값으로 바꿔서 실행 (주소는 그대로)
--    이미 넣은 뒤 다시 실행할 때 '여기에' 그대로 두면 넣었던 값은 바뀌지 않음
insert into private.push_config (key, value) values
  ('url', 'https://lively-disk-4a82.lhs1945.workers.dev/api/push'),
  ('secret', '여기에')
on conflict (key) do update set value = excluded.value where excluded.value <> '여기에';

notify pgrst, 'reload schema';
-- 끝. 마지막에 표가 나오거나 "Success" 가 나오면 정상
