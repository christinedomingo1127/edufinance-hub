-- Run this entire script in Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Community member',
  role text not null default 'Students'
    check (role in ('Students','Educators','Finance Professionals')),
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  body text not null check (char_length(body) between 3 and 3000),
  category text not null check (category in ('Students','Educators','Finance Professionals')),
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);

-- Automatically create a profile after a new auth user registers.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles(id,full_name,role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name','Community member'),
    case when new.raw_user_meta_data->>'role' in ('Students','Educators','Finance Professionals')
      then new.raw_user_meta_data->>'role' else 'Students' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;

create policy "Profiles are viewable by everyone" on public.profiles for select using (true);
create policy "Users can update own profile" on public.profiles for update to authenticated using (auth.uid()=id) with check (auth.uid()=id);
create policy "Posts are viewable by everyone" on public.posts for select using (true);
create policy "Signed-in users can create own posts" on public.posts for insert to authenticated with check (auth.uid()=author_id);
create policy "Authors can update own posts" on public.posts for update to authenticated using (auth.uid()=author_id) with check (auth.uid()=author_id);
create policy "Authors can delete own posts" on public.posts for delete to authenticated using (auth.uid()=author_id);
create policy "Comments are viewable by everyone" on public.comments for select using (true);
create policy "Signed-in users can comment as themselves" on public.comments for insert to authenticated with check (auth.uid()=author_id);
create policy "Authors can delete own comments" on public.comments for delete to authenticated using (auth.uid()=author_id);
create policy "Likes are viewable by everyone" on public.likes for select using (true);
create policy "Users can like as themselves" on public.likes for insert to authenticated with check (auth.uid()=user_id);
create policy "Users can remove own likes" on public.likes for delete to authenticated using (auth.uid()=user_id);

grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.posts, public.comments, public.likes to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert, update, delete on public.posts to authenticated;
grant insert, delete on public.comments to authenticated;
grant insert, delete on public.likes to authenticated;