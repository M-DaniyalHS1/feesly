# Feesly

**Simple fee collection for small private schools.**

Feesly helps small and medium private schools in Pakistan collect monthly fees on time, with less paperwork and fewer phone calls. It does one job, fee collection, and aims to do it very simply.

> **Status:** Early development (MVP). Not ready for production use yet.

---

## The problem

Most private schools with 200 to 1,000 students still track fees on paper registers, fee cards and Excel sheets. Every month the office staff:

- write and hand out fee slips by hand,
- chase parents one by one for late payments,
- match bank or mobile wallet payments to students manually,
- and cannot quickly answer a simple question like *"How much fee is still pending this month?"*

Full school management systems exist, but they are expensive, complicated, and need training that small schools do not have time for.

## The solution

Feesly is **fee-only**. No attendance, no exams, no timetables. Just:

1. Add your students and their monthly fee.
2. Send each parent a fee link by SMS or WhatsApp.
3. The parent pays from their phone.
4. The school verifies the payment in one click.
5. A digital receipt with the school's name and logo goes to the parent automatically.

The owner sees, at any time, how much has been collected, how much is pending, and who the defaulters are.

---

## Features

### MVP (in progress)

- **Student records:** student list with class, section and monthly fee.
- **Import from old fee cards:** take a photo of an existing fee card or register page and extract student details with OCR, so schools do not have to type everything again.
- **Fee links:** send each parent a personal payment link through SMS or a WhatsApp message.
- **Mobile payment by parents:** parents pay directly into the school's own Raast, JazzCash or Easypaisa account.
- **Payment proof upload:** the parent enters the transaction ID or uploads a screenshot.
- **One-click verification:** school staff check the proof and approve it with a single click.
- **Digital receipts:** an automatic receipt with the school's name and logo is sent to the parent.
- **Cash payments:** staff can record cash payments made at the school office.
- **Dashboard:** collected vs. pending amounts, and a defaulters list for the current month.
- **Ask in plain language:** the school owner can ask questions in Urdu or English, for example *"Class 5 ke kitne bachon ki fee pending hai?"* or *"How much did we collect this week?"*

### Planned (after MVP)

- Integrated online payments through a payment gateway (for example Safepay, PayFast, 1Bill or Kuickpay), so payments are confirmed automatically without manual verification.
- Support for other fee-based businesses such as tuition centres and gyms.

---

## How payments work in the MVP

To keep things simple and avoid holding anyone's money, Feesly **does not process payments itself** in the first version.

```
Parent receives fee link
        |
        v
Parent pays to the school's own Raast / JazzCash / Easypaisa account
        |
        v
Parent submits transaction ID or screenshot in Feesly
        |
        v
School staff verifies in one click
        |
        v
Receipt is sent to the parent automatically
```

The money goes straight from the parent to the school. Feesly only keeps the record and the proof.

---

## Who is it for?

- Small and medium private schools (around 200 to 1,000 students)
- School owners who want a clear picture of fee collection
- Office staff who spend days every month on fee slips and follow-ups

Later: tuition centres, academies and gyms that also collect monthly fees.

---

## Tech stack

| Kaam | Tool |
| --- | --- |
| Website / app | [Next.js](https://nextjs.org) 16 (App Router) + TypeScript |
| Design | [Tailwind CSS](https://tailwindcss.com) 4 + [shadcn/ui](https://ui.shadcn.com) style components |
| Database, login, file storage | [Supabase](https://supabase.com) (Postgres + Auth + Storage) |
| Security | Row Level Security (RLS): har school sirf apna data dekh sakta hai (`school_id` se) |
| Hosting (baad mein) | [Vercel](https://vercel.com) |

---

## Getting started (local computer par chalana)

### 1. Zaroori cheezein install karein

- **Node.js 20 ya naya** (LTS version): https://nodejs.org se download karein. Check karne ke liye terminal mein `node -v` likhein.
- **Git**: https://git-scm.com
- Ek code editor, misal ke taur par **VS Code**.

### 2. Code download karein

```bash
git clone https://github.com/M-DaniyalHS1/feesly.git
cd feesly
npm install
```

`npm install` saari libraries download karta hai (`node_modules` folder). Yeh sirf pehli dafa, ya `package.json` badalne par, chalana hota hai.

### 3. Supabase project banayein (free)

1. https://supabase.com par sign up karein aur **New project** banayein. Region **South Asia (Mumbai)** chunein taake Pakistan se tez chale.
2. Database password kahin safe likh lein.
3. Project ban jaye to left menu mein **SQL Editor** kholein, `supabase/migrations/20261216000000_init.sql` file ka poora code paste karein aur **Run** dabayein. Is se saari tables aur security rules ban jayengi.
   Phir isi tarah `supabase/migrations/20261217000000_school_profile.sql` chalayein (payment accounts, "sirf owner edit kare" rule aur logo storage), phir `supabase/migrations/20261218000000_classes.sql` (classes table aur students ke rules), phir `supabase/migrations/20261219000000_fees.sql` (class fees, student discount aur monthly challans). Is ke baad folder ki baqi files bhi isi tarah chalayein. Migrations hamesha file naam ki tarteeb mein chalayein.
4. Local testing ke liye: **Authentication > Sign In / Providers > Email** mein **Confirm email** band kar dein, taake har test account ke liye email confirm na karni pare. (Live karne se pehle wapas on karna hai.)

### 4. Keys `.env.local` mein dalein

```bash
cp .env.example .env.local
```

Phir `.env.local` kholein aur Supabase dashboard (**Project Settings > API Keys**) se yeh do values copy karein:

- `NEXT_PUBLIC_SUPABASE_URL`: project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: publishable key (`sb_publishable_...`)

> `.env.local` kabhi GitHub par push na karein. `.gitignore` isay pehle se rok deta hai. **Secret key / service_role key** kabhi bhi `NEXT_PUBLIC_` wali variable mein na dalein.

### 5. App chalayein

```bash
npm run dev
```

Browser mein http://localhost:3000 kholein. **Log in > Create account** se account banayein, phir dashboard par apne school ka naam dalein.

### Kaam ki commands

| Command | Kya karti hai |
| --- | --- |
| `npm run dev` | Development server chalata hai (code save karte hi page update) |
| `npm run build` | Production build banata hai. PR se pehle chala kar check karein ke koi error nahi |
| `npm run lint` | Code mein aam ghaltiyan dhoondta hai |

---

## Project structure

```
src/
  app/
    page.tsx            Home page
    login/              Login aur sign up (server actions)
    dashboard/          School dashboard (sirf login users)
      classes/          Classes add / rename (misal: Class 5-A)
      students/         Students list, search, add, edit, inactive
    globals.css         Colors aur Tailwind setup
  components/ui/        Button, Input, Card, Label (shadcn/ui style)
  lib/supabase/
    client.ts           Browser mein Supabase
    server.ts           Server par Supabase
    proxy.ts            Har request par login check
  proxy.ts              Proxy (pehle "middleware"): /dashboard ko login ke baghair band rakhta hai
supabase/migrations/    Database tables aur RLS rules (SQL)
```

### Database tables

- `schools`: school ka naam, phone, logo
- `school_members`: kaun sa user kis school ka owner/staff hai
- `classes`: school ki classes (misal: "Class 5-A"). Ek school mein naam dobara nahi ho sakta
- `students`: naam, father name, roll no, class, parent ka phone (fee link isi par jayega), monthly fee, active / inactive
- `fee_invoices`: har student ka har mahine ka bill (status: unpaid / pending_verification / paid)
- `payments`: parent ki proof (transaction ID / screenshot) ya cash entry, aur verify status

Naya shadcn component add karna ho to: `npx shadcn@latest add dialog` (ya koi aur component).

---

## Roadmap

- [ ] Finalise MVP scope after talking to school owners
- [x] Choose the tech stack
- [x] Project setup: Next.js, Supabase login, database schema
- [x] Student records and fee setup
- [x] Fee links via SMS / WhatsApp
- [x] Payment proof upload and one-click verification
- [x] Digital receipts with school branding
- [x] Dashboard (collected, pending, defaulters)
- [ ] OCR import from fee cards
- [ ] Urdu / English questions for the owner
- [ ] Pilot with the first schools

---

## Team

Built by a small two-person team in Pakistan.

## License

Not decided yet. All rights reserved until a license is added.
