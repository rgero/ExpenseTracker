alter table public.profiles
  add column expense_sort_by text not null default 'date',
  add column expense_sort_direction text not null default 'desc';

alter table public.profiles
  add constraint profiles_expense_sort_by_check
    check (expense_sort_by in ('name', 'date', 'payer', 'amount')),
  add constraint profiles_expense_sort_direction_check
    check (expense_sort_direction in ('asc', 'desc'));

grant update (expense_sort_by, expense_sort_direction)
  on public.profiles to authenticated;