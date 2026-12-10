import { useMemo } from 'react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis } from 'recharts'
import { useApp } from '../context/AppContext'
import { formatINR, monthLabel, monthShortLabel, shiftMonth, lastMonths, TYPE_META } from '../lib/utils'
import { EmptyState } from '../components/ui'

const COLORS = ['#153b35', '#1f7a63', '#4c9f85', '#7fc4ac', '#a5d9c8', '#2a5f8f', '#7ba7cc', '#9a6313', '#c98f3d', '#b3392f', '#d98a83', '#4c625c']

export default function ReportsScreen({ month, data }) {
  const { family, membership } = useApp()

  const monthlyTotals = useMemo(() => {
    const months = lastMonths(month, 6)
    return months.map((m) => {
      const rows = data.allTransactions.filter((t) => t.date.startsWith(m))
      const inc = rows.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
      const exp = rows.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
      const sav = rows.filter((t) => t.type === 'savings').reduce((s, t) => s + Number(t.amount), 0)
      return { m, label: monthShortLabel(m), income: inc, expense: exp, savings: sav }
    })
  }, [data.allTransactions, month])

  const byCategory = useMemo(() => {
    const map = {}
    for (const t of data.transactions) {
      if (t.type !== 'expense') continue
      const name = t.category?.name || 'Uncategorised'
      map[name] = (map[name] || 0) + Number(t.amount)
    }
    const arr = Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
    return arr
  }, [data.transactions])

  const byMember = useMemo(() => {
    const map = {}
    for (const t of data.transactions) {
      if (t.type !== 'expense') continue
      const name = t.entry_user?.display_name || 'Unknown'
      map[name] = (map[name] || 0) + Number(t.amount)
    }
    return Object.entries(map).map(([name, value]) => ({ name, value }))
  }, [data.transactions])

  const totals = useMemo(() => {
    const inc = data.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
    const exp = data.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
    const sav = data.transactions.filter((t) => t.type === 'savings').reduce((s, t) => s + Number(t.amount), 0)
    return { inc, exp, sav, net: inc - exp, count: data.transactions.length, savingsRate: inc > 0 ? Math.round(((inc - exp) / inc) * 100) : 0 }
  }, [data.transactions])

  const topPie = byCategory.slice(0, 9)
  const otherTotal = byCategory.slice(9).reduce((s, d) => s + d.value, 0)
  const pieData = otherTotal > 0 ? [...topPie, { name: 'Other', value: otherTotal }] : topPie

  return (
    <div className="screen">
      <div className="reports-grid">
        <div className="stat-tile">
          <div className="lbl">Income · {monthLabel(month).split(' ')[0]}</div>
          <div className="val" style={{ color: 'var(--success)' }}>{formatINR(totals.inc, { compact: true })}</div>
        </div>
        <div className="stat-tile">
          <div className="lbl">Expenses</div>
          <div className="val" style={{ color: 'var(--danger)' }}>{formatINR(totals.exp, { compact: true })}</div>
        </div>
        <div className="stat-tile">
          <div className="lbl">Savings set aside</div>
          <div className="val" style={{ color: 'var(--info)' }}>{formatINR(totals.sav, { compact: true })}</div>
        </div>
        <div className="stat-tile">
          <div className="lbl">Net saved ({totals.savingsRate}%)</div>
          <div className="val">{formatINR(totals.net, { compact: true })}</div>
        </div>
      </div>

      <div className="card">
        <h3>6-month cash flow</h3>
        {monthlyTotals.every((m) => m.income === 0 && m.expense === 0) ? (
          <EmptyState text="Record a few transactions to see your cash-flow trend." />
        ) : (
          <div style={{ width: '100%', height: 200 }}>
            <ResponsiveContainer>
              <BarChart data={monthlyTotals} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barGap={3}>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#4c625c' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#7d938d' }} axisLine={false} tickLine={false} width={44} tickFormatter={(v) => formatINR(v, { compact: true })} />
                <Tooltip
                  formatter={(v, k) => [formatINR(v), k === 'income' ? 'Income' : k === 'expense' ? 'Expense' : 'Savings']}
                  contentStyle={{ borderRadius: 10, border: '1px solid #dde5e2', fontSize: 13 }}
                />
                <Bar dataKey="income" fill="#1a7f4e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" fill="#b3392f" radius={[4, 4, 0, 0]} />
                <Bar dataKey="savings" fill="#2a5f8f" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Where the money went · {monthLabel(month)}</h3>
        {byCategory.length === 0 ? (
          <EmptyState text="No expenses recorded this month yet." />
        ) : (
          <>
            <div style={{ width: '100%', height: 210 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                    {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v) => formatINR(v)} contentStyle={{ borderRadius: 10, border: '1px solid #dde5e2', fontSize: 13 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', marginTop: 8 }}>
              {pieData.map((d, i) => (
                <span key={d.name} style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 9, height: 9, borderRadius: 3, background: COLORS[i % COLORS.length], display: 'inline-block' }} />
                  {d.name} · {formatINR(d.value, { compact: true })}
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      {byMember.length > 1 && (
        <div className="card">
          <h3>Spending by family member</h3>
          {byMember.map((m) => (
            <div className="tx-item" key={m.name}>
              <div className="tx-icon neutral" style={{ borderRadius: '50%', background: 'var(--brand-soft)', color: 'var(--brand)' }}>
                {m.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="tx-main"><div className="tx-title">{m.name}</div></div>
              <div className="tx-amount danger">{formatINR(m.value)}</div>
            </div>
          ))}
        </div>
      )}

      <div className="card" style={{ textAlign: 'center' }}>
        <div className="muted" style={{ fontSize: 12 }}>
          {family?.name} · {membership?.display_name} · {totals.count} entries this month
        </div>
      </div>
    </div>
  )
}
