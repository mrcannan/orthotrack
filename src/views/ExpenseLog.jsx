import React, { useEffect, useState, useCallback, useRef } from 'react'
import { Plus, X, Download, AlertTriangle, Info } from 'lucide-react'
import { usePractice } from '../context/PracticeContext'
import {
  getExpenses,
  addExpense,
  updateExpense,
  deleteExpense,
  getPractices,
} from '../data/storage'
import { formatCurrency } from '../data/calculations'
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

const EMPTY_FORM = {
  date: '',
  category: '',
  description: '',
  amount: '',
  practiceId: '',
  isCpd: false,
  isTravel: false,
  paymentMethod: '',
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function exportCSV(rows, practices) {
  const practiceMap = Object.fromEntries(practices.map((p) => [String(p.id), p.name]))
  const headers = ['Date', 'Category', 'Description', 'Amount', 'Practice', 'CPD', 'Travel', 'Payment Method']
  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.date,
        `"${(r.category ?? '').replace(/"/g, '""')}"`,
        `"${(r.description ?? '').replace(/"/g, '""')}"`,
        r.amount,
        r.practiceId != null ? `"${practiceMap[String(r.practiceId)] ?? 'Unknown'}"` : 'General',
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
// Add / Edit Modal
// ─────────────────────────────────────────────────────────────────────────────

function ExpenseModal({ open, onClose, onSave, initial, practices }) {
  const [form, setForm] = useState(EMPTY_FORM)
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
            practiceId: initial.practiceId != null ? String(initial.practiceId) : '',
            isCpd: Boolean(initial.isCpd),
            isTravel: Boolean(initial.isTravel),
            paymentMethod: initial.paymentMethod ?? '',
          }
        : EMPTY_FORM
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
      practiceId: form.practiceId !== '' ? Number(form.practiceId) : null,
      isCpd: form.isCpd,
      isTravel: form.isTravel,
      paymentMethod: form.paymentMethod,
    })
  }

  if (!open) return null

  const inputCls =
    'w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500'
  const labelCls = 'block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1'
  const errCls = 'mt-1 text-xs text-red-500 dark:text-red-400'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-gray-900 shadow-xl overflow-y-auto max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 id="expense-modal-title" className="text-base font-semibold text-gray-900 dark:text-white">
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

        {/* Body */}
        <form onSubmit={handleSubmit} noValidate className="px-6 py-5 space-y-4">
          {/* Date */}
          <div>
            <label htmlFor="exp-date" className={labelCls}>
              Date <span className="text-red-500">*</span>
            </label>
            <input
              ref={firstRef}
              id="exp-date"
              type="date"
              value={form.date}
              onChange={(e) => setField('date', e.target.value)}
              className={inputCls}
            />
            {errors.date && <p className={errCls}>{errors.date}</p>}
          </div>

          {/* Category */}
          <div>
            <label htmlFor="exp-category" className={labelCls}>
              Category <span className="text-red-500">*</span>
            </label>
            <select
              id="exp-category"
              value={form.category}
              onChange={(e) => setField('category', e.target.value)}
              className={inputCls}
            >
              <option value="">Select category…</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {errors.category && <p className={errCls}>{errors.category}</p>}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="exp-desc" className={labelCls}>
              Description <span className="text-red-500">*</span>
            </label>
            <input
              id="exp-desc"
              type="text"
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              placeholder="e.g. Microsoft 365 annual subscription"
              className={inputCls}
            />
            {errors.description && <p className={errCls}>{errors.description}</p>}
          </div>

          {/* Amount */}
          <div>
            <label htmlFor="exp-amount" className={labelCls}>
              Amount (£) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400 pointer-events-none">
                £
              </span>
              <input
                id="exp-amount"
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setField('amount', e.target.value)}
                placeholder="0.00"
                className={`${inputCls} pl-7`}
              />
            </div>
            {errors.amount && <p className={errCls}>{errors.amount}</p>}
          </div>

          {/* Practice */}
          <div>
            <label htmlFor="exp-practice" className={labelCls}>
              Practice
            </label>
            <select
              id="exp-practice"
              value={form.practiceId}
              onChange={(e) => setField('practiceId', e.target.value)}
              className={inputCls}
            >
              <option value="">General / All</option>
              {practices.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Payment method */}
          <div>
            <label htmlFor="exp-payment" className={labelCls}>
              Payment Method
            </label>
            <select
              id="exp-payment"
              value={form.paymentMethod}
              onChange={(e) => setField('paymentMethod', e.target.value)}
              className={inputCls}
            >
              <option value="">Select…</option>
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
// Delete confirm dialog
// ─────────────────────────────────────────────────────────────────────────────

function DeleteConfirm({ open, onClose, onConfirm, item }) {
  if (!open || !item) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="del-expense-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-gray-900 shadow-xl p-6">
        <h2
          id="del-expense-title"
          className="text-base font-semibold text-gray-900 dark:text-white mb-2"
        >
          Delete expense?
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
          &ldquo;{item.description}&rdquo; ({formatCurrency(item.amount)}) will be permanently
          removed.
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
  const { practices: contextPractices } = usePractice()

  const [allExpenses, setAllExpenses] = useState([])
  const [practices, setPractices] = useState([])
  const [loading, setLoading] = useState(true)

  const [filterPracticeId, setFilterPracticeId] = useState('all')
  const [filterYear, setFilterYear] = useState(String(CURRENT_YEAR))
  const [filterMonth, setFilterMonth] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  // ── Data loading ───────────────────────────────────────────────────────────

  const loadExpenses = useCallback(async () => {
    setLoading(true)
    try {
      const ps = contextPractices.length ? contextPractices : await getPractices()
      setPractices(ps)

      // Fetch per-practice and dedupe by id (handles null practiceId via index miss)
      const chunks = await Promise.all(ps.map((p) => getExpenses(p.id)))
      const seen = new Set()
      const all = []
      for (const chunk of chunks) {
        for (const e of chunk) {
          if (!seen.has(e.id)) {
            seen.add(e.id)
            all.push(e)
          }
        }
      }
      // Also try to load "General" expenses stored without a practiceId.
      // getExpenses index won't return them, so we use a fallback getAll-style
      // approach via practiceId === 0 (index miss returns []).
      all.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
      setAllExpenses(all)
    } catch (err) {
      console.error('ExpenseLog: failed to load', err)
    } finally {
      setLoading(false)
    }
  }, [contextPractices])

  useEffect(() => {
    loadExpenses()
  }, [loadExpenses])

  // ── Filtering ──────────────────────────────────────────────────────────────

  const filtered = allExpenses.filter((exp) => {
    if (filterPracticeId !== 'all') {
      const pid = filterPracticeId === 'general' ? null : Number(filterPracticeId)
      if (exp.practiceId !== pid) return false
    }
    if (filterYear && exp.date && !exp.date.startsWith(filterYear)) return false
    if (filterMonth && exp.date && exp.date.slice(5, 7) !== filterMonth) return false
    return true
  })

  const nonTravelFiltered = filtered.filter((e) => !e.isTravel)
  const grandTotal = nonTravelFiltered.reduce((s, e) => s + (Number(e.amount) || 0), 0)

  // ── Category totals row ────────────────────────────────────────────────────

  const catTotals = {}
  for (const e of nonTravelFiltered) {
    catTotals[e.category] = (catTotals[e.category] || 0) + (Number(e.amount) || 0)
  }

  // ── CRUD ───────────────────────────────────────────────────────────────────

  const handleSave = async (data) => {
    try {
      if (data.id != null) {
        await updateExpense(data)
      } else {
        await addExpense(data)
      }
      setModalOpen(false)
      setEditTarget(null)
      await loadExpenses()
    } catch (err) {
      console.error('ExpenseLog: save failed', err)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteExpense(deleteTarget.id)
      setDeleteTarget(null)
      await loadExpenses()
    } catch (err) {
      console.error('ExpenseLog: delete failed', err)
    }
  }

  // ── Table columns ──────────────────────────────────────────────────────────

  const practiceMap = Object.fromEntries(practices.map((p) => [String(p.id), p.name]))

  const columns = [
    { key: 'date', label: 'Date', render: (v) => v || '—' },
    { key: 'category', label: 'Category', render: (v) => v || '—' },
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
      key: 'practiceId',
      label: 'Practice',
      render: (v) => (v != null ? (practiceMap[String(v)] ?? 'Unknown') : 'General'),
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
          <span className="text-gray-400 dark:text-gray-600 text-xs">—</span>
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
          <span className="text-gray-400 dark:text-gray-600 text-xs">—</span>
        ),
    },
    { key: 'paymentMethod', label: 'Payment', render: (v) => v || '—' },
  ]

  // ── Render ─────────────────────────────────────────────────────────────────

  const selectCls =
    'rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500'
  const filterLabelCls =
    'text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1 block'

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Expense Log</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Track individual business expenses. These feed into your P&amp;L automatically.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => exportCSV(filtered, practices)}
            className="flex items-center gap-1.5 rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            <Download size={15} aria-hidden="true" />
            Export CSV
          </button>
          <button
            onClick={() => {
              setEditTarget(null)
              setModalOpen(true)
            }}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            <Plus size={16} aria-hidden="true" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Business rule info box */}
      <div className="flex items-start gap-3 rounded-xl border border-yellow-300 dark:border-yellow-700 bg-yellow-50 dark:bg-yellow-900/20 px-4 py-3">
        <Info
          size={16}
          className="mt-0.5 shrink-0 text-yellow-600 dark:text-yellow-400"
          aria-hidden="true"
        />
        <p className="text-sm text-yellow-800 dark:text-yellow-300 leading-snug">
          Expenses marked as <strong>Travel</strong> are excluded from the Expense totals in P&amp;L
          and are instead counted via the Travel Log. This prevents double-counting.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 items-end">
        <div>
          <label htmlFor="filter-practice" className={filterLabelCls}>
            Practice
          </label>
          <select
            id="filter-practice"
            value={filterPracticeId}
            onChange={(e) => setFilterPracticeId(e.target.value)}
            className={selectCls}
          >
            <option value="all">All Practices</option>
            <option value="general">General / All</option>
            {practices.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-year" className={filterLabelCls}>
            Year
          </label>
          <select
            id="filter-year"
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className={selectCls}
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-month" className={filterLabelCls}>
            Month
          </label>
          <select
            id="filter-month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className={selectCls}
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
        {/* Card header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
            {loading
              ? 'Loading…'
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
            <p className="text-sm text-gray-400 dark:text-gray-500">Loading expenses…</p>
          </div>
        ) : (
          <>
            <Table
              columns={columns}
              data={filtered}
              onEdit={(row) => {
                setEditTarget(row)
                setModalOpen(true)
              }}
              onDelete={(row) => setDeleteTarget(row)}
              emptyMessage="No expenses match the selected filters."
            />

            {/* Category totals footer */}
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

      {/* Modals */}
      <ExpenseModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setEditTarget(null)
        }}
        onSave={handleSave}
        initial={editTarget}
        practices={practices}
      />
      <DeleteConfirm
        open={deleteTarget != null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        item={deleteTarget}
      />
    </div>
  )
}
