# Family Finance — first working version

A mobile-first, installable Android PWA for shared family expense tracking.

## What works in v1
- Email/password authentication using Supabase.
- Create a family workspace or join with an invite code.
- Shared family transactions: income, expense, savings and transfers.
- Month selector and dashboard KPIs.
- Category budgets with 80% warning and over-budget alerts.
- Expense category chart and cash-flow summary.
- Bank/cash account nicknames and credit-card register.
- CSV statement import (basic CSV parser; review imported data).
- Separate "entered by" Husband/Wife labels.

## Important current limitations
- This is a source-code starter, not a deployed app. It needs a Supabase project and hosting.
- CSV import is basic. Bank formats vary; test with a redacted sample statement and reconcile before relying on it.
- No direct bank/UPI integration or automatic SMS reading is included.
- Account balances and card outstanding are not yet reconciled from transactions; account/card pages currently store account/card profiles and limits.
- No push notifications, recurring transactions, receipts, or statement due reminders yet.
- Invite codes are shareable bearer codes. Share only with trusted family members; production hardening should add owner approval, expiry, rotation and member roles.
- The first version is a functional MVP foundation, not a certified accounting or banking application.

## 1. Create Supabase backend
1. Create a project at https://supabase.com.
2. Open SQL Editor and run all of `supabase/schema.sql`.
3. In Project Settings → API, copy the Project URL and anon/public key.
4. Copy `.env.example` to `.env` and fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Never put a Supabase service-role key in this frontend app.

## 2. Run locally
Install Node.js 20+.
```bash
npm install
npm run dev
```
Open the local URL printed by Vite. Create your account, create the family workspace, then create your wife's account and join using the invite code shown in Family settings.

For local testing, if Supabase email confirmation is enabled, confirm each email before signing in. You can configure email confirmation in Supabase Auth settings.

## 3. Build and deploy
```bash
npm run build
```
Deploy the `dist/` folder to a static host such as Vercel, Netlify or Cloudflare Pages. Add the same two Vite environment variables in the host's environment settings. Add the deployed URL to Supabase Auth → URL Configuration (Site URL and Redirect URLs).

## 4. Install on Android
1. Open the deployed HTTPS URL in Chrome on Android.
2. Use Chrome menu → Install app / Add to Home screen.
3. Repeat on the other phone and sign in with the other family account.

## Data entry rules
- Card purchase: `Expense`.
- Credit-card bill payment: `Transfer`, not expense (avoid double-counting).
- Own bank-to-bank movement: `Transfer`.
- Money invested or set aside: `Savings`.
- Enter positive amounts only; transaction type determines how it is treated.
- Never enter full card number, CVV, PIN, OTP, bank password or net-banking credentials.

## Recommended next build
1. Harden invite and membership management.
2. Add bank account ledger and reconciliation, card bill payments, statement dates and due-date alerts.
3. Improve CSV import mapping and duplicate detection per bank.
4. Add monthly variable-income planning, savings goals, recurring expenses and downloadable reports.
5. Add automated tests and production security review before storing real financial history.
