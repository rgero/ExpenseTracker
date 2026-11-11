alter table public.profiles
  drop constraint profiles_expense_sort_by_check;

alter table public.profiles
  add constraint profiles_expense_sort_by_check
    check (expense_sort_by in ('name', 'date', 'payer', 'share', 'amount'));
