/*
# Fix infinite recursion in family membership checks

1. Problem
- The policies on `family_members` queried `family_members` themselves (to check whether the
  current user shares a family with the row). Postgres detects that self-reference as infinite
  recursion and rejects queries with error 42P17.

2. New Functions
- `is_family_member(p_family_id uuid)` returns boolean
  - SECURITY DEFINER with a pinned search_path, marked STABLE.
  - Answers "is the signed-in user a member of this family?" using one direct lookup that
    bypasses row level security, so it can safely be used inside policies without recursion.

3. Security changes
- Every membership-check policy on families, family_members, accounts, categories,
  transactions and budgets now calls `is_family_member(...)` instead of a self-referencing
  EXISTS subquery. Scope and strictness are unchanged: only signed-in users, only rows
  belonging to a family the user is a member of.
- `is_family_member` is not executable by PUBLIC or anon; granted to `authenticated` only.

4. Notes
- No tables are created, altered or dropped. Policies are replaced with equivalent logic.
*/

CREATE OR REPLACE FUNCTION public.is_family_member(p_family_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM family_members
    WHERE family_id = p_family_id AND user_id = auth.uid()
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_family_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_family_member(uuid) TO authenticated;

-- ---------- families ----------
DROP POLICY IF EXISTS "Members can view own family" ON families;
CREATE POLICY "Members can view own family"
ON families FOR SELECT
TO authenticated
USING (public.is_family_member(id));

DROP POLICY IF EXISTS "Members can update own family" ON families;
CREATE POLICY "Members can update own family"
ON families FOR UPDATE
TO authenticated
USING (public.is_family_member(id))
WITH CHECK (public.is_family_member(id));

-- ---------- family_members ----------
DROP POLICY IF EXISTS "Members can view family members" ON family_members;
CREATE POLICY "Members can view family members"
ON family_members FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR public.is_family_member(family_id)
);

-- ---------- accounts ----------
DROP POLICY IF EXISTS "Members can view accounts" ON accounts;
CREATE POLICY "Members can view accounts"
ON accounts FOR SELECT
TO authenticated
USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can add accounts" ON accounts;
CREATE POLICY "Members can add accounts"
ON accounts FOR INSERT
TO authenticated
WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can update accounts" ON accounts;
CREATE POLICY "Members can update accounts"
ON accounts FOR UPDATE
TO authenticated
USING (public.is_family_member(family_id))
WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can delete accounts" ON accounts;
CREATE POLICY "Members can delete accounts"
ON accounts FOR DELETE
TO authenticated
USING (public.is_family_member(family_id));

-- ---------- categories ----------
DROP POLICY IF EXISTS "Members can view categories" ON categories;
CREATE POLICY "Members can view categories"
ON categories FOR SELECT
TO authenticated
USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can add categories" ON categories;
CREATE POLICY "Members can add categories"
ON categories FOR INSERT
TO authenticated
WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can update categories" ON categories;
CREATE POLICY "Members can update categories"
ON categories FOR UPDATE
TO authenticated
USING (public.is_family_member(family_id))
WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can delete categories" ON categories;
CREATE POLICY "Members can delete categories"
ON categories FOR DELETE
TO authenticated
USING (public.is_family_member(family_id));

-- ---------- transactions ----------
DROP POLICY IF EXISTS "Members can view transactions" ON transactions;
CREATE POLICY "Members can view transactions"
ON transactions FOR SELECT
TO authenticated
USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can add transactions" ON transactions;
CREATE POLICY "Members can add transactions"
ON transactions FOR INSERT
TO authenticated
WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can update transactions" ON transactions;
CREATE POLICY "Members can update transactions"
ON transactions FOR UPDATE
TO authenticated
USING (public.is_family_member(family_id))
WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can delete transactions" ON transactions;
CREATE POLICY "Members can delete transactions"
ON transactions FOR DELETE
TO authenticated
USING (public.is_family_member(family_id));

-- ---------- budgets ----------
DROP POLICY IF EXISTS "Members can view budgets" ON budgets;
CREATE POLICY "Members can view budgets"
ON budgets FOR SELECT
TO authenticated
USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can add budgets" ON budgets;
CREATE POLICY "Members can add budgets"
ON budgets FOR INSERT
TO authenticated
WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can update budgets" ON budgets;
CREATE POLICY "Members can update budgets"
ON budgets FOR UPDATE
TO authenticated
USING (public.is_family_member(family_id))
WITH CHECK (public.is_family_member(family_id));

DROP POLICY IF EXISTS "Members can delete budgets" ON budgets;
CREATE POLICY "Members can delete budgets"
ON budgets FOR DELETE
TO authenticated
USING (public.is_family_member(family_id));
