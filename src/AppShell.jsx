
import { useCallback, useEffect, useMemo, useState } from 'react'
import { LayoutDashboard, Receipt, Wallet, PiggyBank, PieChart, Users, ChevronLeft, ChevronRight } from 'lucide-react'
import { supabase } from './lib/supabase'
import { useApp } from './context/AppContext'
import { currentMonth, monthLabel, shiftMonth, cx } from './lib/utils'
import AuthScreen from './screens/AuthScreen'
import FamilySetupScreen from './screens/FamilySetupScreen'
import DashboardScreen from './screens/DashboardScreen'
import TransactionsScreen from './screens/TransactionsScreen'
import AccountsScreen from './screens/AccountsScreen'
import BudgetsScreen from './screens/BudgetsScreen'
import ReportsScreen from './screens/ReportsScreen'
import FamilySettingsScreen from './screens/FamilySettingsScreen'
import TransactionModal from './screens/TransactionModal'
import { Spinner } from './components/ui'

const NAV = [
  { key: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { key: 'transactions', label: 'History', icon: Receipt },
  { key: 'accounts', label: 'Accounts', icon: Wallet },
  { key: 'budgets', label: 'Budgets', icon: PiggyBank },
  { key: 'reports', label: 'Reports', icon: PieChart },
]

export default function AppShell() {
  const { user, initializing, membership, membershipLoading, familyId, family } = useApp()
  const [tab, setTab] = useState('dashboard')
  const [month, setMonth] = useState(currentMonth())
  const [data, setData] = useState({
    accounts: [],
    categories: [],
    allTransactions: [],
    transactions: [],
    budgets: [],
    loading: true,
    error: '',
  })
  const [addingTx, setAddingTx] = useState(false)

  const loadData = useCallback(async () => {
    if (!familyId) return

    setData((d) => ({ ...d, loading: true, error: '' }))

    const start = `${month}-01`
    const monthPrefix = month

    const [accRes, catRes, txAllRes, txMonthRes, budRes] = await Promise.all([
      supabase.from('accounts').select('*').order('created_at'),

      supabase.from('categories').select('*').order('name'),

      supabase
        .from('transactions')
        .select('*, category:categories(name), from_account:accounts!transactions_from_account_id_fkey(name), to_account:accounts!transactions_to_account_id_fkey(name)')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1000),

      supabase
        .from('transactions')
        .select('*, category:categories(name)')
        .gte('date', start)
        .lte('date', `${monthPrefix}-31`)
        .order('date', { ascending: false })
        .order('created_at', { ascending: false }),

      supabase
        .from('budgets')
        .select('*')
        .eq('month', `${monthPrefix}-01`),
    ])

    const error =
      accRes.error ||
      catRes.error ||
      txAllRes.error ||
      txMonthRes.error ||
      budRes.error

    if (error) {
      setData({
        accounts: [],
        categories: [],
        allTransactions: [],
        transactions: [],
        budgets: [],
        loading: false,
        error: error.message,
      })
      return
    }

    setData({
      accounts: accRes.data || [],
      categories: catRes.data || [],
      allTransactions: txAllRes.data || [],
      transactions: txMonthRes.data || [],
      budgets: budRes.data || [],
      loading: false,
      error: '',
    })
  }, [familyId, month])

  useEffect(() => {
    loadData()
  }, [loadData])

  const monthData = useMemo(
    () => ({
      accounts: data.accounts,
      categories: data.categories,
      allTransactions: data.allTransactions,
      transactions: data.transactions,
      budgets: data.budgets,
      recent: data.transactions.slice(0, 15),
    }),
    [data]
  )

  if (initializing || (user && membershipLoading && !membership)) {
    return <Spinner />
  }

  if (!user) return <AuthScreen />
  if (!membership) return <FamilySetupScreen />

  const title =
    tab === 'dashboard'
      ? family?.name || 'Family Finance'
      : NAV.find((n) => n.key === tab)?.label

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div>
          <h1>{title}</h1>
          <div className="sub">{monthLabel(month)}</div>
        </div>

        <div className="top-bar-actions">
          <button
            className="icon-btn"
            onClick={() => setTab('settings')}
            aria-label="Family settings"
          >
            <Users size={18} />
          </button>
        </div>
      </header>

      {tab !== 'accounts' && tab !== 'settings' && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
            padding: '12px 16px 0',
          }}
        >
          <button
            className="icon-btn"
            style={{
              background: 'var(--surface)',
              color: 'var(--ink-2)',
              boxShadow: 'var(--shadow)',
            }}
            onClick={() => setMonth(shiftMonth(month, -1))}
            aria-label="Previous month"
          >
            <ChevronLeft size={17} />
          </button>

          <div
            style={{
              flex: 1,
              textAlign: 'center',
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            {monthLabel(month)}
          </div>

          <button
            className="icon-btn"
            style={{
              background: 'var(--surface)',
              color: 'var(--ink-2)',
              boxShadow: 'var(--shadow)',
            }}
            onClick={() => setMonth(shiftMonth(month, 1))}
            aria-label="Next month"
          >
            <ChevronRight size={17} />
          </button>
        </div>
      )}

      {data.error && (
        <div style={{ padding: '12px 16px 0' }}>
          <div className="alert error">{data.error}</div>
        </div>
      )}

      {data.loading && !data.error ? (
        <Spinner />
      ) : (
        <>
          {tab === 'dashboard' && (
            <DashboardScreen
              month={month}
              data={monthData}
              onAdd={() => setAddingTx(true)}
            />
          )}

          {tab === 'transactions' && (
            <TransactionsScreen
              month={month}
              data={monthData}
              onChanged={loadData}
            />
          )}

          {tab === 'accounts' && (
            <AccountsScreen data={monthData} onChanged={loadData} />
          )}

          {tab === 'budgets' && (
            <BudgetsScreen
              month={month}
              data={monthData}
              onChanged={loadData}
            />
          )}

          {tab === 'reports' && (
            <ReportsScreen month={month} data={monthData} />
          )}

          {tab === 'settings' && <FamilySettingsScreen />}
        </>
      )}

      {addingTx && (
        <TransactionModal
          month={month}
          categories={data.categories}
          accounts={data.accounts}
          onClose={() => setAddingTx(false)}
          onSaved={() => {
            setAddingTx(false)
            loadData()
          }}
        />
      )}

      <nav className="bottom-nav">
        {NAV.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            className={cx(tab === key && 'active')}
            onClick={() => setTab(key)}
          >
            <Icon size={21} strokeWidth={tab === key ? 2.4 : 1.9} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  )
}
