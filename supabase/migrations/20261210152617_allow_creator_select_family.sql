/*
# Allow family creators to see the family they just created

1. Problem
- Creating a family failed with "new row violates row-level security policy" because the
  insert also reads the new row back (RETURNING), and the SELECT policy only allowed members.
  At creation time the creator's membership row does not exist yet, so the read-back failed
  and the whole insert was rejected.

2. Security changes
- `families` SELECT policy now also allows a user to see a family whose `created_by` is
  themselves (`created_by = auth.uid()`), in addition to members. Scope is unchanged
  otherwise: signed-in users only, and still no visibility into other families.

3. Notes
- No tables are altered; only the one policy is replaced.
*/

DROP POLICY IF EXISTS "Members can view own family" ON families;
CREATE POLICY "Members can view own family"
ON families FOR SELECT
TO authenticated
USING (public.is_family_member(id) OR created_by = auth.uid());
