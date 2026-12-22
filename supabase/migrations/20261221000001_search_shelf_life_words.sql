-- search_shelf_life: also find foods by their words. Before, the whole search text had to appear
-- in a FoodKeeper name, so "Baby spinach" or "2% milk, 1 gallon" (how receipt lines are named)
-- found nothing. Whole-text matches still win; words are only tried when there are none.
--
-- The last word before a comma or bracket is the food itself ("baby SPINACH", "greek YOGURT"),
-- so it must match. "Milk chocolate" is then chocolate, not milk. Same signature and grants.
create or replace function public.search_shelf_life(
  query text,
  storage_filter public.storage_location default null,
  max_results int default 8
)
returns setof public.shelf_life
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    -- Escape LIKE wildcards so user input is matched literally.
    select lower(replace(replace(replace(btrim(query), '\', '\\'), '%', '\%'), '_', '\_')) as term
  ),
  phrase as (
    select s.id,
      row_number() over (
        order by
          lower(s.name) = q.term desc,              -- exact name first
          lower(s.name) like q.term || '%' desc,    -- then names starting with the term
          char_length(s.name),
          s.name,
          s.subtitle nulls first
      ) as rank
    from public.shelf_life s, q
    where char_length(q.term) >= 2
      and (storage_filter is null or s.storage = storage_filter)
      and (
        lower(s.name) like '%' || q.term || '%'
        or exists (select 1 from unnest(s.keywords) k where k like q.term || '%')
      )
  ),
  -- The search (id 0) and every food's texts, split into words below.
  texts as (
    select 0 as id, true as in_name,
      split_part(regexp_replace(query, '\([^)]*\)', ' ', 'g'), ',', 1) as txt
    where not exists (select 1 from phrase)
    union all
    select s.id, t.in_name, t.txt
    from public.shelf_life s,
      lateral (values
        (true, s.name),
        (false, concat_ws(' ', s.subtitle, array_to_string(s.keywords, ' ')))
      ) t (in_name, txt)
    where not exists (select 1 from phrase)
      and (storage_filter is null or s.storage = storage_filter)
  ),
  words as (
    select t.id, t.in_name, w.ord,
      -- Rough singular, the same on both sides: berries -> berry, tomatoes -> tomato, eggs -> egg.
      case
        when char_length(w.word) > 4 and w.word ~ 'ies?$' then regexp_replace(w.word, 'ies?$', 'y')
        when w.word ~ '(o|ch|sh|x)es$' then left(w.word, -2)
        when char_length(w.word) > 3 and w.word ~ '[^s]s$' then left(w.word, -1)
        else w.word
      end as word
    from texts t,
      lateral regexp_split_to_table(lower(t.txt), '[^[:alnum:]]+') with ordinality as w (word, ord)
    where char_length(w.word) >= 2
      and w.word ~ '[[:alpha:]]'
      and w.word not in ('oz', 'fl', 'lb', 'lbs', 'kg', 'ml', 'ct', 'count', 'pk', 'pack', 'gal', 'gallon')
  ),
  wanted as (
    select w.word, bool_or(w.ord = (select max(ord) from words where id = 0)) as is_head
    from words w
    where w.id = 0
    group by w.word
  ),
  scored as (
    select w.id,
      count(distinct w.word) filter (where x.word is not null) as hits,
      count(distinct w.word) filter (where w.in_name and x.word is null) as extra,
      bool_or(coalesce(x.is_head, false)) as has_head,
      bool_or(w.in_name and coalesce(x.is_head, false)) as head_in_name
    from words w
    left join wanted x on x.word = w.word
    where w.id <> 0
    group by w.id
  ),
  ranked as (
    select p.id, p.rank from phrase p
    union all
    select c.id,
      row_number() over (
        order by
          c.head_in_name desc,          -- spinach before "lettuce (leaf, spinach)"
          c.hits - c.extra desc,        -- shares the most words, with the fewest of its own
          c.extra,
          s.name,
          s.subtitle nulls first
      )
    from scored c
    join public.shelf_life s on s.id = c.id
    where c.has_head
  )
  select s.*
  from ranked r
  join public.shelf_life s on s.id = r.id
  order by r.rank
  limit least(greatest(max_results, 1), 25);
$$;
