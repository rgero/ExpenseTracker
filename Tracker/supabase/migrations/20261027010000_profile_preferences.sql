alter table public.profiles
  add column default_currency text not null default 'USD';

alter table public.profiles
  add constraint profiles_default_currency_format
  check (default_currency ~ '^[A-Z]{3}$');

create policy profiles_update_self
  on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

grant update (display_name, default_currency)
  on public.profiles to authenticated;