-- =====================================================================
-- Feesly: classes + students
--
-- 1. Nayi table "classes" (misal: "Class 5-A", "Prep", "Matric").
-- 2. students table ab class_name / section ki jagah class_id use karti hai.
--    Pehle se koi students hon to unki classes khud ban jati hain.
-- 3. Students ke liye checks: naam, roll no, parent phone ka format.
-- 4. RLS: har school sirf apni classes dekh / badal sakta hai.
--
-- Pichli migrations (init, school_profile) ke BAAD chalayein.
-- =====================================================================

-- ---------- 1. Classes ----------

create table public.classes (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools (id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 50),
  created_at  timestamptz not null default now(),
  unique (id, school_id)
);

-- Ek school mein ek naam ki do classes nahi ("class 5-a" aur "Class 5-A" bhi same).
create unique index classes_school_name_key
  on public.classes (school_id, lower(trim(name)));

alter table public.classes enable row level security;

-- Owner aur staff dono classes add / edit kar sakte hain (sirf apne school ki).
create policy "members manage classes" on public.classes
  for all to authenticated
  using (public.is_school_member(school_id))
  with check (public.is_school_member(school_id));

-- ---------- 2. students.class_id ----------

alter table public.students add column class_id uuid;

-- Agar purane students hain to unke class_name + section se classes bana do.
insert into public.classes (school_id, name)
select distinct s.school_id,
       trim(s.class_name) || coalesce('-' || nullif(trim(s.section), ''), '')
from public.students s
on conflict do nothing;

update public.students s
set class_id = c.id
from public.classes c
where c.school_id = s.school_id
  and lower(trim(c.name)) = lower(
        trim(s.class_name) || coalesce('-' || nullif(trim(s.section), ''), ''));

alter table public.students
  alter column class_id set not null,
  -- class bhi isi school ki honi chahiye. Jis class mein students hon
  -- woh delete nahi ho sakti (restrict).
  add constraint students_class_fk
    foreign key (class_id, school_id)
    references public.classes (id, school_id) on delete restrict,
  drop column class_name,
  drop column section;

create index students_class_id_idx on public.students (class_id);

-- ---------- 3. Students ke checks ----------
-- Phone app mein saaf karke save hota hai: "0300-1234567" -> "03001234567".

alter table public.students
  add constraint students_name_length
    check (length(trim(name)) between 1 and 100),
  add constraint students_father_name_length
    check (father_name is null or length(father_name) <= 100),
  add constraint students_roll_no_length
    check (roll_no is null or length(roll_no) <= 20),
  add constraint students_parent_phone_format
    check (parent_phone is null or parent_phone ~ '^03[0-9]{9}$');

-- Ek class mein ek roll no do students ka nahi ho sakta.
create unique index students_class_roll_no_key
  on public.students (class_id, lower(roll_no))
  where roll_no is not null;
