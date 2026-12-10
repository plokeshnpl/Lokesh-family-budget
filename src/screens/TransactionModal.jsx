import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useApp } from '../context/AppContext'
import { formatINR, todayStr, TYPE_META, cx } from '../lib/utils'
import { Modal } from '../components/ui'

export default function TransactionModal({ month, categories, accounts, existing, onClose, onSaved }) {
  const { familyId } = useApp()
  const [type, setType] = useState(existing?.type || 'expense')
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '')
  const [date, setDate] = useState(existing?.date || todayStr())
  const [categoryId, setCategoryId] = useState(existing?.category_id || '')
  const [fromAccountId, setFromAccountId] = useState(existing?.from_account_id || '')
  const [toAccountId, setToAccountId] = useState(existing?.to_account_id || '')
  const [note, setNote] = useState(existing?.note || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const catOptions = useMemo(() => {
    const kind = type === 'income' ? 'income' : 'expense'
    return categories.filter((c) => c.kind === kind)
  }, [categories, type])

  const needsFrom = type === 'expense' || type === 'savings' || type === 'transfer'
  const needsTo = type === 'income' || type === 'transfer'
  const needsCategory = type === 'expense' || type === 'income'

  function switchType(newType) {
    setType(newType)
    setCategoryId('')
    if (newType === 'income') setFromAccountId('')
    if (newType === 'expense') setToAccountId('')
  }

  async function save(e) {
    e.preventDefault()
    setError('')
    const amt = Number(amount)
    if (!amt || amt <= 0) return setError('Please enter an amount greater than zero.')
    if (needsCategory && !categoryId) return setError('Please pick a category.')
    if (needsFrom && !fromAccountId) return setError('Please pick the source account.')
    if (needsTo && !toAccountId) return setError('Please pick the destination account.')
    if (type === 'transfer' && fromAccountId === toAccountId) return setError('Source and destination accounts must be different.')

    setBusy(true)
    const row = {
      family_id: familyId,
      type,
      amount: amt,
      date,
      category_id: needsCategory ? categoryId : null,
      from_account_id: needsFrom ? fromAccountId : null,
      to_account_id: needsTo ? toAccountId : null,
      note: note.trim() || null,
    }
    const { error: err } = existing
      ? await supabase.from('transactions').update(row).eq('id', existing.id)
      : await supabase.from('transactions').insert(row)
    setBusy(false)
    if (err) return setError(err.message)
    onSaved()
  }

  async function remove() {
    if (!existing) return
    setBusy(true)
    const { error: err } = await supabase.from('transactions').delete().eq('id', existing.id)
    setBusy(false)
    if (err) return setError(err.message)
    onSaved()
  }

  return (
    <Modal title={existing ? 'Edit transaction' : 'Add transaction'} onClose={onClose}>
      <div className="seg-row">
        {Object.entries(TYPE_META).map(([value, meta]) => (
          <button type="button" key={value} className={cx('seg', type === value && 'active')} onClick={() => switchType(value)}>
            {meta.label}
          </button>
        ))}
      </div>

      {error && <div className="alert error">{error}</div>}

      <form onSubmit={save}>
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="amount">Amount (₹)</label>
            <input id="amount" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" required />
          </div>
          <div className="form-field">
            <label htmlFor="date">Date</label>
            <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
        </div>

        {needsCategory && (
          <div className="form-field">
            <label htmlFor="category">Category</label>
            <select id="category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
              <option value="">Choose…</option>
              {catOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        )}

        {needsFrom && (
          <div className="form-field">
            <label htmlFor="fromAcc">{type === 'transfer' ? 'From account' : 'Paid from'}</label>
            <select id="fromAcc" value={fromAccountId} onChange={(e) => setFromAccountId(e.target.value)} required>
              <option value="">Choose…</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        )}

        {needsTo && (
          <div className="form-field">
            <label htmlFor="toAcc">{type === 'transfer' ? 'To account' : 'Received in'}</label>
            <select id="toAcc" value={toAccountId} onChange={(e) => setToAccountId(e.target.value)} required>
              <option value="">Choose…</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        )}

        <div className="form-field">
          <label htmlFor="note">Note (optional)</label>
          <input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Big Bazaar monthly stock-up" />
        </div>

        <button className="btn btn-primary btn-block" disabled={busy} type="submit">
          {busy ? 'Saving…' : existing ? 'Save changes' : 'Add transaction'}
        </button>
        {existing && (
          <button className="btn btn-danger btn-block" style={{ marginTop: 8 }} type="button" disabled={busy} onClick={remove}>
            Delete transaction
          </button>
        )}
      </form>
    </Modal>
  )
}
