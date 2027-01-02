-- Recipe cards from the kitchen assistant. Written only by the kitchen-assistant edge function; the
-- app reads them and may say when one was cooked.

-- Lets recipes reference (message id, owner), so the two can never disagree.
alter table public.chat_messages add constraint chat_messages_id_user_id_key unique (id, user_id);

create table public.recipes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null,
  message_id uuid not null,
  -- Order of the cards under one answer.
  position   smallint not null,
  -- Shape: Recipe in supabase/functions/kitchen-assistant/recipes.ts
  recipe     jsonb not null check (
    jsonb_typeof(recipe) = 'object' and char_length(recipe::text) <= 30000
  ),
  cooked_at  timestamptz,
  created_at timestamptz not null default now(),
  foreign key (message_id, user_id)
    references public.chat_messages (id, user_id) on delete cascade,
  unique (message_id, position)
);

create index recipes_user_idx on public.recipes (user_id);

comment on table public.recipes is 'Recipes shown in chats. Inserted by the kitchen-assistant edge function only.';

alter table public.recipes enable row level security;

create policy "Users can read their own recipes"
  on public.recipes for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can mark their own recipes as cooked"
  on public.recipes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.recipes from anon, authenticated;
grant select on public.recipes to authenticated;
-- This column only: a recipe's steps and allergy warnings can't be edited.
grant update (cooked_at) on public.recipes to authenticated;
grant all on public.recipes to service_role;

-- save_chat_turn also saves the cards. The new argument has a default, so the function that is live
-- before this migration keeps working.
drop function public.save_chat_turn(uuid, uuid, text, text, text, uuid);

create function public.save_chat_turn(
  p_user_id uuid,
  p_request_id uuid,
  p_title text,
  p_question text,
  p_answer text,
  p_conversation_id uuid default null,
  p_recipes jsonb default '[]'
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_conversation_id uuid := p_conversation_id;
  v_answer_id uuid;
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
  values (v_conversation_id, p_user_id, 'user', p_question, p_request_id);

  insert into public.chat_messages (conversation_id, user_id, role, content, request_id)
  values (v_conversation_id, p_user_id, 'assistant', p_answer, p_request_id)
  returning id into v_answer_id;

  insert into public.recipes (user_id, message_id, position, recipe)
  select p_user_id, v_answer_id, r.position, r.recipe
  from jsonb_array_elements(p_recipes) with ordinality as r (recipe, position);

  return v_conversation_id;
end;
$$;

revoke execute on function public.save_chat_turn(uuid, uuid, text, text, text, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.save_chat_turn(uuid, uuid, text, text, text, uuid, jsonb)
  to service_role;
