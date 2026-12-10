import { useState } from 'react'
import { Users, Copy, Check } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useApp } from '../context/AppContext'
import { generateInviteCode } from '../lib/utils'

const DEFAULT_CATEGORIES = [
  ['Groceries', 'expense'], ['Rent / Maintenance', 'expense'], ['Utilities', 'expense'],
  ['Dining out', 'expense'], ['Transport & Fuel', 'expense'], ['Health', 'expense'],
  ['Education', 'expense'], ['Shopping', 'expense'], ['Entertainment', 'expense'],
  ['EMI / Loan', 'expense'], ['Investment', 'savings'], ['Salary', 'income'], ['Other income', 'income'],
]

export default function FamilySetupScreen() {
  const { user, refreshMembership } = useApp()
  const [mode, setMode] = useState(null)
  const [familyName, setFamilyName] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function createFamily(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const code = generateInviteCode()
      const { data: fam, error: err1 } = await supabase
        .from('families')
        .insert({ name: familyName.trim(), invite_code: code, created_by: user.id })
        .select()
        .single()
      if (err1) throw err1

      const { error: err2 } = await supabase
        .from('family_members')
        .insert({ family_id: fam.id, user_id: user.id, display_name: user.email.split('@')[0], role_label: 'owner' })
      if (err2) throw err2

      await supabase.from('categories').insert(
        DEFAULT_CATEGORIES.map(([name, kind]) => ({ family_id: fam.id, name, kind }))
      )
      await refreshMembership()
    } catch (err) {
      setError(err.message || 'Could not create the family workspace.')
    } finally {
      setBusy(false)
    }
  }

  async function joinFamily(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const displayName = user.email.split('@')[0]
      const { error: err } = await supabase.rpc('join_family_by_code', {
        p_code: inviteCode.trim().toUpperCase(),
        p_display_name: displayName,
        p_role_label: 'member',
      })
      if (err) throw err
      await refreshMembership()
    } catch (err) {
      setError(err.message?.replace('Invalid invite code', 'That invite code was not found. Please check it and try again.') || 'Could not join with that code.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="center-page">
      <div className="card">
        {!mode ? (
          <>
            <div className="auth-logo"><Users size={34} /></div>
            <h2 style={{ textAlign: 'center', marginBottom: 6 }}>Set up your family</h2>
            <p className="muted" style={{ textAlign: 'center', marginBottom: 20 }}>
              Create a new family workspace, or join the one your partner created with their invite code.
            </p>
            <button className="btn btn-primary btn-block" style={{ marginBottom: 10 }} onClick={() => setMode('create')}>
              Create a family workspace
            </button>
            <button className="btn btn-ghost btn-block" onClick={() => setMode('join')}>
              I have an invite code
            </button>
          </>
        ) : mode === 'create' ? (
          <form onSubmit={createFamily}>
            <h2 style={{ marginBottom: 4 }}>Create family</h2>
            <p className="muted" style={{ marginBottom: 16 }}>Common Indian categories come pre-loaded. Your partner can join later with your invite code.</p>
            {error && <div className="alert error">{error}</div>}
            <div className="form-field">
              <label htmlFor="famName">Family name</label>
              <input id="famName" value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="e.g. The Sharma Family" required />
            </div>
            <button className="btn btn-primary btn-block" disabled={busy} type="submit">
              {busy ? 'Setting up…' : 'Create workspace'}
            </button>
          </form>
        ) : (
          <form onSubmit={joinFamily}>
            <h2 style={{ marginBottom: 4 }}>Join family</h2>
            <p className="muted" style={{ marginBottom: 16 }}>Ask your partner for the 6-character invite code shown in Family settings.</p>
            {error && <div className="alert error">{error}</div>}
            <div className="form-field">
              <label htmlFor="invCode">Invite code</label>
              <input id="invCode" value={inviteCode} onChange={(e) => setInviteCode(e.target.value.toUpperCase())} placeholder="e.g. K7M2PQ" style={{ textTransform: 'uppercase', letterSpacing: '0.2em', textAlign: 'center', fontWeight: 700 }} required />
            </div>
            <button className="btn btn-primary btn-block" disabled={busy} type="submit">
              {busy ? 'Joining…' : 'Join family'}
            </button>
          </form>
        )}
        {mode && (
          <button className="btn btn-ghost btn-block" style={{ marginTop: 10 }} onClick={() => { setMode(null); setError('') }}>
            Back
          </button>
        )}
      </div>
    </div>
  )
}
