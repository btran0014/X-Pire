-- search_shelf_life: the USDA FoodKeeper lookup behind add-by-hand suggestions and the
-- receipt fallback. Run with: npx supabase test db
begin;

create extension if not exists pgtap with schema extensions;

select plan(11);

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

-- Receipt lines are named like "Baby spinach" or "2% milk, 1 gallon".
select is(
  (select name from public.search_shelf_life('Fresh zzmilks (2%), 1 gallon') limit 1),
  'Zzmilk',
  'a longer name finds the food in it, ignoring sizes and plurals'
);

select is(
  (select count(*)::int from public.search_shelf_life('zzmilk zzcandy')),
  0,
  'the last word is the food itself, so other words alone do not match'
);

select is(
  (select name from public.search_shelf_life('Organic bananas', 'pantry') limit 1),
  'Bananas',
  'the food itself comes before foods that only mention it'
);

select is(
  (select count(*)::int from public.search_shelf_life('Baby spinach', 'fridge', 1)),
  1,
  'max_results also caps matches by word'
);

select is(
  (select count(*)::int from public.search_shelf_life(' , ')),
  0,
  'a search without words returns nothing'
);

select * from finish();
rollback;
