import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from 'recharts'
import { supabase } from '../lib/supabase'
import { useApp } from '../context/AppContext'
import { formatINR, monthLabel } from '../lib/utils'
import { Modal, EmptyState } from '../components/ui'

export default function BudgetsScreen({ month, data, onChanged }) {
  const { familyId } = useApp()
  const [adding, setAdding] = useState(false)
  const [categoryId, setCategoryId] = useState('')
  const [limit, setLimit] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const expenseCategories = useMemo(() => data.categories.filter((c) => c.kind === 'expense'), [data.categories])

  const rows = useMemo(() => {
    return data.budgets
      .map((b) => {
        const cat = data.categories.find((c) => c.id === b.category_id)
        const spent = data.transactions
          .filter((t) => t.type === 'expense' && t.category_id === b.category_id)
          .reduce((s, t) => s + Number(t.amount), 0)
        const limitAmt = Number(b.amount_limit)
        const pct = limitAmt > 0 ? Math.round((spent / limitAmt) * 100) : 0
        return { id: b.id, name: cat?.name || 'Category', spent, limit: limitAmt, pct }
      })
      .sort((a, b) => b.pct - a.pct)
  }, [data.budgets, data.categories, data.transactions])

  const chartData = rows.map((r) => ({
    name: r.name.length > 10 ? r.name.slice(0, 9) + '…' : r.name,
    spent: r.spent,
    limit: r.limit,
    over: r.spent > r.limit,
  }))

  const totalLimit = rows.reduce((s, r) => s + r.limit, 0)
  const totalSpent = rows.reduce((s, r) => s + r.spent, 0)

  async function addBudget(e) {
    e.preventDefault()
    setError('')
    const amt = Number(limit)
    if (!categoryId) return setError('Please pick a category.')
    if (!amt || amt <= 0) return setError('Please enter a budget amount greater than zero.')
    setBusy(true)
    const { error: err } = await supabase
      .from('budgets')
      .upsert({ family_id: familyId, category_id: categoryId, month: `${month}-01`, amount_limit: amt }, { onConflict: 'family_id,category_id,month' })
    setBusy(false)
    if (err) return setError(err.message)
    setAdding(false)
    setCategoryId('')
    setLimit('')
    onChanged()
  }

  async function removeBudget(id) {
    await supabase.from('budgets').delete().eq('id', id)
    onChanged()
  }

  return (
    <div className="screen">
      <div className="hero-balance" style={{ padding: 16 }}>
        <div className="label">Budgeted this month · {monthLabel(month)}</div>
        <div className="value" style={{ fontSize: 24 }}>{formatINR(totalSpent, { compact: true })} <span style={{ fontSize: 15, opacity: 0.75 }}>of {formatINR(totalLimit, { compact: true })}</span></div>
        {totalLimit > 0 && (
          <div className="progress" style={{ marginTop: 10, background: 'rgba(255,255,255,0.2)' }}>
            <div className={cx(totalSpent > totalLimit && 'over')} style={{ width: `${Math.min((totalSpent / totalLimit) * 100, 100)}%`, background: totalSpent > totalLimit ? '#f2b8b5' : '#7fd6bb' }} />
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <div className="card">
          <h3>Budget vs actual</h3>
          <div style={{ width: '100%', height: Math.max(chartData.length * 44, 120) }}>
            <ResponsiveContainer>
              <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 4 }} barGap={2}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={84} tick={{ fontSize: 11, fill: '#4c625c' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value, key) => [formatINR(value), key === 'spent' ? 'Spent' : 'Budget']}
                  contentStyle={{ borderRadius: 10, border: '1px solid #dde5e2', fontSize: 13 }}
                />
                <Bar dataKey="limit" fill="#e0ebe7" radius={6} background={{ fill: '#f4f6f5', radius: 6 }} />
                <Bar dataKey="spent" radius={6}>
                  {chartData.map((d, i) => <Cell key={i} fill={d.over ? '#b3392f' : '#1f7a63'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="list-header">
        <h3>Category budgets</h3>
        <button className="btn btn-ghost" style={{ padding: '7px 12px', fontSize: 13 }} onClick={() => setAdding(true)}>
          <Plus size={15} /> Set budget
        </button>
      </div>

      <div className="card">
        {rows.length === 0 ? (
          <EmptyState text="No budgets yet. Set a monthly limit for a category to start tracking." />
        ) : (
          rows.map((r) => (
            <div className="budget-row" key={r.id}>
              <div className="budget-top">
                <span className="name">{r.name}</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="amt">{formatINR(r.spent)} / {formatINR(r.limit)}</span>
                  <button
                    className="icon-btn"
                    style={{ background: 'transparent', color: 'var(--ink-3)', width: 28, height: 28 }}
                    onClick={() => { if (confirm(`Remove the ${r.name} budget for this month?`)) removeBudget(r.id) }}
                    aria-label={`Remove ${r.name} budget`}
                  >
                    <Trash2 size={14} />
                  </button>
                </span>
              </div>
              <div className="progress">
                <div className={r.pct > 100 ? 'over' : r.pct >= 80 ? 'warn' : ''} style={{ width: `${Math.min(r.pct, 100)}%` }} />
              </div>
              <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                {r.pct > 100 ? `Over budget by ${formatINR(r.spent - r.limit)}` : `${r.pct}% of budget used`}
              </div>
            </div>
          ))
        )}
      </div>

      {adding && (
        <Modal title="Set monthly budget" onClose={() => setAdding(false)}>
          {error && <div className="alert error">{error}</div>}
          <form onSubmit={addBudget}>
            <div className="form-field">
              <label htmlFor="budCat">Expense category</label>
              <select id="budCat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                <option value="">Choose…</option>
                {expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="budAmt">Monthly limit (₹)</label>
              <input id="budAmt" type="number" min="0" step="0.01" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="e.g. 8000" required />
            </div>
            <button className="btn btn-primary btn-block" disabled={busy} type="submit">
              {busy ? 'Saving…' : 'Set budget'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  )
}
