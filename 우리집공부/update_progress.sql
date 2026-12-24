-- 추가분: 셋째 스티커·동화책 읽은 횟수를 인터넷에도 저장 (2026-12-25)
-- Supabase SQL Editor 에서 실행. 여러 번 실행해도 안전, 가족 데이터를 지우거나 바꾸지 않음
-- 기기 기록(localStorage)이 원본이고, 이 표는 합친 사본. 합칠 때 스티커 = 합집합, 책 횟수 = 큰 값 → 절대 줄지 않음

-- ① 표: 아이마다 한 줄 (id = 아이 프로필 id)
create table if not exists kid_progress (
  id         uuid primary key references profiles(id) on delete cascade,
  family_id  uuid not null references families(id) on delete cascade,
  stickers   text[] not null default '{}',
  books      jsonb  not null default '{}',
  updated_at timestamptz not null default now(),
  constraint kid_progress_size check (cardinality(stickers) <= 300 and octet_length(books::text) <= 20000)
);

-- ② 읽기: 본인, 같은 가족 부모. 직접 쓰기 정책 없음 → progress_sync 함수로만
alter table kid_progress enable row level security;
drop policy if exists kp_select on kid_progress;
create policy kp_select on kid_progress for select
  using (id = auth.uid() or (family_id = my_family() and is_parent()));
revoke all on kid_progress from public, anon, authenticated;
grant select on kid_progress to authenticated;

-- ③ 기기 기록을 받아 합치고, 합친 결과를 돌려줌 (로그인한 본인 것만)
--    p_stickers: 스티커 영어 이름 목록, p_books: {"책id": 다 읽은 횟수}
create or replace function progress_sync(p_stickers text[], p_books jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  fam uuid;
  k text; v jsonb;
  r kid_progress;
begin
  select family_id into fam from profiles where id = auth.uid();
  if fam is null then raise exception '로그인이 필요해요'; end if;

  -- 받는 값 검사: 모양·개수·글자 길이·숫자 범위
  p_stickers := coalesce(p_stickers, '{}');
  p_books := coalesce(p_books, '{}');
  if cardinality(p_stickers) > 200 then raise exception '스티커가 너무 많아요'; end if;
  if exists (select 1 from unnest(p_stickers) s where s is null or s !~ '^[a-z0-9_-]{1,40}$') then
    raise exception '스티커 이름이 이상해요';
  end if;
  if jsonb_typeof(p_books) <> 'object' then raise exception '책 기록 모양이 이상해요'; end if;
  if (select count(*) from jsonb_object_keys(p_books)) > 200 then raise exception '책이 너무 많아요'; end if;
  for k, v in select * from jsonb_each(p_books) loop
    if k !~ '^[A-Za-z0-9_-]{1,60}$' or jsonb_typeof(v) <> 'number'
       or v::numeric <> trunc(v::numeric) or v::numeric < 0 or v::numeric > 100000 then
      raise exception '책 기록이 이상해요';
    end if;
  end loop;

  -- 합치기: 한 문장 안에서 줄을 잠그고 합치므로 동시에 불려도 안 잃음
  insert into kid_progress as t (id, family_id, stickers, books)
  values (auth.uid(), fam,
          array(select s from unnest(p_stickers) with ordinality u(s, n) group by s order by min(n)),
          p_books)
  on conflict (id) do update set
    stickers = array(select s from unnest(t.stickers || excluded.stickers) with ordinality u(s, n)
                     group by s order by min(n)),
    books = (select coalesce(jsonb_object_agg(key, m), '{}') from (
               select key, max(value::numeric) as m
               from (select * from jsonb_each(t.books) union all select * from jsonb_each(excluded.books)) b
               group by key) x),
    updated_at = now()
  returning * into r;

  return jsonb_build_object('stickers', to_jsonb(r.stickers), 'books', r.books);
end $$;

revoke execute on function progress_sync(text[], jsonb) from public, anon;
grant execute on function progress_sync(text[], jsonb) to authenticated;

notify pgrst, 'reload schema';
