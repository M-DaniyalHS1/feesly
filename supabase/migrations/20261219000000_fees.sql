-- =====================================================================
-- Feesly: fee setup + monthly challans
--
-- 1. Har class ki monthly fee (classes.monthly_fee).
-- 2. Kisi student ki alag fee (students.custom_fee) aur discount
--    (students.fee_discount). Student ki asli fee:
--      (custom_fee, agar khali ho to class ki fee) - discount,  0 se kam nahi
-- 3. Fees sirf OWNER badal sakta hai (staff nahi), database trigger se.
-- 4. generate_monthly_invoices(): ek mahine ke liye sab active students ke
--    challans banata hai. Dobara chalayein to duplicate nahi banta.
-- 5. Challans (fee_invoices) app se direct insert / amount change nahi ho
--    sakte. Sirf upar wala function challan banata hai.
-- 6. invoice_month_summary(): mahine ka total / paid / unpaid hisaab.
--
-- Amounts poore rupees mein (integer). Pichli migrations ke BAAD chalayein.
-- =====================================================================

-- ---------- 1. Class fee ----------

alter table public.classes
  add column monthly_fee integer not null default 0
    check (monthly_fee between 0 and 1000000);

-- ---------- 2. Student ki alag fee + discount ----------
-- students.monthly_fee pehli migration se tha lekin app ne kabhi use nahi kiya
-- (sab 0 the). Ab iska naam custom_fee hai: khali (null) = class wali fee.

alter table public.students rename column monthly_fee to custom_fee;
alter table public.students
  alter column custom_fee drop not null,
  alter column custom_fee drop default;
update public.students set custom_fee = null where custom_fee = 0;

alter table public.students
  add constraint students_custom_fee_max
    check (custom_fee is null or custom_fee <= 1000000),
  add column fee_discount integer not null default 0
    check (fee_discount between 0 and 1000000);

alter table public.fee_invoices
  add constraint fee_invoices_amount_max check (amount <= 1000000),
  add constraint fee_invoices_due_after_month check (due_date is null or due_date >= month);

-- ---------- 3. Sirf owner fees badle ----------
-- RLS staff ko classes / students edit karne deti hai (naam, phone wagera).
-- Yeh trigger sirf fee wale columns ko owner tak mehdood karta hai.
-- auth.uid() khali ho (SQL Editor / service role) to rok-tok nahi.

create function public.check_fee_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.is_school_owner(new.school_id) then
    return new;
  end if;

  if tg_table_name = 'classes' then
    if (tg_op = 'INSERT' and new.monthly_fee <> 0)
       or (tg_op = 'UPDATE' and new.monthly_fee is distinct from old.monthly_fee) then
      raise exception 'Only the school owner can change fees.' using errcode = '42501';
    end if;
  else
    if (tg_op = 'INSERT' and (new.custom_fee is not null or new.fee_discount <> 0))
       or (tg_op = 'UPDATE' and (new.custom_fee is distinct from old.custom_fee
                                 or new.fee_discount is distinct from old.fee_discount)) then
      raise exception 'Only the school owner can change fees.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger classes_fee_owner_only
  before insert or update on public.classes
  for each row execute function public.check_fee_change();

create trigger students_fee_owner_only
  before insert or update on public.students
  for each row execute function public.check_fee_change();

-- ---------- 4. Challans banana ----------
-- Har active student ka ek challan (student_id + month unique hai).
-- Jis student ki fee 0 ho (poora scholarship) uska challan nahi banta.
-- "security definer" kyunke neeche (5) app ko fee_invoices mein insert ki
-- ijazat nahi. Is liye andar khud check karte hain ke user isi school ka hai.

create function public.generate_monthly_invoices(sid uuid, for_month date, due date)
returns table (created integer, already_existed integer, skipped_zero_fee integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  m date := date_trunc('month', for_month)::date;
begin
  if not public.is_school_member(sid) then
    raise exception 'Not a member of this school' using errcode = '42501';
  end if;
  if due is null or due < m or due > (m + interval '3 months')::date then
    raise exception 'Due date must be in this month or the next few months' using errcode = '22023';
  end if;

  with fees as (
    select s.id as student_id,
           greatest(coalesce(s.custom_fee, c.monthly_fee) - s.fee_discount, 0) as amount
    from public.students s
    join public.classes c on c.id = s.class_id and c.school_id = s.school_id
    where s.school_id = sid and s.is_active
  ),
  ins as (
    insert into public.fee_invoices (school_id, student_id, month, amount, due_date)
    select sid, f.student_id, m, f.amount, due
    from fees f
    where f.amount > 0
    on conflict (student_id, month) do nothing
    returning 1
  )
  select (select count(*) from ins)::int,
         (select count(*) from fees f where f.amount > 0)::int - (select count(*) from ins)::int,
         (select count(*) from fees f where f.amount = 0)::int
  into created, already_existed, skipped_zero_fee;

  return next;
end;
$$;

revoke execute on function public.generate_monthly_invoices(uuid, date, date) from public, anon;
grant execute on function public.generate_monthly_invoices(uuid, date, date) to authenticated;

-- ---------- 5. Challans ko app se direct badalne se rokna ----------
-- Staff sirf status (paid / unpaid) aur due date badal sake. Amount aur naya
-- challan sirf generate_monthly_invoices() se. Dekhna (select) aur RLS waise hi.

revoke insert, update on public.fee_invoices from authenticated, anon;
grant update (status, due_date) on public.fee_invoices to authenticated;

-- ---------- 6. Mahine ka hisaab ----------
-- "security invoker": RLS lagti hai, is liye sirf apne school ka data.

create function public.invoice_month_summary(sid uuid, for_month date)
returns table (total_count integer, total_amount bigint, paid_count integer, paid_amount bigint)
language sql
stable
set search_path = ''
as $$
  select count(*)::int,
         coalesce(sum(amount), 0)::bigint,
         (count(*) filter (where status = 'paid'))::int,
         coalesce(sum(amount) filter (where status = 'paid'), 0)::bigint
  from public.fee_invoices
  where school_id = sid and month = date_trunc('month', for_month)::date;
$$;

revoke execute on function public.invoice_month_summary(uuid, date) from public, anon;
grant execute on function public.invoice_month_summary(uuid, date) to authenticated;
