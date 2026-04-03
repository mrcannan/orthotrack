import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { Info, ChevronDown, ChevronUp, Trash2, Pencil } from 'lucide-react'
import {
  getPension, savePension, getAllPension, remove,
} from '../data/storage'
import { calcPension, getPensionTier, formatCurrency, monthName } from '../data/calculations'
import TrafficLight from '../components/TrafficLight'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const CURRENT_YEAR = new Date().getFullYear()
const CURRENT_MONTH = new Date().getMonth() + 1

const YEARS = Array.from({ length: 8 }, (_, i) => CURRENT_YEAR - 3 + i)

const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  value: i + 1,
  label: monthName(i + 1),
}))

// 2023/24 NHS pension contribution tiers
const PENSION_TIERS = [
  { from: 0, to: 13245, rate: 5.1 },
  { from: 13246, to: 16831, rate: 5.7 },
  { from: 16832, to: 22878, rate: 6.1 },
  { from: 22879, to: 23948, rate: 6.8 },
  { from: 23949, to: 28223, rate: 7.7 },
  { from: 28224, to: 29179, rate: 8.8 },
  { from: 29180, to: 43805, rate: 9.8 },
  { from: 43806, to: 49245, rate: 10.0 },
  { from: 49246, to: 56163, rate: 11.6 },
  { from: 56164, to: 72030, rate: 12.5 },
  { from: 72031, to: Infinity, rate: 13.5 },
]

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function statusExplanation(status, difference) {
  const absDiff = Math.abs(difference)
  if (status === 'green') return 'Deduction matches expectation — no action needed.'
  if (status === 'amber') return `Small discrepancy of ${formatCurrency(absDiff)} detected. Check your payslip detail.`
  return `Significant discrepancy of ${formatCurrency(absDiff)}. Contact your NHS employer's payroll team.`
}

function fmt(val) {
  const n = Number(val)
  return isNaN(n) ? '—' : formatCurrency(n)
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared UI
// ─────────────────────────────────────────────────────────────────────────────

const inputCls =
  'w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400'

const selectCls = inputCls

function Field({ label, tooltip, children }) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label}
        {tooltip && (
          <span title={tooltip} className="cursor-help text-gray-400 dark:text-gray-500">
            <Info size={13} />
          </span>
        )}
      </label>
      {children}
    </div>
  )
}

function ResultRow({ label, value, bold, colorCls }) {
  return (
    <div className={`flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800 last:border-0 ${bold ? 'font-semibold' : ''}`}>
      <span className="text-sm text-gray-600 dark:text-gray-400">{label}</span>
      <span className={`text-sm ${colorCls || 'text-gray-900 dark:text-white'}`}>{value}</span>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Tier reference table (collapsible)
// ─────────────────────────────────────────────────────────────────────────────

function TierReference() {
  const [open, setOpen] = useState(false)

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 text-left"
      >
        <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
          NHS Pension Contribution Tiers 2023/24
        </span>
        {open ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
      </button>

      {open && (
        <div className="overflow-x-auto border-t border-gray-200 dark:border-gray-700">
          <table className="min-w-full text-sm divide-y divide-gray-100 dark:divide-gray-800">
            <thead className="bg-gray-50 dark:bg-gray-800">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  Annual Pensionable Pay
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  Contribution Rate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
              {PENSION_TIERS.map((tier, i) => (
                <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300">
                    {tier.to === Infinity
                      ? `Above ${formatCurrency(tier.from)}`
                      : `${formatCurrency(tier.from)} – ${formatCurrency(tier.to)}`}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-blue-700 dark:text-blue-300">
                    {tier.rate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Monthly History Table
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_DOT = {
  green: 'bg-green-500',
  amber: 'bg-amber-400',
  red: 'bg-red-500',
}

function HistoryTable({ records, onEdit, onDelete }) {
  if (records.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-400 dark:text-gray-500 text-sm">
        No pension records saved yet. Enter values above and click Save.
      </div>
    )
  }

  const sorted = [...records].sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year
    return b.month - a.month
  })

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800 text-sm">
        <thead className="bg-gray-50 dark:bg-gray-800 sticky top-0">
          <tr>
            {['Year', 'Month', 'Pensionable Pay', 'Rate', 'Expected', 'Actual', 'Difference', 'Status', ''].map((h) => (
              <th key={h}
                className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
          {sorted.map((rec) => {
            const result = calcPension({
              nhsPensionablePay: rec.nhsPensionablePay,
              contributionRate: rec.contributionRate,
              actualDeduction: rec.actualDeduction,
              errbo: rec.errbo,
            })
            const diffColor = result.status === 'green'
              ? 'text-green-600 dark:text-green-400'
              : result.status === 'amber'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-red-600 dark:text-red-400'

            return (
              <tr key={rec.id ?? `${rec.year}-${rec.month}`}
                className="hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{rec.year}</td>
                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{monthName(rec.month)}</td>
                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{fmt(rec.nhsPensionablePay)}</td>
                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{rec.contributionRate}%</td>
                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{fmt(result.expectedDeduction)}</td>
                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{fmt(rec.actualDeduction)}</td>
                <td className={`px-4 py-3 font-medium ${diffColor}`}>
                  {result.difference >= 0 ? '+' : ''}{fmt(result.difference)}
                </td>
                <td className="px-4 py-3">
                  <div className={`h-3 w-3 rounded-full ${STATUS_DOT[result.status] ?? 'bg-gray-400'}`} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onEdit(rec)}
                      className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                      aria-label="Edit"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      onClick={() => onDelete(rec)}
                      className="rounded-md p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                      aria-label="Delete"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export default function NHSPension() {
  // ── Form state ─────────────────────────────────────────────────────────────
  const [year, setYear] = useState(CURRENT_YEAR)
  const [month, setMonth] = useState(CURRENT_MONTH)
  const [nhsPensionablePay, setNhsPensionablePay] = useState('')
  const [rateMode, setRateMode] = useState('auto') // 'auto' | 'manual'
  const [manualRate, setManualRate] = useState('')
  const [actualDeduction, setActualDeduction] = useState('')
  const [errbo, setErrbo] = useState('')

  // ── Data state ─────────────────────────────────────────────────────────────
  const [history, setHistory] = useState([])
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState(false)

  const loadHistory = useCallback(async () => {
    const records = await getAllPension(year)
    setHistory(records)
  }, [year])

  useEffect(() => { loadHistory() }, [loadHistory])

  // ── When year/month changes, pre-fill from saved record ─────────────────────
  useEffect(() => {
    getPension(year, month).then((rec) => {
      if (rec) {
        setNhsPensionablePay(String(rec.nhsPensionablePay ?? ''))
        setActualDeduction(String(rec.actualDeduction ?? ''))
        setErrbo(String(rec.errbo ?? ''))
        if (rec.rateMode === 'manual') {
          setRateMode('manual')
          setManualRate(String(rec.contributionRate ?? ''))
        } else {
          setRateMode('auto')
          setManualRate('')
        }
      } else {
        setNhsPensionablePay('')
        setActualDeduction('')
        setErrbo('')
        setRateMode('auto')
        setManualRate('')
      }
    })
  }, [year, month])

  // ── Derived calculations ───────────────────────────────────────────────────
  const monthlyPay = Number(nhsPensionablePay) || 0
  const annualPay = monthlyPay * 12
  const autoRate = getPensionTier(annualPay)
  const effectiveRate = rateMode === 'manual' ? (Number(manualRate) || 0) : autoRate

  const result = useMemo(() => calcPension({
    nhsPensionablePay: monthlyPay,
    contributionRate: effectiveRate,
    actualDeduction: Number(actualDeduction) || 0,
    errbo: Number(errbo) || 0,
  }), [monthlyPay, effectiveRate, actualDeduction, errbo])

  const differenceColor =
    result.status === 'green' ? 'text-green-600 dark:text-green-400' :
    result.status === 'amber' ? 'text-amber-600 dark:text-amber-400' :
    'text-red-600 dark:text-red-400'

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true)
    try {
      await savePension({
        year, month,
        nhsPensionablePay: monthlyPay,
        contributionRate: effectiveRate,
        rateMode,
        actualDeduction: Number(actualDeduction) || 0,
        errbo: Number(errbo) || 0,
      })
      setSavedMsg(true)
      setTimeout(() => setSavedMsg(false), 2500)
      await loadHistory()
    } finally {
      setSaving(false)
    }
  }

  const handleEditRecord = (rec) => {
    setYear(rec.year)
    setMonth(rec.month)
    // useEffect above will repopulate fields
  }

  const handleDeleteRecord = async (rec) => {
    if (!window.confirm(`Delete pension record for ${monthName(rec.month)} ${rec.year}?`)) return
    await remove('pension', rec.id)
    loadHistory()
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">NHS Pension Checker</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          Validate your monthly NHS superannuation deductions against expected contribution rates
        </p>
      </div>

      {/* ── Calculator Card ─────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm space-y-5">
        <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100">
          Monthly Calculator
        </h2>

        {/* Year + Month row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Field label="Year">
            <select className={selectCls} value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </Field>
          <Field label="Month">
            <select className={selectCls} value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="NHS Pensionable Pay (£/month)">
              <input
                type="number"
                className={inputCls}
                step="0.01"
                min="0"
                value={nhsPensionablePay}
                onChange={(e) => setNhsPensionablePay(e.target.value)}
                placeholder="e.g. 4500.00"
              />
            </Field>
          </div>
        </div>

        {/* Contribution Rate row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Contribution Rate
            </label>
            <div className="flex rounded-lg border border-gray-300 dark:border-gray-600 overflow-hidden">
              {[
                { id: 'auto', label: 'Auto' },
                { id: 'manual', label: 'Manual' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRateMode(opt.id)}
                  className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
                    rateMode === opt.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {rateMode === 'auto' && monthlyPay > 0 && (
              <div className="mt-2 flex items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-700 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
                  {autoRate}%
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  based on £{formatCurrency(annualPay)}/yr annualised
                </span>
              </div>
            )}

            {rateMode === 'manual' && (
              <input
                type="number"
                className={`${inputCls} mt-2`}
                step="0.1"
                min="0"
                max="20"
                value={manualRate}
                onChange={(e) => setManualRate(e.target.value)}
                placeholder="e.g. 9.8"
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Actual Superannuation Deducted (£)">
              <input
                type="number"
                className={inputCls}
                step="0.01"
                min="0"
                value={actualDeduction}
                onChange={(e) => setActualDeduction(e.target.value)}
                placeholder="From payslip"
              />
            </Field>

            <Field label="ERRBO / Added Pension (£)" tooltip="Early Retirement Reduction Buy Out — additional voluntary NHS pension contributions">
              <input
                type="number"
                className={inputCls}
                step="0.01"
                min="0"
                value={errbo}
                onChange={(e) => setErrbo(e.target.value)}
                placeholder="0.00 (optional)"
              />
            </Field>
          </div>
        </div>

        {/* ── Results Panel ──────────────────────────────────────────────────── */}
        {monthlyPay > 0 && (
          <div className="rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">Results</h3>

            <ResultRow
              label={`Expected Superannuation (${effectiveRate}%)`}
              value={formatCurrency(result.expectedSuperannuation)}
            />
            <ResultRow
              label="Net Pensionable Earnings"
              value={formatCurrency(result.netPensionableEarnings)}
            />
            {Number(errbo) > 0 && (
              <ResultRow
                label="ERRBO / Added Pension"
                value={formatCurrency(Number(errbo))}
              />
            )}
            <ResultRow
              label="Expected Total Deduction"
              value={formatCurrency(result.expectedDeduction)}
            />
            <ResultRow
              label="Actual Deduction (payslip)"
              value={formatCurrency(Number(actualDeduction) || 0)}
            />
            <div className={`flex items-center justify-between py-2 font-semibold text-base border-t border-gray-200 dark:border-gray-600 mt-1 pt-3`}>
              <span className="text-gray-700 dark:text-gray-200">Difference</span>
              <span className={differenceColor}>
                {result.difference >= 0 ? '+' : ''}{formatCurrency(result.difference)}
              </span>
            </div>

            <div className="pt-2">
              <TrafficLight
                status={result.status}
                label={
                  result.status === 'green' ? 'Pension deduction correct'
                  : result.status === 'amber' ? 'Minor discrepancy'
                  : 'Significant discrepancy'
                }
                detail={statusExplanation(result.status, result.difference)}
              />
            </div>
          </div>
        )}

        {/* Save button */}
        <div className="flex items-center justify-end gap-3">
          {savedMsg && (
            <span className="text-sm text-green-600 dark:text-green-400 font-medium">
              Saved successfully
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={saving || monthlyPay === 0}
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? 'Saving…' : `Save ${monthName(month)} ${year}`}
          </button>
        </div>
      </div>

      {/* ── Monthly History ──────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="font-semibold text-gray-900 dark:text-white">
            Monthly History — {year}
          </h2>
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-500 dark:text-gray-400">View year:</label>
            <select
              className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 py-1 text-sm text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>
        <HistoryTable
          records={history}
          onEdit={handleEditRecord}
          onDelete={handleDeleteRecord}
        />
      </div>

      {/* ── Tier Reference ────────────────────────────────────────────────────── */}
      <TierReference />
    </div>
  )
}
