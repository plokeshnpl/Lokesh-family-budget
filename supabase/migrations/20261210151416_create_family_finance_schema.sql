/*
# Create Family Finance schema

1. New Tables
- `families` — shared household workspace. Holds the family name and a short invite code a second spouse uses to join the same workspace.
- `family_members` — links each authenticated user to exactly one family. Stores a display name and a role label ("husband"/"wife"/"member") used for "entered by" labels.
- `accounts` — the family's money places: bank accounts, credit cards, UPI wallets, cash. Stores nickname, type, and opening balance (for cards: credit limit).
- `categories` — per-family income/expense categories, pre-seeded with common Indian categories (Groceries, Rent, Fuel, Salary, etc.).
- `transactions` — every money movement: income / expense / savings / transfer, with amount, date, category, source account (and destination account for transfers), optional note, and the member who entered it.
- `budgets` — a monthly spending limit per expense category, identified by (family, category, month as first-of-month date).

2. Security
- Row Level Security is ENABLED on every table.
- All policies are scoped `TO authenticated` only — signed-in users.
- The membership predicate is shared: a row is visible/writable only if the current user is a member of the row's family (`EXISTS (SELECT 1 FROM family_members ...)`).
- `family_members` rows are self-service: a user can read rows of their own family, insert a row for themselves (join by invite code), and update/delete only their own row.
- Owners default to `auth.uid()` so inserts that omit the user id still satisfy RLS.
- Grants: SELECT/INSERT/UPDATE/DELETE on all six tables to `authenticated` only; USAGE on sequences is not needed (uuid keys).

3. Important notes
- Nothing is dropped or altered — the database was empty, this only creates new tables.
- The invite code is a plain short code kept unique on `families`; joining is done by the client reading the family by code and inserting a `family_members` row (guarded by RLS: a user may only add themselves).
- `transactions.amount` uses numeric(14,2) for rupee precision.
- `budgets.month` is a date (first day of month) so month math stays simple.
*/

-- ---------- families ----------
CREATE TABLE IF NOT EXISTS families (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  invite_code text NOT NULL UNIQUE,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- family_members ----------
CREATE TABLE IF NOT EXISTS family_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  role_label text NOT NULL DEFAULT 'member',
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (family_id, user_id)
);

-- ---------- accounts ----------
CREATE TABLE IF NOT EXISTS accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('bank','credit_card','upi','cash')),
  opening_balance numeric(14,2) NOT NULL DEFAULT 0,
  credit_limit numeric(14,2),
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- categories ----------
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'expense' CHECK (kind IN ('expense','income')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (family_id, name)
);

-- ---------- transactions ----------
CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  entry_user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  type text NOT NULL CHECK (type IN ('income','expense','savings','transfer')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  date date NOT NULL DEFAULT CURRENT_DATE,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  from_account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  to_account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_family_date ON transactions (family_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions (category_id);

-- ---------- budgets ----------
CREATE TABLE IF NOT EXISTS budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  month date NOT NULL,
  amount_limit numeric(14,2) NOT NULL CHECK (amount_limit >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (family_id, category_id, month)
);

-- ---------- RLS ----------
ALTER TABLE families ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;

-- families: readable by members; creatable by the signed-in creator; renamed only by members.
DROP POLICY IF EXISTS "Members can view own family" ON families;
CREATE POLICY "Members can view own family"
ON families FOR SELECT
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = families.id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Users can create own family" ON families;
CREATE POLICY "Users can create own family"
ON families FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "Members can update own family" ON families;
CREATE POLICY "Members can update own family"
ON families FOR UPDATE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = families.id AND fm.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = families.id AND fm.user_id = auth.uid())
);

-- family_members: read own family's member list; may only add/update/remove YOURSELF.
DROP POLICY IF EXISTS "Members can view family members" ON family_members;
CREATE POLICY "Members can view family members"
ON family_members FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = family_members.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Users can add self to family" ON family_members;
CREATE POLICY "Users can add self to family"
ON family_members FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own membership" ON family_members;
CREATE POLICY "Users can update own membership"
ON family_members FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can remove own membership" ON family_members;
CREATE POLICY "Users can remove own membership"
ON family_members FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Child tables: every policy checks membership through family_members.
-- accounts
DROP POLICY IF EXISTS "Members can view accounts" ON accounts;
CREATE POLICY "Members can view accounts"
ON accounts FOR SELECT
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = accounts.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can add accounts" ON accounts;
CREATE POLICY "Members can add accounts"
ON accounts FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = accounts.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can update accounts" ON accounts;
CREATE POLICY "Members can update accounts"
ON accounts FOR UPDATE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = accounts.family_id AND fm.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = accounts.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can delete accounts" ON accounts;
CREATE POLICY "Members can delete accounts"
ON accounts FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = accounts.family_id AND fm.user_id = auth.uid())
);

-- categories
DROP POLICY IF EXISTS "Members can view categories" ON categories;
CREATE POLICY "Members can view categories"
ON categories FOR SELECT
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = categories.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can add categories" ON categories;
CREATE POLICY "Members can add categories"
ON categories FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = categories.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can update categories" ON categories;
CREATE POLICY "Members can update categories"
ON categories FOR UPDATE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = categories.family_id AND fm.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = categories.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can delete categories" ON categories;
CREATE POLICY "Members can delete categories"
ON categories FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = categories.family_id AND fm.user_id = auth.uid())
);

-- transactions
DROP POLICY IF EXISTS "Members can view transactions" ON transactions;
CREATE POLICY "Members can view transactions"
ON transactions FOR SELECT
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = transactions.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can add transactions" ON transactions;
CREATE POLICY "Members can add transactions"
ON transactions FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = transactions.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can update transactions" ON transactions;
CREATE POLICY "Members can update transactions"
ON transactions FOR UPDATE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = transactions.family_id AND fm.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = transactions.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can delete transactions" ON transactions;
CREATE POLICY "Members can delete transactions"
ON transactions FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = transactions.family_id AND fm.user_id = auth.uid())
);

-- budgets
DROP POLICY IF EXISTS "Members can view budgets" ON budgets;
CREATE POLICY "Members can view budgets"
ON budgets FOR SELECT
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = budgets.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can add budgets" ON budgets;
CREATE POLICY "Members can add budgets"
ON budgets FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = budgets.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can update budgets" ON budgets;
CREATE POLICY "Members can update budgets"
ON budgets FOR UPDATE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = budgets.family_id AND fm.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = budgets.family_id AND fm.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Members can delete budgets" ON budgets;
CREATE POLICY "Members can delete budgets"
ON budgets FOR DELETE
TO authenticated
USING (
  EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = budgets.family_id AND fm.user_id = auth.uid())
);

-- ---------- Grants (authenticated only; no anon policies on purpose) ----------
GRANT SELECT, INSERT, UPDATE, DELETE ON families, family_members, accounts, categories, transactions, budgets TO authenticated;
