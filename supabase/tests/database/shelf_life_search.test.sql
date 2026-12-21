-- search_shelf_life: the USDA FoodKeeper lookup behind add-by-hand suggestions and the
-- receipt fallback. Run with: npx supabase test db
begin;

create extension if not exists pgtap with schema extensions;

select plan(7);

insert into public.shelf_life (source_id, name, subtitle, keywords, storage, min_days, max_days)
values
  (990001, 'Zzmilk', null, '{zzmilk}', 'fridge', 7, 7),
  (990002, 'Zzmilk powder', null, '{zzmilk,powder}', 'pantry', 365, 365),
  (990003, 'Zz100% juice', null, '{zzjuice}', 'fridge', 7, 10),
  (990004, 'Zz1004 juice', null, '{zzjuice}', 'fridge', 7, 10);

set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';

select is(
  (select name from public.search_shelf_life('zzmilk') limit 1),
  'Zzmilk',
  'an exact name match comes first'
);

select is(
  (select count(*)::int from public.search_shelf_life('zzmilk', 'pantry')),
  1,
  'the storage filter keeps only that place'
);

select is(
  (select count(*)::int from public.search_shelf_life('zzmilk', null, 1)),
  1,
  'max_results caps the list'
);

select is(
  (select count(*)::int from public.search_shelf_life('z')),
  0,
  'one-letter searches return nothing'
);

select is(
  (select array_agg(name order by name) from public.search_shelf_life('zz100%')),
  array['Zz100% juice'],
  'a % in the search is matched literally, not as a wildcard'
);

select is(
  (select count(*)::int from public.search_shelf_life('ZZMILK POWDER')),
  1,
  'search ignores case'
);

-- Known gap (see tests/integration/receipts.test.ts): multi-word names only match when the
-- whole phrase appears, so "fresh zzmilk" finds nothing even though zzmilk is a keyword.
select is(
  (select count(*)::int from public.search_shelf_life('fresh zzmilk')),
  0,
  'multi-word names do not match single keywords yet'
);

select * from finish();
rollback;
