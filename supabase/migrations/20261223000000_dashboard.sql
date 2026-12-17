-- =====================================================================
-- Task 9: Owner dashboard ke numbers.
-- Pichli migrations (cash_payments tak) ke BAAD chalayein.
--
-- Dono functions "security invoker" hain: RLS lagti hai, is liye har user
-- ko sirf apne school ka data milta hai. Koi naya table / permission nahi.
-- Hisaab database mein hota hai kyunke 1000 students x 6 mahine ki rows
-- app mein laana mehnga hai (aur Supabase ek baar mein 1000 rows deta hai).
-- =====================================================================

-- ---------- 1. Mahine waar hisaab ----------
-- for_month aur us se pehle ke (n - 1) mahine. Har mahine ke liye:
--   total      = saare challans
--   online     = paid challans jinki approved payment online thi
--   cash       = paid challans jo cash mein liye gaye
--   waiting    = parent ne proof bheja, staff ka check baqi
--   unpaid     = abhi tak kuch nahi aaya
-- Jis mahine koi challan nahi bana, woh bhi 0 ke saath aata hai.

create function public.dashboard_months(sid uuid, for_month date, n integer default 6)
returns table (
  month          date,
  total_count    integer,
  total_amount   bigint,
  online_count   integer,
  online_amount  bigint,
  cash_count     integer,
  cash_amount    bigint,
  waiting_count  integer,
  waiting_amount bigint,
  unpaid_count   integer,
  unpaid_amount  bigint
)
language sql
stable
set search_path = ''
as $$
  with months as (
    select (date_trunc('month', for_month) - make_interval(months => g))::date as m
    from generate_series(0, least(greatest(n, 1), 24) - 1) as g
  ),
  inv as (
    select i.month, i.amount, i.status,
           -- Paid challan kis tareeqe se aaya? (approved payment ka method)
           (select p.method from public.payments p
             where p.invoice_id = i.id and p.status = 'verified'
             order by p.verified_at desc nulls last
             limit 1) as method
    from public.fee_invoices i
    where i.school_id = sid
      and i.month >= (select min(m) from months)
      and i.month <= date_trunc('month', for_month)::date
  )
  select mo.m,
         count(inv.amount)::int,
         coalesce(sum(inv.amount), 0)::bigint,
         (count(*) filter (where inv.status = 'paid' and inv.method is distinct from 'cash'))::int,
         coalesce(sum(inv.amount) filter (where inv.status = 'paid' and inv.method is distinct from 'cash'), 0)::bigint,
         (count(*) filter (where inv.status = 'paid' and inv.method = 'cash'))::int,
         coalesce(sum(inv.amount) filter (where inv.status = 'paid' and inv.method = 'cash'), 0)::bigint,
         (count(*) filter (where inv.status = 'pending_verification'))::int,
         coalesce(sum(inv.amount) filter (where inv.status = 'pending_verification'), 0)::bigint,
         (count(*) filter (where inv.status = 'unpaid'))::int,
         coalesce(sum(inv.amount) filter (where inv.status = 'unpaid'), 0)::bigint
  from months mo
  left join inv on inv.month = mo.m
  group by mo.m
  order by mo.m;
$$;

revoke execute on function public.dashboard_months(uuid, date, integer) from public, anon;
grant execute on function public.dashboard_months(uuid, date, integer) to authenticated;

-- ---------- 2. Defaulters ----------
-- Jin students ka is mahine ka challan "unpaid" hai. Saath mein kitne
-- mahine (is mahine samet, pichle bhi) baqi hain aur kul kitni raqam.
-- "pending_verification" wale yahan nahi aate: unhon ne proof bhej diya hai.

create function public.dashboard_defaulters(sid uuid, for_month date)
returns table (
  student_id   uuid,
  name         text,
  father_name  text,
  roll_no      text,
  parent_phone text,
  class_id     uuid,
  class_name   text,
  months_due   integer,
  amount_due   bigint
)
language sql
stable
set search_path = ''
as $$
  select s.id, s.name, s.father_name, s.roll_no, s.parent_phone,
         c.id, c.name,
         count(old.id)::int,
         coalesce(sum(old.amount), 0)::bigint
  from public.fee_invoices i
  join public.students s on s.id = i.student_id and s.school_id = i.school_id
  left join public.classes c on c.id = s.class_id and c.school_id = s.school_id
  join public.fee_invoices old
    on old.student_id = s.id
   and old.status = 'unpaid'
   and old.month <= i.month
  where i.school_id = sid
    and i.month = date_trunc('month', for_month)::date
    and i.status = 'unpaid'
  group by s.id, s.name, s.father_name, s.roll_no, s.parent_phone, c.id, c.name
  order by c.name nulls last, count(old.id) desc, s.name;
$$;

revoke execute on function public.dashboard_defaulters(uuid, date) from public, anon;
grant execute on function public.dashboard_defaulters(uuid, date) to authenticated;
