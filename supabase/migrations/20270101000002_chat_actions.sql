-- Changes to the food list, proposed in a chat ("I finished the milk") and carried out only after
-- the person confirms them.

alter table public.chat_messages
  -- Shape: Change[] in supabase/functions/kitchen-assistant/changes.ts
  add column actions jsonb not null default '[]' check (
    jsonb_typeof(actions) = 'array' and char_length(actions::text) <= 20000
  ),
  -- Null until they decide. Then which were carried out: [] when they said no.
  add column actions_applied jsonb check (jsonb_typeof(actions_applied) = 'array');

-- apply_chat_actions runs as the person, so it needs to be allowed to record the decision. This
-- column only: an answer and its proposal can't be edited.
create policy "Users can decide on changes in their own messages"
  on public.chat_messages for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant update (actions_applied) on public.chat_messages to authenticated;

-- Carries out the proposal saved with an answer: all chosen lines together or none, and only once.
-- p_chosen: [{"index": 0, "expiresOn": "2027-01-20"}], where the date is optional. It can't add to
-- the proposal or change anything else in it. Runs with the caller's own rights, so Row Level
-- Security decides which messages and food it can reach.
--
-- Returns the decision: each chosen line with "done", false when the food had already changed. If
-- it was decided before, for example when the app asks again after a lost reply, that decision is
-- returned. Null if there is no such message.
create function public.apply_chat_actions(p_message_id uuid, p_chosen jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actions jsonb;
  v_applied jsonb := '[]';
  v_choice jsonb;
  v_action jsonb;
  v_index int;
  v_picked date;
  v_date date;
  v_source public.expiry_source;
begin
  -- Locks the message, so pressing Confirm twice can't do it twice.
  select m.actions into v_actions
  from public.chat_messages m
  where m.id = p_message_id and m.actions_applied is null
  for update;

  if not found then
    return (select m.actions_applied from public.chat_messages m where m.id = p_message_id);
  end if;

  for v_choice in select value from jsonb_array_elements(p_chosen) loop
    v_index := (v_choice ->> 'index')::int;
    v_action := case when v_index >= 0 then v_actions -> v_index end;
    if v_action is null
      or v_applied @> jsonb_build_array(jsonb_build_object('index', v_index)) then
      raise exception 'No such change' using errcode = '22023';
    end if;

    v_picked := (v_choice ->> 'expiresOn')::date;
    v_date := coalesce(v_picked, (v_action ->> 'expiresOn')::date);
    v_source := case
      when v_picked is distinct from (v_action ->> 'expiresOn')::date and v_picked is not null
        then 'manual'
      else coalesce(v_action ->> 'source', 'manual')
    end::public.expiry_source;

    case v_action ->> 'kind'
      when 'used_up', 'thrown_out' then
        update public.items
        set status = case v_action ->> 'kind' when 'used_up' then 'consumed' else 'discarded' end
          ::public.item_status
        where id = (v_action ->> 'itemId')::uuid and status = 'active';
      when 'quantity' then
        -- Only from the number it was worked out from: "3 left" is wrong if it has changed since.
        update public.items set quantity = (v_action ->> 'quantity')::int
        where id = (v_action ->> 'itemId')::uuid and status = 'active'
          and quantity = (v_action ->> 'was')::int;
      when 'date' then
        update public.items set expires_on = v_date, expiry_source = 'manual'
        where id = (v_action ->> 'itemId')::uuid and status = 'active';
      when 'move' then
        update public.items
        set storage = (v_action ->> 'storage')::public.storage_location,
          expires_on = coalesce(v_date, expires_on),
          expiry_source = case when v_date is null then expiry_source else v_source end
        where id = (v_action ->> 'itemId')::uuid and status = 'active';
      when 'add' then
        -- Fails without a date, like adding food anywhere else.
        insert into public.items (name, quantity, storage, purchased_on, expires_on, expiry_source)
        values (
          v_action ->> 'name',
          (v_action ->> 'quantity')::int,
          (v_action ->> 'storage')::public.storage_location,
          (v_action ->> 'boughtOn')::date,
          v_date,
          v_source
        );
    end case;

    v_applied := v_applied || jsonb_strip_nulls(
      jsonb_build_object('index', v_index, 'expiresOn', v_picked, 'done', found)
    );
  end loop;

  update public.chat_messages set actions_applied = v_applied where id = p_message_id;
  return v_applied;
end;
$$;

revoke execute on function public.apply_chat_actions(uuid, jsonb) from public, anon;
grant execute on function public.apply_chat_actions(uuid, jsonb) to authenticated;

-- save_chat_turn also saves the proposal. The new argument has a default, so the function that is
-- live before this migration keeps working.
drop function public.save_chat_turn(uuid, uuid, text, text, text, uuid, jsonb);

create function public.save_chat_turn(
  p_user_id uuid,
  p_request_id uuid,
  p_title text,
  p_question text,
  p_answer text,
  p_conversation_id uuid default null,
  p_recipes jsonb default '[]',
  p_actions jsonb default '[]'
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

  insert into public.chat_messages
    (conversation_id, user_id, role, content, request_id, actions)
  values (v_conversation_id, p_user_id, 'assistant', p_answer, p_request_id, p_actions)
  returning id into v_answer_id;

  insert into public.recipes (user_id, message_id, position, recipe)
  select p_user_id, v_answer_id, r.position, r.recipe
  from jsonb_array_elements(p_recipes) with ordinality as r (recipe, position);

  return v_conversation_id;
end;
$$;

revoke execute on function
  public.save_chat_turn(uuid, uuid, text, text, text, uuid, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function
  public.save_chat_turn(uuid, uuid, text, text, text, uuid, jsonb, jsonb)
  to service_role;
