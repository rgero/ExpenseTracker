alter table public.expenses
  drop constraint expenses_split_type_check;

alter table public.expenses
  add constraint expenses_split_type_check
  check (split_type in ('equal', 'percentage', 'amount'));

create or replace function public.replace_expense_splits(
  p_expense_id uuid,
  p_household_id uuid,
  p_amount_minor bigint,
  p_split_type text,
  p_splits jsonb
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_count integer;
  v_index integer := 0;
  v_user_count integer;
  v_percentage_total numeric;
  v_amount_total bigint;
  v_remaining bigint := p_amount_minor;
  v_share bigint;
  v_split record;
begin
  if jsonb_typeof(p_splits) is distinct from 'array'
    or jsonb_array_length(p_splits) = 0 then
    raise exception 'At least one participant is required';
  end if;

  select count(*), count(distinct (item->>'user_id')::uuid)
  into v_count, v_user_count
  from jsonb_array_elements(p_splits) item;
  if v_count <> v_user_count then
    raise exception 'Participants must be unique';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_splits) item
    left join public.household_members hm
      on hm.user_id = (item->>'user_id')::uuid
     and hm.household_id = p_household_id
    where hm.user_id is null
  ) then
    raise exception 'Every participant must belong to this household';
  end if;

  if p_split_type = 'percentage' then
    if exists (
      select 1 from jsonb_array_elements(p_splits) item
      where item->>'percentage' is null
         or (item->>'percentage')::numeric < 0
         or (item->>'percentage')::numeric > 100
         or (item->>'percentage')::numeric <> round((item->>'percentage')::numeric, 4)
    ) then
      raise exception 'Each percentage must be between 0 and 100';
    end if;
    select sum((item->>'percentage')::numeric)
    into v_percentage_total
    from jsonb_array_elements(p_splits) item;
    if v_percentage_total <> 100 then
      raise exception 'Participant percentages must total 100';
    end if;
  elsif p_split_type = 'amount' then
    if exists (
      select 1 from jsonb_array_elements(p_splits) item
      where item->>'amount_minor' is null
         or jsonb_typeof(item->'amount_minor') <> 'number'
         or item->>'amount_minor' !~ '^([0-9]+)$'
    ) then
      raise exception 'Each participant amount must be a non-negative integer minor unit';
    end if;
    if exists (
      select 1 from jsonb_array_elements(p_splits) item
      where (item->>'amount_minor')::bigint < 0
    ) then
      raise exception 'Each participant amount must be a non-negative integer minor unit';
    end if;
    select sum((item->>'amount_minor')::bigint)
    into v_amount_total
    from jsonb_array_elements(p_splits) item;
    if v_amount_total <> p_amount_minor then
      raise exception 'Participant amounts must total the expense amount';
    end if;
  elsif p_split_type <> 'equal' then
    raise exception 'Unsupported split type';
  end if;

  v_count := jsonb_array_length(p_splits);
  for v_split in
    select (item->>'user_id')::uuid as user_id,
           case when p_split_type = 'percentage'
             then (item->>'percentage')::numeric
             else null
           end as percentage,
           case when p_split_type = 'amount'
             then (item->>'amount_minor')::bigint
             else null
           end as amount_minor
    from jsonb_array_elements(p_splits) item
    order by (item->>'user_id')::uuid
  loop
    v_index := v_index + 1;
    if p_split_type = 'equal' then
      v_share := (p_amount_minor / v_count)
        + case when v_index <= mod(p_amount_minor, v_count) then 1 else 0 end;
    elsif p_split_type = 'percentage' then
      if v_index = v_count then
        v_share := v_remaining;
      else
        v_share := floor(p_amount_minor * v_split.percentage / 100)::bigint;
      end if;
    else
      v_share := v_split.amount_minor;
    end if;
    v_remaining := v_remaining - v_share;

    insert into public.expense_splits (expense_id, user_id, share_minor, percentage)
    values (
      p_expense_id,
      v_split.user_id,
      v_share,
      v_split.percentage
    );
  end loop;
end;
$$;
