import React, { useEffect, useState, useCallback, useRef } from 'react'
import { Plus, X, Download, Info, Plane, Hotel, Coffee, Receipt } from 'lucide-react'
import { getTravel, addTravel, updateTravel, deleteTravel, getCPD } from '../data/storage'
import { formatCurrency } from '../data/calculations'
import KPITile from '../components/common/KPITile'
import Table from '../components/common/Table'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const PAYMENT_METHODS = ['Amex', 'Business Account', 'Personal Account', 'Cash', 'Other']

const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - i)

const EMPTY_FORM = {
  date: '',
  courseName: '',
  location: '',
  travelCost: '',
  accommodationCost: '',
  subsistenceCost: '',
  paidWith: '',
  receiptUploaded: false,
  linkedCpdId: '',
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function entryTotal(entry) {
  return (
    (Number(entry.travelCost) || 0) +
    (Number(entry.accommodationCost) || 0) +
    (Number(entry.subsistenceCost) || 0)
  )
}

function exportCSV(rows, cpdEntries) {
  const cpdMap = Object.fromEntries(cpdEntries.map((c) => [String(c.id), c.title ?? c.courseName ?? `CPD ${c.id}`]))
  const headers = [
    'Date',
    'Course / Event',
    'Location',
    'Travel £',
    'Accommodation £',
    'Subsistence £',
    'Total £',
    'Paid With',
    'Receipt',
    'CPD Linked',
  ]
  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.date,
        `"${(r.courseName ?? '').replace(/"/g, '""')}"`,
        `"${(r.location ?? '').replace(/"/g, '""')}"`,
        Number(r.travelCost) || 0,
        Number(r.accommodationCost) || 0,
        Number(r.subsistenceCost) || 0,
        entryTotal(r).toFixed(2),
        r.paidWith || '',
        r.receiptUploaded ? 'Yes' : 'No',
        r.linkedCpdId ? (cpdMap[String(r.linkedCpdId)] ?? 'Yes') : 'No',
      ].join(',')
    ),
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `travel-log-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// ─────────────────────────────────────────────────────────────────────────────
// Add / Edit Modal
// ─────────────────────────────────────────────────────────────────────────────

function TravelModal({ open, onClose, onSave, initial, cpdEntries }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const firstRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setForm(
      initial
        ? {
            date: initial.date ?? '',
            courseName: initial.courseName ?? '',
            location: initial.location ?? '',
            travelCost: initial.travelCost != null ? String(initial.travelCost) : '',
            accommodationCost:
              initial.accommodationCost != null ? String(initial.accommodationCost) : '',
            subsistenceCost:
              initial.subsistenceCost != null ? String(initial.subsistenceCost) : '',
            paidWith: initial.paidWith ?? '',
            receiptUploaded: Boolean(initial.receiptUploaded),
            linkedCpdId: initial.linkedCpdId != null ? String(initial.linkedCpdId) : '',
          }
        : EMPTY_FORM
    )
    setErrors({})
    setTimeout(() => firstRef.current?.focus(), 50)
  }, [open, initial])

  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const autoTotal =
    (Number(form.travelCost) || 0) +
    (Number(form.accommodationCost) || 0) +
    (Number(form.subsistenceCost) || 0)

  const validate = () => {
    const e = {}
    if (!form.date) e.date = 'Date is required'
    if (!form.courseName.trim()) e.courseName = 'Course / event name is required'
    if (
      form.travelCost !== '' &&
      (isNaN(Number(form.travelCost)) || Number(form.travelCost) < 0)
    )
      e.travelCost = 'Enter a valid amount'
    if (
      form.accommodationCost !== '' &&
      (isNaN(Number(form.accommodationCost)) || Number(form.accommodationCost) < 0)
    )
      e.accommodationCost = 'Enter a valid amount'
    if (
      form.subsistenceCost !== '' &&
      (isNaN(Number(form.subsistenceCost)) || Number(form.subsistenceCost) < 0)
    )
      e.subsistenceCost = 'Enter a valid amount'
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
      courseName: form.courseName.trim(),
      location: form.location.trim(),
      travelCost: form.travelCost !== '' ? Number(form.travelCost) : 0,
      accommodationCost: form.accommodationCost !== '' ? Number(form.accommodationCost) : 0,
      subsistenceCost: form.subsistenceCost !== '' ? Number(form.subsistenceCost) : 0,
      paidWith: form.paidWith,
      receiptUploaded: form.receiptUploaded,
      linkedCpdId: form.linkedCpdId !== '' ? Number(form.linkedCpdId) : null,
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
      aria-labelledby="travel-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-gray-900 shadow-xl overflow-y-auto max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2
            id="travel-modal-title"
            className="text-base font-semibold text-gray-900 dark:text-white"
          >
            {initial ? 'Edit Travel Entry' : 'Add Travel Entry'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="px-6 py-5 space-y-4">
          {/* Date */}
          <div>
            <label htmlFor="tv-date" className={labelCls}>
              Date <span className="text-red-500">*</span>
            </label>
            <input
              ref={firstRef}
              id="tv-date"
              type="date"
              value={form.date}
              onChange={(e) => setField('date', e.target.value)}
              className={inputCls}
            />
            {errors.date && <p className={errCls}>{errors.date}</p>}
          </div>

          {/* Course / Event */}
          <div>
            <label htmlFor="tv-course" className={labelCls}>
              Course / Event Name <span className="text-red-500">*</span>
            </label>
            <input
              id="tv-course"
              type="text"
              value={form.courseName}
              onChange={(e) => setField('courseName', e.target.value)}
              placeholder="e.g. BDA Annual Conference 2025"
              className={inputCls}
            />
            {errors.courseName && <p className={errCls}>{errors.courseName}</p>}
          </div>

          {/* Location */}
          <div>
            <label htmlFor="tv-location" className={labelCls}>
              Location
            </label>
            <input
              id="tv-location"
              type="text"
              value={form.location}
              onChange={(e) => setField('location', e.target.value)}
              placeholder="e.g. Manchester Central"
              className={inputCls}
            />
          </div>

          {/* Costs — 3-column grid */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="tv-travel" className={labelCls}>
                Travel Cost (£)
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">
                  £
                </span>
                <input
                  id="tv-travel"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.travelCost}
                  onChange={(e) => setField('travelCost', e.target.value)}
                  placeholder="0.00"
                  className={`${inputCls} pl-6`}
                />
              </div>
              {errors.travelCost && <p className={errCls}>{errors.travelCost}</p>}
            </div>

            <div>
              <label htmlFor="tv-accom" className={labelCls}>
                Accommodation (£)
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">
                  £
                </span>
                <input
                  id="tv-accom"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.accommodationCost}
                  onChange={(e) => setField('accommodationCost', e.target.value)}
                  placeholder="0.00"
                  className={`${inputCls} pl-6`}
                />
              </div>
              {errors.accommodationCost && <p className={errCls}>{errors.accommodationCost}</p>}
            </div>

            <div>
              <label htmlFor="tv-sub" className={labelCls}>
                Subsistence (£)
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">
                  £
                </span>
                <input
                  id="tv-sub"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.subsistenceCost}
                  onChange={(e) => setField('subsistenceCost', e.target.value)}
                  placeholder="0.00"
                  className={`${inputCls} pl-6`}
                />
              </div>
              {errors.subsistenceCost && <p className={errCls}>{errors.subsistenceCost}</p>}
            </div>
          </div>

          {/* Auto-calculated total */}
          <div className="flex items-center justify-between rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 px-4 py-2.5">
            <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
              Total (auto-calculated)
            </span>
            <span className="text-sm font-bold text-blue-900 dark:text-blue-100">
              {formatCurrency(autoTotal)}
            </span>
          </div>

          {/* Paid With */}
          <div>
            <label htmlFor="tv-paid" className={labelCls}>
              Paid With
            </label>
            <select
              id="tv-paid"
              value={form.paidWith}
              onChange={(e) => setField('paidWith', e.target.value)}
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

          {/* Linked CPD */}
          <div>
            <label htmlFor="tv-cpd" className={labelCls}>
              Linked CPD Entry
            </label>
            <select
              id="tv-cpd"
              value={form.linkedCpdId}
              onChange={(e) => setField('linkedCpdId', e.target.value)}
              className={inputCls}
            >
              <option value="">Not linked</option>
              {cpdEntries.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.date ? `${c.date} — ` : ''}
                  {c.title ?? c.courseName ?? `CPD #${c.id}`}
                </option>
              ))}
            </select>
          </div>

          {/* Receipt uploaded */}
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.receiptUploaded}
              onChange={(e) => setField('receiptUploaded', e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">Receipt uploaded?</span>
          </label>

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
              {initial ? 'Save changes' : 'Add entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Delete confirm
// ─────────────────────────────────────────────────────────────────────────────

function DeleteConfirm({ open, onClose, onConfirm, item }) {
  if (!open || !item) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="del-travel-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-gray-900 shadow-xl p-6">
        <h2
          id="del-travel-title"
          className="text-base font-semibold text-gray-900 dark:text-white mb-2"
        >
          Delete travel entry?
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
          &ldquo;{item.courseName}&rdquo; ({formatCurrency(entryTotal(item))}) will be permanently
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
// Main view
// ─────────────────────────────────────────────────────────────────────────────

export default function TravelLog() {
  const [allEntries, setAllEntries] = useState([])
  const [cpdEntries, setCpdEntries] = useState([])
  const [loading, setLoading] = useState(true)

  const [filterYear, setFilterYear] = useState(String(CURRENT_YEAR))

  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  // ── Data loading ───────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [entries, cpd] = await Promise.all([getTravel(), getCPD()])
      // Sort newest first
      entries.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
      setAllEntries(entries)
      // Sort CPD by date descending for the dropdown
      cpd.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
      setCpdEntries(cpd)
    } catch (err) {
      console.error('TravelLog: failed to load', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // ── Filtering ──────────────────────────────────────────────────────────────

  const filtered = allEntries.filter((entry) => {
    if (filterYear && entry.date && !entry.date.startsWith(filterYear)) return false
    return true
  })

  // ── Summary totals ─────────────────────────────────────────────────────────

  const totalTravel = filtered.reduce((s, e) => s + (Number(e.travelCost) || 0), 0)
  const totalAccom = filtered.reduce((s, e) => s + (Number(e.accommodationCost) || 0), 0)
  const totalSubs = filtered.reduce((s, e) => s + (Number(e.subsistenceCost) || 0), 0)
  const grandTotal = totalTravel + totalAccom + totalSubs
  const cpdTotal = filtered
    .filter((e) => e.linkedCpdId != null)
    .reduce((s, e) => s + entryTotal(e), 0)

  // ── CRUD ───────────────────────────────────────────────────────────────────

  const handleSave = async (data) => {
    try {
      if (data.id != null) {
        await updateTravel(data)
      } else {
        await addTravel(data)
      }
      setModalOpen(false)
      setEditTarget(null)
      await loadData()
    } catch (err) {
      console.error('TravelLog: save failed', err)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteTravel(deleteTarget.id)
      setDeleteTarget(null)
      await loadData()
    } catch (err) {
      console.error('TravelLog: delete failed', err)
    }
  }

  // ── CPD lookup map ─────────────────────────────────────────────────────────

  const cpdMap = Object.fromEntries(
    cpdEntries.map((c) => [String(c.id), c.title ?? c.courseName ?? `CPD #${c.id}`])
  )

  // ── Table columns ──────────────────────────────────────────────────────────

  const columns = [
    { key: 'date', label: 'Date', render: (v) => v || '—' },
    {
      key: 'courseName',
      label: 'Course / Event',
      render: (v) => (
        <span className="block max-w-[180px] truncate font-medium text-gray-900 dark:text-white" title={v}>
          {v}
        </span>
      ),
    },
    {
      key: 'location',
      label: 'Location',
      render: (v) => (
        <span className="block max-w-[120px] truncate" title={v}>
          {v || '—'}
        </span>
      ),
    },
    {
      key: 'travelCost',
      label: 'Travel £',
      render: (v) =>
        Number(v) > 0 ? (
          <span className="font-medium">{formatCurrency(v)}</span>
        ) : (
          <span className="text-gray-400 dark:text-gray-600 text-xs">—</span>
        ),
    },
    {
      key: 'accommodationCost',
      label: 'Accom £',
      render: (v) =>
        Number(v) > 0 ? (
          <span className="font-medium">{formatCurrency(v)}</span>
        ) : (
          <span className="text-gray-400 dark:text-gray-600 text-xs">—</span>
        ),
    },
    {
      key: 'subsistenceCost',
      label: 'Subsistence £',
      render: (v) =>
        Number(v) > 0 ? (
          <span className="font-medium">{formatCurrency(v)}</span>
        ) : (
          <span className="text-gray-400 dark:text-gray-600 text-xs">—</span>
        ),
    },
    {
      key: 'id',
      label: 'Total £',
      render: (_, row) => (
        <span className="font-bold text-gray-900 dark:text-white">
          {formatCurrency(entryTotal(row))}
        </span>
      ),
    },
    { key: 'paidWith', label: 'Paid With', render: (v) => v || '—' },
    {
      key: 'receiptUploaded',
      label: 'Receipt',
      render: (v) =>
        v ? (
          <span className="inline-flex items-center rounded-full bg-green-100 dark:bg-green-900/30 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
            Yes
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-xs text-gray-500 dark:text-gray-400">
            No
          </span>
        ),
    },
    {
      key: 'linkedCpdId',
      label: 'CPD Linked',
      render: (v) =>
        v != null ? (
          <span
            className="inline-flex items-center rounded-full bg-blue-100 dark:bg-blue-900/30 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-400 max-w-[120px] truncate"
            title={cpdMap[String(v)] ?? ''}
          >
            {cpdMap[String(v)] ?? 'Linked'}
          </span>
        ) : (
          <span className="text-gray-400 dark:text-gray-600 text-xs">—</span>
        ),
    },
  ]

  // ── Render ─────────────────────────────────────────────────────────────────

  const selectCls =
    'rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500'

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Travel Log</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Log travel, accommodation and subsistence costs. Feeds into your P&amp;L automatically.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => exportCSV(filtered, cpdEntries)}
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
            Add Entry
          </button>
        </div>
      </div>

      {/* Info box */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20 px-4 py-3">
        <Info
          size={16}
          className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400"
          aria-hidden="true"
        />
        <p className="text-sm text-blue-800 dark:text-blue-300 leading-snug">
          All travel entries automatically feed into your P&amp;L under{' '}
          <strong>Travel, Accommodation &amp; Subsistence</strong>. CPD-linked entries also appear
          in your CPD Tracker costs.
        </p>
      </div>

      {/* Year filter */}
      <div>
        <label
          htmlFor="filter-year"
          className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1 block"
        >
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

      {/* Summary KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <KPITile
          title="Total Travel"
          value={formatCurrency(totalTravel)}
          icon={Plane}
          color="purple"
        />
        <KPITile
          title="Total Accommodation"
          value={formatCurrency(totalAccom)}
          icon={Hotel}
          color="amber"
        />
        <KPITile
          title="Total Subsistence"
          value={formatCurrency(totalSubs)}
          icon={Coffee}
          color="green"
        />
        <KPITile
          title="Grand Total"
          value={formatCurrency(grandTotal)}
          icon={Receipt}
          color="blue"
          subtitle="All entries combined"
        />
        <KPITile
          title="CPD-Related Total"
          value={formatCurrency(cpdTotal)}
          color="blue"
          subtitle="Linked to CPD entries"
        />
      </div>

      {/* Table card */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
            {loading
              ? 'Loading…'
              : `${filtered.length} entr${filtered.length !== 1 ? 'ies' : 'y'}`}
          </h2>
          {!loading && filtered.length > 0 && (
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Grand total:{' '}
              <span className="font-bold text-gray-900 dark:text-white">
                {formatCurrency(grandTotal)}
              </span>
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <p className="text-sm text-gray-400 dark:text-gray-500">Loading travel log…</p>
          </div>
        ) : (
          <Table
            columns={columns}
            data={filtered}
            onEdit={(row) => {
              setEditTarget(row)
              setModalOpen(true)
            }}
            onDelete={(row) => setDeleteTarget(row)}
            emptyMessage="No travel entries for the selected year."
          />
        )}
      </div>

      {/* Modals */}
      <TravelModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setEditTarget(null)
        }}
        onSave={handleSave}
        initial={editTarget}
        cpdEntries={cpdEntries}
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
