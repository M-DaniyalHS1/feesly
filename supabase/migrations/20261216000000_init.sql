-- =====================================================================
-- Feesly: pehla database schema
-- Supabase dashboard > SQL Editor mein paste karke "Run" dabayein,
-- ya Supabase CLI se: supabase db push
--
-- Security ka asool: har table mein school_id hai, aur Row Level Security
-- (RLS) yeh ensure karti hai ke ek school ka staff sirf apne school ka
-- data dekh / badal sake.
-- Amounts poore rupees mein (integer) hain, paisa nahi.
-- =====================================================================

-- ---------- Tables ----------

create table public.schools (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) > 0),
  phone       text,
  address     text,
  logo_url    text,
  created_at  timestamptz not null default now()
);

-- Kaun sa login user kis school ka hai, aur uska role kya hai.
create table public.school_members (
  school_id   uuid not null references public.schools (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        text not null default 'staff' check (role in ('owner', 'staff')),
  created_at  timestamptz not null default now(),
  primary key (school_id, user_id)
);
create index school_members_user_id_idx on public.school_members (user_id);

create table public.students (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools (id) on delete cascade,
  name          text not null,
  father_name   text,
  class_name    text not null,          -- misal: "5", "Prep", "Matric"
  section       text,                   -- misal: "A"
  roll_no       text,
  parent_phone  text,                   -- fee link isi number par jayega
  monthly_fee   integer not null default 0 check (monthly_fee >= 0),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  unique (id, school_id)
);
create index students_school_id_idx on public.students (school_id);

-- Har student ka har mahine ka fee bill.
create table public.fee_invoices (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools (id) on delete cascade,
  student_id    uuid not null,
  month         date not null check (extract(day from month) = 1), -- mahine ki 1 tareekh
  amount        integer not null check (amount >= 0),
  due_date      date,
  status        text not null default 'unpaid'
                check (status in ('unpaid', 'pending_verification', 'paid')),
  -- Parent ke fee link mein yeh random token hoga (student id nahi).
  public_token  uuid not null unique default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  unique (student_id, month),
  unique (id, school_id),
  -- student isi school ka hona chahiye
  foreign key (student_id, school_id)
    references public.students (id, school_id) on delete cascade
);
create index fee_invoices_school_month_idx on public.fee_invoices (school_id, month);

-- Parent ki bheji hui payment proof, ya office mein li gayi cash.
create table public.payments (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references public.schools (id) on delete cascade,
  invoice_id   uuid not null,
  amount       integer not null check (amount > 0),
  method       text not null
               check (method in ('raast', 'jazzcash', 'easypaisa', 'bank', 'cash')),
  txn_id       text,                    -- parent ka transaction ID
  proof_url    text,                    -- screenshot (Supabase Storage path)
  status       text not null default 'submitted'
               check (status in ('submitted', 'verified', 'rejected')),
  verified_by  uuid references auth.users (id),
  verified_at  timestamptz,
  created_at   timestamptz not null default now(),
  -- invoice isi school ka hona chahiye
  foreign key (invoice_id, school_id)
    references public.fee_invoices (id, school_id) on delete cascade
);
create index payments_school_id_idx on public.payments (school_id);
create index payments_invoice_id_idx on public.payments (invoice_id);

-- ---------- Helper functions ----------

-- Kya login user is school ka member hai?
-- "security definer" taake RLS policy ke andar school_members par
-- dobara RLS na lage (warna infinite loop).
create function public.is_school_member(sid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.school_members
    where school_id = sid and user_id = (select auth.uid())
  );
$$;

-- Naya school banata hai aur login user ko uska owner bana deta hai.
-- App se call: supabase.rpc('create_school', { school_name: '...' })
create function public.create_school(school_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Not logged in';
  end if;

  insert into public.schools (name) values (school_name) returning id into new_id;
  insert into public.school_members (school_id, user_id, role)
    values (new_id, (select auth.uid()), 'owner');
  return new_id;
end;
$$;

revoke execute on function public.is_school_member(uuid) from public, anon;
revoke execute on function public.create_school(text) from public, anon;
grant execute on function public.is_school_member(uuid) to authenticated;
grant execute on function public.create_school(text) to authenticated;

-- ---------- Row Level Security ----------

alter table public.schools        enable row level security;
alter table public.school_members enable row level security;
alter table public.students       enable row level security;
alter table public.fee_invoices   enable row level security;
alter table public.payments       enable row level security;

-- schools: members dekh aur edit kar sakte hain. Naya school sirf create_school() se.
create policy "members can view their school" on public.schools
  for select to authenticated using (public.is_school_member(id));
create policy "members can update their school" on public.schools
  for update to authenticated
  using (public.is_school_member(id)) with check (public.is_school_member(id));

-- school_members: apne school ke members ki list dekh sakte hain.
-- (Staff add karna baad mein ek alag function se karenge.)
create policy "members can view members" on public.school_members
  for select to authenticated using (public.is_school_member(school_id));

-- students, fee_invoices, payments: apne school ka sab kuch.
create policy "members manage students" on public.students
  for all to authenticated
  using (public.is_school_member(school_id))
  with check (public.is_school_member(school_id));

create policy "members manage invoices" on public.fee_invoices
  for all to authenticated
  using (public.is_school_member(school_id))
  with check (public.is_school_member(school_id));

create policy "members manage payments" on public.payments
  for all to authenticated
  using (public.is_school_member(school_id))
  with check (public.is_school_member(school_id));

-- Note: Parents login nahi karte. Unka fee link page (public_token wala)
-- server par chalega aur sirf ek invoice dikhayega. Woh baad mein banayenge.
-- "anon" role ko koi policy nahi di gayi, is liye bina login koi data nahi dikhta.
