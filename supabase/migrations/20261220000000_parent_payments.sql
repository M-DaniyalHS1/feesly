-- =====================================================================
-- Feesly: parent ka fee payment page (/pay/<token>)
--
-- Parents login nahi karte. Har challan (fee_invoices) ka ek random
-- public_token hai (uuid, 122 bits random, guess nahi ho sakta). Parent ko
-- link milta hai: /pay/<public_token>
--
-- 1. get_invoice_by_token(): token se SIRF us ek challan ki zaroori info
--    (school naam/logo/payment accounts, student, mahina, amount, status).
--    Parent ka phone, doosre challans, ya koi aur data nahi.
-- 2. Private storage bucket "payment-proofs". Bina login upload ho sakta hai,
--    lekin sirf "<token>/..." folder mein, sirf image, 5 MB tak, aur ek
--    challan par zyada se zyada 10 files. Bina login koi file DEKH nahi sakta.
-- 3. submit_payment_proof(): parent ka txn ID / screenshot payments table
--    mein "submitted" ban kar jata hai aur challan "pending_verification".
--    Spam limit: ek challan par 24 ghante mein 3 baar, kul 10 baar.
--
-- anon (bina login) ko tables par ab bhi koi policy nahi. Sirf yeh do
-- functions anon chala sakta hai. Pichli migrations ke BAAD chalayein.
-- =====================================================================

-- ---------- 1. Token se challan ----------

create function public.get_invoice_by_token(token uuid)
returns table (
  school_name       text,
  school_logo_url   text,
  school_phone      text,
  account_title     text,
  raast_id          text,
  jazzcash_number   text,
  easypaisa_number  text,
  student_name      text,
  father_name       text,
  class_name        text,
  roll_no           text,
  month             date,
  amount            integer,
  due_date          date,
  status            text,
  last_submitted_at timestamptz,
  can_submit        boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select sc.name, sc.logo_url, sc.phone,
         sc.account_title, sc.raast_id, sc.jazzcash_number, sc.easypaisa_number,
         st.name, st.father_name, c.name, st.roll_no,
         i.month, i.amount, i.due_date, i.status,
         (select max(p.created_at) from public.payments p
           where p.invoice_id = i.id and p.status = 'submitted'),
         -- Wahi limit jo submit_payment_proof() lagata hai (UI ke liye).
         i.status <> 'paid'
           and (select count(*) from public.payments p
                 where p.invoice_id = i.id and p.method <> 'cash'
                   and p.created_at > now() - interval '24 hours') < 3
           and (select count(*) from public.payments p
                 where p.invoice_id = i.id and p.method <> 'cash') < 10
  from public.fee_invoices i
  join public.schools sc on sc.id = i.school_id
  join public.students st on st.id = i.student_id and st.school_id = i.school_id
  left join public.classes c on c.id = st.class_id and c.school_id = st.school_id
  where i.public_token = token;
$$;

revoke execute on function public.get_invoice_by_token(uuid) from public;
grant execute on function public.get_invoice_by_token(uuid) to anon, authenticated;

-- ---------- 2. Screenshot storage (private) ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-proofs',
  'payment-proofs',
  false,                 -- private: sirf signed URL se dikhega, staff ko
  5242880,               -- 5 MB
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

-- File path: "<public_token>/<random uuid>.<ext>"
-- Upload tabhi jab: folder ek asli challan ka token ho, challan paid na ho,
-- aur us folder mein pehle se 10 files na hon.
create function public.can_upload_payment_proof(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select array_length(storage.foldername(object_name), 1) = 1
     and exists (
           select 1 from public.fee_invoices i
           where i.public_token::text = (storage.foldername(object_name))[1]
             and i.status <> 'paid'
         )
     and (select count(*) from storage.objects o
           where o.bucket_id = 'payment-proofs'
             and (storage.foldername(o.name))[1] = (storage.foldername(object_name))[1]) < 10;
$$;

-- Staff sirf apne school ke challans ke screenshots dekh sakta hai.
create function public.is_member_for_proof(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.fee_invoices i
    where i.public_token::text = (storage.foldername(object_name))[1]
      and public.is_school_member(i.school_id)
  );
$$;

revoke execute on function public.can_upload_payment_proof(text) from public;
revoke execute on function public.is_member_for_proof(text) from public, anon;
grant execute on function public.can_upload_payment_proof(text) to anon, authenticated;
grant execute on function public.is_member_for_proof(text) to authenticated;

-- Sirf INSERT. anon ke liye select / update / delete policy nahi, is liye
-- koi file list, download, overwrite ya delete nahi kar sakta.
create policy "anyone with a valid token can upload proof" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'payment-proofs' and public.can_upload_payment_proof(name));

create policy "members can view their school proofs" on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-proofs' and public.is_member_for_proof(name));

-- ---------- 3. Payment proof jama karna ----------

create function public.submit_payment_proof(
  token     uuid,
  pay_method text,
  txn       text,
  proof_path text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.fee_invoices%rowtype;
  clean_txn text := nullif(upper(regexp_replace(coalesce(txn, ''), '\s', '', 'g')), '');
  clean_path text := nullif(trim(coalesce(proof_path, '')), '');
  new_id uuid;
begin
  -- "for update": ek hi waqt mein do submit aayein to count sahi rahe.
  select * into inv from public.fee_invoices where public_token = token for update;
  if not found then
    raise exception 'Invalid link' using errcode = 'P0002';
  end if;
  if inv.status = 'paid' then
    raise exception 'This fee is already paid' using errcode = '22023';
  end if;

  if pay_method is null or pay_method not in ('raast', 'jazzcash', 'easypaisa', 'bank') then
    raise exception 'Choose how you paid' using errcode = '22023';
  end if;
  if clean_txn is null and clean_path is null then
    raise exception 'Add a transaction ID or a screenshot' using errcode = '22023';
  end if;
  if clean_txn is not null and clean_txn !~ '^[A-Z0-9-]{4,40}$' then
    raise exception 'Transaction ID looks wrong' using errcode = '22023';
  end if;

  -- Screenshot isi challan ke folder mein ho aur sach mein upload hua ho.
  if clean_path is not null then
    if clean_path not like inv.public_token::text || '/%'
       or not exists (select 1 from storage.objects o
                      where o.bucket_id = 'payment-proofs' and o.name = clean_path) then
      raise exception 'Screenshot not found' using errcode = '22023';
    end if;
  end if;

  -- Spam limit
  if (select count(*) from public.payments p
       where p.invoice_id = inv.id and p.method <> 'cash'
         and p.created_at > now() - interval '24 hours') >= 3
     or (select count(*) from public.payments p
          where p.invoice_id = inv.id and p.method <> 'cash') >= 10 then
    raise exception 'Too many tries. Please contact the school.' using errcode = '54000';
  end if;

  -- Ek hi transaction ID doosre challan par dobara na chale.
  if clean_txn is not null and exists (
    select 1 from public.payments p
    where p.school_id = inv.school_id and upper(p.txn_id) = clean_txn
      and p.status <> 'rejected'
  ) then
    raise exception 'This transaction ID was already sent' using errcode = '23505';
  end if;

  insert into public.payments (school_id, invoice_id, amount, method, txn_id, proof_url, status)
  values (inv.school_id, inv.id, inv.amount, pay_method, clean_txn, clean_path, 'submitted')
  returning id into new_id;

  update public.fee_invoices set status = 'pending_verification'
  where id = inv.id and status = 'unpaid';

  return new_id;
end;
$$;

revoke execute on function public.submit_payment_proof(uuid, text, text, text) from public;
grant execute on function public.submit_payment_proof(uuid, text, text, text) to anon, authenticated;
