import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useApp } from '../context/AppContext'
import { formatINR, computeBalances, cx } from '../lib/utils'
import { AccountIcon, Modal, EmptyState } from '../components/ui'

const TYPE_LABELS = { bank: 'Bank', credit_card: 'Credit card', upi: 'UPI / Wallet', cash: 'Cash' }

export default function AccountsScreen({ data, onChanged }) {
  const { familyId } = useApp()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState(null)
  const [name, setName] = useState('')
  const [type, setType] = useState('bank')
  const [opening, setOpening] = useState('')
  const [creditLimit, setCreditLimit] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const balances = useMemo(() => computeBalances(data.accounts, data.allTransactions), [data])

  const grouped = useMemo(() => {
    const g = { bank: [], credit_card: [], upi: [], cash: [] }
    for (const a of data.accounts) (g[a.type] || g.bank).push(a)
    return g
  }, [data.accounts])

  function openAdd() {
    setEditing(null)
    setName('')
    setType('bank')
    setOpening('')
    setCreditLimit('')
    setError('')
    setAdding(true)
  }

  function openEdit(a) {
    setEditing(a)
    setName(a.name)
    setType(a.type)
    setOpening(String(a.opening_balance ?? ''))
    setCreditLimit(a.credit_limit != null ? String(a.credit_limit) : '')
    setError('')
    setAdding(true)
  }

  async function save(e) {
    e.preventDefault()
    setError('')
    if (!name.trim()) return setError('Please give the account a name.')
    setBusy(true)
    const row = {
      family_id: familyId,
      name: name.trim(),
      type,
      opening_balance: Number(opening) || 0,
      credit_limit: type === 'credit_card' ? (Number(creditLimit) || null) : null,
    }
    const { error: err } = editing
      ? await supabase.from('accounts').update(row).eq('id', editing.id)
      : await supabase.from('accounts').insert(row)
    setBusy(false)
    if (err) return setError(err.message)
    setAdding(false)
    onChanged()
  }

  async function removeAccount() {
    if (!editing) return
    setBusy(true)
    const { error: err } = await supabase.from('accounts').delete().eq('id', editing.id)
    setBusy(false)
    if (err) return setError(err.message)
    setAdding(false)
    onChanged()
  }

  return (
    <div className="screen">
      {['bank', 'credit_card', 'upi', 'cash'].map((t) =>
        grouped[t].length === 0 && t !== 'bank' ? null : (
          <div key={t}>
            <div className="list-header">
              <h3>{TYPE_LABELS[t]}{t === 'bank' && grouped[t].length === 0 ? '' : ` (${grouped[t].length})`}</h3>
            </div>
            <div className="card" style={{ padding: grouped[t].length ? '6px 16px' : 16 }}>
              {grouped[t].length === 0 ? (
                <EmptyState text={`No ${TYPE_LABELS[t].toLowerCase()} added yet.`} />
              ) : (
                grouped[t].map((a) => {
                  const bal = balances[a.id] ?? 0
                  const isCard = a.type === 'credit_card'
                  return (
                    <div className="account-row" key={a.id} style={{ cursor: 'pointer' }} onClick={() => openEdit(a)}>
                      <div className="tx-icon neutral"><AccountIcon type={a.type} /></div>
                      <div className="tx-main">
                        <div className="tx-title">{a.name}</div>
                        <div className="tx-sub">{isCard ? (bal < 0 ? `${formatINR(-bal)} due` : 'No dues') : `Balance ${formatINR(bal)}`}</div>
                      </div>
                      <div className={cx('tx-amount', isCard ? (bal < 0 ? 'danger' : 'success') : bal < 0 ? 'danger' : 'neutral')}>
                        {formatINR(bal)}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        )
      )}

      <button className="fab" onClick={openAdd} aria-label="Add account">
        <Plus size={26} />
      </button>

      {adding && (
        <Modal title={editing ? 'Edit account' : 'Add account'} onClose={() => setAdding(false)}>
          {error && <div className="alert error">{error}</div>}
          <form onSubmit={save}>
            <div className="form-field">
              <label htmlFor="accType">Type</label>
              <div className="seg-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
                {Object.entries(TYPE_LABELS).map(([v, label]) => (
                  <button type="button" key={v} className={cx('seg', type === v && 'active')} onClick={() => setType(v)}>{label}</button>
                ))}
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="accName">Nickname</label>
              <input id="accName" value={name} onChange={(e) => setName(e.target.value)} placeholder={type === 'credit_card' ? 'e.g. HDFC Card' : 'e.g. SBI Salary'} required />
            </div>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="accOpen">{type === 'credit_card' ? 'Current dues (₹)' : 'Opening balance (₹)'}</label>
                <input id="accOpen" type="number" step="0.01" value={opening} onChange={(e) => setOpening(e.target.value)} placeholder="0" />
              </div>
              {type === 'credit_card' && (
                <div className="form-field">
                  <label htmlFor="accLimit">Credit limit (₹)</label>
                  <input id="accLimit" type="number" step="0.01" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} placeholder="Optional" />
                </div>
              )}
            </div>
            <button className="btn btn-primary btn-block" disabled={busy} type="submit">
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Add account'}
            </button>
            {editing && (
              <button className="btn btn-danger btn-block" style={{ marginTop: 8 }} type="button" disabled={busy} onClick={removeAccount}>
                Remove account
              </button>
            )}
          </form>
        </Modal>
      )}
    </div>
  )
}
