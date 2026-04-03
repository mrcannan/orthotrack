import React, { useEffect, useState, useCallback } from 'react'
import { Info, CheckCircle } from 'lucide-react'
import { usePractice } from '../context/PracticeContext'
import { getMonthlyTotals, saveMonthlyTotals } from '../data/storage'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const YEAR_OPTIONS = Array.from({ length: 11 }, (_, i) => 2020 + i)

const MONTH_OPTIONS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
]

const OVERHEAD_FIELDS = [
  { key: 'subscriptions', label: 'Subscriptions' },
  { key: 'indemnity', label: 'Indemnity' },
  { key: 'accountancy', label: 'Accountancy' },
  { key: 'training', label: 'Training' },
  { key: 'travel', label: 'Travel' },
  { key: 'homeOffice', label: 'Home Office' },
  { key: 'computer', label: 'Computer' },
  { key: 'clothing', label: 'Clothing' },
  { key: 'laundry', label: 'Laundry' },
  { key: 'telephone', label: 'Telephone' },
  { key: 'printing', label: 'Printing' },
  { key: 'donations', label: 'Donations' },
  { key: 'depreciation', label: 'Depreciation' },
]

const EMPTY_FORM = {
  nhsIncome: '',
  privateIncome: '',
  locumIncome: '',
  nhsLabFees: '',
  privateLabFees: '',
  therapistFees: '',
  nhsClawback: '',
  superannuation: '',
  subscriptions: '',
  indemnity: '',
  accountancy: '',
  training: '',
  travel: '',
  homeOffice: '',
  computer: '',
  clothing: '',
  laundry: '',
  telephone: '',
  printing: '',
  donations: '',
  depreciation: '',
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function SectionHeading({ children }) {
  return (
    <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3 mt-6 first:mt-0">
      {children}
    </h2>
  )
}

function CurrencyInput({ id, label, value, onChange, tooltip }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="flex items-center gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
      >
        {label}
        {tooltip && (
          <span
            title={tooltip}
            className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300 text-xs cursor-help"
            aria-label={tooltip}
          >
            ?
          </span>
        )}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400 dark:text-gray-500 text-sm">
          £
        </span>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0.00"
          className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-7 pr-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
        />
      </div>
    </div>
  )
}

function SelectField({ id, label, value, onChange, children }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
      >
        {children}
      </select>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main view
// ─────────────────────────────────────────────────────────────────────────────

export default function MonthlyInput() {
  const { practices } = usePractice()

  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [selectedPracticeId, setSelectedPracticeId] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [toast, setToast] = useState(false)
  const [saving, setSaving] = useState(false)

  // Pre-fill form when practice/year/month changes
  const loadRecord = useCallback(async () => {
    const id = parseInt(selectedPracticeId, 10)
    if (!id) {
      setForm(EMPTY_FORM)
      return
    }
    const record = await getMonthlyTotals(id, year, month)
    if (record) {
      setForm({
        nhsIncome: record.nhsIncome ?? '',
        privateIncome: record.privateIncome ?? '',
        locumIncome: record.locumIncome ?? '',
        nhsLabFees: record.nhsLabFees ?? '',
        privateLabFees: record.privateLabFees ?? '',
        therapistFees: record.therapistFees ?? '',
        nhsClawback: record.nhsClawback ?? '',
        superannuation: record.superannuation ?? '',
        subscriptions: record.subscriptions ?? '',
        indemnity: record.indemnity ?? '',
        accountancy: record.accountancy ?? '',
        training: record.training ?? '',
        travel: record.travel ?? '',
        homeOffice: record.homeOffice ?? '',
        computer: record.computer ?? '',
        clothing: record.clothing ?? '',
        laundry: record.laundry ?? '',
        telephone: record.telephone ?? '',
        printing: record.printing ?? '',
        donations: record.donations ?? '',
        depreciation: record.depreciation ?? '',
      })
    } else {
      setForm(EMPTY_FORM)
    }
  }, [selectedPracticeId, year, month])

  useEffect(() => {
    loadRecord()
  }, [loadRecord])

  function handleField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const practiceId = parseInt(selectedPracticeId, 10)
    if (!practiceId) return

    const numeric = {}
    for (const [key, val] of Object.entries(form)) {
      numeric[key] = val === '' ? 0 : parseFloat(val) || 0
    }

    setSaving(true)
    try {
      await saveMonthlyTotals({ practiceId, year, month, ...numeric })
      setToast(true)
      setTimeout(() => setToast(false), 2000)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
          Monthly Input
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Enter your raw monthly figures once per practice, per month.
        </p>
      </div>

      {/* Info banner */}
      <div className="flex gap-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 p-4 mb-6">
        <Info className="shrink-0 mt-0.5 text-indigo-500 dark:text-indigo-400" size={16} />
        <p className="text-sm text-indigo-700 dark:text-indigo-300">
          Expense Log and Travel Log entries are automatically included in your P&L — no need to
          re-enter them here.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        {/* Period + practice selectors */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <SelectField
            id="mi-practice"
            label="Practice"
            value={selectedPracticeId}
            onChange={setSelectedPracticeId}
          >
            <option value="">Select practice</option>
            {practices.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>

          <SelectField
            id="mi-year"
            label="Year"
            value={year}
            onChange={(v) => setYear(parseInt(v, 10))}
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </SelectField>

          <SelectField
            id="mi-month"
            label="Month"
            value={month}
            onChange={(v) => setMonth(parseInt(v, 10))}
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </SelectField>
        </div>

        {/* Turnover */}
        <SectionHeading>Turnover</SectionHeading>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CurrencyInput
            id="nhsIncome"
            label="NHS Income"
            value={form.nhsIncome}
            onChange={(v) => handleField('nhsIncome', v)}
          />
          <CurrencyInput
            id="privateIncome"
            label="Private Income"
            value={form.privateIncome}
            onChange={(v) => handleField('privateIncome', v)}
          />
          <CurrencyInput
            id="locumIncome"
            label="Locum Income"
            value={form.locumIncome}
            onChange={(v) => handleField('locumIncome', v)}
          />
        </div>

        {/* Cost of Sales */}
        <SectionHeading>Cost of Sales</SectionHeading>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <CurrencyInput
            id="nhsLabFees"
            label="NHS Lab Fees"
            value={form.nhsLabFees}
            onChange={(v) => handleField('nhsLabFees', v)}
          />
          <CurrencyInput
            id="privateLabFees"
            label="Private Lab Fees"
            value={form.privateLabFees}
            onChange={(v) => handleField('privateLabFees', v)}
          />
          <CurrencyInput
            id="therapistFees"
            label="Therapist Fees"
            value={form.therapistFees}
            onChange={(v) => handleField('therapistFees', v)}
          />
          <CurrencyInput
            id="nhsClawback"
            label="NHS Clawback"
            value={form.nhsClawback}
            onChange={(v) => handleField('nhsClawback', v)}
          />
          <CurrencyInput
            id="superannuation"
            label="Superannuation"
            value={form.superannuation}
            onChange={(v) => handleField('superannuation', v)}
            tooltip="Auto-deducted by NHS"
          />
        </div>

        {/* Overheads */}
        <SectionHeading>Overheads (Direct Monthly)</SectionHeading>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3 -mt-2">
          Enter amounts not already captured in your Expense Log or Travel Log: subscriptions,
          indemnity, accountancy, training, travel, home office, computer, clothing, laundry,
          telephone, printing, donations, depreciation.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {OVERHEAD_FIELDS.map(({ key, label }) => (
            <CurrencyInput
              key={key}
              id={key}
              label={label}
              value={form[key]}
              onChange={(v) => handleField(key, v)}
            />
          ))}
        </div>

        {/* Submit */}
        <div className="mt-8 flex items-center gap-4">
          <button
            type="submit"
            disabled={!selectedPracticeId || saving}
            className="rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed px-6 py-2.5 text-sm font-semibold text-white transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>

          {toast && (
            <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle size={16} />
              Saved ✓
            </span>
          )}
        </div>
      </form>
    </div>
  )
}
