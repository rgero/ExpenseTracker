update public.expense_splits es
set share_minor = es.share_minor * 10
from public.expenses e
where es.expense_id = e.id
  and e.currency not in (
    'BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND',
    'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW',
    'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'
  );

update public.expenses
set amount_minor = amount_minor * 10
where currency not in (
  'BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND',
  'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW',
  'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'
);

update public.expense_splits es
set share_minor = es.share_minor * 1000
from public.expenses e
where es.expense_id = e.id
  and e.currency in (
    'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW',
    'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'
  );

update public.expenses
set amount_minor = amount_minor * 1000
where currency in (
  'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW',
  'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF'
);
