-- The kitchen assistant: saved conversations, what the user can and can't eat, and usage limits.
-- Conversations and messages are written only by the kitchen-assistant edge function.

-- ---------------------------------------------------------------------------
-- chat_conversations
-- ---------------------------------------------------------------------------
create table public.chat_conversations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Lets messages reference (conversation id, owner), so the two can never disagree.
  unique (id, user_id)
);

create index chat_conversations_user_updated_idx
  on public.chat_conversations (user_id, updated_at desc);

comment on table public.chat_conversations is 'A user''s conversations with the kitchen assistant.';

-- ---------------------------------------------------------------------------
-- chat_messages: a question and its answer are saved together, so there are no half turns.
-- ---------------------------------------------------------------------------
create table public.chat_messages (
  id              uuid primary key default gen_random_uuid(),
  -- Order within a conversation: a question and its answer share one created_at.
  seq             bigint generated always as identity,
  conversation_id uuid not null,
  user_id         uuid not null,
  role            text not null check (role in ('user', 'assistant')),
  content         text not null check (char_length(content) between 1 and 8000),
  -- Made up by the app for each question, so sending it again finds the saved answer.
  request_id      uuid not null,
  created_at      timestamptz not null default now(),
  foreign key (conversation_id, user_id)
    references public.chat_conversations (id, user_id) on delete cascade,
  unique (user_id, request_id, role)
);

create index chat_messages_conversation_seq_idx
  on public.chat_messages (conversation_id, seq);

comment on table public.chat_messages is 'Questions and answers. Inserted by the kitchen-assistant edge function only.';

-- ---------------------------------------------------------------------------
-- kitchen_preferences: one row per user, sent with every question.
-- ---------------------------------------------------------------------------
create table public.kitchen_preferences (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  allergies  text[] not null default '{}',
  diet       text[] not null default '{}',
  dislikes   text[] not null default '{}',
  servings   smallint not null default 2 check (servings between 1 and 12),
  updated_at timestamptz not null default now(),
  constraint kitchen_preferences_short_lists check (
    cardinality(allergies) <= 30 and char_length(array_to_string(allergies, ',')) <= 1000
    and cardinality(diet) <= 30 and char_length(array_to_string(diet, ',')) <= 1000
    and cardinality(dislikes) <= 30 and char_length(array_to_string(dislikes, ',')) <= 1000
  )
);

create trigger kitchen_preferences_set_updated_at
  before update on public.kitchen_preferences
  for each row execute function public.set_updated_at();

comment on table public.kitchen_preferences is 'Allergies, diet, dislikes and usual servings for the kitchen assistant.';

-- ---------------------------------------------------------------------------
-- chat_usage: one row per question, for the limits. Clients can't see or touch it. Deleting an
-- account keeps the row without the user, so making new guests can't reset the daily limit.
-- ---------------------------------------------------------------------------
create table public.chat_usage (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index chat_usage_created_idx on public.chat_usage (created_at);
create index chat_usage_user_created_idx on public.chat_usage (user_id, created_at);

comment on table public.chat_usage is 'Questions asked, for rate limits only. Not readable by clients.';

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
alter table public.kitchen_preferences enable row level security;
alter table public.chat_usage enable row level security; -- no policies: no client access

create policy "Users can read their own conversations"
  on public.chat_conversations for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can delete their own conversations"
  on public.chat_conversations for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own messages"
  on public.chat_messages for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can read their own kitchen preferences"
  on public.kitchen_preferences for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own kitchen preferences"
  on public.kitchen_preferences for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own kitchen preferences"
  on public.kitchen_preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own kitchen preferences"
  on public.kitchen_preferences for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Table privileges say the same thing again, so a future permissive policy can't open writes.
revoke all on public.chat_conversations, public.chat_messages, public.kitchen_preferences,
  public.chat_usage from anon, authenticated;
grant select, delete on public.chat_conversations to authenticated;
grant select on public.chat_messages to authenticated;
grant select, insert, update, delete on public.kitchen_preferences to authenticated;
grant all on public.chat_conversations, public.chat_messages, public.kitchen_preferences,
  public.chat_usage to service_role;

-- ---------------------------------------------------------------------------
-- Functions for the edge function (service role only)
-- ---------------------------------------------------------------------------

-- Counts a question against the limits, or says which limit is used up. One caller at a time, so
-- questions sent together can't slip past; a refused question isn't counted.
create function public.take_chat_turn(p_user_id uuid, p_user_hour_limit int, p_global_day_limit int)
returns text
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('public.chat_usage'));

  if (
    select count(*) from public.chat_usage
    where user_id = p_user_id and created_at > now() - interval '1 hour'
  ) >= p_user_hour_limit then
    return 'user_limit';
  end if;

  if (
    select count(*) from public.chat_usage
    where created_at > now() - interval '1 day'
  ) >= p_global_day_limit then
    return 'daily_limit';
  end if;

  insert into public.chat_usage (user_id) values (p_user_id);
  return 'ok';
end;
$$;

-- Saves a question and its answer together, starting a conversation if none is given.
-- Returns the conversation's id.
create function public.save_chat_turn(
  p_user_id uuid,
  p_request_id uuid,
  p_title text,
  p_question text,
  p_answer text,
  p_conversation_id uuid default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_conversation_id uuid := p_conversation_id;
begin
  if v_conversation_id is null then
    insert into public.chat_conversations (user_id, title)
    values (p_user_id, p_title)
    returning id into v_conversation_id;
  else
    update public.chat_conversations set updated_at = now()
    where id = v_conversation_id and user_id = p_user_id;
  end if;

  -- Fails on the foreign key if the conversation was deleted meanwhile or isn't this user's.
  insert into public.chat_messages (conversation_id, user_id, role, content, request_id)
  values
    (v_conversation_id, p_user_id, 'user', p_question, p_request_id),
    (v_conversation_id, p_user_id, 'assistant', p_answer, p_request_id);

  return v_conversation_id;
end;
$$;

revoke execute on function public.take_chat_turn(uuid, int, int) from public, anon, authenticated;
revoke execute on function public.save_chat_turn(uuid, uuid, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.take_chat_turn(uuid, int, int) to service_role;
grant execute on function public.save_chat_turn(uuid, uuid, text, text, text, uuid) to service_role;
