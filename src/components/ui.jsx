import { X, Wallet, Landmark, CreditCard, Smartphone, Banknote, Plus, Trash2, Receipt, TrendingUp, TrendingDown, PiggyBank, ArrowLeftRight } from 'lucide-react'

export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" style={{ background: 'var(--surface-2)', color: 'var(--ink-2)' }} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function AccountIcon({ type, size = 18 }) {
  const map = {
    bank: Landmark,
    credit_card: CreditCard,
    upi: Smartphone,
    cash: Banknote,
  }
  const Icon = map[type] || Wallet
  return <Icon size={size} />
}

export function TxIcon({ type, size = 18 }) {
  const map = {
    income: TrendingUp,
    expense: Receipt,
    savings: PiggyBank,
    transfer: ArrowLeftRight,
  }
  const Icon = map[type] || Receipt
  return <Icon size={size} />
}

export function TypeTone({ type }) {
  return { income: 'success', expense: 'danger', savings: 'info', transfer: 'neutral' }[type] || 'neutral'
}

export function EmptyState({ icon: Icon = Wallet, text }) {
  return (
    <div className="empty">
      <Icon size={30} strokeWidth={1.5} />
      <div>{text}</div>
    </div>
  )
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="center-page">
      <div className="muted">{label}</div>
    </div>
  )
}

export { Plus, Trash2 }
