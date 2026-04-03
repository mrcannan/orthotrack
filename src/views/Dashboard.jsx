import React, { useEffect, useState, useMemo } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  ArcElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'
import { Line, Doughnut, Bar } from 'react-chartjs-2'
import {
  Loader2,
  PoundSterling,
  TrendingUp,
  BarChart2,
  BookOpen,
  HeartPulse,
  Target,
  AlertCircle,
  Calendar,
} from 'lucide-react'

import { usePractice } from '../context/PracticeContext'
import KPITile from '../components/common/KPITile'
import TrafficLight from '../components/TrafficLight'
import {
  getAllMonthlyTotals,
  getExpenses,
  getTravel,
  getCPD,
  getAllPension,
  getNHSPatients,
  getPrivatePatients,
  getAllSettings,
} from '../data/storage'
import {
  calcPandL,
  calcPension,
  calcUOA,
  formatCurrency,
  currentTaxYear,
} from '../data/calculations'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  ArcElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler,
)

const YEAR_OPTIONS = Array.from({ length: 11 }, (_, i) => 2020 + i)
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function currentCalendarYear() {
  return new Date().getFullYear()
}

function currentMonth() {
  return new Date().getMonth() + 1
}

// ─── Chart defaults ───────────────────────────────────────────────────────────

const CHART_DEFAULTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { labels: { color: '#9ca3af', font: { size: 11 } } } },
  scales: {
    x: { ticks: { color: '#9ca3af' }, grid: { color: 'rgba(156,163,175,0.1)' } },
    y: {
      ticks: { color: '#9ca3af', callback: (v) => `£${(v / 1000).toFixed(0)}k` },
      grid: { color: 'rgba(156,163,175,0.1)' },
    },
  },
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function Dashboard() {
  const { practices } = usePractice()
  const [year, setYear] = useState(currentCalendarYear())
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)

  // ── Data loading ────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      try {
        const [monthlyTotals, cpdEntries, settings] = await Promise.all([
          getAllMonthlyTotals(year),
          getCPD(),
          getAllSettings(),
        ])

        // Per-practice loads
        const practiceIds = practices.map((p) => p.id)
        const [expensesAll, pensionAll, nhsPatientsAll, privatePatientsAll, travelAll] =
          await Promise.all([
            Promise.all(practiceIds.map((id) => getExpenses(id))),
            getAllPension(year),
            Promise.all(
              practiceIds.flatMap((id) =>
                Array.from({ length: 12 }, (_, m) => getNHSPatients(id, year, m + 1)),
              ),
            ),
            Promise.all(
              practiceIds.flatMap((id) =>
                Array.from({ length: 12 }, (_, m) => getPrivatePatients(id, year, m + 1)),
              ),
            ),
            getTravel(),
          ])

        const expensesFlat = expensesAll.flat()
        const nhsPatientsFlat = nhsPatientsAll.flat()
        const privatePatientsFlat = privatePatientsAll.flat()

        if (!cancelled) {
          setData({
            monthlyTotals,
            expenses: expensesFlat,
            travel: travelAll,
            cpd: cpdEntries,
            pension: pensionAll,
            nhsPatients: nhsPatientsFlat,
            privatePatients: privatePatientsFlat,
            settings,
          })
        }
      } catch (err) {
        console.error('Dashboard load error:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [year, practices])

  // ── Derived metrics ─────────────────────────────────────────────────────────
  const metrics = useMemo(() => {
    if (!data) return null
    const { monthlyTotals, expenses, travel, cpd, pension, nhsPatients, privatePatients, settings } = data
    const now = currentMonth()

    // Aggregate all monthly totals for P&L (all practices, all months YTD)
    const ytdTotals = monthlyTotals.filter((r) => r.month <= now)
    const aggregatedYTD = ytdTotals.reduce(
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

    const ytdPandL = calcPandL({ monthlyTotals: aggregatedYTD, expenses, travel })

    // Current month combined
    const currentMonthTotals = monthlyTotals.filter((r) => r.month === now)
    const monthlyEarnings = currentMonthTotals.reduce(
      (s, r) =>
        s + (Number(r.nhsIncome) || 0) + (Number(r.privateIncome) || 0) + (Number(r.locumIncome) || 0),
      0,
    )

    // CPD hours this year
    const cpdThisYear = cpd.filter((e) => new Date(e.date).getFullYear() === year)
    const cpdHours = cpdThisYear.reduce((s, e) => s + (Number(e.hours) || 0), 0)
    const cpdCycleTotal = Number(settings?.cpdCycleTotal) || 250

    // NHS Pension — latest month
    const latestPension = pension.sort((a, b) => b.month - a.month)[0] ?? null
    let pensionStatus = 'amber'
    if (latestPension) {
      const result = calcPension({
        nhsPensionablePay: latestPension.nhsPensionablePay,
        contributionRate: latestPension.contributionRate,
        actualDeduction: latestPension.actualDeduction,
        errbo: latestPension.errbo,
      })
      pensionStatus = result.status
    }

    // UOA progress
    const annualUOATarget = Number(settings?.annualUOARequirement) || 0
    const uoaRate = Number(settings?.uoaRate) || 0
    const monthlyUoas = Array.from({ length: 12 }, (_, i) => {
      const m = i + 1
      return monthlyTotals.filter((r) => r.month === m).reduce((s, r) => s + (Number(r.uoas) || 0), 0)
    })
    const uoaResult = calcUOA({ annualTarget: annualUOATarget, monthlyUoas, currentMonth: now, withholding: 0, uoaRate })

    // Outstanding private balances
    const outstandingBalance = privatePatients.reduce((s, p) => {
      const balance = Number(p.outstandingBalance) || 0
      return s + balance
    }, 0)

    // Monthly trend (12 months)
    const trend = Array.from({ length: 12 }, (_, i) => {
      const m = i + 1
      const monthRows = monthlyTotals.filter((r) => r.month === m)
      const nhs = monthRows.reduce((s, r) => s + (Number(r.nhsIncome) || 0), 0)
      const priv = monthRows.reduce((s, r) => s + (Number(r.privateIncome) || 0), 0)
      return { nhs, private: priv }
    })

    // Per practice YTD net pay
    const perPractice = practices.map((p) => {
      const practiceMonthlyTotals = ytdTotals.filter((r) => r.practiceId === p.id)
      const practiceExpenses = expenses.filter((e) => e.practiceId === p.id)
      const agg = practiceMonthlyTotals.reduce(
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
      const pl = calcPandL({ monthlyTotals: agg, expenses: practiceExpenses, travel })
      return { name: p.name, netProfit: pl.netProfit }
    })

    // Last updated
    const allTimestamps = monthlyTotals
      .map((r) => r.updatedAt || r.createdAt)
      .filter(Boolean)
      .sort()
    const lastUpdated = allTimestamps.length > 0 ? allTimestamps[allTimestamps.length - 1] : null

    return {
      monthlyEarnings,
      annualEarnings: ytdPandL.turnover.total,
      grossProfit: ytdPandL.grossProfit,
      netProfit: ytdPandL.netProfit,
      cpdHours,
      cpdCycleTotal,
      pensionStatus,
      hasPensionData: !!latestPension,
      uoaCompleted: uoaResult.totalCompleted,
      uoaTarget: annualUOATarget,
      uoaPercent: uoaResult.percentComplete,
      outstandingBalance,
      trend,
      pandl: ytdPandL,
      perPractice,
      lastUpdated,
      totalNHSYTD: ytdPandL.turnover.nhs,
      totalPrivateYTD: ytdPandL.turnover.private,
    }
  }, [data, practices, year])

  // ── Render ──────────────────────────────────────────────────────────────────

  const pensionLabel = metrics
    ? metrics.pensionStatus === 'green'
      ? '✓ Correct'
      : metrics.pensionStatus === 'amber'
      ? '⚠ Check'
      : '✗ Error'
    : '—'

  const lineChartData = metrics
    ? {
        labels: MONTH_LABELS,
        datasets: [
          {
            label: 'NHS Income',
            data: metrics.trend.map((t) => t.nhs),
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59,130,246,0.08)',
            fill: true,
            tension: 0.3,
            pointRadius: 3,
          },
          {
            label: 'Private Income',
            data: metrics.trend.map((t) => t.private),
            borderColor: '#22c55e',
            backgroundColor: 'rgba(34,197,94,0.08)',
            fill: true,
            tension: 0.3,
            pointRadius: 3,
          },
        ],
      }
    : null

  const doughnutData = metrics
    ? {
        labels: ['NHS', 'Private'],
        datasets: [
          {
            data: [metrics.totalNHSYTD, metrics.totalPrivateYTD],
            backgroundColor: ['#3b82f6', '#22c55e'],
            borderColor: ['#2563eb', '#16a34a'],
            borderWidth: 2,
          },
        ],
      }
    : null

  const barChartData =
    metrics && metrics.perPractice.length > 1
      ? {
          labels: metrics.perPractice.map((p) => p.name),
          datasets: [
            {
              label: 'YTD Net Profit',
              data: metrics.perPractice.map((p) => p.netProfit),
              backgroundColor: metrics.perPractice.map((p) =>
                p.netProfit >= 0 ? 'rgba(59,130,246,0.7)' : 'rgba(239,68,68,0.7)',
              ),
              borderRadius: 4,
            },
          ],
        }
      : null

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#9ca3af', font: { size: 11 }, padding: 16 },
      },
      tooltip: {
        callbacks: {
          label: (ctx) => ` ${formatCurrency(ctx.parsed)}`,
        },
      },
    },
  }

  const lineOptions = {
    ...CHART_DEFAULTS,
    plugins: {
      ...CHART_DEFAULTS.plugins,
      tooltip: {
        callbacks: {
          label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`,
        },
      },
    },
  }

  const barOptions = {
    ...CHART_DEFAULTS,
    indexAxis: 'y',
    plugins: {
      ...CHART_DEFAULTS.plugins,
      tooltip: {
        callbacks: {
          label: (ctx) => ` Net Profit: ${formatCurrency(ctx.parsed.x)}`,
        },
      },
    },
    scales: {
      x: {
        ticks: { color: '#9ca3af', callback: (v) => `£${(v / 1000).toFixed(0)}k` },
        grid: { color: 'rgba(156,163,175,0.1)' },
      },
      y: { ticks: { color: '#9ca3af' }, grid: { display: false } },
    },
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header + Year selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Financial overview — all practices combined
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Calendar size={16} className="text-gray-400" />
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Loading spinner */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 size={32} className="animate-spin text-blue-500" />
          <span className="ml-3 text-gray-500 dark:text-gray-400">Loading data…</span>
        </div>
      )}

      {!loading && metrics && (
        <>
          {/* Row 1 — Earnings KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <KPITile
              title="Monthly Earnings"
              value={formatCurrency(metrics.monthlyEarnings)}
              subtitle={`${MONTH_LABELS[currentMonth() - 1]} ${year} — all practices`}
              icon={PoundSterling}
              color="blue"
            />
            <KPITile
              title="Annual Earnings YTD"
              value={formatCurrency(metrics.annualEarnings)}
              subtitle={`Jan–${MONTH_LABELS[currentMonth() - 1]} ${year}`}
              icon={TrendingUp}
              color="green"
            />
            <KPITile
              title="Gross Profit YTD"
              value={formatCurrency(metrics.grossProfit)}
              subtitle="After cost of sales"
              icon={BarChart2}
              color="purple"
            />
            <KPITile
              title="Net Profit YTD"
              value={formatCurrency(metrics.netProfit)}
              subtitle="After all overheads"
              icon={TrendingUp}
              color={metrics.netProfit >= 0 ? 'green' : 'red'}
            />
          </div>

          {/* Row 2 — Status KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* CPD Hours */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm bg-amber-50 dark:bg-amber-900/20">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300 truncate">
                    CPD Hours
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-gray-900 dark:text-white">
                    {metrics.cpdHours.toFixed(1)}
                    <span className="text-base font-normal text-gray-500 dark:text-gray-400">
                      {' '}/ {metrics.cpdCycleTotal}
                    </span>
                  </p>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">This year</p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/40">
                  <BookOpen size={20} className="text-amber-600 dark:text-amber-400" />
                </div>
              </div>
            </div>

            {/* NHS Pension Status */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm bg-gray-50 dark:bg-gray-800/50">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400 mb-2">
                    NHS Pension
                  </p>
                  {metrics.hasPensionData ? (
                    <TrafficLight
                      status={metrics.pensionStatus}
                      label={pensionLabel}
                      detail="Latest month"
                    />
                  ) : (
                    <p className="text-sm text-gray-400 dark:text-gray-500">No pension data</p>
                  )}
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-700">
                  <HeartPulse size={20} className="text-gray-600 dark:text-gray-400" />
                </div>
              </div>
            </div>

            {/* UOA Progress */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm bg-blue-50 dark:bg-blue-900/20">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300 truncate">
                    UOA Progress
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-gray-900 dark:text-white">
                    {metrics.uoaCompleted}
                    <span className="text-base font-normal text-gray-500 dark:text-gray-400">
                      {' '}/ {metrics.uoaTarget}
                    </span>
                  </p>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                    {metrics.uoaPercent.toFixed(1)}% complete
                  </p>
                  {/* Progress bar */}
                  <div className="mt-2 h-1.5 w-full rounded-full bg-blue-100 dark:bg-blue-900/40">
                    <div
                      className="h-1.5 rounded-full bg-blue-500"
                      style={{ width: `${Math.min(metrics.uoaPercent, 100)}%` }}
                    />
                  </div>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/40">
                  <Target size={20} className="text-blue-600 dark:text-blue-400" />
                </div>
              </div>
            </div>

            {/* Outstanding Private Balances */}
            <div
              className={`rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm ${
                metrics.outstandingBalance > 0
                  ? 'bg-red-50 dark:bg-red-900/20'
                  : 'bg-green-50 dark:bg-green-900/20'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-semibold uppercase tracking-wide truncate ${
                      metrics.outstandingBalance > 0
                        ? 'text-red-700 dark:text-red-300'
                        : 'text-green-700 dark:text-green-300'
                    }`}
                  >
                    Outstanding Balances
                  </p>
                  <p className="mt-1.5 text-2xl font-bold text-gray-900 dark:text-white">
                    {formatCurrency(metrics.outstandingBalance)}
                  </p>
                  <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">All private patients</p>
                </div>
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                    metrics.outstandingBalance > 0
                      ? 'bg-red-100 dark:bg-red-900/40'
                      : 'bg-green-100 dark:bg-green-900/40'
                  }`}
                >
                  <AlertCircle
                    size={20}
                    className={
                      metrics.outstandingBalance > 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-green-600 dark:text-green-400'
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Chart Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Monthly Income Trend */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/50 p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                Monthly Income Trend — {year}
              </h2>
              <div className="h-56">
                {lineChartData && <Line data={lineChartData} options={lineOptions} />}
              </div>
            </div>

            {/* NHS vs Private Split */}
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/50 p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                NHS vs Private Split — {year} YTD
              </h2>
              <div className="h-56 flex items-center justify-center">
                {doughnutData &&
                (metrics.totalNHSYTD > 0 || metrics.totalPrivateYTD > 0) ? (
                  <Doughnut data={doughnutData} options={doughnutOptions} />
                ) : (
                  <p className="text-sm text-gray-400 dark:text-gray-500">No income data yet</p>
                )}
              </div>
            </div>
          </div>

          {/* Earnings per Practice (only when multiple practices) */}
          {barChartData && (
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/50 p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                Earnings per Practice — {year} YTD Net Profit
              </h2>
              <div style={{ height: `${Math.max(metrics.perPractice.length * 52, 120)}px` }}>
                <Bar data={barChartData} options={barOptions} />
              </div>
            </div>
          )}

          {/* P&L Waterfall Summary */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/50 p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
              P&amp;L Summary — {year} YTD
            </h2>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                <tr>
                  <td className="py-2.5 text-gray-600 dark:text-gray-400 w-1/2">NHS Turnover</td>
                  <td className="py-2.5 text-right font-medium text-gray-900 dark:text-white">
                    {formatCurrency(metrics.pandl.turnover.nhs)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 text-gray-600 dark:text-gray-400">Private Turnover</td>
                  <td className="py-2.5 text-right font-medium text-gray-900 dark:text-white">
                    {formatCurrency(metrics.pandl.turnover.private)}
                  </td>
                </tr>
                {metrics.pandl.turnover.locum > 0 && (
                  <tr>
                    <td className="py-2.5 text-gray-600 dark:text-gray-400">Locum Income</td>
                    <td className="py-2.5 text-right font-medium text-gray-900 dark:text-white">
                      {formatCurrency(metrics.pandl.turnover.locum)}
                    </td>
                  </tr>
                )}
                <tr className="bg-gray-50 dark:bg-gray-700/30">
                  <td className="py-2.5 px-2 font-semibold text-gray-800 dark:text-gray-200">
                    Total Turnover
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold text-gray-900 dark:text-white">
                    {formatCurrency(metrics.pandl.turnover.total)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 text-gray-600 dark:text-gray-400">Cost of Sales</td>
                  <td className="py-2.5 text-right font-medium text-red-600 dark:text-red-400">
                    ({formatCurrency(metrics.pandl.costOfSales.total)})
                  </td>
                </tr>
                <tr className="bg-purple-50 dark:bg-purple-900/20">
                  <td className="py-2.5 px-2 font-semibold text-purple-800 dark:text-purple-200">
                    Gross Profit
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold text-purple-700 dark:text-purple-300">
                    {formatCurrency(metrics.pandl.grossProfit)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 text-gray-600 dark:text-gray-400">Total Overheads</td>
                  <td className="py-2.5 text-right font-medium text-red-600 dark:text-red-400">
                    ({formatCurrency(metrics.pandl.overheads.total)})
                  </td>
                </tr>
                <tr className={`${metrics.pandl.netProfit >= 0 ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
                  <td
                    className={`py-2.5 px-2 font-bold ${
                      metrics.pandl.netProfit >= 0
                        ? 'text-green-800 dark:text-green-200'
                        : 'text-red-800 dark:text-red-200'
                    }`}
                  >
                    Net Profit
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-bold ${
                      metrics.pandl.netProfit >= 0
                        ? 'text-green-700 dark:text-green-300'
                        : 'text-red-700 dark:text-red-300'
                    }`}
                  >
                    {formatCurrency(metrics.pandl.netProfit)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Last updated */}
          {metrics.lastUpdated && (
            <p className="text-xs text-gray-400 dark:text-gray-500 text-right">
              Last updated:{' '}
              {new Date(metrics.lastUpdated).toLocaleString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          )}
        </>
      )}

      {/* Empty state */}
      {!loading && !metrics && (
        <div className="flex flex-col items-center justify-center py-24 text-gray-400 dark:text-gray-500">
          <BarChart2 size={40} className="mb-3 opacity-40" />
          <p className="text-sm">No data available for {year}. Enter monthly totals to get started.</p>
        </div>
      )}
    </div>
  )
}
