-- The kitchen assistant's tables: nobody reaches another user's chats, clients can't write
-- answers or reset the limits, and a question is saved with its answer exactly once.
begin;

create extension if not exists pgtap with schema extensions;

select plan(31);

insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.test', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.test', 'authenticated', 'authenticated');

-- ---------------------------------------------------------------------------
-- As the edge function
-- ---------------------------------------------------------------------------
set local role service_role;

select lives_ok(
  $$ select public.save_chat_turn('11111111-1111-1111-1111-111111111111',
       'aaaaaaaa-0000-0000-0000-000000000001', 'What is expiring?', 'What is expiring?', 'The milk.') $$,
  'A first question starts a conversation'
);
select lives_ok(
  $$ select public.save_chat_turn('22222222-2222-2222-2222-222222222222',
       'bbbbbbbb-0000-0000-0000-000000000001', 'Bob asks', 'Bob asks', 'Bob is told') $$,
  'Bob has a conversation too'
);
select lives_ok(
  $$ select public.save_chat_turn('11111111-1111-1111-1111-111111111111',
       'aaaaaaaa-0000-0000-0000-000000000002', 'unused', 'And then?', 'The spinach.',
       (select id from public.chat_conversations where title = 'What is expiring?')) $$,
  'A second question joins the same conversation'
);
select is((select count(*)::int from public.chat_conversations), 2, 'No extra conversation was made');
select is(
  (select array_agg(m.content order by m.seq) from public.chat_messages m
   where m.user_id = '11111111-1111-1111-1111-111111111111'),
  array['What is expiring?', 'The milk.', 'And then?', 'The spinach.'],
  'Questions and answers keep their order'
);
select throws_ok(
  $$ select public.save_chat_turn('11111111-1111-1111-1111-111111111111',
       'aaaaaaaa-0000-0000-0000-000000000001', 'Again', 'Again', 'Again') $$,
  '23505', null,
  'The same request cannot be saved twice'
);
select is((select count(*)::int from public.chat_conversations), 2,
  'A refused duplicate leaves no empty conversation');
select throws_ok(
  $$ select public.save_chat_turn('22222222-2222-2222-2222-222222222222',
       'bbbbbbbb-0000-0000-0000-000000000002', 'x', 'Let me in', 'No',
       (select id from public.chat_conversations where title = 'What is expiring?')) $$,
  '23503', null,
  'Nothing can be added to another user''s conversation'
);

-- Limits: 2 an hour per user, 3 a day overall.
select is(public.take_chat_turn('11111111-1111-1111-1111-111111111111', 2, 3), 'ok', 'First question');
select is(public.take_chat_turn('11111111-1111-1111-1111-111111111111', 2, 3), 'ok', 'Second question');
select is(public.take_chat_turn('11111111-1111-1111-1111-111111111111', 2, 3), 'user_limit',
  'Over the hourly limit');
select is((select count(*)::int from public.chat_usage), 2, 'A refused question is not counted');
select is(public.take_chat_turn('22222222-2222-2222-2222-222222222222', 2, 3), 'ok',
  'Another user still has questions left');
select is(public.take_chat_turn('22222222-2222-2222-2222-222222222222', 2, 3), 'daily_limit',
  'Over the daily limit for everyone');

-- ---------------------------------------------------------------------------
-- Alice
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is((select count(*)::int from public.chat_conversations), 1, 'Alice sees only her conversation');
select is((select count(*)::int from public.chat_messages), 4, 'Alice sees only her messages');
select throws_ok($$ select * from public.chat_usage $$, '42501', null, 'Clients cannot read usage');
select throws_ok($$ delete from public.chat_usage $$, '42501', null, 'Clients cannot reset the limits');
select throws_ok(
  $$ insert into public.chat_conversations (user_id, title)
     values ('11111111-1111-1111-1111-111111111111', 'Mine') $$,
  '42501', null,
  'Clients cannot create conversations'
);
select throws_ok(
  $$ update public.chat_messages set content = 'Edited' $$,
  '42501', null,
  'Clients cannot change messages'
);
select throws_ok(
  $$ select public.take_chat_turn('11111111-1111-1111-1111-111111111111', 999, 999) $$,
  '42501', null,
  'Clients cannot call take_chat_turn'
);
select throws_ok(
  $$ select public.save_chat_turn('11111111-1111-1111-1111-111111111111',
       'aaaaaaaa-0000-0000-0000-000000000009', 'x', 'x', 'x') $$,
  '42501', null,
  'Clients cannot call save_chat_turn'
);

select lives_ok(
  $$ insert into public.kitchen_preferences (allergies, diet) values ('{Peanuts}', '{Vegetarian}') $$,
  'Alice can save her allergies'
);
select throws_ok(
  $$ update public.kitchen_preferences set servings = 0 $$,
  '23514', null,
  'Servings must be at least 1'
);

-- ---------------------------------------------------------------------------
-- Bob
-- ---------------------------------------------------------------------------
set local request.jwt.claims to '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is((select count(*)::int from public.kitchen_preferences), 0, 'Bob cannot see Alice''s allergies');
select throws_ok(
  $$ insert into public.kitchen_preferences (user_id) values ('11111111-1111-1111-1111-111111111111') $$,
  '42501', null,
  'Bob cannot write preferences for Alice'
);
-- Hidden by RLS, so this deletes only Bob's own conversation, and its messages with it.
delete from public.chat_conversations;

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select * from public.chat_messages $$, '42501', null, 'anon cannot read messages');

reset role;

select is(
  (select array_agg(distinct user_id) from public.chat_messages),
  array['11111111-1111-1111-1111-111111111111'::uuid],
  'Deleting a conversation deletes its messages, and only the owner''s'
);

-- ---------------------------------------------------------------------------
-- Account deletion
-- ---------------------------------------------------------------------------
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';

select is((select count(*)::int from public.chat_messages), 0, 'Deleting a user deletes their messages');
select is((select count(*)::int from public.kitchen_preferences), 0,
  'Deleting a user deletes their preferences');
select is((select count(*)::int from public.chat_usage), 3,
  'Deleted users still count towards the daily limit');

select * from finish();
rollback;
