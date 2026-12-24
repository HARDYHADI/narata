-- 밸런스 게임 권한 테스트. 빈 임시 Postgres 에서만 실행한다(운영 DB 금지).
--   cat supabase/tests/auth_stub.sql supabase/migrations/20261224050000_balance_game.sql \
--       supabase/tests/balance_rls.sql | psql -v ON_ERROR_STOP=1 <임시 DB>
begin;
insert into auth.users (id) select (n || '0000000-0000-0000-0000-000000000000')::uuid from generate_series(1, 4) n;
insert into auth.identities values
  ('10000000-0000-0000-0000-000000000000', 'google', '{"email":"Kim@example.com"}'),
  ('20000000-0000-0000-0000-000000000000', 'google', '{"email":"lee@example.com"}'),
  ('30000000-0000-0000-0000-000000000000', 'google', '{"email":"stranger@example.com"}'),
  ('40000000-0000-0000-0000-000000000000', 'email', '{"email":"kim@example.com"}');
insert into public.balance_member values ('kim@example.com', '김'), ('lee@example.com', '이');

create function pg_temp.login(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', n || '0000000-0000-0000-0000-000000000000')::text, true)
$$;
create function pg_temp.check_that(ok boolean, label text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAIL: %', label; end if; raise notice 'ok: %', label; end $$;
create function pg_temp.denied(statement text, label text) returns void language plpgsql as $$
begin
  begin execute statement;
  exception when insufficient_privilege then raise notice 'ok: %', label; return; end;
  raise exception 'FAIL (허용됨): %', label;
end $$;

set local role authenticated;
select pg_temp.login(1);
insert into public.balance_game (question, option_a, option_b) values ('질문', '가', '나');
select set_config('test.game', (select id::text from public.balance_game), true);
select pg_temp.denied(format('insert into public.balance_comment (game_id, body) values (%L, ''x'')', current_setting('test.game')), '고르기 전 댓글 작성 차단');
insert into public.balance_vote (game_id, choice) values (current_setting('test.game')::uuid, 'A');
insert into public.balance_comment (game_id, body) values (current_setting('test.game')::uuid, '김의 댓글');
select pg_temp.denied('select * from public.balance_member', '멤버도 이메일 명단 조회 불가');
select pg_temp.denied(format('insert into public.balance_vote (game_id, user_id, choice) values (%L, ''20000000-0000-0000-0000-000000000000'', ''B'')', current_setting('test.game')), '남의 이름으로 투표 차단');

select pg_temp.login(2);
select pg_temp.check_that((select count(*) from public.balance_game) = 1, '친구는 문제를 본다');
select pg_temp.check_that((select count(*) from public.balance_vote) = 0, '고르기 전 남의 선택 숨김');
select pg_temp.check_that((select count(*) from public.balance_comment) = 0, '고르기 전 댓글 숨김');
insert into public.balance_vote (game_id, choice) values (current_setting('test.game')::uuid, 'A');
insert into public.balance_vote (game_id, choice) values (current_setting('test.game')::uuid, 'B')
  on conflict (game_id, user_id) do update set game_id = excluded.game_id, choice = excluded.choice;
select pg_temp.check_that((select string_agg(choice, '' order by choice) from public.balance_vote) = 'AB', '고른 뒤 공개, 선택 변경 가능');
select pg_temp.check_that((select count(*) from public.balance_comment) = 1, '고른 뒤 댓글 공개');
update public.balance_vote set choice = 'B';
delete from public.balance_comment;
delete from public.balance_game;
select pg_temp.check_that((select count(*) from public.balance_vote where choice = 'A') = 1, '남의 선택 변경 불가');
select pg_temp.check_that((select count(*) from public.balance_comment) = 1 and (select count(*) from public.balance_game) = 1, '남의 글 삭제 불가');

select pg_temp.login(3);
select pg_temp.check_that((select count(*) from public.balance_game) = 0 and (select count(*) from public.balance_member_names()) = 0, '명단에 없는 계정은 아무것도 못 본다');
select pg_temp.denied('insert into public.balance_game (question, option_a, option_b) values (''q'', ''a'', ''b'')', '명단에 없는 계정 쓰기 차단');
select pg_temp.denied(format('insert into public.balance_vote (game_id, choice) values (%L, ''A'')', current_setting('test.game')), '명단에 없는 계정 투표 차단');
select pg_temp.login(4);
select pg_temp.check_that(not public.is_balance_member(), '이메일 가입으로 친구 주소 사칭 불가');

set local role anon;
select pg_temp.denied('select * from public.balance_game', '비로그인 조회 차단');
select pg_temp.denied('select public.is_balance_member()', '비로그인 함수 호출 차단');
rollback;
