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

**To be decided.** The stack will be chosen during MVP planning and documented here.

---

## Getting started

Setup instructions will be added once the first version of the code is in this repository.

---

## Roadmap

- [ ] Finalise MVP scope after talking to school owners
- [ ] Choose the tech stack
- [ ] Student records and fee setup
- [ ] Fee links via SMS / WhatsApp
- [ ] Payment proof upload and one-click verification
- [ ] Digital receipts with school branding
- [ ] Dashboard (collected, pending, defaulters)
- [ ] OCR import from fee cards
- [ ] Urdu / English questions for the owner
- [ ] Pilot with the first schools

---

## Team

Built by a small two-person team in Pakistan.

## License

Not decided yet. All rights reserved until a license is added.
