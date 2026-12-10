const inrFull = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

const inrWhole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function formatINR(value, { compact = false } = {}) {
  const n = Number(value) || 0
  if (compact && Math.abs(n) >= 100000) {
    const lakhs = n / 100000
    const sign = n < 0 ? '-' : ''
    return `${sign}₹${lakhs.toFixed(1).replace(/\.0$/, '')}L`
  }
  if (compact && Math.abs(n) >= 1000) {
    const thousands = n / 1000
    const sign = n < 0 ? '-' : ''
    return `${sign}₹${thousands.toFixed(1).replace(/\.0$/, '')}k`
  }
  return (compact ? inrWhole : inrFull).format(n)
}

export function formatPlain(value) {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(Number(value) || 0)
}

export function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function currentMonth() {
  return monthKey(new Date())
}

export function monthLabel(mKey) {
  const [y, m] = mKey.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
}

export function monthShortLabel(mKey) {
  const [y, m] = mKey.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
}

export function shiftMonth(mKey, delta) {
  const [y, m] = mKey.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return monthKey(d)
}

export function monthRange(mKey) {
  const [y, m] = mKey.split('-').map(Number)
  const start = new Date(y, m - 1, 1)
  const end = new Date(y, m, 0)
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { start: fmt(start), end: fmt(end) }
}

export function lastMonths(mKey, count) {
  const months = []
  let cur = mKey
  for (let i = 0; i < count; i++) {
    months.unshift(cur)
    cur = shiftMonth(cur, -1)
  }
  return months
}

export function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDayLabel(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const today = new Date()
  const isSameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  if (isSameDay(date, today)) return 'Today'
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (isSameDay(date, yesterday)) return 'Yesterday'
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}

export function generateInviteCode() {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

export const ACCOUNT_TYPES = [
  { value: 'bank', label: 'Bank account', icon: 'bank' },
  { value: 'credit_card', label: 'Credit card', icon: 'card' },
  { value: 'upi', label: 'UPI / Wallet', icon: 'upi' },
  { value: 'cash', label: 'Cash', icon: 'cash' },
]

export const TRANSACTION_TYPES = [
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
  { value: 'savings', label: 'Savings' },
  { value: 'transfer', label: 'Transfer' },
]

export const TYPE_META = {
  income: { label: 'Income', tone: 'success', sign: '+' },
  expense: { label: 'Expense', tone: 'danger', sign: '-' },
  savings: { label: 'Savings', tone: 'info', sign: '' },
  transfer: { label: 'Transfer', tone: 'neutral', sign: '' },
}

// Computes every account's running balance from its opening balance plus all transactions.
// For credit cards the balance goes negative as purchases are charged; negative = outstanding.
export function computeBalances(accounts, transactions) {
  const map = {}
  for (const a of accounts) map[a.id] = Number(a.opening_balance) || 0
  for (const t of transactions) {
    const amt = Number(t.amount) || 0
    if (t.type === 'income') {
      if (t.to_account_id in map) map[t.to_account_id] += amt
    } else if (t.type === 'expense') {
      if (t.from_account_id in map) map[t.from_account_id] -= amt
    } else if (t.type === 'savings' || t.type === 'transfer') {
      if (t.from_account_id in map) map[t.from_account_id] -= amt
      if (t.to_account_id in map) map[t.to_account_id] += amt
    }
  }
  return map
}
