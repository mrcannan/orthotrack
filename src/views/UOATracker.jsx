import React, { useEffect, useState, useCallback, useMemo } from 'react'
import {
  TrendingUp,
  TrendingDown,
  Target,
  PoundSterling,
  Activity,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Info,
} from 'lucide-react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'
import {
  getNHSPatients,
  getAllSettings,
  setSetting,
  getUOARates,
  getUOARateForDate,
  addUOARate,
  updateUOARate,
  deleteUOARate,
  getPractices,
} from '../data/storage'
import { calcUOA, formatCurrency, monthName } from '../data/calculations'
import { usePractice } from '../context/PracticeContext'
import KPITile from '../components/common/KPITile'

ChartJS.register(
  CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, Title, Tooltip, Legend, Filler
)

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const CURRENT_YEAR = new Date().getFullYear()
const CURRENT_MONTH = new Date().getMonth() + 1
const MONTH_LABELS = Array.from({ length: 12 }, (_, i) => monthName(i + 1).slice(0, 3))

const DEFAULT_CONFIG = {
  annualUoaTarget: 1200,
  withholdingPct: 20,
}

const inputCls =
  'w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function extractUoasFromPatients(patients) {
  return patients.reduce((sum, p) => sum + (Number(p.uoas) || 0), 0)
}

function formatDate(dateStr) {
  if (!dateStr) return '—'
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

// ─────────────────────────────────────────────────────────────────────────────
// Config Panel (Annual Target + Withholding only — rate managed via Rate History)
// ─────────────────────────────────────────────────────────────────────────────

function ConfigPanel({ config, onChange }) {
  const [draft, setDraft] = useState(config)
  const [saved, setSaved] = useState(false)

  useEffect(() => { setDraft(config) }, [config])

  const handleSave = async () => {
    await Promise.all([
      setSetting('uoaAnnualTarget', draft.annualUoaTarget),
      setSetting('uoaWithholdingPct', draft.withholdingPct),
    ])
    onChange(draft)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-4">Configuration</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Annual UOA Requirement
          </label>
          <input
            type="number"
            className={inputCls}
            min="0"
            value={draft.annualUoaTarget}
            onChange={(e) => setDraft((d) => ({ ...d, annualUoaTarget: Number(e.target.value) || 0 }))}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Withholding %
          </label>
          <input
            type="number"
            className={inputCls}
            step="0.5"
            min="0"
            max="100"
            value={draft.withholdingPct}
            onChange={(e) => setDraft((d) => ({ ...d, withholdingPct: Number(e.target.value) || 0 }))}
          />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-3 justify-end">
        {saved && <span className="text-xs text-green-600 dark:text-green-400 font-medium">Saved</span>}
        <button
          onClick={handleSave}
          className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
        >
          Save Config
        </button>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// UOA Rate History Panel
// ─────────────────────────────────────────────────────────────────────────────

function RateModal({ initial, onSave, onClose }) {
  const [rate, setRate] = useState(initial ? initial.rate : '')
  const [effectiveFrom, setEffectiveFrom] = useState(initial ? initial.effectiveFrom : '')
  const [error, setError] = useState('')

  function handleSave() {
    if (!rate || Number(rate) <= 0) { setError('Rate must be greater than 0.'); return }
    if (!effectiveFrom) { setError('Effective from date is required.'); return }
    onSave({
      ...(initial ? { id: initial.id } : {}),
      rate: Number(rate),
      effectiveFrom,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-gray-900 shadow-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900 dark:text-white">
            {initial ? 'Edit UOA Rate' : 'Add UOA Rate'}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-3 py-2">
            <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Rate (£ per UOA)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              className={inputCls}
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="e.g. 28.51"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Effective From</label>
            <input
              type="date"
              className={inputCls}
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 px-3 py-2 text-sm font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 text-sm font-medium transition-colors"
          >
            <Save size={14} />
            {initial ? 'Update' : 'Add Rate'}
          </button>
        </div>
      </div>
    </div>
  )
}

function RateHistoryPanel({ rates, onAdd, onEdit, onDelete }) {
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)

  function handleSave(rateData) {
    if (editing) {
      onEdit(rateData)
    } else {
      onAdd(rateData)
    }
    setShowModal(false)
    setEditing(null)
  }

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-gray-900 dark:text-white">UOA Rate History</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Date-based rates. The most recent rate effective on or before the current date is used for calculations.
          </p>
        </div>
        <button
          onClick={() => { setEditing(null); setShowModal(true) }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 text-sm font-medium transition-colors"
        >
          <Plus size={14} />
          Add Rate
        </button>
      </div>

      {rates.length === 0 ? (
        <div className="px-5 py-8 text-center text-sm text-gray-400 dark:text-gray-500">
          No UOA rates configured. Add your first rate to get started.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800 text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800">
              <tr>
                {['Rate (£)', 'Effective From', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
              {rates.map((r, idx) => {
                const today = new Date().toISOString().slice(0, 10)
                const isNext = idx < rates.length - 1 ? rates[idx + 1].effectiveFrom > today : true
                const isCurrent = r.effectiveFrom <= today && isNext

                return (
                  <tr key={r.id} className={`hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${isCurrent ? 'bg-blue-50/50 dark:bg-blue-900/10' : ''}`}>
                    <td className="px-4 py-2.5 font-medium text-gray-900 dark:text-white">
                      {formatCurrency(r.rate)}
                    </td>
                    <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300">
                      {formatDate(r.effectiveFrom)}
                    </td>
                    <td className="px-4 py-2.5">
                      {isCurrent ? (
                        <span className="inline-flex items-center rounded-full bg-green-100 dark:bg-green-900/30 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
                          Current
                        </span>
                      ) : r.effectiveFrom > today ? (
                        <span className="inline-flex items-center rounded-full bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                          Future
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-xs font-medium text-gray-500 dark:text-gray-400">
                          Past
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => { setEditing(r); setShowModal(true) }}
                          className="text-blue-500 hover:text-blue-700 dark:hover:text-blue-300"
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => onDelete(r.id)}
                          className="text-red-500 hover:text-red-700 dark:hover:text-red-300"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <RateModal
          initial={editing}
          onSave={handleSave}
          onClose={() => { setShowModal(false); setEditing(null) }}
        />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Monthly Entry Table
// ─────────────────────────────────────────────────────────────────────────────

function MonthlyTable({ monthlyUoas, onOverride, monthlyRates, withholdingPct }) {
  const cumulative = monthlyUoas.reduce((acc, v, i) => {
    acc.push((acc[i - 1] || 0) + v)
    return acc
  }, [])

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700">
        <h2 className="font-semibold text-gray-900 dark:text-white">Monthly UOA Data — {CURRENT_YEAR}</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          Auto-pulled from patient records. Override individual months as needed. Rate applied per month from Rate History.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800 text-sm">
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              {['Month', 'UOAs Completed', 'Rate (£)', 'NHS Value', 'Cumulative UOAs', 'Cumulative Value'].map((h) => (
                <th key={h}
                  className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
            {MONTH_LABELS.map((label, i) => {
              const monthNum = i + 1
              const isFuture = monthNum > CURRENT_MONTH
              const uoas = monthlyUoas[i]
              const rate = monthlyRates[i]
              const value = uoas * rate * (1 - withholdingPct / 100)

              // Cumulative value uses per-month rates
              let cumValue = 0
              for (let j = 0; j <= i; j++) {
                cumValue += monthlyUoas[j] * monthlyRates[j] * (1 - withholdingPct / 100)
              }
              const cumUoas = cumulative[i]

              return (
                <tr key={label}
                  className={`hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${
                    isFuture ? 'opacity-50' : ''
                  } ${monthNum === CURRENT_MONTH ? 'bg-blue-50/50 dark:bg-blue-900/10' : ''}`}
                >
                  <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300 font-medium">
                    {label}
                    {monthNum === CURRENT_MONTH && (
                      <span className="ml-2 text-xs text-blue-600 dark:text-blue-400">(current)</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      min="0"
                      value={uoas === 0 && isFuture ? '' : uoas}
                      onChange={(e) => onOverride(i, Number(e.target.value) || 0)}
                      disabled={isFuture}
                      placeholder={isFuture ? '—' : '0'}
                      className="w-24 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 py-1 text-sm text-gray-900 dark:text-white disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-gray-600 dark:text-gray-400 text-xs">
                    {rate > 0 ? formatCurrency(rate) : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300">
                    {isFuture ? '—' : formatCurrency(value)}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-gray-800 dark:text-gray-200">
                    {isFuture ? '—' : cumUoas}
                  </td>
                  <td className="px-4 py-2.5 text-gray-700 dark:text-gray-300">
                    {isFuture ? '—' : formatCurrency(cumValue)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Charts
// ─────────────────────────────────────────────────────────────────────────────

const CHART_COLORS = {
  blue: 'rgba(59, 130, 246, 0.85)',
  blueLight: 'rgba(59, 130, 246, 0.15)',
  gray: 'rgba(156, 163, 175, 0.5)',
  grayLine: 'rgba(156, 163, 175, 0.8)',
  targetLine: 'rgba(239, 68, 68, 0.7)',
  grid: 'rgba(156, 163, 175, 0.15)',
}

const commonChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      labels: {
        color: 'rgb(156, 163, 175)',
        font: { size: 12 },
        boxWidth: 12,
        padding: 16,
      },
    },
    tooltip: {
      backgroundColor: 'rgba(17, 24, 39, 0.9)',
      titleColor: '#f9fafb',
      bodyColor: '#d1d5db',
      borderColor: 'rgba(75, 85, 99, 0.5)',
      borderWidth: 1,
    },
  },
  scales: {
    x: {
      grid: { color: CHART_COLORS.grid },
      ticks: { color: 'rgb(156, 163, 175)', font: { size: 11 } },
    },
    y: {
      grid: { color: CHART_COLORS.grid },
      ticks: { color: 'rgb(156, 163, 175)', font: { size: 11 } },
      beginAtZero: true,
    },
  },
}

function MonthlyBarChart({ monthlyUoas, annualTarget }) {
  const monthlyTarget = annualTarget / 12

  const data = {
    labels: MONTH_LABELS,
    datasets: [
      {
        type: 'bar',
        label: 'UOAs Completed',
        data: monthlyUoas.map((v, i) => (i < CURRENT_MONTH ? v : null)),
        backgroundColor: monthlyUoas.map((_, i) =>
          i < CURRENT_MONTH ? CHART_COLORS.blue : CHART_COLORS.gray
        ),
        borderRadius: 4,
        order: 2,
      },
      {
        type: 'line',
        label: 'Monthly Target',
        data: Array(12).fill(monthlyTarget),
        borderColor: CHART_COLORS.targetLine,
        borderDash: [5, 4],
        borderWidth: 2,
        pointRadius: 0,
        fill: false,
        order: 1,
      },
    ],
  }

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 shadow-sm">
      <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Monthly UOAs</h2>
      <div className="h-56">
        <Bar data={data} options={{ ...commonChartOptions, plugins: { ...commonChartOptions.plugins, title: { display: false } } }} />
      </div>
    </div>
  )
}

function CumulativeLineChart({ monthlyUoas, annualTarget }) {
  const monthlyTarget = annualTarget / 12

  const actualCumulative = monthlyUoas.map((_, i) => {
    if (i >= CURRENT_MONTH) return null
    return monthlyUoas.slice(0, i + 1).reduce((s, v) => s + v, 0)
  })

  const targetCumulative = Array.from({ length: 12 }, (_, i) =>
    Math.round(monthlyTarget * (i + 1))
  )

  const data = {
    labels: MONTH_LABELS,
    datasets: [
      {
        label: 'Actual Cumulative',
        data: actualCumulative,
        borderColor: 'rgba(59, 130, 246, 1)',
        backgroundColor: CHART_COLORS.blueLight,
        borderWidth: 2.5,
        pointBackgroundColor: 'rgba(59, 130, 246, 1)',
        pointRadius: 3,
        fill: true,
        tension: 0.3,
        spanGaps: false,
        order: 1,
      },
      {
        label: 'Target Trajectory',
        data: targetCumulative,
        borderColor: CHART_COLORS.grayLine,
        borderDash: [6, 4],
        borderWidth: 2,
        pointRadius: 0,
        fill: false,
        tension: 0,
        order: 2,
      },
    ],
  }

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 shadow-sm">
      <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Cumulative Progress</h2>
      <div className="h-56">
        <Line data={data} options={commonChartOptions} />
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export default function UOATracker() {
  const { practices } = usePractice()

  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [monthlyUoas, setMonthlyUoas] = useState(Array(12).fill(0))
  const [monthlyRates, setMonthlyRates] = useState(Array(12).fill(0))
  const [currentRate, setCurrentRate] = useState(0)
  const [rates, setRates] = useState([])
  const [loading, setLoading] = useState(true)

  // ── Load config from settings ──────────────────────────────────────────────
  const loadConfig = useCallback(async () => {
    const s = await getAllSettings()
    setConfig({
      annualUoaTarget: Number(s.uoaAnnualTarget) || DEFAULT_CONFIG.annualUoaTarget,
      withholdingPct: Number(s.uoaWithholdingPct) || DEFAULT_CONFIG.withholdingPct,
    })
  }, [])

  // ── Load UOA rates ────────────────────────────────────────────────────────
  const loadRates = useCallback(async () => {
    const allRates = await getUOARates()
    setRates(allRates)

    // Resolve rate for each month
    const perMonth = Array(12).fill(0)
    for (let m = 1; m <= 12; m++) {
      // Use mid-month date for rate lookup
      const dateStr = `${CURRENT_YEAR}-${String(m).padStart(2, '0')}-15`
      perMonth[m - 1] = await getUOARateForDate(dateStr)
    }
    setMonthlyRates(perMonth)

    // Current rate for KPI calculations
    const today = new Date().toISOString().slice(0, 10)
    const cr = await getUOARateForDate(today)
    setCurrentRate(cr)
  }, [])

  // ── Load UOA data from patient records ────────────────────────────────────
  const loadUoas = useCallback(async () => {
    const uoasByMonth = Array(12).fill(0)

    if (practices.length > 0) {
      for (let m = 1; m <= 12; m++) {
        let total = 0
        for (const p of practices) {
          const patients = await getNHSPatients(p.id, CURRENT_YEAR, m)
          total += extractUoasFromPatients(patients)
        }
        uoasByMonth[m - 1] = total
      }
    }

    setMonthlyUoas(uoasByMonth)
    setLoading(false)
  }, [practices])

  useEffect(() => { loadConfig() }, [loadConfig])
  useEffect(() => { loadRates() }, [loadRates])
  useEffect(() => { loadUoas() }, [loadUoas])

  // ── Rate CRUD ─────────────────────────────────────────────────────────────
  const handleAddRate = async (rateData) => {
    await addUOARate(rateData)
    await loadRates()
  }

  const handleEditRate = async (rateData) => {
    await updateUOARate(rateData)
    await loadRates()
  }

  const handleDeleteRate = async (id) => {
    await deleteUOARate(id)
    await loadRates()
  }

  // ── Manual override ────────────────────────────────────────────────────────
  const handleOverride = (monthIndex, value) => {
    setMonthlyUoas((prev) => {
      const next = [...prev]
      next[monthIndex] = value
      return next
    })
  }

  // ── Calculations ───────────────────────────────────────────────────────────
  const result = useMemo(() => calcUOA({
    annualTarget: config.annualUoaTarget,
    monthlyUoas,
    currentMonth: CURRENT_MONTH,
    withholding: config.withholdingPct,
    uoaRate: currentRate,
  }), [config, monthlyUoas, currentRate])

  const isOnTrack = result.underOver >= 0
  const forecastMeetsTarget = result.forecastEOY >= config.annualUoaTarget

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 dark:text-gray-500 text-sm">
        Loading UOA data...
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">UOA Tracker</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          Units of Orthodontic Activity — progress against NHS annual requirement
        </p>
      </div>

      {/* Config */}
      <ConfigPanel config={config} onChange={setConfig} />

      {/* UOA Rate History */}
      <RateHistoryPanel
        rates={rates}
        onAdd={handleAddRate}
        onEdit={handleEditRate}
        onDelete={handleDeleteRate}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <KPITile
          title="Total Completed"
          value={`${result.totalCompleted} / ${config.annualUoaTarget}`}
          subtitle={`${result.percentComplete.toFixed(1)}% of target`}
          icon={Target}
          color="blue"
        />
        <KPITile
          title="Remaining"
          value={result.remaining}
          subtitle="UOAs left to meet target"
          icon={Activity}
          color={result.remaining === 0 ? 'green' : 'amber'}
        />
        <KPITile
          title="Forecast EOY"
          value={result.forecastEOY}
          subtitle={forecastMeetsTarget ? 'On track to meet target' : 'Below annual target'}
          icon={forecastMeetsTarget ? TrendingUp : TrendingDown}
          color={forecastMeetsTarget ? 'green' : 'red'}
        />
        <KPITile
          title="Under / Over Target"
          value={`${result.underOver >= 0 ? '+' : ''}${result.underOver}`}
          subtitle={`vs pace target for ${monthName(CURRENT_MONTH)}`}
          icon={isOnTrack ? TrendingUp : TrendingDown}
          color={isOnTrack ? 'green' : 'red'}
        />
        <KPITile
          title="Estimated Value"
          value={formatCurrency(result.estimatedValue)}
          subtitle={`After ${config.withholdingPct}% withholding`}
          icon={PoundSterling}
          color="purple"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MonthlyBarChart monthlyUoas={monthlyUoas} annualTarget={config.annualUoaTarget} />
        <CumulativeLineChart monthlyUoas={monthlyUoas} annualTarget={config.annualUoaTarget} />
      </div>

      {/* Monthly Table */}
      <MonthlyTable
        monthlyUoas={monthlyUoas}
        onOverride={handleOverride}
        monthlyRates={monthlyRates}
        withholdingPct={config.withholdingPct}
      />
    </div>
  )
}
