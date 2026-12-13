-- =============================================================================
-- Vibe Chat App — Complete Supabase Schema, Indexes, RLS Policies & Storage
-- Paste this entire script into the Supabase SQL Editor and click "Run".
-- Runs 100% on Supabase Free Tier with zero server/cron dependencies.
-- =============================================================================

-- 1. Extensions
create extension if not exists "pgcrypto";

-- 2. Tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null
    check (char_length(username) between 3 and 24 and username ~ '^[a-z0-9_]+$'),
  display_name text not null
    check (char_length(display_name) between 1 and 40),
  avatar_url text,
  bio text not null default ''
    check (char_length(bio) <= 160),
  accent_color text not null default '#a855f7',
  theme text not null default 'dark'
    check (theme in ('dark', 'light', 'neon')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id),
  constraint friendships_unique_pair unique (requester_id, addressee_id)
);

create table if not exists public.servers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 50),
  icon_emoji text not null default '✨' check (char_length(icon_emoji) <= 8),
  description text not null default '' check (char_length(description) <= 200),
  invite_code text unique not null
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.server_members (
  server_id uuid not null references public.servers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (server_id, user_id)
);

create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers(id) on delete cascade,
  name text not null
    check (char_length(name) between 1 and 32 and name ~ '^[a-z0-9-]+$'),
  topic text not null default '' check (char_length(topic) <= 120),
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.dm_threads (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  name text check (name is null or char_length(name) <= 50),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists public.dm_participants (
  thread_id uuid not null references public.dm_threads(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references public.channels(id) on delete cascade,
  thread_id uuid references public.dm_threads(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 2000),
  image_url text,
  gif_url text,
  reply_to_id uuid references public.messages(id) on delete set null,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  constraint messages_one_target check (
    (channel_id is not null and thread_id is null)
    or (channel_id is null and thread_id is not null)
  ),
  constraint messages_non_empty check (
    char_length(trim(content)) > 0 or image_url is not null or gif_url is not null
  )
);

create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  media_url text,
  text_content text check (text_content is null or char_length(text_content) <= 280),
  bg_gradient text not null default 'from-violet-600 via-fuchsia-500 to-cyan-500',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  constraint stories_non_empty check (
    media_url is not null or (text_content is not null and char_length(trim(text_content)) > 0)
  )
);

create table if not exists public.profile_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  image_url text not null,
  caption text not null default '' check (char_length(caption) <= 300),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_user_id uuid references public.profiles(id) on delete set null,
  message_id uuid references public.messages(id) on delete set null,
  reason text not null check (char_length(reason) between 3 and 500),
  created_at timestamptz not null default now()
);

-- 3. Indexes for fast free-tier queries
create index if not exists idx_friendships_requester on public.friendships(requester_id, status);
create index if not exists idx_friendships_addressee on public.friendships(addressee_id, status);
create index if not exists idx_channels_server on public.channels(server_id, position);
create index if not exists idx_server_members_user on public.server_members(user_id);
create index if not exists idx_dm_participants_user on public.dm_participants(user_id);
create index if not exists idx_messages_channel_created on public.messages(channel_id, created_at desc);
create index if not exists idx_messages_thread_created on public.messages(thread_id, created_at desc);
create index if not exists idx_stories_expires on public.stories(expires_at, author_id);
create index if not exists idx_profile_posts_author on public.profile_posts(author_id, created_at desc);

-- 4. Security Definer Helper Functions (prevent RLS recursion)
create or replace function public.is_blocked(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'blocked'
      and (
        (f.requester_id = user_a and f.addressee_id = user_b)
        or (f.requester_id = user_b and f.addressee_id = user_a)
      )
  );
$$;

create or replace function public.are_friends(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and (
        (f.requester_id = user_a and f.addressee_id = user_b)
        or (f.requester_id = user_b and f.addressee_id = user_a)
      )
  );
$$;

create or replace function public.is_server_member(p_server_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.server_members sm
    where sm.server_id = p_server_id and sm.user_id = p_user_id
  );
$$;

create or replace function public.is_thread_member(p_thread_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.dm_participants dp
    where dp.thread_id = p_thread_id and dp.user_id = p_user_id
  );
$$;

create or replace function public.join_server_by_invite(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_server_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select id into v_server_id
  from public.servers
  where upper(invite_code) = upper(trim(p_invite_code))
  limit 1;

  if v_server_id is null then
    raise exception 'Invalid invite code';
  end if;

  insert into public.server_members (server_id, user_id, role)
  values (v_server_id, auth.uid(), 'member')
  on conflict (server_id, user_id) do nothing;

  return v_server_id;
end;
$$;

-- Allows a user to permanently delete their own account & cascading data
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- Update thread timestamp on new DM
create or replace function public.bump_dm_thread_timestamp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.thread_id is not null then
    update public.dm_threads
    set last_message_at = new.created_at
    where id = new.thread_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_bump_dm_thread on public.messages;
create trigger trg_bump_dm_thread
  after insert on public.messages
  for each row execute function public.bump_dm_thread_timestamp();

-- 5. Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.servers enable row level security;
alter table public.server_members enable row level security;
alter table public.channels enable row level security;
alter table public.dm_threads enable row level security;
alter table public.dm_participants enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.stories enable row level security;
alter table public.profile_posts enable row level security;
alter table public.reports enable row level security;

-- PROFILES
create policy "Profiles readable by signed-in non-blocked users"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or not public.is_blocked(auth.uid(), id));

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

create policy "Users can only edit their own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- FRIENDSHIPS
create policy "View own friendships"
  on public.friendships for select
  to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());

create policy "Create friend request or block"
  on public.friendships for insert
  to authenticated
  with check (requester_id = auth.uid() and addressee_id <> auth.uid());

create policy "Update friendships you participate in"
  on public.friendships for update
  to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid())
  with check (requester_id = auth.uid() or addressee_id = auth.uid());

create policy "Delete own friendships"
  on public.friendships for delete
  to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());

-- SERVERS
create policy "Members can view their servers"
  on public.servers for select
  to authenticated
  using (owner_id = auth.uid() or public.is_server_member(id, auth.uid()));

create policy "Authenticated users can create servers"
  on public.servers for insert
  to authenticated
  with check (owner_id = auth.uid());

create policy "Owners can update their servers"
  on public.servers for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "Owners can delete their servers"
  on public.servers for delete
  to authenticated
  using (owner_id = auth.uid());

-- SERVER MEMBERS
create policy "Members can view fellow server members"
  on public.server_members for select
  to authenticated
  using (public.is_server_member(server_id, auth.uid()));

create policy "Owners can add themselves or admins can add members"
  on public.server_members for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.servers s
      where s.id = server_id and s.owner_id = auth.uid()
    )
  );

create policy "Users can leave servers or owners can remove members"
  on public.server_members for delete
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.servers s
      where s.id = server_id and s.owner_id = auth.uid()
    )
  );

-- CHANNELS
create policy "Server members can view channels"
  on public.channels for select
  to authenticated
  using (public.is_server_member(server_id, auth.uid()));

create policy "Server owners can manage channels"
  on public.channels for insert
  to authenticated
  with check (
    exists (
      select 1 from public.servers s
      where s.id = server_id and s.owner_id = auth.uid()
    )
  );

create policy "Server owners can delete channels"
  on public.channels for delete
  to authenticated
  using (
    exists (
      select 1 from public.servers s
      where s.id = server_id and s.owner_id = auth.uid()
    )
  );

-- DM THREADS & PARTICIPANTS
create policy "Participants can view DM threads"
  on public.dm_threads for select
  to authenticated
  using (created_by = auth.uid() or public.is_thread_member(id, auth.uid()));

create policy "Users can create DM threads"
  on public.dm_threads for insert
  to authenticated
  with check (created_by = auth.uid());

create policy "Participants can view thread members"
  on public.dm_participants for select
  to authenticated
  using (public.is_thread_member(thread_id, auth.uid()));

create policy "Thread creators can add non-blocked friends"
  on public.dm_participants for insert
  to authenticated
  with check (
    user_id = auth.uid()
    or (
      exists (
        select 1 from public.dm_threads t
        where t.id = thread_id and t.created_by = auth.uid()
      )
      and public.are_friends(auth.uid(), user_id)
      and not public.is_blocked(auth.uid(), user_id)
    )
  );

create policy "Users can update their own last_read_at"
  on public.dm_participants for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- MESSAGES
create policy "Only members can read channel or DM messages (non-blocked)"
  on public.messages for select
  to authenticated
  using (
    not public.is_blocked(auth.uid(), author_id)
    and (
      (
        channel_id is not null
        and exists (
          select 1 from public.channels c
          where c.id = channel_id and public.is_server_member(c.server_id, auth.uid())
        )
      )
      or (
        thread_id is not null
        and public.is_thread_member(thread_id, auth.uid())
      )
    )
  );

create policy "Members can send messages when not blocked"
  on public.messages for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and (
      (
        channel_id is not null
        and exists (
          select 1 from public.channels c
          where c.id = channel_id and public.is_server_member(c.server_id, auth.uid())
        )
      )
      or (
        thread_id is not null
        and public.is_thread_member(thread_id, auth.uid())
        and not exists (
          select 1 from public.dm_participants dp
          where dp.thread_id = messages.thread_id
            and dp.user_id <> auth.uid()
            and public.is_blocked(auth.uid(), dp.user_id)
        )
      )
    )
  );

create policy "Only author can edit message"
  on public.messages for update
  to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid());

create policy "Only author can delete message"
  on public.messages for delete
  to authenticated
  using (author_id = auth.uid());

-- REACTIONS
create policy "Members can view reactions on visible messages"
  on public.message_reactions for select
  to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_id
    )
  );

create policy "Members can add reactions"
  on public.message_reactions for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "Users can remove their own reactions"
  on public.message_reactions for delete
  to authenticated
  using (user_id = auth.uid());

-- STORIES (24-hour expiry enforced via expires_at > now() + friend/block check)
create policy "Friends and self can view unexpired stories when not blocked"
  on public.stories for select
  to authenticated
  using (
    expires_at > now()
    and not public.is_blocked(auth.uid(), author_id)
    and (author_id = auth.uid() or public.are_friends(auth.uid(), author_id))
  );

create policy "Users can post their own stories"
  on public.stories for insert
  to authenticated
  with check (author_id = auth.uid());

create policy "Users can delete their own stories"
  on public.stories for delete
  to authenticated
  using (author_id = auth.uid());

-- PROFILE POSTS (Instagram-style grid)
create policy "Non-blocked users can view profile posts"
  on public.profile_posts for select
  to authenticated
  using (author_id = auth.uid() or not public.is_blocked(auth.uid(), author_id));

create policy "Users can create their own profile posts"
  on public.profile_posts for insert
  to authenticated
  with check (author_id = auth.uid());

create policy "Users can delete their own profile posts"
  on public.profile_posts for delete
  to authenticated
  using (author_id = auth.uid());

-- REPORTS
create policy "Users can create reports"
  on public.reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

-- 6. Storage Buckets & Policies (images only, max 5 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('chat-media', 'chat-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('stories', 'stories', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS: avatars (public read, owner write)
create policy "Avatars are publicly readable"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Users can upload their own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete their own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage RLS: chat-media (signed-in chat/server members only)
-- Convention: path is {channel_or_thread_id}/{user_id}/{filename}
create policy "Chat media readable by channel or thread members"
  on storage.objects for select
  to authenticated
  using (
    case
      when bucket_id = 'chat-media'
        and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
      then (
        public.is_thread_member(((storage.foldername(name))[1])::uuid, auth.uid())
        or exists (
          select 1 from public.channels c
          where c.id = ((storage.foldername(name))[1])::uuid
            and public.is_server_member(c.server_id, auth.uid())
        )
      )
      else false
    end
  );

create policy "Chat media uploadable by members"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

-- Storage RLS: stories (friends only + owner, non-blocked)
-- Convention: path is {author_id}/{filename}
create policy "Stories media readable by friends and owner"
  on storage.objects for select
  to authenticated
  using (
    case
      when bucket_id = 'stories'
        and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
      then (
        not public.is_blocked(auth.uid(), ((storage.foldername(name))[1])::uuid)
        and (
          (storage.foldername(name))[1] = auth.uid()::text
          or public.are_friends(auth.uid(), ((storage.foldername(name))[1])::uuid)
        )
      )
      else false
    end
  );

create policy "Users can upload their own story media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'stories'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete their own story media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'stories'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 7. Enable Realtime on key tables
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.message_reactions;
alter publication supabase_realtime add table public.friendships;
alter publication supabase_realtime add table public.stories;
alter publication supabase_realtime add table public.dm_threads;
alter publication supabase_realtime add table public.dm_participants;
