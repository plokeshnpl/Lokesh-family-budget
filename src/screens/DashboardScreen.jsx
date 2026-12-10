import { useMemo } from 'react'
import { ArrowUpRight, ArrowDownRight, PiggyBank, Wallet, TrendingDown } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { formatINR, monthLabel, formatDate, computeBalances, formatDayLabel, TYPE_META } from '../lib/utils'
import { TxIcon, TypeTone, EmptyState } from '../components/ui'

export default function DashboardScreen({ month, data, onAdd }) {
  const { family } = useApp()

  const kpis = useMemo(() => {
    const { transactions, accounts } = data
    const income = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
    const expense = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
    const savings = transactions.filter((t) => t.type === 'savings').reduce((s, t) => s + Number(t.amount), 0)
    const balances = computeBalances(accounts, data.allTransactions)
    const liquid = accounts
      .filter((a) => a.type !== 'credit_card')
      .reduce((s, a) => s + (balances[a.id] ?? 0), 0)
    const cardDues = accounts
      .filter((a) => a.type === 'credit_card')
      .reduce((s, a) => s + Math.abs(Math.min(balances[a.id] ?? 0, 0)), 0)
    return { income, expense, savings, available: liquid - cardDues, cardDues }
  }, [data])

  const grouped = useMemo(() => {
    const groups = []
    let cur = null
    for (const t of data.recent) {
      const label = formatDayLabel(t.date)
      if (!cur || cur.label !== label) {
        cur = { label, items: [] }
        groups.push(cur)
      }
      cur.items.push(t)
    }
    return groups
  }, [data.recent])

  const firstName = family?.name?.split(' ')[0] || 'Family'

  return (
    <div className="screen">
      <div className="hero-balance">
        <div className="label">Available balance · {monthLabel(month)}</div>
        <div className="value">{formatINR(kpis.available)}</div>
        <div className="hint">
          {kpis.cardDues > 0 ? `Includes ₹${formatINR(kpis.cardDues, { compact: true }).replace('₹', '')} card dues to pay` : 'Across all bank, UPI and cash accounts'}
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi">
          <div className="kpi-label"><ArrowUpRight size={14} /> Income</div>
          <div className="kpi-value" style={{ color: 'var(--success)' }}>{formatINR(kpis.income, { compact: true })}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label"><ArrowDownRight size={14} /> Expenses</div>
          <div className="kpi-value" style={{ color: 'var(--danger)' }}>{formatINR(kpis.expense, { compact: true })}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label"><PiggyBank size={14} /> Savings</div>
          <div className="kpi-value" style={{ color: 'var(--info)' }}>{formatINR(kpis.savings, { compact: true })}</div>
        </div>
        <div className="kpi">
          <div className="kpi-label"><TrendingDown size={14} /> Net this month</div>
          <div className="kpi-value">{formatINR(kpis.income - kpis.expense, { compact: true })}</div>
        </div>
      </div>

      <div className="list-header">
        <h3>Recent activity</h3>
        <span className="muted">{monthLabel(month)}</span>
      </div>
      <div className="card">
        {grouped.length === 0 ? (
          <EmptyState icon={Wallet} text={`No transactions in ${monthLabel(month)} yet. Tap + to add one.`} />
        ) : (
          grouped.map((g) => (
            <div key={g.label}>
              <div className="day-label">{g.label}</div>
              {g.items.map((t) => {
                const tone = TypeTone({ type: t.type })
                const meta = TYPE_META[t.type]
                return (
                  <div className="tx-item" key={t.id}>
                    <div className={`tx-icon ${tone}`}><TxIcon type={t.type} /></div>
                    <div className="tx-main">
                      <div className="tx-title">{t.category?.name || meta.label}</div>
                      <div className="tx-sub">{t.note || meta.label}{t.entry_user?.display_name ? ` · ${t.entry_user.display_name}` : ''}</div>
                    </div>
                    <div className={`tx-amount ${tone}`}>
                      {meta.sign}{formatINR(t.amount)}
                    </div>
                  </div>
                )
              })}
            </div>
          ))
        )}
      </div>

      <button className="fab" onClick={onAdd} aria-label="Add transaction">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </button>
    </div>
  )
}
