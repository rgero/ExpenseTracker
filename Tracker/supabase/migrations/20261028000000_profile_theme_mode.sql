alter table public.profiles
  add column theme_mode text not null default 'light';

alter table public.profiles
  add constraint profiles_theme_mode_check
  check (theme_mode in ('light', 'dark'));

grant update (theme_mode)
  on public.profiles to authenticated;