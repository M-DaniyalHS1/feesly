-- =====================================================================
-- Feesly: school profile + payment accounts + logo
--
-- 1. schools table mein payment accounts ke columns (Raast, JazzCash,
--    Easypaisa, account title). Parents baad mein inhi par pay karenge.
-- 2. School ki details sirf OWNER badal sake (staff sirf dekh sake).
-- 3. Logo ke liye Supabase Storage bucket "school-logos".
--
-- Pehli migration (20261216000000_init.sql) ke BAAD chalayein.
-- =====================================================================

-- ---------- 1. Payment accounts ----------
-- Numbers app mein saaf karke save hote hain: "0300-1234567" -> "03001234567".
-- Yeh checks database level par bhi galat format rok dete hain.

alter table public.schools
  add column account_title    text,
  add column raast_id         text,
  add column jazzcash_number  text,
  add column easypaisa_number text;

alter table public.schools
  add constraint schools_name_length      check (length(name) <= 120),
  add constraint schools_phone_length     check (phone is null or length(phone) <= 30),
  add constraint schools_address_length   check (address is null or length(address) <= 300),
  add constraint schools_account_title_length
    check (account_title is null or length(account_title) <= 100),
  -- Raast ID ya to mobile number (03XXXXXXXXX) hai ya IBAN (PK + 22 characters).
  add constraint schools_raast_id_format
    check (raast_id is null or raast_id ~ '^(03[0-9]{9}|PK[0-9]{2}[A-Z0-9]{20})$'),
  add constraint schools_jazzcash_format
    check (jazzcash_number is null or jazzcash_number ~ '^03[0-9]{9}$'),
  add constraint schools_easypaisa_format
    check (easypaisa_number is null or easypaisa_number ~ '^03[0-9]{9}$');

-- ---------- 2. Sirf owner edit kare ----------

-- Kya login user is school ka OWNER hai?
create function public.is_school_owner(sid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.school_members
    where school_id = sid
      and user_id = (select auth.uid())
      and role = 'owner'
  );
$$;

revoke execute on function public.is_school_owner(uuid) from public, anon;
grant execute on function public.is_school_owner(uuid) to authenticated;

-- Pehle har member school edit kar sakta tha. Ab sirf owner.
drop policy "members can update their school" on public.schools;
create policy "owners can update their school" on public.schools
  for update to authenticated
  using (public.is_school_owner(id))
  with check (public.is_school_owner(id));

-- ---------- 3. Logo storage ----------
-- Bucket "public" hai taake receipt aur parent ke fee page par logo
-- bina login ke dikh sake. Logo koi secret cheez nahi hai.
-- Sirf PNG / JPG / WEBP, zyada se zyada 1 MB. (SVG nahi, us mein script chhup sakti hai.)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'school-logos',
  'school-logos',
  true,
  1048576,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

-- File ka path hamesha "<school_id>/logo-<time>.<ext>" hota hai.
-- Pehla folder = school_id. Sirf usi school ka owner upload / delete kar sakta hai.
-- (Text compare karte hain, taake ghalat folder naam par uuid error na aaye.)
create function public.is_owner_of_logo_folder(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.school_members
    where school_id::text = (storage.foldername(object_name))[1]
      and user_id = (select auth.uid())
      and role = 'owner'
  );
$$;

revoke execute on function public.is_owner_of_logo_folder(text) from public, anon;
grant execute on function public.is_owner_of_logo_folder(text) to authenticated;

create policy "owners can view own logo files" on storage.objects
  for select to authenticated
  using (bucket_id = 'school-logos' and public.is_owner_of_logo_folder(name));

create policy "owners can upload logo" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'school-logos' and public.is_owner_of_logo_folder(name));

create policy "owners can update logo" on storage.objects
  for update to authenticated
  using (bucket_id = 'school-logos' and public.is_owner_of_logo_folder(name))
  with check (bucket_id = 'school-logos' and public.is_owner_of_logo_folder(name));

create policy "owners can delete logo" on storage.objects
  for delete to authenticated
  using (bucket_id = 'school-logos' and public.is_owner_of_logo_folder(name));
