create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_by uuid not null references auth.users (id) on delete restrict,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 120),
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (household_id, user_id)
);

create unique index household_members_one_active_per_user_idx
  on public.household_members (user_id)
  where left_at is null;

create table public.household_invites (
  household_id uuid primary key references public.households (id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete restrict,
  created_by uuid not null references auth.users (id) on delete restrict,
  paid_by uuid not null references auth.users (id) on delete restrict,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  amount_minor bigint not null check (amount_minor between 1 and 9007199254740991),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  expense_date date not null default current_date,
  split_type text not null check (split_type in ('equal', 'percentage')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index expenses_household_date_idx
  on public.expenses (household_id, expense_date desc, created_at desc);

create table public.expense_splits (
  expense_id uuid not null references public.expenses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete restrict,
  share_minor bigint not null check (share_minor between 0 and 9007199254740991),
  percentage numeric(7, 4),
  primary key (expense_id, user_id),
  check (percentage is null or (percentage >= 0 and percentage <= 100))
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger households_set_updated_at
  before update on public.households
  for each row execute function public.set_updated_at();

create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.sync_profile_from_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data->>'full_name', ''),
      nullif(new.raw_user_meta_data->>'name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Household member'
    ),
    new.email
  )
  on conflict (id) do update
  set display_name = excluded.display_name,
      email = excluded.email;
  return new;
end;
$$;

create trigger auth_user_sync_profile
  after insert or update of email, raw_user_meta_data on auth.users
  for each row execute function public.sync_profile_from_auth_user();

insert into public.profiles (id, display_name, email)
select
  u.id,
  coalesce(
    nullif(u.raw_user_meta_data->>'full_name', ''),
    nullif(u.raw_user_meta_data->>'name', ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Household member'
  ),
  u.email
from auth.users u
on conflict (id) do nothing;

create or replace function public.is_household_member(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = auth.uid()
      and (
        hm.left_at is null
        or exists (
          select 1 from public.households h
          where h.id = hm.household_id and h.archived_at is not null
        )
      )
  );
$$;

create or replace function public.is_household_admin(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = auth.uid()
      and hm.role = 'admin'
      and hm.left_at is null
  );
$$;

alter table public.households enable row level security;
alter table public.profiles enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;

create policy households_read_members
  on public.households for select to authenticated
  using (public.is_household_member(id));

create policy profiles_read_self_or_household
  on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.household_members viewer
      join public.household_members subject
        on subject.household_id = viewer.household_id
      where viewer.user_id = auth.uid()
        and subject.user_id = profiles.id
        and public.is_household_member(viewer.household_id)
        and (
          subject.left_at is null
          or exists (
            select 1 from public.households h
            where h.id = subject.household_id and h.archived_at is not null
          )
        )
    )
  );

create policy memberships_read_household
  on public.household_members for select to authenticated
  using (public.is_household_member(household_id));

create policy expenses_read_members
  on public.expenses for select to authenticated
  using (public.is_household_member(household_id));

create policy expense_splits_read_members
  on public.expense_splits for select to authenticated
  using (
    exists (
      select 1
      from public.expenses e
      where e.id = expense_id
        and public.is_household_member(e.household_id)
    )
  );

create or replace function public.household_create(p_name text)
returns table (household_id uuid, join_code text)
language plpgsql
security definer
set search_path = public, extensions, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_household_id uuid;
  v_join_code text := encode(extensions.gen_random_bytes(18), 'hex');
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if exists (
    select 1 from public.household_members
    where user_id = v_user_id and left_at is null
  ) then
    raise exception 'A user can belong to only one household';
  end if;

  insert into public.households (name, created_by)
  values (trim(p_name), v_user_id)
  returning id into v_household_id;

  insert into public.household_members (household_id, user_id, role)
  values (v_household_id, v_user_id, 'admin');

  insert into public.household_invites (household_id, code_hash, expires_at)
  values (
    v_household_id,
    encode(extensions.digest(v_join_code, 'sha256'), 'hex'),
    now() + interval '30 days'
  );

  return query select v_household_id, v_join_code;
end;
$$;

create or replace function public.household_join(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, auth
as $$
declare
  v_user_id uuid := auth.uid();
  v_household_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if exists (
    select 1 from public.household_members
    where user_id = v_user_id and left_at is null
  ) then
    raise exception 'A user can belong to only one household';
  end if;

  select hi.household_id into v_household_id
  from public.household_invites hi
  join public.households h on h.id = hi.household_id
  where hi.code_hash = encode(extensions.digest(trim(p_code), 'sha256'), 'hex')
    and hi.expires_at > now()
    and h.archived_at is null
  for update of hi;

  if v_household_id is null then
    raise exception 'Join code is invalid or expired';
  end if;

  insert into public.household_members (household_id, user_id, role)
  values (v_household_id, v_user_id, 'member');

  return v_household_id;
end;
$$;

create or replace function public.household_update(p_household_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null or not public.is_household_admin(p_household_id) then
    raise exception 'Household administrator access required';
  end if;

  update public.households
  set name = trim(p_name)
  where id = p_household_id and archived_at is null;

  if not found then
    raise exception 'Active household not found';
  end if;
end;
$$;

create or replace function public.household_remove_member(
  p_household_id uuid,
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null or not public.is_household_admin(p_household_id) then
    raise exception 'Household administrator access required';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Use household_leave to leave your own household';
  end if;

  update public.household_members
  set left_at = now()
  where household_id = p_household_id
    and user_id = p_user_id
    and role = 'member'
    and left_at is null;

  if not found then
    raise exception 'Active household member not found';
  end if;
end;
$$;

create or replace function public.household_leave()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_membership public.household_members%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_membership
  from public.household_members
  where user_id = auth.uid() and left_at is null
  for update;
  if not found then
    raise exception 'No active household membership';
  end if;
  if v_membership.role = 'admin' and not exists (
    select 1 from public.household_members
    where household_id = v_membership.household_id
      and role = 'admin'
      and left_at is null
      and user_id <> auth.uid()
  ) then
    raise exception 'Transfer administration before leaving';
  end if;

  update public.household_members
  set left_at = now()
  where household_id = v_membership.household_id and user_id = auth.uid();
end;
$$;

create or replace function public.household_archive(p_household_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null or not public.is_household_admin(p_household_id) then
    raise exception 'Household administrator access required';
  end if;

  update public.households
  set archived_at = now()
  where id = p_household_id and archived_at is null;

  if not found then
    raise exception 'Active household not found';
  end if;

  delete from public.household_invites where household_id = p_household_id;
  update public.household_members
  set left_at = now()
  where household_id = p_household_id and left_at is null;
end;
$$;

create or replace function public.household_regenerate_join_code(p_household_id uuid)
returns text
language plpgsql
security definer
set search_path = public, extensions, auth
as $$
declare
  v_join_code text := encode(extensions.gen_random_bytes(18), 'hex');
begin
  if auth.uid() is null or not public.is_household_admin(p_household_id) then
    raise exception 'Household administrator access required';
  end if;
  if not exists (
    select 1 from public.households
    where id = p_household_id and archived_at is null
  ) then
    raise exception 'Active household not found';
  end if;

  insert into public.household_invites (household_id, code_hash, expires_at)
  values (
    p_household_id,
    encode(extensions.digest(v_join_code, 'sha256'), 'hex'),
    now() + interval '30 days'
  )
  on conflict (household_id) do update
  set code_hash = excluded.code_hash,
      expires_at = excluded.expires_at,
      created_at = now();

  return v_join_code;
end;
$$;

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
  elsif p_split_type <> 'equal' then
    raise exception 'Unsupported split type';
  end if;

  v_count := jsonb_array_length(p_splits);
  for v_split in
    select (item->>'user_id')::uuid as user_id,
           case when p_split_type = 'percentage'
             then (item->>'percentage')::numeric
             else null
           end as percentage
    from jsonb_array_elements(p_splits) item
    order by (item->>'user_id')::uuid
  loop
    v_index := v_index + 1;
    if p_split_type = 'equal' then
      v_share := (p_amount_minor / v_count)
        + case when v_index <= mod(p_amount_minor, v_count) then 1 else 0 end;
    elsif v_index = v_count then
      v_share := v_remaining;
    else
      v_share := floor(p_amount_minor * v_split.percentage / 100)::bigint;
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

create or replace function public.expense_create(
  p_household_id uuid,
  p_paid_by uuid,
  p_name text,
  p_description text,
  p_amount_minor bigint,
  p_currency text,
  p_expense_date date,
  p_split_type text,
  p_splits jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_expense_id uuid;
begin
  if auth.uid() is null or not public.is_household_member(p_household_id) then
    raise exception 'Household membership required';
  end if;
  if not exists (
    select 1 from public.households
    where id = p_household_id and archived_at is null
  ) then
    raise exception 'Active household not found';
  end if;
  if not exists (
    select 1 from public.household_members
    where household_id = p_household_id and user_id = p_paid_by
  ) then
    raise exception 'Payer must belong to this household';
  end if;
    if p_amount_minor not between 1 and 9007199254740991
      or p_currency !~ '^[A-Z]{3}$' then
    raise exception 'Amount or currency is invalid';
  end if;

  insert into public.expenses (
    household_id, created_by, paid_by, name, description,
    amount_minor, currency, expense_date, split_type
  ) values (
    p_household_id, auth.uid(), p_paid_by, trim(p_name), nullif(trim(p_description), ''),
    p_amount_minor, p_currency, p_expense_date, p_split_type
  ) returning id into v_expense_id;

  perform public.replace_expense_splits(
    v_expense_id, p_household_id, p_amount_minor, p_split_type, p_splits
  );
  return v_expense_id;
end;
$$;

create or replace function public.expense_update(
  p_expense_id uuid,
  p_paid_by uuid,
  p_name text,
  p_description text,
  p_amount_minor bigint,
  p_currency text,
  p_expense_date date,
  p_split_type text,
  p_splits jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_household_id uuid;
begin
  select household_id into v_household_id
  from public.expenses
  where id = p_expense_id
  for update;

  if v_household_id is null or auth.uid() is null
     or not public.is_household_member(v_household_id) then
    raise exception 'Expense not found or household membership required';
  end if;
  if not exists (
    select 1 from public.households
    where id = v_household_id and archived_at is null
  ) then
    raise exception 'Active household not found';
  end if;
  if not exists (
    select 1 from public.household_members
    where household_id = v_household_id and user_id = p_paid_by
  ) then
    raise exception 'Payer must belong to this household';
  end if;
    if p_amount_minor not between 1 and 9007199254740991
      or p_currency !~ '^[A-Z]{3}$' then
    raise exception 'Amount or currency is invalid';
  end if;

  update public.expenses
  set paid_by = p_paid_by,
      name = trim(p_name),
      description = nullif(trim(p_description), ''),
      amount_minor = p_amount_minor,
      currency = p_currency,
      expense_date = p_expense_date,
      split_type = p_split_type
  where id = p_expense_id;

  delete from public.expense_splits where expense_id = p_expense_id;
  perform public.replace_expense_splits(
    p_expense_id, v_household_id, p_amount_minor, p_split_type, p_splits
  );
  return p_expense_id;
end;
$$;

create or replace function public.expense_delete(p_expense_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  delete from public.expenses e
  where e.id = p_expense_id
    and auth.uid() is not null
    and public.is_household_member(e.household_id)
    and exists (
      select 1 from public.households h
      where h.id = e.household_id and h.archived_at is null
    );
  if not found then
    raise exception 'Expense not found or household membership required';
  end if;
end;
$$;

revoke all on function public.is_household_member(uuid) from public, anon;
revoke all on function public.is_household_admin(uuid) from public, anon;
grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.is_household_admin(uuid) to authenticated;

revoke all on function public.household_create(text) from public, anon;
revoke all on function public.household_join(text) from public, anon;
revoke all on function public.household_update(uuid, text) from public, anon;
revoke all on function public.household_remove_member(uuid, uuid) from public, anon;
revoke all on function public.household_leave() from public, anon;
revoke all on function public.household_archive(uuid) from public, anon;
revoke all on function public.household_regenerate_join_code(uuid) from public, anon;
revoke all on function public.replace_expense_splits(uuid, uuid, bigint, text, jsonb) from public, anon, authenticated;
revoke all on function public.expense_create(uuid, uuid, text, text, bigint, text, date, text, jsonb) from public, anon;
revoke all on function public.expense_update(uuid, uuid, text, text, bigint, text, date, text, jsonb) from public, anon;
revoke all on function public.expense_delete(uuid) from public, anon;

grant execute on function public.household_create(text) to authenticated;
grant execute on function public.household_join(text) to authenticated;
grant execute on function public.household_update(uuid, text) to authenticated;
grant execute on function public.household_remove_member(uuid, uuid) to authenticated;
grant execute on function public.household_leave() to authenticated;
grant execute on function public.household_archive(uuid) to authenticated;
grant execute on function public.household_regenerate_join_code(uuid) to authenticated;
grant execute on function public.expense_create(uuid, uuid, text, text, bigint, text, date, text, jsonb) to authenticated;
grant execute on function public.expense_update(uuid, uuid, text, text, bigint, text, date, text, jsonb) to authenticated;
grant execute on function public.expense_delete(uuid) to authenticated;

grant select on public.households, public.profiles, public.household_members,
  public.expenses, public.expense_splits to authenticated;