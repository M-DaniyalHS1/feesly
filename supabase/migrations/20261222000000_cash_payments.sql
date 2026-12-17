-- =====================================================================
-- Feesly: cash fee payment
--
-- Parent school aa kar cash deta hai. Staff challan list mein "Cash" dabata
-- hai, aur yeh function:
--   1. payments mein ek "cash" row banata hai (seedha "verified"),
--   2. challan "paid" karta hai,
--   3. school ka agla receipt number lagata hai (wahi counter jo online
--      payment approve karne par lagta hai),
--   4. agar parent ne pehle online proof bheja tha jo abhi check nahi hua,
--      usay khud band (reject) kar deta hai, taake ek challan do baar paid
--      na ho.
--
-- Amount app se nahi aata: hamesha challan ka poora amount.
-- Staff payments table mein seedha insert ab bhi nahi kar sakta.
--
-- 20261221000000_verify_payments.sql ke BAAD chalayein.
-- =====================================================================

create function public.record_cash_payment(inv_id uuid)
returns integer           -- naya receipt number
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.fee_invoices%rowtype;
  rno integer;
begin
  select * into inv from public.fee_invoices where id = inv_id for update;
  if not found or not public.is_school_member(inv.school_id) then
    raise exception 'Challan not found' using errcode = 'P0002';
  end if;
  if inv.status = 'paid' then
    raise exception 'This challan is already paid' using errcode = '22023';
  end if;

  update public.schools set last_receipt_no = last_receipt_no + 1
  where id = inv.school_id
  returning last_receipt_no into rno;

  -- Pehle baqi online proofs band, phir cash row (warna woh bhi band ho jati).
  update public.payments
     set status = 'rejected', verified_by = (select auth.uid()), verified_at = now(),
         reject_reason = 'Paid in cash at school'
   where invoice_id = inv.id and status = 'submitted';

  insert into public.payments
    (school_id, invoice_id, amount, method, status, verified_by, verified_at, receipt_no)
  values
    (inv.school_id, inv.id, inv.amount, 'cash', 'verified', (select auth.uid()), now(), rno);

  update public.fee_invoices set status = 'paid' where id = inv.id;

  return rno;
end;
$$;

revoke execute on function public.record_cash_payment(uuid) from public, anon;
grant execute on function public.record_cash_payment(uuid) to authenticated;
