-- =====================================================================
-- Feesly: staff payment verify + digital receipt
--
-- 1. Payments ab sirf functions se badalti hain. App (staff) payments
--    table mein seedha insert / update / delete nahi kar sakti, aur challan
--    ka status bhi seedha "paid" nahi kar sakti. Is se koi galti se ya
--    jaan boojh kar bina proof ke challan "paid" nahi kar sakta.
-- 2. verify_payment(): staff ek click mein payment approve karta hai.
--    Payment "verified", challan "paid", aur school ka agla receipt number
--    (1, 2, 3 ...) lag jata hai.
-- 3. reject_payment(): staff wajah ke saath reject karta hai. Agar us
--    challan par koi aur payment check ke liye baqi nahi, to challan wapas
--    "unpaid" ho jata hai aur parent dobara bhej sakta hai.
-- 4. get_receipt_by_token(): parent ka /pay/<token>/receipt page. Bina
--    login, sirf us ek challan ki receipt.
--
-- 20261220000000_parent_payments.sql ke BAAD chalayein.
-- =====================================================================

-- ---------- Naye columns ----------

alter table public.schools
  add column last_receipt_no integer not null default 0 check (last_receipt_no >= 0);

alter table public.payments
  add column receipt_no    integer,
  add column reject_reason text check (reject_reason is null or length(reject_reason) <= 200),
  add constraint payments_receipt_no_unique unique (school_id, receipt_no),
  -- Receipt number sirf verified payment ka hota hai.
  add constraint payments_receipt_only_verified
    check (receipt_no is null or status = 'verified');

-- Staff ki "check karni hain" list jaldi khule.
create index payments_school_status_idx on public.payments (school_id, status, created_at);

-- Receipt counter sirf verify_payment() badhaye, owner settings form se nahi.
-- Supabase mein table-level update grant hota hai, is liye usay hata kar
-- sirf profile wale columns ka update wapas dete hain.
revoke update on public.schools from authenticated, anon;
grant update (name, phone, address, logo_url, account_title, raast_id, jazzcash_number, easypaisa_number)
  on public.schools to authenticated;

-- ---------- 1. Payments lock ----------

drop policy "members manage payments" on public.payments;
create policy "members view payments" on public.payments
  for select to authenticated using (public.is_school_member(school_id));

revoke insert, update, delete on public.payments from authenticated, anon;

-- Challan ka status ab sirf functions badalte hain (due_date app badal sakti hai).
revoke update (status) on public.fee_invoices from authenticated;

-- ---------- 2. Approve ----------

create function public.verify_payment(pid uuid)
returns integer           -- naya receipt number
language plpgsql
security definer
set search_path = ''
as $$
declare
  p   public.payments%rowtype;
  inv public.fee_invoices%rowtype;
  rno integer;
begin
  select * into p from public.payments where id = pid for update;
  if not found or not public.is_school_member(p.school_id) then
    raise exception 'Payment not found' using errcode = 'P0002';
  end if;
  if p.status <> 'submitted' then
    raise exception 'This payment was already checked' using errcode = '22023';
  end if;

  select * into inv from public.fee_invoices where id = p.invoice_id for update;
  if inv.status = 'paid' then
    raise exception 'This challan is already paid' using errcode = '22023';
  end if;

  -- School ka agla receipt number. Row lock ki wajah se do staff ek saath
  -- approve karein to bhi number dobara nahi lagega.
  update public.schools set last_receipt_no = last_receipt_no + 1
  where id = p.school_id
  returning last_receipt_no into rno;

  update public.payments
     set status = 'verified', verified_by = (select auth.uid()), verified_at = now(),
         receipt_no = rno, reject_reason = null
   where id = p.id;

  update public.fee_invoices set status = 'paid' where id = inv.id;

  -- Isi challan ki baqi "submitted" proofs (parent ne do baar bheja) khud band.
  update public.payments
     set status = 'rejected', verified_by = (select auth.uid()), verified_at = now(),
         reject_reason = 'Another payment for this challan was approved'
   where invoice_id = inv.id and status = 'submitted';

  return rno;
end;
$$;

-- ---------- 3. Reject ----------

create function public.reject_payment(pid uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments%rowtype;
  clean_reason text := nullif(left(trim(coalesce(reason, '')), 200), '');
begin
  select * into p from public.payments where id = pid for update;
  if not found or not public.is_school_member(p.school_id) then
    raise exception 'Payment not found' using errcode = 'P0002';
  end if;
  if p.status <> 'submitted' then
    raise exception 'This payment was already checked' using errcode = '22023';
  end if;

  -- Challan lock: verify_payment ke saath takraav na ho.
  perform 1 from public.fee_invoices where id = p.invoice_id for update;

  update public.payments
     set status = 'rejected', verified_by = (select auth.uid()), verified_at = now(),
         reject_reason = clean_reason
   where id = p.id;

  -- Koi aur proof check ke liye baqi nahi? To challan wapas unpaid.
  update public.fee_invoices i set status = 'unpaid'
   where i.id = p.invoice_id and i.status = 'pending_verification'
     and not exists (select 1 from public.payments x
                     where x.invoice_id = i.id and x.status = 'submitted');
end;
$$;

revoke execute on function public.verify_payment(uuid) from public, anon;
revoke execute on function public.reject_payment(uuid, text) from public, anon;
grant execute on function public.verify_payment(uuid) to authenticated;
grant execute on function public.reject_payment(uuid, text) to authenticated;

-- ---------- 4. Receipt (parent, bina login) ----------

create function public.get_receipt_by_token(token uuid)
returns table (
  school_name     text,
  school_logo_url text,
  school_phone    text,
  school_address  text,
  student_name    text,
  father_name     text,
  class_name      text,
  roll_no         text,
  month           date,
  amount          integer,
  method          text,
  txn_id          text,
  receipt_no      integer,
  paid_at         timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select sc.name, sc.logo_url, sc.phone, sc.address,
         st.name, st.father_name, c.name, st.roll_no,
         i.month, p.amount, p.method, p.txn_id, p.receipt_no, p.verified_at
  from public.fee_invoices i
  join public.payments p on p.invoice_id = i.id and p.status = 'verified'
  join public.schools sc on sc.id = i.school_id
  join public.students st on st.id = i.student_id and st.school_id = i.school_id
  left join public.classes c on c.id = st.class_id and c.school_id = st.school_id
  where i.public_token = token and i.status = 'paid'
  order by p.verified_at desc
  limit 1;
$$;

revoke execute on function public.get_receipt_by_token(uuid) from public;
grant execute on function public.get_receipt_by_token(uuid) to anon, authenticated;

-- Parent ko pata chale ke pichli proof reject hui thi (aur kyun).
-- Sirf tab text aata hai jab challan unpaid hai aur sab se aakhri online
-- payment rejected thi. Warna null.
create function public.get_last_rejection_by_token(token uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when last.status = 'rejected'
              then coalesce(last.reject_reason, 'The school could not match this payment.')
         end
  from public.fee_invoices i
  cross join lateral (
    select p.status, p.reject_reason from public.payments p
    where p.invoice_id = i.id and p.method <> 'cash'
    order by p.created_at desc
    limit 1
  ) last
  where i.public_token = token and i.status = 'unpaid';
$$;

revoke execute on function public.get_last_rejection_by_token(uuid) from public;
grant execute on function public.get_last_rejection_by_token(uuid) to anon, authenticated;
