-- 친구 전용 밸런스 게임.
-- 접근 권한은 balance_member 명단 + 구글 로그인으로만 결정한다.
-- 명단(실제 이메일)은 저장소에 커밋하지 않고 Supabase SQL Editor 에서 넣는다.

create table public.balance_member (
  email text primary key check (email = lower(btrim(email)) and email <> ''),
  name text not null unique check (char_length(btrim(name)) between 1 and 20)
);

create table public.balance_game (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 1 and 100),
  option_a text not null check (char_length(btrim(option_a)) between 1 and 60),
  option_b text not null check (char_length(btrim(option_b)) between 1 and 60),
  created_at timestamptz not null default now(),
  check (btrim(option_a) <> btrim(option_b))
);

create table public.balance_vote (
  game_id uuid not null references public.balance_game(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  choice text not null check (choice in ('A', 'B')),
  primary key (game_id, user_id)
);

create table public.balance_comment (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.balance_game(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index balance_game_created_at_idx on public.balance_game (created_at desc);
create index balance_game_author_id_idx on public.balance_game (author_id);
create index balance_vote_user_id_idx on public.balance_vote (user_id);
create index balance_comment_game_id_idx on public.balance_comment (game_id, created_at);
create index balance_comment_user_id_idx on public.balance_comment (user_id);

-- 이메일은 구글이 확인한 identity 에서만 읽는다. 이메일/비밀번호 가입으로
-- 친구 주소를 사칭하거나 user_metadata 를 고쳐도 통과하지 못한다.
create function public.is_balance_member()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from auth.identities i
    join public.balance_member m on m.email = lower(i.identity_data->>'email')
    where i.user_id = auth.uid() and i.provider = 'google'
  );
$$;

-- balance_vote 의 정책이 자기 테이블을 다시 읽으면 재귀가 되므로 함수로 분리한다.
create function public.has_balance_vote(p_game_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.balance_vote
    where game_id = p_game_id and user_id = auth.uid()
  );
$$;

-- 이메일은 빼고 표시 이름만 멤버에게 돌려준다.
create function public.balance_member_names()
returns table (user_id uuid, name text)
language sql stable security definer set search_path = ''
as $$
  select i.user_id, m.name
  from auth.identities i
  join public.balance_member m on m.email = lower(i.identity_data->>'email')
  where i.provider = 'google' and public.is_balance_member();
$$;

alter table public.balance_member enable row level security;
alter table public.balance_game enable row level security;
alter table public.balance_vote enable row level security;
alter table public.balance_comment enable row level security;

create policy "members read games" on public.balance_game
  for select to authenticated using ((select public.is_balance_member()));
create policy "members add games" on public.balance_game
  for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_balance_member()));
create policy "authors delete games" on public.balance_game
  for delete to authenticated
  using (author_id = (select auth.uid()) and (select public.is_balance_member()));

-- 고르기 전에는 남의 선택과 댓글을 볼 수 없다.
create policy "voters read votes" on public.balance_vote
  for select to authenticated
  using ((select public.is_balance_member())
    and (user_id = (select auth.uid()) or public.has_balance_vote(game_id)));
create policy "members vote" on public.balance_vote
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_balance_member()));
create policy "members change own vote" on public.balance_vote
  for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_balance_member()))
  with check (user_id = (select auth.uid()) and (select public.is_balance_member()));

create policy "voters read comments" on public.balance_comment
  for select to authenticated
  using ((select public.is_balance_member()) and public.has_balance_vote(game_id));
create policy "voters add comments" on public.balance_comment
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_balance_member())
    and public.has_balance_vote(game_id));
create policy "authors delete comments" on public.balance_comment
  for delete to authenticated
  using (user_id = (select auth.uid()) and (select public.is_balance_member()));

revoke all on public.balance_member, public.balance_game, public.balance_vote,
  public.balance_comment from public, anon, authenticated;
grant select, delete on public.balance_game, public.balance_comment to authenticated;
grant insert (question, option_a, option_b) on public.balance_game to authenticated;
grant insert (game_id, body) on public.balance_comment to authenticated;
grant select on public.balance_vote to authenticated;
grant insert (game_id, choice), update (game_id, choice) on public.balance_vote to authenticated;
grant all on public.balance_member, public.balance_game, public.balance_vote,
  public.balance_comment to service_role;

revoke execute on function public.is_balance_member(), public.has_balance_vote(uuid),
  public.balance_member_names() from public, anon;
grant execute on function public.is_balance_member(), public.has_balance_vote(uuid),
  public.balance_member_names() to authenticated;
