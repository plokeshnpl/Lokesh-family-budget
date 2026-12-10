/*
# Add secure join-by-invite-code function

1. New Functions
- `join_family_by_code(p_code text, p_display_name text, p_role_label text)` returns uuid
  - SECURITY DEFINER so a signed-in user can resolve an invite code for a family they do not yet belong to (otherwise RLS blocks reading the family row).
  - Looks up the family by invite code, adds the current user as a member. If the code is wrong it raises a clear error.
  - Re-checks the code against `families` directly; membership row is still unique per (family, user).

2. Security
- EXECUTE revoked from PUBLIC and anon; granted only to `authenticated`.
- `search_path` pinned to `public` for safe SECURITY DEFINER execution.

3. Notes
- Nothing else changes; no tables are modified.
*/

CREATE OR REPLACE FUNCTION join_family_by_code(p_code text, p_display_name text, p_role_label text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family_id uuid;
BEGIN
  IF p_code IS NULL OR btrim(p_code) = '' THEN
    RAISE EXCEPTION 'Invite code is required';
  END IF;

  SELECT id INTO v_family_id FROM families WHERE invite_code = upper(btrim(p_code));

  IF v_family_id IS NULL THEN
    RAISE EXCEPTION 'Invalid invite code';
  END IF;

  INSERT INTO family_members (family_id, user_id, display_name, role_label)
  VALUES (v_family_id, auth.uid(), p_display_name, p_role_label)
  ON CONFLICT (family_id, user_id) DO NOTHING;

  RETURN v_family_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION join_family_by_code(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION join_family_by_code(text, text, text) TO authenticated;
