-- Changes confirmed in a chat: only what was proposed, only once, all or nothing, and never
-- anyone else's food.
begin;

create extension if not exists pgtap with schema extensions;

select plan(24);

insert into auth.users (id, email, aud, role)
values
  ('11111111-1111-1111-1111-111111111111', 'alice@example.test', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'bob@example.test', 'authenticated', 'authenticated');

insert into public.items (id, user_id, name, quantity, purchased_on, expires_on)
values
  ('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Milk', 1, '2027-01-01', '2027-01-08'),
  ('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Ham', 1, '2027-01-01', '2027-01-08'),
  ('a0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'Eggs', 10, '2027-01-01', '2027-01-20'),
  ('a0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Bread', 1, '2027-01-01', '2027-01-05'),
  ('a0000000-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'Yogurt', 1, '2027-01-01', '2027-01-05'),
  ('b0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'Bob''s milk', 1, '2027-01-01', '2027-01-08');

set local role service_role;

-- Saves an answer with a proposal and returns the message's id by its request.
create function pg_temp.propose(p_user uuid, p_request uuid, p_actions jsonb) returns void
language sql as $$
  select public.save_chat_turn(p_user, p_request, 'Chat', 'Question', 'Answer', p_actions => p_actions)
$$;

select lives_ok($$ select pg_temp.propose('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', '[
  {"kind": "used_up", "itemId": "a0000000-0000-0000-0000-000000000001", "name": "Milk"},
  {"kind": "thrown_out", "itemId": "a0000000-0000-0000-0000-000000000002", "name": "Ham"},
  {"kind": "quantity", "itemId": "a0000000-0000-0000-0000-000000000003", "name": "Eggs", "quantity": 7, "was": 10},
  {"kind": "move", "itemId": "a0000000-0000-0000-0000-000000000004", "name": "Bread", "storage": "freezer", "expiresOn": "2027-04-01", "source": "foodkeeper"},
  {"kind": "date", "itemId": "a0000000-0000-0000-0000-000000000005", "name": "Yogurt", "expiresOn": "2027-01-09"},
  {"kind": "add", "name": "Butter", "quantity": 2, "storage": "fridge", "boughtOn": "2027-01-02", "expiresOn": "2027-02-02", "source": "ai"},
  {"kind": "add", "name": "Mystery", "quantity": 1, "storage": "pantry", "boughtOn": "2027-01-02", "expiresOn": null, "source": "manual"}
]') $$, 'A proposal is saved with its answer');
select lives_ok($$ select pg_temp.propose('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', '[
  {"kind": "used_up", "itemId": "a0000000-0000-0000-0000-000000000001", "name": "Milk"},
  {"kind": "quantity", "itemId": "a0000000-0000-0000-0000-000000000003", "name": "Eggs", "quantity": 8, "was": 10},
  {"kind": "used_up", "itemId": "b0000000-0000-0000-0000-000000000001", "name": "Bob''s milk"}
]') $$, 'A second proposal, about food that will have changed and food that is not hers');
select lives_ok($$ select pg_temp.propose('22222222-2222-2222-2222-222222222222', 'bbbbbbbb-0000-0000-0000-000000000001', '[
  {"kind": "used_up", "itemId": "b0000000-0000-0000-0000-000000000001", "name": "Bob''s milk"}
]') $$, 'Bob has a proposal too');

create temp table answers as
  select request_id, id from public.chat_messages where role = 'assistant';
grant select on answers to authenticated, anon;
create function pg_temp.answer(n text) returns uuid language sql as $$
  select id from answers where request_id::text like n
$$;

-- ---------------------------------------------------------------------------
-- Alice
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is((select count(*)::int from public.items where status = 'active'), 5,
  'A proposal alone changes nothing');
select throws_ok(
  $$ select public.apply_chat_actions(pg_temp.answer('aaaa%1'), '[{"index": 0}, {"index": 6}]') $$,
  '23502', null, 'New food without a date is refused');
select is((select status::text from public.items where name = 'Milk'), 'active',
  'When one line fails, none is carried out');
select throws_ok(
  $$ select public.apply_chat_actions(pg_temp.answer('aaaa%1'), '[{"index": 99}]') $$,
  '22023', null, 'Lines that were not proposed are refused');
select throws_ok(
  $$ select public.apply_chat_actions(pg_temp.answer('aaaa%1'), '[{"index": -1}]') $$,
  '22023', null, 'Counting from the end is refused');
select throws_ok(
  $$ select public.apply_chat_actions(pg_temp.answer('aaaa%1'), '[{"index": 5}, {"index": 5}]') $$,
  '22023', null, 'The same line twice is refused');

select is(
  public.apply_chat_actions(pg_temp.answer('aaaa%1'), '[{"index": 0}, {"index": 2}, {"index": 3},
    {"index": 4, "expiresOn": "2027-01-11"}, {"index": 5, "expiresOn": "2027-02-02"},
    {"index": 6, "expiresOn": "2027-03-03", "name": "Hacked"}]'),
  '[{"index": 0, "done": true}, {"index": 2, "done": true}, {"index": 3, "done": true},
    {"index": 4, "done": true, "expiresOn": "2027-01-11"},
    {"index": 5, "done": true, "expiresOn": "2027-02-02"},
    {"index": 6, "done": true, "expiresOn": "2027-03-03"}]'::jsonb,
  'The chosen lines are carried out');
select is((select status::text from public.items where name = 'Milk'), 'consumed', 'Used up');
select is((select status::text from public.items where name = 'Ham'), 'active',
  'A line left out is not carried out');
select is((select quantity from public.items where name = 'Eggs'), 7, 'Quantity');
select is((select format('%s %s %s', storage, expires_on, expiry_source) from public.items where name = 'Bread'),
  'freezer 2027-04-01 foodkeeper', 'Moved, with its new date');
select is((select format('%s %s', expires_on, expiry_source) from public.items where name = 'Yogurt'),
  '2027-01-11 manual', 'The date the person picked wins');
select is((select format('%s %s %s %s', quantity, purchased_on, expires_on, expiry_source) from public.items where name = 'Butter'),
  '2 2027-01-02 2027-02-02 ai', 'Added, keeping where its date came from');
select is((select format('%s %s', expires_on, expiry_source) from public.items where name = 'Mystery'),
  '2027-03-03 manual', 'Added with a picked date, and nothing but the date can be changed');

select is(
  jsonb_array_length(public.apply_chat_actions(pg_temp.answer('aaaa%1'), '[{"index": 1}]')), 6,
  'Confirming again returns the first decision');
select is((select count(*)::int from public.items where name = 'Butter'), 1, 'And adds nothing twice');

select is(
  public.apply_chat_actions(pg_temp.answer('aaaa%2'), '[{"index": 0}, {"index": 1}, {"index": 2}]'),
  '[{"index": 0, "done": false}, {"index": 1, "done": false}, {"index": 2, "done": false}]'::jsonb,
  'Food that is gone, has another quantity by now, or is someone else''s, is left alone');

select is(public.apply_chat_actions(pg_temp.answer('bbbb%'), '[{"index": 0}]'), null,
  'Alice cannot decide for Bob');
select throws_ok($$ update public.chat_messages set actions = '[]' $$, '42501', null,
  'Clients cannot change a proposal');

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select public.apply_chat_actions(null, '[]') $$, '42501', null,
  'anon cannot call apply_chat_actions');

reset role;
select is((select status::text from public.items where name = 'Bob''s milk'), 'active',
  'Bob''s milk was never touched');

select * from finish();
rollback;
