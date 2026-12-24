-- 대나무숲: 멤버끼리 보는 익명 게시판.
-- 글쓴이를 저장하지 않는다. 글을 쓸 때 삭제 키를 한 번 돌려주고, 그 키를 가진 사람만 지울 수 있다.

create table public.bamboo_post (
  id uuid primary key default gen_random_uuid(),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  delete_key_hash text not null,
  created_at timestamptz not null default now()
);
create index bamboo_post_created_at_idx on public.bamboo_post (created_at desc);

alter table public.bamboo_post enable row level security;
revoke all on public.bamboo_post from public, anon, authenticated;
grant select (id, body, created_at) on public.bamboo_post to authenticated;

create policy "멤버만 읽기" on public.bamboo_post for select to authenticated
  using ((select public.is_balance_member()));

create function public.create_bamboo_post(p_body text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  delete_key text := gen_random_uuid()::text;
  post_id uuid;
begin
  if not public.is_balance_member() then
    raise exception '멤버만 글을 쓸 수 있습니다' using errcode = '42501';
  end if;
  insert into public.bamboo_post (body, delete_key_hash)
  values (btrim(p_body), encode(sha256(convert_to(delete_key, 'UTF8')), 'hex'))
  returning id into post_id;
  return jsonb_build_object('id', post_id, 'delete_key', delete_key);
end;
$$;

-- 지웠으면 true, 글이 없거나 키가 다르면 false.
create function public.delete_bamboo_post(p_id uuid, p_delete_key text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_balance_member() then
    raise exception '멤버만 글을 지울 수 있습니다' using errcode = '42501';
  end if;
  delete from public.bamboo_post
  where id = p_id and delete_key_hash = encode(sha256(convert_to(p_delete_key, 'UTF8')), 'hex');
  return found;
end;
$$;

revoke execute on function public.create_bamboo_post(text), public.delete_bamboo_post(uuid, text) from public, anon;
grant execute on function public.create_bamboo_post(text), public.delete_bamboo_post(uuid, text) to authenticated;
