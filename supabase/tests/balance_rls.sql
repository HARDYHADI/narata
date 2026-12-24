-- 밸런스 게임 권한 테스트. `npm run test:db` 가 임시 DB 에서 실행한다(운영 DB 금지).
begin;
insert into auth.users (id) select (n || '0000000-0000-0000-0000-000000000000')::uuid from generate_series(1, 4) n;
insert into auth.identities values
  ('10000000-0000-0000-0000-000000000000', 'google', '{"email":"kim@example.com","full_name":" 김철수 "}'),
  ('20000000-0000-0000-0000-000000000000', 'google', '{"email":"lee@example.com","name":"아주아주아주아주아주아주 긴 이름을 쓰는 사람"}'),
  ('30000000-0000-0000-0000-000000000000', 'google', '{"email":"stranger@example.com"}'),
  ('40000000-0000-0000-0000-000000000000', 'email', '{"email":"kim@example.com"}');

update public.balance_invite set code_hash = encode(sha256(convert_to('초대코드', 'UTF8')), 'hex');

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
select pg_temp.check_that(not public.is_balance_member(), '들어오기 전에는 멤버가 아니다');
select pg_temp.check_that(not public.join_balance() and not public.join_balance('') and not public.join_balance('틀린코드'), '초대 코드가 없거나 틀리면 등록 불가');
select pg_temp.check_that(not public.is_balance_member() and (select count(*) from public.balance_member_names()) = 0, '거절된 계정은 멤버로 남지 않는다');
select pg_temp.denied('select public.create_balance_invite()', '멤버가 아니면 초대 링크를 못 만든다');
select pg_temp.denied('select * from public.balance_invite', '초대 코드 해시 조회 불가');
select pg_temp.denied('update public.balance_invite set code_hash = ''x''', '초대 코드 변경 불가');
select pg_temp.check_that(public.join_balance('초대코드'), '초대 코드가 맞으면 등록');
select set_config('test.invite', public.create_balance_invite(), true);
select pg_temp.check_that(char_length(current_setting('test.invite')) = 32 and public.create_balance_invite() <> current_setting('test.invite'), '멤버는 매번 새 초대 코드를 만든다');
select pg_temp.check_that(public.join_balance() and public.join_balance('틀린코드'), '등록된 멤버는 초대 코드 없이도 통과');
select pg_temp.check_that((select string_agg(name, ',') from public.balance_member_names()) = '김철수', '구글 이름으로 한 번만 등록');
select pg_temp.denied('insert into public.balance_member (user_id, name) values (auth.uid(), ''사칭'')', '멤버 테이블 직접 쓰기 차단');
insert into public.balance_game (question, option_a, option_b) values ('질문', '가', '나');
select set_config('test.game', (select id::text from public.balance_game), true);
select pg_temp.denied(format('insert into public.balance_comment (game_id, body) values (%L, ''x'')', current_setting('test.game')), '고르기 전 댓글 작성 차단');
insert into public.balance_vote (game_id, choice) values (current_setting('test.game')::uuid, 'A');
insert into public.balance_comment (game_id, body) values (current_setting('test.game')::uuid, '김의 댓글');
select pg_temp.denied('select * from public.balance_member', '멤버 테이블 직접 조회 불가');
select pg_temp.denied(format('insert into public.balance_vote (game_id, user_id, choice) values (%L, ''20000000-0000-0000-0000-000000000000'', ''B'')', current_setting('test.game')), '남의 이름으로 투표 차단');

select pg_temp.login(2);
select pg_temp.check_that(public.join_balance(current_setting('test.invite')), '멤버가 만든 코드로 등록, 긴 이름도 등록된다');
select pg_temp.check_that((select max(char_length(name)) from public.balance_member_names()) <= 20, '이름은 20자로 자른다');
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
select pg_temp.check_that((select count(*) from public.balance_game) = 0 and (select count(*) from public.balance_member_names()) = 0, '등록 전 계정은 아무것도 못 본다');
select pg_temp.denied('insert into public.balance_game (question, option_a, option_b) values (''q'', ''a'', ''b'')', '등록 전 계정 쓰기 차단');
select pg_temp.denied(format('insert into public.balance_vote (game_id, choice) values (%L, ''A'')', current_setting('test.game')), '등록 전 계정 투표 차단');
select pg_temp.check_that(public.join_balance('초대코드'), '새 링크를 만들어도 이전 링크로 등록된다(이름 정보가 없어도)');
select pg_temp.check_that((select count(*) from public.balance_game) = 1, '등록하면 바로 문제를 본다');
select pg_temp.login(4);
select pg_temp.check_that(not public.join_balance('초대코드') and not public.is_balance_member(), '구글이 아닌 계정은 등록 불가');
select pg_temp.check_that((select count(*) from public.balance_game) = 0, '구글이 아닌 계정은 문제를 못 본다');

select pg_temp.denied('select public.create_bamboo_post(''x'')', '멤버가 아니면 대나무숲에 못 쓴다');

select pg_temp.login(1);
select set_config('test.post', public.create_bamboo_post(' 비밀 ')::text, true);
select pg_temp.denied('select * from public.bamboo_post', '삭제 키 해시 조회 불가');
select pg_temp.denied('insert into public.bamboo_post (body, delete_key_hash) values (''x'', ''x'')', '대나무숲 직접 쓰기 차단');
select pg_temp.denied('delete from public.bamboo_post', '대나무숲 직접 삭제 차단');
select pg_temp.login(2);
select pg_temp.check_that((select string_agg(body, ',') from public.bamboo_post) = '비밀', '멤버는 대나무숲 글을 읽는다');
select pg_temp.check_that(not public.delete_bamboo_post((select id from public.bamboo_post), '틀린키'), '삭제 키가 다르면 못 지운다');
select public.set_bamboo_reaction((select id from public.bamboo_post), '🔥', true);
select public.set_bamboo_reaction((select id from public.bamboo_post), '🔥', true);
select pg_temp.check_that((select total = 1 and mine from public.bamboo_reactions()), '공감은 한 사람이 한 번만 센다');
select pg_temp.denied('select * from public.bamboo_reaction', '누가 공감했는지 조회 불가');
select pg_temp.denied('insert into public.bamboo_reaction (post_id, user_id, emoji) select id, ''10000000-0000-0000-0000-000000000000'', ''🔥'' from public.bamboo_post', '남의 이름으로 공감 차단');
do $$ begin
  perform public.set_bamboo_reaction((select id from public.bamboo_post), '💩', true);
  raise exception 'FAIL: 정하지 않은 이모지가 저장됨';
exception when check_violation then raise notice 'ok: 정해 둔 이모지만 공감 가능';
end $$;
select pg_temp.login(1);
select pg_temp.check_that((select total = 1 and not mine from public.bamboo_reactions()), '남의 공감은 개수만 보인다');
select public.set_bamboo_reaction((select id from public.bamboo_post), '🔥', false);
select pg_temp.check_that((select total from public.bamboo_reactions()) = 1, '남의 공감은 취소할 수 없다');
select public.set_bamboo_reaction((select id from public.bamboo_post), '🔥', true);
select pg_temp.check_that((select total = 2 and mine from public.bamboo_reactions()), '여러 사람의 공감을 더한다');
select public.set_bamboo_reaction((select id from public.bamboo_post), '🔥', false);
select pg_temp.check_that((select total = 1 and not mine from public.bamboo_reactions()), '내 공감을 취소한다');
select pg_temp.login(4);
select pg_temp.check_that((select count(*) from public.bamboo_reactions()) = 0, '멤버가 아니면 공감 수를 못 본다');
select pg_temp.denied(format('select public.set_bamboo_reaction(%L, ''🔥'', true)', current_setting('test.post')::jsonb->>'id'), '멤버가 아니면 공감할 수 없다');
select pg_temp.check_that((select count(id) from public.bamboo_post) = 0, '멤버가 아니면 대나무숲을 못 읽는다');
select pg_temp.denied(format('select public.delete_bamboo_post(%L, %L)', current_setting('test.post')::jsonb->>'id', current_setting('test.post')::jsonb->>'delete_key'), '멤버가 아니면 키가 있어도 못 지운다');
select pg_temp.login(1);
select pg_temp.check_that(public.delete_bamboo_post((current_setting('test.post')::jsonb->>'id')::uuid, current_setting('test.post')::jsonb->>'delete_key'), '삭제 키가 맞으면 지운다');
select pg_temp.check_that((select count(id) from public.bamboo_post) = 0 and (select count(*) from public.bamboo_reactions()) = 0, '지운 글과 공감은 남지 않는다');

set local role anon;
select pg_temp.denied('select id from public.bamboo_post', '비로그인 대나무숲 조회 차단');
select pg_temp.denied('select * from public.bamboo_reactions()', '비로그인 공감 조회 차단');
select pg_temp.denied('select public.set_bamboo_reaction(gen_random_uuid(), ''🔥'', true)', '비로그인 공감 차단');
select pg_temp.denied('select public.create_bamboo_post(''x'')', '비로그인 대나무숲 쓰기 차단');
select pg_temp.denied('select * from public.balance_game', '비로그인 조회 차단');
select pg_temp.denied('select public.is_balance_member()', '비로그인 함수 호출 차단');
select pg_temp.denied('select public.join_balance(''초대코드'')', '비로그인 등록 차단');
select pg_temp.denied('select public.create_balance_invite()', '비로그인 초대 링크 생성 차단');
select pg_temp.denied('select * from public.balance_invite', '비로그인 초대 코드 조회 차단');
rollback;
