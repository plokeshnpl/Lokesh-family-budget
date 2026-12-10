import { useMemo, useState } from 'react'
import { Plus, Search, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useApp } from '../context/AppContext'
import { formatINR, formatDate, TYPE_META, cx } from '../lib/utils'
import { TxIcon, TypeTone, Modal, EmptyState } from '../components/ui'
import TransactionModal from './TransactionModal'

export default function TransactionsScreen({ month, data, onChanged }) {
  const { familyId } = useApp()
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [editing, setEditing] = useState(undefined)
  const [adding, setAdding] = useState(false)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return data.transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false
      if (!q) return true
      return (
        (t.note || '').toLowerCase().includes(q) ||
        (t.category?.name || '').toLowerCase().includes(q) ||
        String(t.amount).includes(q)
      )
    })
  }, [data.transactions, search, typeFilter])

  const totals = useMemo(() => {
    const inc = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
    const exp = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
    return { inc, exp, count: filtered.length }
  }, [filtered])

  async function removeItem(id) {
    await supabase.from('transactions').delete().eq('id', id)
    onChanged()
  }

  return (
    <div className="screen">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search notes, categories, amounts…"
        aria-label="Search transactions"
        style={{ marginBottom: 12 }}
      />

      <div className="chip-row">
        {[['all', 'All'], ['income', 'Income'], ['expense', 'Expense'], ['savings', 'Savings'], ['transfer', 'Transfer']].map(([v, label]) => (
          <button key={v} className={cx('chip', typeFilter === v && 'active')} onClick={() => setTypeFilter(v)}>{label}</button>
        ))}
      </div>

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px' }}>
        <div>
          <div className="muted" style={{ fontSize: 12 }}>{totals.count} transactions</div>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--success)' }}>In {formatINR(totals.inc, { compact: true })}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="muted" style={{ fontSize: 12 }}>Out this month</div>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--danger)' }}>{formatINR(totals.exp, { compact: true })}</div>
        </div>
      </div>

      <div className="card">
        {filtered.length === 0 ? (
          <EmptyState icon={Search} text="No transactions match. Try a different search or month." />
        ) : (
          filtered.map((t) => {
            const tone = TypeTone({ type: t.type })
            const meta = TYPE_META[t.type]
            return (
              <div className="tx-item" key={t.id} style={{ cursor: 'pointer' }} onClick={() => setEditing(t)}>
                <div className={`tx-icon ${tone}`}><TxIcon type={t.type} /></div>
                <div className="tx-main">
                  <div className="tx-title">{t.category?.name || meta.label}</div>
                  <div className="tx-sub">{formatDate(t.date)}{t.note ? ` · ${t.note}` : ''}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className={`tx-amount ${tone}`}>{meta.sign}{formatINR(t.amount)}</div>
                  <button
                    className="icon-btn"
                    style={{ background: 'transparent', color: 'var(--ink-3)', width: 30, height: 30 }}
                    onClick={(e) => { e.stopPropagation(); if (confirm('Delete this transaction?')) removeItem(t.id) }}
                    aria-label="Delete transaction"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      <button className="fab" onClick={() => setAdding(true)} aria-label="Add transaction">
        <Plus size={26} />
      </button>

      {(adding || editing) && (
        <TransactionModal
          month={month}
          categories={data.categories}
          accounts={data.accounts}
          existing={editing === undefined ? undefined : editing || null}
          onClose={() => { setAdding(false); setEditing(undefined) }}
          onSaved={() => { setAdding(false); setEditing(undefined); onChanged() }}
        />
      )}
    </div>
  )
}
