import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import {
  Calculator,
  Send,
  ChevronDown,
  ChevronRight,
  Link2,
  Unlink2,
  CheckCircle2,
  AlertTriangle,
  Info,
  Loader2,
  Trash2,
} from 'lucide-react'

import { getAllMonthlyTotals, getExpenses, getTravel, getAllSettings } from '../data/storage'
import { calcTax, calcMTDQuarter, calcPandL, currentTaxYear, formatCurrency } from '../data/calculations'
import { buildAuthUrl, exchangeCode, clearTokens, isAuthenticated } from '../api/hmrc/auth'
import {
  listBusinesses,
  submitQuarterlyUpdate,
  getSubmissionHistory,
  addToSubmissionHistory,
} from '../api/hmrc/mtd'
import { getConfig } from '../api/hmrc/config'

// ─── Constants ────────────────────────────────────────────────────────────────

const TAX_YEARS = [
  '2020/21', '2021/22', '2022/23', '2023/24', '2024/25', '2025/26', '2026/27',
]

const DEFAULT_BANDS = {
  personalAllowance: 12570,
  basicRateLimit: 50270,
  higherRateLimit: 125140,
  basicRate: 20,
  higherRate: 40,
  additionalRate: 45,
  niLower: 12570,
  niUpper: 50270,
  niClass4Main: 9,
  niClass4Upper: 2,
  niClass2Weekly: 3.45,
}

const QUARTER_OPTIONS = [
  { value: 1, label: 'Q1: Apr – Jun' },
  { value: 2, label: 'Q2: Jul – Sep' },
  { value: 3, label: 'Q3: Oct – Dec' },
  { value: 4, label: 'Q4: Jan – Mar' },
]

const MTD_TAX_YEARS = [
  { label: '2024/25', startYear: 2024 },
  { label: '2025/26', startYear: 2025 },
  { label: '2026/27', startYear: 2026 },
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

function taxYearToCalendar(taxYear) {
  // '2024/25' → 2024
  const parts = taxYear.split('/')
  return parseInt(parts[0], 10)
}

function parseNIInput(val) {
  const n = parseFloat(val)
  return isNaN(n) ? 0 : n
}

// ─── Tab Button ───────────────────────────────────────────────────────────────

function TabButton({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
        active
          ? 'bg-blue-600 text-white shadow-sm'
          : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
      }`}
    >
      {children}
    </button>
  )
}

// ─── Section card ─────────────────────────────────────────────────────────────

function Card({ children, className = '' }) {
  return (
    <div
      className={`rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/50 p-5 shadow-sm ${className}`}
    >
      {children}
    </div>
  )
}

// ─── Input field ─────────────────────────────────────────────────────────────

function Field({ label, children, hint }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">{hint}</p>}
    </div>
  )
}

function NumInput({ value, onChange, prefix, min, step = '1', className = '' }) {
  return (
    <div className="relative">
      {prefix && (
        <span className="absolute inset-y-0 left-3 flex items-center text-gray-400 dark:text-gray-500 text-sm pointer-events-none">
          {prefix}
        </span>
      )}
      <input
        type="number"
        min={min}
        step={step}
        value={value}
        onChange={onChange}
        className={`w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white py-2 pr-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${prefix ? 'pl-7' : 'pl-3'} ${className}`}
      />
    </div>
  )
}

// ─── Tax Calculator Tab ───────────────────────────────────────────────────────

function TaxCalculatorTab() {
  const [taxYear, setTaxYear] = useState(currentTaxYear())
  const [annualProfit, setAnnualProfit] = useState('')
  const [pensionContribs, setPensionContribs] = useState('')
  const [useHomeOffice, setUseHomeOffice] = useState(false)
  const [investSlider, setInvestSlider] = useState(10)
  const [bandsOpen, setBandsOpen] = useState(false)
  const [bands, setBands] = useState(DEFAULT_BANDS)
  const [bandEditing, setBandEditing] = useState({})
  const [autoFilled, setAutoFilled] = useState(false)

  // Auto-fill profit from stored P&L
  useEffect(() => {
    const year = taxYearToCalendar(taxYear)
    Promise.all([getAllMonthlyTotals(year), getExpenses(null).catch(() => []), getTravel()]).then(
      ([monthlyTotals, expenses, travel]) => {
        if (monthlyTotals.length > 0) {
          const agg = monthlyTotals.reduce(
            (acc, r) => {
              acc.nhsIncome += Number(r.nhsIncome) || 0
              acc.privateIncome += Number(r.privateIncome) || 0
              acc.locumIncome += Number(r.locumIncome) || 0
              acc.nhsLabFees += Number(r.nhsLabFees) || 0
              acc.privateLabFees += Number(r.privateLabFees) || 0
              acc.therapistFees += Number(r.therapistFees) || 0
              acc.nhsClawback += Number(r.nhsClawback) || 0
              acc.superannuation += Number(r.superannuation) || 0
              return acc
            },
            { nhsIncome: 0, privateIncome: 0, locumIncome: 0, nhsLabFees: 0, privateLabFees: 0, therapistFees: 0, nhsClawback: 0, superannuation: 0 },
          )
          const pl = calcPandL({ monthlyTotals: agg, expenses: expenses || [], travel: travel || [] })
          if (!autoFilled && annualProfit === '') {
            setAnnualProfit(pl.netProfit.toFixed(2))
            setAutoFilled(true)
          }
        }
      },
    ).catch(() => {})

    getAllSettings().then((s) => {
      if (!autoFilled && s?.personalPension) {
        setPensionContribs(String(s.personalPension))
      }
    }).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taxYear])

  const profit = parseNIInput(annualProfit)
  const pension = parseNIInput(pensionContribs)

  const result = useMemo(
    () => calcTax({ annualProfit: profit, pensionContributions: pension, useHomeAsOffice: useHomeOffice }),
    [profit, pension, useHomeOffice],
  )

  // Adjusted monthly investment using slider
  const monthlyInvestment = useMemo(
    () => (Math.max(profit - result.totalTaxAndNI, 0) * (investSlider / 100)) / 12,
    [profit, result.totalTaxAndNI, investSlider],
  )

  function toggleBandEdit(key) {
    setBandEditing((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  function updateBand(key, val) {
    setBands((prev) => ({ ...prev, [key]: parseFloat(val) || 0 }))
  }

  const bandRows = [
    { key: 'personalAllowance', label: 'Personal Allowance', suffix: '' },
    { key: 'basicRateLimit', label: 'Basic Rate Limit', suffix: '' },
    { key: 'higherRateLimit', label: 'Higher Rate Limit', suffix: '' },
    { key: 'basicRate', label: 'Basic Rate', suffix: '%' },
    { key: 'higherRate', label: 'Higher Rate', suffix: '%' },
    { key: 'additionalRate', label: 'Additional Rate', suffix: '%' },
    { key: 'niLower', label: 'NI Lower Threshold', suffix: '' },
    { key: 'niUpper', label: 'NI Upper Threshold', suffix: '' },
    { key: 'niClass4Main', label: 'NI Class 4 Main', suffix: '%' },
    { key: 'niClass4Upper', label: 'NI Class 4 Upper', suffix: '%' },
    { key: 'niClass2Weekly', label: 'NI Class 2 (£/week)', suffix: '' },
  ]

  return (
    <div className="space-y-5">
      {/* Tax Year Selector */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Tax Year
            </label>
            <select
              value={taxYear}
              onChange={(e) => { setTaxYear(e.target.value); setAutoFilled(false) }}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {TAX_YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 mt-4 sm:mt-0">
            <Info size={14} className="text-blue-400 shrink-0" />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Profit auto-filled from P&amp;L data for this year
            </p>
          </div>
        </div>
      </Card>

      {/* Inputs */}
      <Card>
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">Inputs</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Annual Profit (£)" hint="Editable — auto-filled from P&L">
            <NumInput value={annualProfit} onChange={(e) => setAnnualProfit(e.target.value)} prefix="£" min="0" step="0.01" />
          </Field>
          <Field label="Pension Contributions (£)" hint="NHS pension + personal pension">
            <NumInput value={pensionContribs} onChange={(e) => setPensionContribs(e.target.value)} prefix="£" min="0" step="0.01" />
          </Field>
          <Field label="Use Home as Office">
            <label className="flex items-center gap-3 mt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={useHomeOffice}
                onChange={(e) => setUseHomeOffice(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                Apply £312/year flat rate relief
              </span>
            </label>
          </Field>
        </div>
      </Card>

      {/* Tax Bands — collapsible */}
      <Card>
        <button
          onClick={() => setBandsOpen((o) => !o)}
          className="flex items-center justify-between w-full text-left"
        >
          <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
            Tax Bands (2024/25 defaults)
          </span>
          {bandsOpen ? (
            <ChevronDown size={16} className="text-gray-400" />
          ) : (
            <ChevronRight size={16} className="text-gray-400" />
          )}
        </button>
        {bandsOpen && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-700">
                  <th className="pb-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400">Band</th>
                  <th className="pb-2 text-right text-xs font-medium text-gray-500 dark:text-gray-400">Value</th>
                  <th className="pb-2 text-right text-xs font-medium text-gray-500 dark:text-gray-400">Override</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {bandRows.map(({ key, label, suffix }) => (
                  <tr key={key}>
                    <td className="py-2 text-gray-600 dark:text-gray-400">{label}</td>
                    <td className="py-2 text-right">
                      {bandEditing[key] ? (
                        <input
                          type="number"
                          value={bands[key]}
                          onChange={(e) => updateBand(key, e.target.value)}
                          className="w-28 rounded border border-blue-400 bg-white dark:bg-gray-700 text-gray-900 dark:text-white px-2 py-1 text-sm text-right focus:outline-none"
                        />
                      ) : (
                        <span className="font-medium text-gray-900 dark:text-white">
                          {suffix === '%' ? `${bands[key]}%` : `£${bands[key].toLocaleString()}`}
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        onClick={() => toggleBandEdit(key)}
                        className="text-xs text-blue-500 hover:text-blue-700 dark:hover:text-blue-300"
                      >
                        {bandEditing[key] ? 'Done' : 'Override'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Results */}
      <Card>
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
          Tax Breakdown — {taxYear}
        </h2>

        <div className="space-y-1 text-sm">
          {[
            { label: 'Personal Allowance', value: formatCurrency(result.personalAllowance) },
            { label: 'Taxable Income', value: formatCurrency(result.taxableIncome) },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between py-1.5 border-b border-gray-100 dark:border-gray-700">
              <span className="text-gray-600 dark:text-gray-400">{label}</span>
              <span className="font-medium text-gray-900 dark:text-white">{value}</span>
            </div>
          ))}
        </div>

        {/* Income Tax breakdown */}
        <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mt-4 mb-2">
          Income Tax
        </h3>
        <div className="rounded-lg overflow-hidden border border-gray-100 dark:border-gray-700 mb-4">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-700/50">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400">Band</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 dark:text-gray-400">Tax</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              <tr>
                <td className="px-3 py-2 text-gray-600 dark:text-gray-400">Basic Rate (20%)</td>
                <td className="px-3 py-2 text-right font-medium text-gray-900 dark:text-white">{formatCurrency(result.incomeTax.basic)}</td>
              </tr>
              <tr>
                <td className="px-3 py-2 text-gray-600 dark:text-gray-400">Higher Rate (40%)</td>
                <td className="px-3 py-2 text-right font-medium text-gray-900 dark:text-white">{formatCurrency(result.incomeTax.higher)}</td>
              </tr>
              <tr>
                <td className="px-3 py-2 text-gray-600 dark:text-gray-400">Additional Rate (45%)</td>
                <td className="px-3 py-2 text-right font-medium text-gray-900 dark:text-white">{formatCurrency(result.incomeTax.additional)}</td>
              </tr>
              <tr className="bg-gray-50 dark:bg-gray-700/50">
                <td className="px-3 py-2 font-semibold text-gray-800 dark:text-gray-200">Total Income Tax</td>
                <td className="px-3 py-2 text-right font-semibold text-gray-900 dark:text-white">{formatCurrency(result.incomeTax.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* NI */}
        <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2">
          National Insurance
        </h3>
        <div className="space-y-1 text-sm mb-4">
          {[
            { label: 'NI Class 4', value: formatCurrency(result.ni.class4) },
            { label: 'NI Class 2', value: formatCurrency(result.ni.class2) },
            { label: 'Total NI', value: formatCurrency(result.ni.total), bold: true },
          ].map(({ label, value, bold }) => (
            <div
              key={label}
              className={`flex justify-between py-1.5 border-b border-gray-100 dark:border-gray-700 ${bold ? 'font-semibold' : ''}`}
            >
              <span className={bold ? 'text-gray-800 dark:text-gray-200' : 'text-gray-600 dark:text-gray-400'}>
                {label}
              </span>
              <span className={bold ? 'text-gray-900 dark:text-white' : 'font-medium text-gray-900 dark:text-white'}>
                {value}
              </span>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="flex justify-between py-2 border-t-2 border-gray-300 dark:border-gray-600">
          <span className="font-bold text-gray-900 dark:text-white">Total Tax &amp; NI</span>
          <span className="font-bold text-gray-900 dark:text-white">{formatCurrency(result.totalTaxAndNI)}</span>
        </div>
        <div className="flex justify-between py-1.5 text-sm">
          <span className="text-gray-600 dark:text-gray-400">Effective Rate</span>
          <span className="font-semibold text-gray-900 dark:text-white">{result.effectiveRate.toFixed(1)}%</span>
        </div>

        {/* Suggestion cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
          <div className="rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400 mb-1">
              Suggested Monthly Tax Saving
            </p>
            <p className="text-2xl font-bold text-blue-800 dark:text-blue-200">
              {formatCurrency(result.suggestedMonthlySaving)}
            </p>
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">Set aside monthly to cover your tax bill</p>
          </div>
          <div className="rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-green-700 dark:text-green-400 mb-1">
              Suggested Monthly Investment
            </p>
            <p className="text-2xl font-bold text-green-800 dark:text-green-200">
              {formatCurrency(monthlyInvestment)}
            </p>
            <p className="text-xs text-green-600 dark:text-green-400 mt-1">
              {investSlider}% of net profit ÷ 12
            </p>
          </div>
        </div>

        {/* Investment slider */}
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Private Earnings Investment Rate: {investSlider}%
          </label>
          <input
            type="range"
            min={0}
            max={30}
            step={1}
            value={investSlider}
            onChange={(e) => setInvestSlider(Number(e.target.value))}
            className="w-full accent-green-500"
          />
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
            Formula: (Net Profit after tax × {investSlider}%) ÷ 12 = {formatCurrency(monthlyInvestment)}/month
          </p>
        </div>

        {/* Disclaimer */}
        <div className="mt-5 flex gap-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3">
          <AlertTriangle size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 dark:text-amber-400">
            These are estimates only. Consult a qualified accountant for your personal tax position.
          </p>
        </div>
      </Card>
    </div>
  )
}

// ─── MTD Submission Tab ───────────────────────────────────────────────────────

function MTDSubmissionTab() {
  const [authenticated, setAuthenticated] = useState(isAuthenticated())
  const [clientId, setClientId] = useState(() => localStorage.getItem('hmrc_client_id') || '')
  const [nino, setNino] = useState(() => localStorage.getItem('hmrc_nino') || '')
  const [mode, setMode] = useState(() => localStorage.getItem('hmrc_mode') || 'sandbox')
  const [taxYearIndex, setTaxYearIndex] = useState(0)
  const [quarter, setQuarter] = useState(1)
  const [businesses, setBusinesses] = useState([])
  const [businessId, setBusinessId] = useState('')
  const [preview, setPreview] = useState(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitResult, setSubmitResult] = useState(null)
  const [submitError, setSubmitError] = useState(null)
  const [history, setHistory] = useState(() => getSubmissionHistory())
  const [exchanging, setExchanging] = useState(false)

  const config = getConfig()
  const selectedTaxYear = MTD_TAX_YEARS[taxYearIndex]

  // Handle OAuth callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const state = params.get('state')
    if (code && state && clientId) {
      setExchanging(true)
      exchangeCode({ code, state, clientId })
        .then(() => {
          setAuthenticated(true)
          // Remove query params from URL
          window.history.replaceState({}, '', window.location.pathname)
        })
        .catch((err) => {
          console.error('HMRC OAuth exchange failed:', err)
        })
        .finally(() => setExchanging(false))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load businesses when authenticated + nino changes
  useEffect(() => {
    if (!authenticated || !nino || !clientId) return
    listBusinesses({ clientId, nino })
      .then((list) => {
        setBusinesses(list)
        if (list.length > 0) setBusinessId(list[0].businessId)
      })
      .catch(() => {})
  }, [authenticated, nino, clientId])

  function saveClientId(val) {
    setClientId(val)
    localStorage.setItem('hmrc_client_id', val)
  }

  function saveNino(val) {
    setNino(val)
    localStorage.setItem('hmrc_nino', val)
  }

  function saveMode(val) {
    setMode(val)
    localStorage.setItem('hmrc_mode', val)
  }

  async function handleConnect() {
    if (!clientId) return
    const url = await buildAuthUrl({ clientId })
    window.location.href = url
  }

  async function handleDisconnect() {
    clearTokens()
    setAuthenticated(false)
    setBusinesses([])
    setPreview(null)
    setSubmitResult(null)
    setSubmitError(null)
  }

  async function handlePreview() {
    try {
      const year = selectedTaxYear.startYear
      const monthsByQuarter = {
        1: [4, 5, 6],
        2: [7, 8, 9],
        3: [10, 11, 12],
        4: [1, 2, 3],
      }
      const months = monthsByQuarter[quarter]
      const dataYear = quarter === 4 ? year + 1 : year

      const [monthlyTotals, expenses, travel] = await Promise.all([
        getAllMonthlyTotals(quarter === 4 ? year + 1 : year),
        getExpenses(null).catch(() => []),
        getTravel(),
      ])

      const quarterTotals = monthlyTotals.filter((r) => months.includes(r.month))
      const quarterExpenses = (expenses || []).filter((e) => months.includes(new Date(e.date).getMonth() + 1))
      const quarterTravel = (travel || []).filter((t) => months.includes(new Date(t.date).getMonth() + 1))

      const payload = calcMTDQuarter({
        year,
        quarter,
        monthlyTotalsArray: quarterTotals,
        expensesArray: quarterExpenses,
        travelArray: quarterTravel,
      })

      setPreview(payload)
      setPreviewOpen(true)
    } catch (err) {
      setSubmitError(`Preview failed: ${err.message}`)
    }
  }

  async function handleSubmit() {
    if (!preview || !businessId || !nino || !clientId) return
    setSubmitting(true)
    setSubmitError(null)
    setSubmitResult(null)
    try {
      const result = await submitQuarterlyUpdate({
        clientId,
        nino,
        businessId,
        quarterData: {
          from: preview.periodStartDate,
          to: preview.periodEndDate,
          incomes: preview.incomes,
          expenses: preview.deductions,
        },
      })
      setSubmitResult(result)
      setHistory(getSubmissionHistory())
    } catch (err) {
      setSubmitError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (exchanging) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 size={28} className="animate-spin text-blue-500 mr-3" />
        <span className="text-gray-600 dark:text-gray-400">Completing HMRC authentication…</span>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Not authenticated banner */}
      {!authenticated && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 p-5">
          <div className="flex items-start gap-3">
            <Link2 size={20} className="text-blue-500 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h2 className="font-semibold text-blue-800 dark:text-blue-200 mb-1">
                Connect to HMRC to submit your quarterly returns
              </h2>
              <p className="text-sm text-blue-700 dark:text-blue-300 mb-4">
                This app uses HMRC's Making Tax Digital (MTD) ITSA API with PKCE OAuth 2.0.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-blue-800 dark:text-blue-200 mb-1">Client ID</label>
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => saveClientId(e.target.value)}
                    placeholder="Your HMRC Client ID"
                    className="w-full rounded-lg border border-blue-300 dark:border-blue-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-blue-800 dark:text-blue-200 mb-1">NI Number</label>
                  <input
                    type="text"
                    value={nino}
                    onChange={(e) => saveNino(e.target.value.toUpperCase())}
                    placeholder="AB123456C"
                    className="w-full rounded-lg border border-blue-300 dark:border-blue-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 mb-4">
                <label className="text-sm font-medium text-blue-800 dark:text-blue-200">Mode:</label>
                {['sandbox', 'production'].map((m) => (
                  <label key={m} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      value={m}
                      checked={mode === m}
                      onChange={() => saveMode(m)}
                      className="text-blue-600"
                    />
                    <span className={`text-sm capitalize ${m === 'production' ? 'text-red-600 dark:text-red-400 font-medium' : 'text-blue-700 dark:text-blue-300'}`}>
                      {m}
                      {m === 'production' && ' ⚠'}
                    </span>
                  </label>
                ))}
                {mode === 'production' && (
                  <span className="text-xs text-red-600 dark:text-red-400 ml-2">
                    Real submissions — use with care
                  </span>
                )}
              </div>
              <button
                onClick={handleConnect}
                disabled={!clientId}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 text-sm font-medium transition-colors"
              >
                <Link2 size={15} />
                Connect to HMRC
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Authenticated state */}
      {authenticated && (
        <>
          {/* Connected badge */}
          <Card>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/40">
                  <CheckCircle2 size={18} className="text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900 dark:text-white text-sm">Connected to HMRC</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Mode: <span className={mode === 'production' ? 'text-red-500 font-medium' : 'text-green-600 dark:text-green-400 font-medium'}>{mode}</span>
                    {nino && <> · NINO: {nino}</>}
                  </p>
                </div>
              </div>
              <button
                onClick={handleDisconnect}
                className="flex items-center gap-1.5 text-sm text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 transition-colors"
              >
                <Unlink2 size={14} />
                Disconnect
              </button>
            </div>
          </Card>

          {/* Quarterly Submission */}
          <Card>
            <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
              Quarterly Submission
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <Field label="Tax Year">
                <select
                  value={taxYearIndex}
                  onChange={(e) => setTaxYearIndex(Number(e.target.value))}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {MTD_TAX_YEARS.map((ty, i) => (
                    <option key={ty.label} value={i}>{ty.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Quarter">
                <select
                  value={quarter}
                  onChange={(e) => setQuarter(Number(e.target.value))}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {QUARTER_OPTIONS.map((q) => (
                    <option key={q.value} value={q.value}>{q.label}</option>
                  ))}
                </select>
              </Field>
              {businesses.length > 0 && (
                <Field label="Business">
                  <select
                    value={businessId}
                    onChange={(e) => setBusinessId(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {businesses.map((b) => (
                      <option key={b.businessId} value={b.businessId}>
                        {b.tradingName || b.businessId}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={handlePreview}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                <ChevronRight size={15} />
                Preview Submission
              </button>
              <button
                onClick={handleSubmit}
                disabled={!preview || submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 text-sm font-medium transition-colors"
              >
                {submitting ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Send size={15} />
                )}
                {mode === 'sandbox' ? 'Test Submission' : 'Submit to HMRC'}
              </button>
            </div>

            {/* Preview JSON */}
            {preview && previewOpen && (
              <div className="mt-4">
                <button
                  onClick={() => setPreviewOpen((o) => !o)}
                  className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-2 hover:text-gray-700 dark:hover:text-gray-200"
                >
                  <ChevronDown size={13} />
                  Hide payload
                </button>
                <pre className="rounded-lg bg-gray-950 text-green-400 text-xs p-4 overflow-x-auto max-h-60">
                  {JSON.stringify(preview, null, 2)}
                </pre>
              </div>
            )}
            {preview && !previewOpen && (
              <button
                onClick={() => setPreviewOpen(true)}
                className="mt-3 flex items-center gap-1 text-xs text-blue-500 hover:text-blue-700"
              >
                <ChevronRight size={13} />
                Show payload JSON
              </button>
            )}

            {/* Submit result */}
            {submitResult && (
              <div className="mt-4 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle2 size={16} className="text-green-600 dark:text-green-400" />
                  <span className="text-sm font-semibold text-green-800 dark:text-green-200">
                    Submission accepted
                  </span>
                </div>
                {submitResult.periodId && (
                  <p className="text-xs text-green-700 dark:text-green-300">
                    Period ID: <code className="font-mono">{submitResult.periodId}</code>
                  </p>
                )}
                <pre className="mt-2 rounded bg-green-100 dark:bg-green-900/40 p-2 text-xs text-green-800 dark:text-green-200 overflow-x-auto max-h-32">
                  {JSON.stringify(submitResult, null, 2)}
                </pre>
              </div>
            )}

            {submitError && (
              <div className="mt-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={16} className="text-red-600 dark:text-red-400 shrink-0" />
                  <p className="text-sm text-red-700 dark:text-red-300">{submitError}</p>
                </div>
              </div>
            )}
          </Card>

          {/* Submission History */}
          <Card>
            <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
              Submission History
            </h2>
            {history.length === 0 ? (
              <p className="text-sm text-gray-400 dark:text-gray-500">No submissions yet this session.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      {['Date', 'Type', 'Period', 'Period ID', 'Status'].map((h) => (
                        <th
                          key={h}
                          className="pb-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {history.map((entry, i) => (
                      <tr key={i}>
                        <td className="py-2 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          {new Date(entry.timestamp).toLocaleDateString('en-GB')}
                        </td>
                        <td className="py-2 text-gray-600 dark:text-gray-400 capitalize">
                          {entry.type?.replace(/_/g, ' ') || '—'}
                        </td>
                        <td className="py-2 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          {entry.from && entry.to ? `${entry.from} → ${entry.to}` : '—'}
                        </td>
                        <td className="py-2 font-mono text-xs text-gray-600 dark:text-gray-400">
                          {entry.periodId || entry.calculationId || '—'}
                        </td>
                        <td className="py-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-green-100 dark:bg-green-900/40 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-300">
                            <CheckCircle2 size={10} />
                            Accepted
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}

// ─── Root export ──────────────────────────────────────────────────────────────

export default function TaxCalculator() {
  const [tab, setTab] = useState('calculator')

  return (
    <div className="p-6 space-y-5 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Tax Calculator</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          UK self-employed tax estimator and MTD ITSA submission
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-2 p-1 rounded-xl bg-gray-100 dark:bg-gray-800 w-fit">
        <TabButton active={tab === 'calculator'} onClick={() => setTab('calculator')}>
          <span className="flex items-center gap-1.5">
            <Calculator size={14} />
            Tax Calculator
          </span>
        </TabButton>
        <TabButton active={tab === 'mtd'} onClick={() => setTab('mtd')}>
          <span className="flex items-center gap-1.5">
            <Send size={14} />
            MTD Submission
          </span>
        </TabButton>
      </div>

      {tab === 'calculator' && <TaxCalculatorTab />}
      {tab === 'mtd' && <MTDSubmissionTab />}
    </div>
  )
}
