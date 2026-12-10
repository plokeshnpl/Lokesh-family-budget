# Project memory

## Product intent & audience

- **Family Finance** — shared household money-management app for a husband and wife on Android phones.
- Two separate email/password accounts sharing one family workspace; both can record and view all shared transactions.
- Join flow: creator sets up family workspace and gets a 6-character invite code; partner signs up and joins with that code (secure DB helper function, since new members can't see the family pre-join).
- Core features: dashboard (income, expenses, savings, available balance), transactions (income/expense/savings/transfers), accounts (bank, credit cards, UPI, cash), categories & monthly budgets, budget-vs-actual charts, monthly reports, transaction history.
- Currency: Indian Rupees (₹). ~12 Indian categories pre-loaded (Groceries, Rent, Fuel, etc.).

## Brand personality & voice

- Personal, trustworthy household tool; plain-language UX (e.g., guidance like "credit-card bill payments should be entered as transfers" to avoid double-counting).

## Visual design & UX direction

- Mobile-first layout for Android; bottom navigation with a month selector in the app shell.
- PWA: manifest, service worker, generated PNG icons, installable via Chrome "Install app / Add to Home screen".
- Budget progress uses green/amber/red indicators; charts include budget-vs-actual bars, 6-month cash-flow, category pie, spending-by-member.
- Recent activity grouped by day, showing which member entered each item.
- Framework: Vite + React.

## Decisions, constraints & rationale

- Existing Supabase project was empty (no tables, no app source beyond shell) — schema was created from scratch with user-default approval; nothing pre-existing to preserve.
- Only new tables created; never recreate or delete existing tables. Major DB changes require explanation + user approval first.
- Every table has Row Level Security scoped to family membership — the only advisory finding is the intentional signed-in-only invite-code join function.
- App uses only the Supabase public anon key; secret keys/credentials must never be exposed. Access is database-enforced, not client-enforced.
- Credit-card bill payments modeled as transfers, not expenses, to avoid double-counting spending.
- Build passes; app not yet verified by live click-through — user asked to test with a real transaction.

## Open questions & assumptions

- Assume a two-member family only; no role hierarchy beyond workspace creator vs. invited member.
- Live runtime behavior (auth flow end-to-end, RLS in practice, PWA install) is unverified on device — pending user testing.
- Invite-code revocation/regeneration and member removal flows may not exist yet.
- No confirmation yet whether user wants multi-currency, recurring transactions, or notifications; not built.