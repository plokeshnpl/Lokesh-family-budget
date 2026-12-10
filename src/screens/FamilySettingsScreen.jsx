import { useState } from 'react'
import { Check, Copy, LogOut, Users } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useApp } from '../context/AppContext'

export default function FamilySettingsScreen() {
  const { family, membership, user, signOut } = useApp()
  const [copied, setCopied] = useState(false)

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(family.invite_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="screen">
      <div className="card">
        <h3>Family workspace</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div className="tx-icon neutral" style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}><Users size={20} /></div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{family?.name}</div>
            <div className="muted" style={{ fontSize: 12.5 }}>Shared by both of you</div>
          </div>
        </div>

        <label htmlFor="invCodeBox">Invite code — share with your partner so they can join</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input id="invCodeBox" readOnly value={family?.invite_code || ''} style={{ letterSpacing: '0.2em', fontWeight: 700, textAlign: 'center', background: 'var(--surface-2)' }} />
          <button className="btn btn-dark" style={{ flex: 'none', padding: '0 16px' }} onClick={copyCode}>
            {copied ? <Check size={17} /> : <Copy size={17} />}
          </button>
        </div>
        <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
          Anyone with this code can join your family and see all its data. Share it only with your spouse.
        </div>
      </div>

      <div className="card">
        <h3>Your account</h3>
        <div className="tx-item">
          <div className="tx-icon neutral" style={{ borderRadius: '50%', background: 'var(--brand-soft)', color: 'var(--brand)' }}>
            {membership?.display_name?.slice(0, 1).toUpperCase() || user?.email?.slice(0, 1).toUpperCase()}
          </div>
          <div className="tx-main">
            <div className="tx-title">{membership?.display_name || user?.email}</div>
            <div className="tx-sub">{user?.email}</div>
          </div>
        </div>
        <button className="btn btn-ghost btn-block" style={{ marginTop: 14, color: 'var(--danger)' }} onClick={signOut}>
          <LogOut size={17} /> Sign out
        </button>
      </div>

      <div className="card">
        <h3>Data safety</h3>
        <p className="muted" style={{ fontSize: 13 }}>
          Your data is protected with row-level security — only members of your family can ever read or change it.
          Never store card numbers, CVVs, PINs or banking passwords in notes.
        </p>
      </div>
    </div>
  )
}
