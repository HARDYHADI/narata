-- 최종 스키마 테스트. `npm run test:db` 가 임시 DB 에서 실행한다(운영 DB 금지).
-- 옛 테이블이 남거나, 검토 없이 새 테이블·함수가 public 에 생기면 실패한다.
begin;
do $$
declare
  relations text; functions text; types text; unprotected text;
begin
  select string_agg(relname, ',' order by relname) into relations from pg_class
    where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm', 'S', 'f');
  if relations is distinct from 'balance_comment,balance_game,balance_invite,balance_member,balance_vote,bamboo_post,bamboo_reaction' then
    raise exception 'FAIL: 예상과 다른 테이블: %', relations;
  end if;
  raise notice 'ok: 정해 둔 테이블만 있음';

  select string_agg(proname, ',' order by proname) into functions from pg_proc
    where pronamespace = 'public'::regnamespace;
  if functions is distinct from 'balance_member_names,bamboo_reactions,create_balance_invite,create_bamboo_post,delete_bamboo_post,has_balance_vote,is_balance_member,join_balance,set_bamboo_reaction' then
    raise exception 'FAIL: 예상과 다른 함수: %', functions;
  end if;
  raise notice 'ok: 정해 둔 함수만 있음';

  select string_agg(typname, ',') into types from pg_type
    where typnamespace = 'public'::regnamespace and typtype in ('e', 'd');
  if types is not null then raise exception 'FAIL: 남은 타입: %', types; end if;

  select string_agg(relname, ',') into unprotected from pg_class
    where relnamespace = 'public'::regnamespace and relkind = 'r'
      and (not relrowsecurity or has_any_column_privilege('anon', oid, 'select, insert, update'));
  if unprotected is not null then raise exception 'FAIL: 비로그인에게 열린 테이블: %', unprotected; end if;
  raise notice 'ok: 비로그인 접근 없음, RLS 켜짐';
end $$;

-- 옛 profile 을 만들던 가입 트리거가 남아 있으면 여기서 실패한다.
insert into auth.users (id, email) values ('90000000-0000-0000-0000-000000000000', 'new@example.com');
do $$ begin raise notice 'ok: 신규 가입 동작'; end $$;
rollback;
