-- Recipe cards: saved with their answer, seen only by their owner, and only "I made this" can be
-- changed from the app.
begin;

create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.test', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.test', 'authenticated', 'authenticated');

set local role service_role;

select lives_ok(
  $$ select public.save_chat_turn('11111111-1111-1111-1111-111111111111',
       'aaaaaaaa-0000-0000-0000-000000000001', 'Dinner?', 'Dinner?', 'Two ideas.',
       p_recipes => '[{"title": "Soup"}, {"title": "Curry"}]') $$,
  'An answer is saved with its recipes'
);
select is(
  (select array_agg(r.recipe ->> 'title' order by r.position) from public.recipes r
   join public.chat_messages m on m.id = r.message_id where m.role = 'assistant'),
  array['Soup', 'Curry'],
  'The cards belong to the answer and keep their order'
);
select lives_ok(
  $$ select public.save_chat_turn('22222222-2222-2222-2222-222222222222',
       'bbbbbbbb-0000-0000-0000-000000000001', 'Hi', 'Hi', 'Hello') $$,
  'The function that was live before still saves answers without recipes'
);
select throws_ok(
  $$ select public.save_chat_turn('22222222-2222-2222-2222-222222222222',
       'bbbbbbbb-0000-0000-0000-000000000002', 'x', 'x', 'x', p_recipes => '["junk"]') $$,
  '23514', null,
  'A recipe must be an object'
);
select is((select count(*)::int from public.chat_conversations), 2,
  'A refused recipe leaves no half-saved answer');

set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select lives_ok(
  $$ update public.recipes set cooked_at = now() where position = 1 $$,
  'Alice can say she made it'
);
select throws_ok(
  $$ update public.recipes set recipe = '{}' $$,
  '42501', null,
  'Clients cannot edit a recipe'
);
select throws_ok(
  $$ insert into public.recipes (user_id, message_id, position, recipe)
     select user_id, id, 9, '{}' from public.chat_messages limit 1 $$,
  '42501', null,
  'Clients cannot add recipes'
);

set local request.jwt.claims to '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
select is((select count(*)::int from public.recipes), 0, 'Bob cannot see Alice''s recipes');
-- Hidden by RLS, so this changes nothing.
update public.recipes set cooked_at = null;

reset role;
select is((select count(*)::int from public.recipes where cooked_at is not null), 1,
  'Bob cannot change Alice''s recipes');

delete from public.chat_conversations where user_id = '11111111-1111-1111-1111-111111111111';
select is((select count(*)::int from public.recipes), 0, 'Deleting a chat deletes its recipes');

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select * from public.recipes $$, '42501', null, 'anon cannot read recipes');

reset role;
select * from finish();
rollback;
