import React, { useEffect, useState, useCallback } from 'react'
import { Printer, Download, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePractice } from '../context/PracticeContext'
import { getMonthlyTotals, getExpenses, getTravel } from '../data/storage'
import { calcPandL, formatCurrency, monthName } from '../data/calculations'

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

const OVERHEAD_LABELS = {
  subscriptions: 'Subscriptions',
  indemnity: 'Indemnity',
  accountancy: 'Accountancy',
  training: 'Training',
  travel: 'Travel',
  clothing: 'Clothing',
  computer: 'Computer',
  homeOffice: 'Home Office',
  laundry: 'Laundry',
  telephone: 'Telephone',
  printing: 'Printing',
  donations: 'Donations',
  depreciation: 'Depreciation',
}

// ─────────────────────────────────────────────────────────────────────────────
// CSV export helper
// ─────────────────────────────────────────────────────────────────────────────

function buildCsvRows(pandl, period, practiceName) {
  const rows = [
    ['Dentist P&L Statement'],
    [`Period,${period}`],
    [`Practice,${practiceName}`],
    [],
    ['TURNOVER'],
    ['NHS Income', pandl.turnover.nhs],
    ['Private Income', pandl.turnover.private],
    ['Locum Income', pandl.turnover.locum],
    ['Total Turnover', pandl.turnover.total],
    [],
    ['COST OF SALES'],
    ['NHS Lab Fees', pandl.costOfSales.nhsLabFees],
    ['Private Lab Fees', pandl.costOfSales.privateLabFees],
    ['Therapist Fees', pandl.costOfSales.therapistFees],
    ['NHS Clawback', pandl.costOfSales.nhsClawback],
    ['Superannuation', pandl.costOfSales.superannuation],
    ['Total Cost of Sales', pandl.costOfSales.total],
    [],
    ['GROSS PROFIT', pandl.grossProfit],
    [],
    ['OVERHEADS'],
  ]

  for (const [key, label] of Object.entries(OVERHEAD_LABELS)) {
    const amount = pandl.overheads[key] ?? 0
    if (amount !== 0) rows.push([label, amount])
  }

  rows.push(
    ['Total Overheads', pandl.overheads.total],
    [],
    ['NET PROFIT / LOSS', pandl.netProfit],
  )

  return rows
    .map((r) =>
      r.length === 0
        ? ''
        : r
            .map((cell) => {
              const s = String(cell ?? '')
              return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s
            })
            .join(','),
    )
    .join('\n')
}

function downloadCsv(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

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

function PandLRow({ label, value, bold, indent, highlight, dimIfZero }) {
  const numericValue = Number(value) || 0
  const isDimmed = dimIfZero && numericValue === 0

  return (
    <div
      className={[
        'flex items-center justify-between py-2',
        indent ? 'pl-6' : '',
        bold ? 'font-semibold' : '',
        highlight
          ? 'rounded-md px-3 -mx-3 py-3'
          : 'border-b border-gray-100 dark:border-gray-800',
        isDimmed ? 'opacity-40' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span
        className={[
          highlight ? 'text-base' : 'text-sm',
          bold && !highlight ? 'text-gray-800 dark:text-gray-200' : '',
          !bold && !highlight ? 'text-gray-600 dark:text-gray-400' : '',
          highlight === 'green'
            ? 'text-emerald-700 dark:text-emerald-300'
            : highlight === 'red'
              ? 'text-red-700 dark:text-red-300'
              : highlight === 'gross'
                ? 'text-gray-900 dark:text-white'
                : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {label}
      </span>
      <span
        className={[
          highlight ? 'text-base font-bold' : 'text-sm',
          !highlight && bold ? 'font-semibold text-gray-900 dark:text-white' : '',
          !highlight && !bold ? 'text-gray-900 dark:text-white' : '',
          highlight === 'green'
            ? 'text-emerald-700 dark:text-emerald-300'
            : highlight === 'red'
              ? 'text-red-700 dark:text-red-300'
              : highlight === 'gross'
                ? 'text-gray-900 dark:text-white font-bold text-lg'
                : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {formatCurrency(value)}
      </span>
    </div>
  )
}

function SectionBlock({ title, children }) {
  return (
    <div className="mb-6">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-3">
        {title}
      </h2>
      <div>{children}</div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main view
// ─────────────────────────────────────────────────────────────────────────────

export default function PandL() {
  const { practices } = usePractice()

  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [selectedPracticeId, setSelectedPracticeId] = useState('')
  const [pandl, setPandl] = useState(null)
  const [hasData, setHasData] = useState(false)
  const [loading, setLoading] = useState(false)

  const selectedPractice = practices.find((p) => p.id === parseInt(selectedPracticeId, 10)) ?? null

  const loadData = useCallback(async () => {
    const practiceId = parseInt(selectedPracticeId, 10)
    if (!practiceId) {
      setPandl(null)
      setHasData(false)
      return
    }

    setLoading(true)
    try {
      const [monthlyTotals, expenses, travel] = await Promise.all([
        getMonthlyTotals(practiceId, year, month),
        getExpenses(practiceId),
        getTravel(),
      ])

      if (!monthlyTotals) {
        setPandl(null)
        setHasData(false)
        return
      }

      const result = calcPandL({ monthlyTotals, expenses, travel })
      setPandl(result)
      setHasData(true)
    } finally {
      setLoading(false)
    }
  }, [selectedPracticeId, year, month])

  useEffect(() => {
    loadData()
  }, [loadData])

  const practiceName = selectedPractice ? selectedPractice.name : 'All Practices'
  const period = `${monthName(month)} ${year}`

  function handleExportCsv() {
    if (!pandl) return
    const csv = buildCsvRows(pandl, period, practiceName)
    downloadCsv(csv, `PandL-${practiceName.replace(/\s+/g, '-')}-${year}-${String(month).padStart(2, '0')}.csv`)
  }

  const netProfitHighlight = pandl
    ? pandl.netProfit >= 0
      ? 'green'
      : 'red'
    : null

  const grossProfitHighlight = pandl
    ? pandl.grossProfit >= 0
      ? 'gross'
      : 'red'
    : null

  return (
    <div className="p-6 max-w-2xl mx-auto">
      {/* Page header */}
      <div className="mb-6 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
            Profit &amp; Loss
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Full P&amp;L statement for a selected period and practice.
          </p>
        </div>

        {/* Action buttons — always visible but only functional when data loaded */}
        <div className="flex items-center gap-2 print:hidden">
          <button
            onClick={handleExportCsv}
            disabled={!pandl}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Download size={14} />
            Export CSV
          </button>
          <button
            onClick={() => window.print()}
            disabled={!pandl}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Printer size={14} />
            Print
          </button>
        </div>
      </div>

      {/* Selectors */}
      <div className="grid grid-cols-3 gap-4 mb-8 print:hidden">
        <SelectField
          id="pl-practice"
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
          id="pl-year"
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
          id="pl-month"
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

      {/* Loading state */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <p className="text-sm text-gray-500 dark:text-gray-400">Loading…</p>
        </div>
      )}

      {/* Empty state */}
      {!loading && !hasData && selectedPracticeId && (
        <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-12 text-center">
          <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">
            No data found for{' '}
            <strong className="text-gray-700 dark:text-gray-300">
              {practiceName}
            </strong>{' '}
            in{' '}
            <strong className="text-gray-700 dark:text-gray-300">{period}</strong>.
          </p>
          <Link
            to="/monthly"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Go to Monthly Input
            <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {/* No practice selected */}
      {!loading && !selectedPracticeId && (
        <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-12 text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Select a practice to view the P&amp;L statement.
          </p>
        </div>
      )}

      {/* P&L Statement */}
      {!loading && hasData && pandl && (
        <div className="rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-6 print:border-0 print:p-0">
          {/* Statement header */}
          <div className="mb-6 pb-4 border-b border-gray-200 dark:border-gray-700 print:block">
            <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
              Profit &amp; Loss Statement
            </p>
            <p className="text-base font-semibold text-gray-900 dark:text-white">
              {practiceName}
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Period: {period}</p>
          </div>

          {/* TURNOVER */}
          <SectionBlock title="Turnover">
            <PandLRow label="NHS Income" value={pandl.turnover.nhs} indent dimIfZero />
            <PandLRow label="Private Income" value={pandl.turnover.private} indent dimIfZero />
            <PandLRow label="Locum Income" value={pandl.turnover.locum} indent dimIfZero />
            <PandLRow label="Total Turnover" value={pandl.turnover.total} bold />
          </SectionBlock>

          {/* COST OF SALES */}
          <SectionBlock title="Cost of Sales">
            <PandLRow label="NHS Lab Fees" value={pandl.costOfSales.nhsLabFees} indent dimIfZero />
            <PandLRow label="Private Lab Fees" value={pandl.costOfSales.privateLabFees} indent dimIfZero />
            <PandLRow label="Therapist Fees" value={pandl.costOfSales.therapistFees} indent dimIfZero />
            <PandLRow label="NHS Clawback" value={pandl.costOfSales.nhsClawback} indent dimIfZero />
            <PandLRow
              label="Superannuation"
              value={pandl.costOfSales.superannuation}
              indent
              dimIfZero
            />
            <PandLRow label="Total Cost of Sales" value={pandl.costOfSales.total} bold />
          </SectionBlock>

          {/* GROSS PROFIT */}
          <div
            className={[
              'rounded-lg px-4 py-4 mb-6',
              pandl.grossProfit >= 0
                ? 'bg-gray-50 dark:bg-gray-800'
                : 'bg-red-50 dark:bg-red-950/30',
            ].join(' ')}
          >
            <PandLRow
              label="Gross Profit"
              value={pandl.grossProfit}
              bold
              highlight={grossProfitHighlight}
            />
          </div>

          {/* OVERHEADS */}
          <SectionBlock title="Overheads">
            {Object.entries(OVERHEAD_LABELS).map(([key, label]) => (
              <PandLRow
                key={key}
                label={label}
                value={pandl.overheads[key] ?? 0}
                indent
                dimIfZero
              />
            ))}
            <PandLRow label="Total Overheads" value={pandl.overheads.total} bold />
          </SectionBlock>

          {/* NET PROFIT / LOSS */}
          <div
            className={[
              'rounded-lg px-4 py-4 mt-2',
              pandl.netProfit >= 0
                ? 'bg-emerald-50 dark:bg-emerald-950/30'
                : 'bg-red-50 dark:bg-red-950/30',
            ].join(' ')}
          >
            <PandLRow
              label={`Net ${pandl.netProfit >= 0 ? 'Profit' : 'Loss'}`}
              value={pandl.netProfit}
              bold
              highlight={netProfitHighlight}
            />
          </div>
        </div>
      )}
    </div>
  )
}
