-- 대나무숲 공감 이모지. 한 사람이 이모지마다 한 번씩 누른다.
-- 중복을 막으려고 누른 사람을 저장하지만, 밖으로는 개수와 내가 눌렀는지만 알려준다.

create table public.bamboo_reaction (
  post_id uuid not null references public.bamboo_post(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (emoji in ('😂', '😢', '🔥')),
  primary key (post_id, user_id, emoji)
);
alter table public.bamboo_reaction enable row level security; -- 정책 없음: 아래 함수로만 다룬다
revoke all on public.bamboo_reaction from public, anon, authenticated;

create function public.bamboo_reactions()
returns table (post_id uuid, emoji text, total bigint, mine boolean)
language sql stable security definer set search_path = ''
as $$
  select r.post_id, r.emoji, count(*), bool_or(r.user_id = auth.uid())
  from public.bamboo_reaction r
  where (select public.is_balance_member())
  group by r.post_id, r.emoji;
$$;

-- 공감을 켜거나 끈다. 같은 요청을 여러 번 보내도 결과가 같다.
create function public.set_bamboo_reaction(p_post_id uuid, p_emoji text, p_on boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_balance_member() then
    raise exception '멤버만 공감할 수 있습니다' using errcode = '42501';
  end if;
  if p_on then
    insert into public.bamboo_reaction (post_id, user_id, emoji)
    values (p_post_id, auth.uid(), p_emoji)
    on conflict do nothing;
  else
    delete from public.bamboo_reaction
    where post_id = p_post_id and user_id = auth.uid() and emoji = p_emoji;
  end if;
end;
$$;

revoke execute on function public.bamboo_reactions(), public.set_bamboo_reaction(uuid, text, boolean) from public, anon;
grant execute on function public.bamboo_reactions(), public.set_bamboo_reaction(uuid, text, boolean) to authenticated;
