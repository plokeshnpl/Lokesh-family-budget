import { useState } from 'react'
import { Wallet } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useApp } from '../context/AppContext'

export default function AuthScreen() {
  const { refreshMembership } = useApp()
  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [roleLabel, setRoleLabel] = useState('husband')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    try {
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (err) throw err
      } else {
        if (password.length < 6) throw new Error('Password must be at least 6 characters.')
        const { data, error: err } = await supabase.auth.signUp({ email: email.trim(), password })
        if (err) throw err
        const uid = data?.user?.id
        if (uid) {
          await supabase.from('family_members').upsert(
            { user_id: uid, display_name: displayName.trim() || email.split('@')[0], role_label: roleLabel },
            { onConflict: 'user_id' }
          )
        }
        setNotice('Account created. You can now set up or join your family workspace.')
      }
      await refreshMembership()
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-logo">
        <Wallet size={30} />
      </div>
      <h1>Family Finance</h1>
      <p className="tagline">One shared money workspace for both of you</p>

      <div className="seg-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <button className={`seg ${mode === 'signin' ? 'active' : ''}`} onClick={() => { setMode('signin'); setError(''); setNotice('') }}>
          Sign in
        </button>
        <button className={`seg ${mode === 'signup' ? 'active' : ''}`} onClick={() => { setMode('signup'); setError(''); setNotice('') }}>
          New account
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <form onSubmit={handleSubmit}>
        {mode === 'signup' && (
          <>
            <div className="form-field">
              <label htmlFor="displayName">Your name</label>
              <input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Arjun" required />
            </div>
            <div className="form-field">
              <label htmlFor="roleLabel">You are</label>
              <div className="seg-row" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 0 }}>
                {['husband', 'wife'].map((r) => (
                  <button type="button" key={r} className={`seg ${roleLabel === r ? 'active' : ''}`} onClick={() => setRoleLabel(r)}>
                    {r === 'husband' ? 'Husband' : 'Wife'}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        <div className="form-field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
        </div>
        <div className="form-field">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} required />
        </div>
        <button className="btn btn-primary btn-block" disabled={busy} type="submit">
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
      </form>
    </div>
  )
}
