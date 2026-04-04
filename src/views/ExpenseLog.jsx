import React, { useEffect, useState, useCallback, useRef } from 'react'
import { Plus, X, Download, AlertTriangle, Info, Check } from 'lucide-react'
import {
  getExpenses,
  addExpense,
  updateExpense,
  deleteExpense,
  getSubscriptions,
  addSubscription,
  updateSubscription,
  deleteSubscription,
  getMonthlySubscriptionTotal,
  getCPD,
} from '../data/storage'
import { formatCurrency } from '../data/calculations'
import KPITile from '../components/common/KPITile'
import Table from '../components/common/Table'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORIES = [
  'Subscriptions',
  'Training',
  'Computer & Internet',
  'Indemnity Insurance',
  'Travel & Subsistence',
  'Protective Clothing',
  'Accountancy Fees',
  'Home as Office',
  'Laundry & Cleaning',
  'Telephone',
  'Printing & Stationery',
  'Donations',
  'Depreciation',
  'Other',
]

const PAYMENT_METHODS = ['Amex', 'Business Account', 'Personal Account', 'Cash', 'Other']

const SUBSCRIPTION_CATEGORIES = ['GDC', 'RCS', 'BOS', 'ICO', 'DBS', 'Other']

const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - i)
const MONTH_OPTIONS = [
  { value: '', label: 'All months' },
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
]

const EMPTY_EXPENSE_FORM = {
  date: '',
  category: '',
  description: '',
  amount: '',
  isCpd: false,
  isTravel: false,
  paymentMethod: '',
}

const EMPTY_SUB_FORM = {
  name: '',
  category: '',
  amount: '',
  dueDate: '',
  year: String(CURRENT_YEAR),
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared CSS classes
// ─────────────────────────────────────────────────────────────────────────────

const INPUT_CLS =
  'w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500'
const LABEL_CLS = 'block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1'
const ERR_CLS = 'mt-1 text-xs text-red-500 dark:text-red-400'
const SELECT_CLS =
  'rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500'
const FILTER_LABEL_CLS =
  'text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1 block'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function exportCSV(rows) {
  const headers = ['Date', 'Category', 'Description', 'Amount', 'CPD', 'Travel', 'Payment Method']
  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.date,
        `"${(r.category ?? '').replace(/"/g, '""')}"`,
        `"${(r.description ?? '').replace(/"/g, '""')}"`,
        r.amount,
        r.isCpd ? 'Yes' : 'No',
        r.isTravel ? 'Yes' : 'No',
        r.paymentMethod || '',
      ].join(',')
    ),
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `expenses-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// ─────────────────────────────────────────────────────────────────────────────
// Add / Edit Expense Modal
// ─────────────────────────────────────────────────────────────────────────────

function ExpenseModal({ open, onClose, onSave, initial }) {
  const [form, setForm] = useState(EMPTY_EXPENSE_FORM)
  const [errors, setErrors] = useState({})
  const firstRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setForm(
      initial
        ? {
            date: initial.date ?? '',
            category: initial.category ?? '',
            description: initial.description ?? '',
            amount: initial.amount != null ? String(initial.amount) : '',
            isCpd: Boolean(initial.isCpd),
            isTravel: Boolean(initial.isTravel),
            paymentMethod: initial.paymentMethod ?? '',
          }
        : EMPTY_EXPENSE_FORM
    )
    setErrors({})
    setTimeout(() => firstRef.current?.focus(), 50)
  }, [open, initial])

  const setField = (field, value) =>
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'isCpd' && value && !next.isTravel) next.category = 'Training'
      if (field === 'isTravel' && value) next.category = 'Travel & Subsistence'
      return next
    })

  const validate = () => {
    const e = {}
    if (!form.date) e.date = 'Date is required'
    if (!form.category) e.category = 'Category is required'
    if (!form.description.trim()) e.description = 'Description is required'
    const amt = Number(form.amount)
    if (!form.amount || isNaN(amt) || amt <= 0) e.amount = 'Enter a valid positive amount'
    return e
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }
    onSave({
      ...(initial?.id != null ? { id: initial.id } : {}),
      date: form.date,
      category: form.category,
      description: form.description.trim(),
      amount: Number(form.amount),
      isCpd: form.isCpd,
      isTravel: form.isTravel,
      paymentMethod: form.paymentMethod,
    })
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-gray-900 shadow-xl overflow-y-auto max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2
            id="expense-modal-title"
            className="text-base font-semibold text-gray-900 dark:text-white"
          >
            {initial ? 'Edit Expense' : 'Add Expense'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="px-6 py-5 space-y-4">
          {/* Date */}
          <div>
            <label htmlFor="exp-date" className={LABEL_CLS}>
              Date <span className="text-red-500">*</span>
            </label>
            <input
              ref={firstRef}
              id="exp-date"
              type="date"
              value={form.date}
              onChange={(e) => setField('date', e.target.value)}
              className={INPUT_CLS}
            />
            {errors.date && <p className={ERR_CLS}>{errors.date}</p>}
          </div>

          {/* Category */}
          <div>
            <label htmlFor="exp-category" className={LABEL_CLS}>
              Category <span className="text-red-500">*</span>
            </label>
            <select
              id="exp-category"
              value={form.category}
              onChange={(e) => setField('category', e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Select category...</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.category && <p className={ERR_CLS}>{errors.category}</p>}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="exp-desc" className={LABEL_CLS}>
              Description <span className="text-red-500">*</span>
            </label>
            <input
              id="exp-desc"
              type="text"
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              placeholder="e.g. Microsoft 365 annual subscription"
              className={INPUT_CLS}
            />
            {errors.description && <p className={ERR_CLS}>{errors.description}</p>}
          </div>

          {/* Amount */}
          <div>
            <label htmlFor="exp-amount" className={LABEL_CLS}>
              Amount ({'\u00A3'}) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400 pointer-events-none">
                {'\u00A3'}
              </span>
              <input
                id="exp-amount"
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setField('amount', e.target.value)}
                placeholder="0.00"
                className={`${INPUT_CLS} pl-7`}
              />
            </div>
            {errors.amount && <p className={ERR_CLS}>{errors.amount}</p>}
          </div>

          {/* Payment Method */}
          <div>
            <label htmlFor="exp-payment" className={LABEL_CLS}>
              Payment Method
            </label>
            <select
              id="exp-payment"
              value={form.paymentMethod}
              onChange={(e) => setField('paymentMethod', e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Select...</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* CPD checkbox */}
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.isCpd}
              onChange={(e) => setField('isCpd', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              Related to CPD?{' '}
              <span className="text-xs text-gray-500 dark:text-gray-400">
                (auto-sets category to Training)
              </span>
            </span>
          </label>

          {/* Travel checkbox */}
          <div className="space-y-2">
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.isTravel}
                onChange={(e) => setField('isTravel', e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                Related to Travel?{' '}
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  (auto-sets category to Travel &amp; Subsistence)
                </span>
              </span>
            </label>
            {form.isTravel && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 px-3 py-2.5">
                <AlertTriangle
                  size={15}
                  className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <p className="text-xs text-amber-700 dark:text-amber-300 leading-snug">
                  Travel expenses linked to CPD should be entered in the{' '}
                  <strong>Travel Log</strong> instead to avoid double-counting.
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors"
            >
              {initial ? 'Save changes' : 'Add expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Add / Edit Subscription Modal
// ─────────────────────────────────────────────────────────────────────────────

function SubscriptionModal({ open, onClose, onSave, initial }) {
  const [form, setForm] = useState(EMPTY_SUB_FORM)
  const [errors, setErrors] = useState({})
  const firstRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setForm(
      initial
        ? {
            name: initial.name ?? '',
            category: initial.category ?? '',
            amount: initial.amount != null ? String(initial.amount) : '',
            dueDate: initial.dueDate ?? '',
            year: initial.year != null ? String(initial.year) : String(CURRENT_YEAR),
          }
        : EMPTY_SUB_FORM
    )
    setErrors({})
    setTimeout(() => firstRef.current?.focus(), 50)
  }, [open, initial])

  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const validate = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Name is required'
    if (!form.category) e.category = 'Category is required'
    const amt = Number(form.amount)
    if (!form.amount || isNaN(amt) || amt <= 0) e.amount = 'Enter a valid positive amount'
    if (!form.year || isNaN(Number(form.year))) e.year = 'Year is required'
    return e
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }
    onSave({
      ...(initial?.id != null ? { id: initial.id } : {}),
      name: form.name.trim(),
      category: form.category,
      amount: Number(form.amount),
      dueDate: form.dueDate || null,
      paidDate: initial?.paidDate ?? null,
      year: Number(form.year),
    })
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-gray-900 shadow-xl overflow-y-auto max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2
            id="sub-modal-title"
            className="text-base font-semibold text-gray-900 dark:text-white"
          >
            {initial ? 'Edit Subscription' : 'Add Subscription'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="px-6 py-5 space-y-4">
          {/* Name */}
          <div>
            <label htmlFor="sub-name" className={LABEL_CLS}>
              Name <span className="text-red-500">*</span>
            </label>
            <input
              ref={firstRef}
              id="sub-name"
              type="text"
              value={form.name}
              onChange={(e) => setField('name', e.target.value)}
              placeholder="e.g. GDC Annual Registration"
              className={INPUT_CLS}
            />
            {errors.name && <p className={ERR_CLS}>{errors.name}</p>}
          </div>

          {/* Category */}
          <div>
            <label htmlFor="sub-category" className={LABEL_CLS}>
              Category <span className="text-red-500">*</span>
            </label>
            <select
              id="sub-category"
              value={form.category}
              onChange={(e) => setField('category', e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Select category...</option>
              {SUBSCRIPTION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.category && <p className={ERR_CLS}>{errors.category}</p>}
          </div>

          {/* Amount */}
          <div>
            <label htmlFor="sub-amount" className={LABEL_CLS}>
              Amount ({'\u00A3'}) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400 pointer-events-none">
                {'\u00A3'}
              </span>
              <input
                id="sub-amount"
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setField('amount', e.target.value)}
                placeholder="0.00"
                className={`${INPUT_CLS} pl-7`}
              />
            </div>
            {errors.amount && <p className={ERR_CLS}>{errors.amount}</p>}
          </div>

          {/* Due Date */}
          <div>
            <label htmlFor="sub-due" className={LABEL_CLS}>
              Due Date
            </label>
            <input
              id="sub-due"
              type="date"
              value={form.dueDate}
              onChange={(e) => setField('dueDate', e.target.value)}
              className={INPUT_CLS}
            />
          </div>

          {/* Year */}
          <div>
            <label htmlFor="sub-year" className={LABEL_CLS}>
              Year <span className="text-red-500">*</span>
            </label>
            <input
              id="sub-year"
              type="number"
              min="2020"
              max="2040"
              value={form.year}
              onChange={(e) => setField('year', e.target.value)}
              className={INPUT_CLS}
            />
            {errors.year && <p className={ERR_CLS}>{errors.year}</p>}
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors"
            >
              {initial ? 'Save changes' : 'Add subscription'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Delete confirm dialog
// ─────────────────────────────────────────────────────────────────────────────

function DeleteConfirm({ open, onClose, onConfirm, item, label }) {
  if (!open || !item) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="del-confirm-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-gray-900 shadow-xl p-6">
        <h2
          id="del-confirm-title"
          className="text-base font-semibold text-gray-900 dark:text-white mb-2"
        >
          Delete {label}?
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
          &ldquo;{item.description || item.name}&rdquo; ({formatCurrency(item.amount)}) will be
          permanently removed.
        </p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Category summary bar chart (CSS widths only)
// ─────────────────────────────────────────────────────────────────────────────

function CategorySummary({ expenses }) {
  const totals = {}
  for (const exp of expenses) {
    if (!exp.isTravel) {
      totals[exp.category] = (totals[exp.category] || 0) + (Number(exp.amount) || 0)
    }
  }
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1])
  if (!entries.length) return null
  const max = entries[0][1]

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
        Spending by Category
        <span className="ml-2 text-xs font-normal text-gray-400 dark:text-gray-500">
          (travel-flagged rows excluded)
        </span>
      </h3>
      <div className="space-y-3">
        {entries.map(([cat, total]) => (
          <div key={cat}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-gray-600 dark:text-gray-400 truncate pr-3 max-w-[60%]">
                {cat}
              </span>
              <span className="text-xs font-semibold text-gray-800 dark:text-gray-200 shrink-0">
                {formatCurrency(total)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
              <div
                className="h-2 rounded-full bg-blue-500 dark:bg-blue-400 transition-all duration-300"
                style={{ width: max > 0 ? `${(total / max) * 100}%` : '0%' }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main view
// ─────────────────────────────────────────────────────────────────────────────

export default function ExpenseLog() {
  const [activeTab, setActiveTab] = useState('expenses')

  // ── Expense state ─────────────────────────────────────────────────────────
  const [allExpenses, setAllExpenses] = useState([])
  const [loading, setLoading] = useState(true)
  const [filterYear, setFilterYear] = useState(String(CURRENT_YEAR))
  const [filterMonth, setFilterMonth] = useState('')
  const [expModalOpen, setExpModalOpen] = useState(false)
  const [expEditTarget, setExpEditTarget] = useState(null)
  const [expDeleteTarget, setExpDeleteTarget] = useState(null)

  // ── Subscription state ────────────────────────────────────────────────────
  const [subscriptions, setSubscriptions] = useState([])
  const [subLoading, setSubLoading] = useState(true)
  const [subYear, setSubYear] = useState(String(CURRENT_YEAR))
  const [subModalOpen, setSubModalOpen] = useState(false)
  const [subEditTarget, setSubEditTarget] = useState(null)
  const [subDeleteTarget, setSubDeleteTarget] = useState(null)

  // ── Data loading ──────────────────────────────────────────────────────────

  const loadExpenses = useCallback(async () => {
    setLoading(true)
    try {
      const all = await getExpenses()
      all.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
      setAllExpenses(all)
    } catch (err) {
      console.error('ExpenseLog: failed to load expenses', err)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadSubscriptions = useCallback(async () => {
    setSubLoading(true)
    try {
      const subs = await getSubscriptions(Number(subYear))
      subs.sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
      setSubscriptions(subs)
    } catch (err) {
      console.error('ExpenseLog: failed to load subscriptions', err)
    } finally {
      setSubLoading(false)
    }
  }, [subYear])

  useEffect(() => {
    loadExpenses()
  }, [loadExpenses])

  useEffect(() => {
    loadSubscriptions()
  }, [loadSubscriptions])

  // ── Expense filtering ─────────────────────────────────────────────────────

  const filtered = allExpenses.filter((exp) => {
    if (filterYear && exp.date && !exp.date.startsWith(filterYear)) return false
    if (filterMonth && exp.date && exp.date.slice(5, 7) !== filterMonth) return false
    return true
  })

  const nonTravelFiltered = filtered.filter((e) => !e.isTravel)
  const grandTotal = nonTravelFiltered.reduce((s, e) => s + (Number(e.amount) || 0), 0)

  const catTotals = {}
  for (const e of nonTravelFiltered) {
    catTotals[e.category] = (catTotals[e.category] || 0) + (Number(e.amount) || 0)
  }

  // ── Subscription totals ───────────────────────────────────────────────────

  const subAnnualTotal = subscriptions.reduce((s, sub) => s + (Number(sub.amount) || 0), 0)
  const subMonthlyAvg = subAnnualTotal / 12

  // ── Expense CRUD ──────────────────────────────────────────────────────────

  const handleExpSave = async (data) => {
    try {
      if (data.id != null) {
        await updateExpense(data)
      } else {
        await addExpense(data)
      }
      setExpModalOpen(false)
      setExpEditTarget(null)
      await loadExpenses()
    } catch (err) {
      console.error('ExpenseLog: save failed', err)
    }
  }

  const handleExpDelete = async () => {
    if (!expDeleteTarget) return
    try {
      await deleteExpense(expDeleteTarget.id)
      setExpDeleteTarget(null)
      await loadExpenses()
    } catch (err) {
      console.error('ExpenseLog: delete failed', err)
    }
  }

  // ── Subscription CRUD ─────────────────────────────────────────────────────

  const handleSubSave = async (data) => {
    try {
      if (data.id != null) {
        await updateSubscription(data)
      } else {
        await addSubscription(data)
      }
      setSubModalOpen(false)
      setSubEditTarget(null)
      await loadSubscriptions()
    } catch (err) {
      console.error('ExpenseLog: subscription save failed', err)
    }
  }

  const handleSubDelete = async () => {
    if (!subDeleteTarget) return
    try {
      await deleteSubscription(subDeleteTarget.id)
      setSubDeleteTarget(null)
      await loadSubscriptions()
    } catch (err) {
      console.error('ExpenseLog: subscription delete failed', err)
    }
  }

  const handleTogglePaid = async (sub) => {
    try {
      const updated = {
        ...sub,
        paidDate: sub.paidDate ? null : new Date().toISOString().slice(0, 10),
      }
      await updateSubscription(updated)
      await loadSubscriptions()
    } catch (err) {
      console.error('ExpenseLog: toggle paid failed', err)
    }
  }

  // ── Expense table columns ─────────────────────────────────────────────────

  const expColumns = [
    { key: 'date', label: 'Date', render: (v) => v || '\u2014' },
    { key: 'category', label: 'Category', render: (v) => v || '\u2014' },
    {
      key: 'description',
      label: 'Description',
      render: (v) => (
        <span className="block max-w-[180px] truncate" title={v}>
          {v}
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (v, row) => (
        <span
          className={
            row.isTravel
              ? 'line-through text-gray-400 dark:text-gray-500'
              : 'font-semibold text-gray-900 dark:text-white'
          }
        >
          {formatCurrency(v)}
        </span>
      ),
    },
    {
      key: 'isCpd',
      label: 'CPD',
      render: (v) =>
        v ? (
          <span className="inline-flex items-center rounded-full bg-green-100 dark:bg-green-900/30 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
            Yes
          </span>
        ) : (
          <span className="text-gray-400 dark:text-gray-600 text-xs">{'\u2014'}</span>
        ),
    },
    {
      key: 'isTravel',
      label: 'Travel',
      render: (v) =>
        v ? (
          <span className="inline-flex items-center rounded-full bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
            Yes
          </span>
        ) : (
          <span className="text-gray-400 dark:text-gray-600 text-xs">{'\u2014'}</span>
        ),
    },
    { key: 'paymentMethod', label: 'Payment', render: (v) => v || '\u2014' },
  ]

  // ── Subscription table columns ────────────────────────────────────────────

  const subColumns = [
    { key: 'name', label: 'Name', render: (v) => <span className="font-medium">{v}</span> },
    {
      key: 'category',
      label: 'Category',
      render: (v) => (
        <span className="inline-flex items-center rounded-full bg-blue-100 dark:bg-blue-900/30 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-400">
          {v}
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (v) => (
        <span className="font-semibold text-gray-900 dark:text-white">{formatCurrency(v)}</span>
      ),
    },
    { key: 'dueDate', label: 'Due Date', render: (v) => v || '\u2014' },
    {
      key: 'paidDate',
      label: 'Paid?',
      render: (v, row) => (
        <button
          onClick={(e) => {
            e.stopPropagation()
            handleTogglePaid(row)
          }}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
            v
              ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
          }`}
          title={v ? `Paid on ${v}` : 'Click to mark as paid'}
        >
          {v ? <Check size={12} aria-hidden="true" /> : null}
          {v ? 'Paid' : 'Unpaid'}
        </button>
      ),
    },
  ]

  // ── Tab styling helper ────────────────────────────────────────────────────

  const tabCls = (isActive) =>
    `px-5 py-2.5 text-sm font-semibold transition-colors ${
      isActive
        ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
        : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
    }`

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Expense Log</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Track business expenses and subscriptions. These feed into your P&amp;L automatically.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          {activeTab === 'expenses' && (
            <>
              <button
                onClick={() => exportCSV(filtered)}
                className="flex items-center gap-1.5 rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                <Download size={15} aria-hidden="true" />
                Export CSV
              </button>
              <button
                onClick={() => {
                  setExpEditTarget(null)
                  setExpModalOpen(true)
                }}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
              >
                <Plus size={16} aria-hidden="true" />
                Add Expense
              </button>
            </>
          )}
          {activeTab === 'subscriptions' && (
            <button
              onClick={() => {
                setSubEditTarget(null)
                setSubModalOpen(true)
              }}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
            >
              <Plus size={16} aria-hidden="true" />
              Add Subscription
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="flex gap-0" aria-label="Expense tabs">
          <button
            className={tabCls(activeTab === 'expenses')}
            onClick={() => setActiveTab('expenses')}
          >
            Expenses
          </button>
          <button
            className={tabCls(activeTab === 'subscriptions')}
            onClick={() => setActiveTab('subscriptions')}
          >
            Subscriptions
          </button>
        </nav>
      </div>

      {/* ─── EXPENSES TAB ─────────────────────────────────────────────────── */}
      {activeTab === 'expenses' && (
        <>
          {/* Business rule info box */}
          <div className="flex items-start gap-3 rounded-xl border border-yellow-300 dark:border-yellow-700 bg-yellow-50 dark:bg-yellow-900/20 px-4 py-3">
            <Info
              size={16}
              className="mt-0.5 shrink-0 text-yellow-600 dark:text-yellow-400"
              aria-hidden="true"
            />
            <p className="text-sm text-yellow-800 dark:text-yellow-300 leading-snug">
              Expenses marked as <strong>Travel</strong> are excluded from the Expense totals in
              P&amp;L and are instead counted via the Travel Log. This prevents double-counting.
            </p>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-4 items-end">
            <div>
              <label htmlFor="filter-year" className={FILTER_LABEL_CLS}>
                Year
              </label>
              <select
                id="filter-year"
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className={SELECT_CLS}
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filter-month" className={FILTER_LABEL_CLS}>
                Month
              </label>
              <select
                id="filter-month"
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className={SELECT_CLS}
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Category summary */}
          <CategorySummary expenses={filtered} />

          {/* Table card */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                {loading
                  ? 'Loading...'
                  : `${filtered.length} expense${filtered.length !== 1 ? 's' : ''}`}
              </h2>
              {!loading && nonTravelFiltered.length > 0 && (
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  Total (excl. travel):{' '}
                  <span className="font-bold text-gray-900 dark:text-white">
                    {formatCurrency(grandTotal)}
                  </span>
                </span>
              )}
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-16">
                <p className="text-sm text-gray-400 dark:text-gray-500">Loading expenses...</p>
              </div>
            ) : (
              <>
                <Table
                  columns={expColumns}
                  data={filtered}
                  onEdit={(row) => {
                    setExpEditTarget(row)
                    setExpModalOpen(true)
                  }}
                  onDelete={(row) => setExpDeleteTarget(row)}
                  emptyMessage="No expenses match the selected filters."
                />

                {nonTravelFiltered.length > 0 && (
                  <div className="border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-5 py-3">
                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                      Totals by category
                    </p>
                    <div className="flex flex-wrap gap-x-6 gap-y-1">
                      {Object.entries(catTotals)
                        .sort((a, b) => b[1] - a[1])
                        .map(([cat, total]) => (
                          <span key={cat} className="text-xs text-gray-600 dark:text-gray-400">
                            {cat}:{' '}
                            <span className="font-semibold text-gray-900 dark:text-white">
                              {formatCurrency(total)}
                            </span>
                          </span>
                        ))}
                      <span className="ml-auto text-xs font-bold text-gray-900 dark:text-white">
                        Grand total: {formatCurrency(grandTotal)}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}

      {/* ─── SUBSCRIPTIONS TAB ────────────────────────────────────────────── */}
      {activeTab === 'subscriptions' && (
        <>
          {/* Year filter */}
          <div>
            <label htmlFor="sub-filter-year" className={FILTER_LABEL_CLS}>
              Year
            </label>
            <select
              id="sub-filter-year"
              value={subYear}
              onChange={(e) => setSubYear(e.target.value)}
              className={SELECT_CLS}
            >
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <KPITile
              title="Total Annual Subscriptions"
              value={formatCurrency(subAnnualTotal)}
              color="blue"
            />
            <KPITile
              title="Monthly Average"
              value={formatCurrency(subMonthlyAvg)}
              color="purple"
            />
          </div>

          {/* Subscription table */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
              <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                {subLoading
                  ? 'Loading...'
                  : `${subscriptions.length} subscription${subscriptions.length !== 1 ? 's' : ''}`}
              </h2>
            </div>

            {subLoading ? (
              <div className="flex items-center justify-center py-16">
                <p className="text-sm text-gray-400 dark:text-gray-500">Loading subscriptions...</p>
              </div>
            ) : (
              <Table
                columns={subColumns}
                data={subscriptions}
                onEdit={(row) => {
                  setSubEditTarget(row)
                  setSubModalOpen(true)
                }}
                onDelete={(row) => setSubDeleteTarget(row)}
                emptyMessage="No subscriptions for the selected year."
              />
            )}
          </div>
        </>
      )}

      {/* Modals */}
      <ExpenseModal
        open={expModalOpen}
        onClose={() => {
          setExpModalOpen(false)
          setExpEditTarget(null)
        }}
        onSave={handleExpSave}
        initial={expEditTarget}
      />
      <SubscriptionModal
        open={subModalOpen}
        onClose={() => {
          setSubModalOpen(false)
          setSubEditTarget(null)
        }}
        onSave={handleSubSave}
        initial={subEditTarget}
      />
      <DeleteConfirm
        open={expDeleteTarget != null}
        onClose={() => setExpDeleteTarget(null)}
        onConfirm={handleExpDelete}
        item={expDeleteTarget}
        label="expense"
      />
      <DeleteConfirm
        open={subDeleteTarget != null}
        onClose={() => setSubDeleteTarget(null)}
        onConfirm={handleSubDelete}
        item={subDeleteTarget}
        label="subscription"
      />
    </div>
  )
}
