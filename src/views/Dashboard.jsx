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
  TrendingDown,
  BarChart2,
  BookOpen,
  HeartPulse,
  Target,
  AlertCircle,
  AlertTriangle,
  XCircle,
  Calendar,
  Wallet,
  Receipt,
  Landmark,
} from 'lucide-react'

import { usePractice } from '../context/PracticeContext'
import KPITile from '../components/common/KPITile'
import TrafficLight from '../components/TrafficLight'
import {
  getPractices,
  getAllMonthlyTotals,
  getExpenses,
  getTravel,
  getCPD,
  getAllPension,
  getNHSPatients,
  getPrivatePatients,
  getAllPrivatePatients,
  getAllPrivatePayments,
  getSubscriptions,
  getSetting,
  getAllSettings,
} from '../data/storage'
import {
  calcPandL,
  calcTax,
  calcUOA,
  calcPension,
  formatCurrency,
  monthName,
  forecastIncome,
  calcYearOnYear,
  getDashboardAlerts,
  calcPracticePerformance,
  calcBadDebt,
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

// ─── Alert Banner ─────────────────────────────────────────────────────────────

function AlertBanner({ alert }) {
  const isCritical = alert.severity === 'critical'
  const Icon = isCritical ? XCircle : AlertTriangle

  return (
    <div
      className={`flex items-start gap-3 rounded-lg px-4 py-3 text-sm font-medium ${
        isCritical
          ? 'bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300'
          : 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
      }`}
    >
      <Icon size={18} className="mt-0.5 shrink-0" />
      <span>{alert.message}</span>
    </div>
  )
}

// ─── Chart Card ───────────────────────────────────────────────────────────────

function ChartCard({ title, subtitle, children, height = 'h-64' }) {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/50 p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">{title}</h2>
        {subtitle && (
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{subtitle}</p>
        )}
      </div>
      <div className={height}>{children}</div>
    </div>
  )
}

// ─── Summary Card ─────────────────────────────────────────────────────────────

function SummaryCard({ title, value, icon: Icon, color = 'gray' }) {
  const colorMap = {
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300',
    red: 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300',
    green: 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300',
    gray: 'bg-gray-50 dark:bg-gray-800/50 text-gray-700 dark:text-gray-300',
  }
  const iconColorMap = {
    blue: 'text-blue-500 dark:text-blue-400',
    red: 'text-red-500 dark:text-red-400',
    green: 'text-green-500 dark:text-green-400',
    gray: 'text-gray-500 dark:text-gray-400',
  }

  return (
    <div className={`rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm ${colorMap[color]}`}>
      <div className="flex items-center gap-3 mb-2">
        {Icon && <Icon size={18} className={iconColorMap[color]} />}
        <p className="text-xs font-semibold uppercase tracking-wide">{title}</p>
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
    </div>
  )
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
        const practiceIds = practices.map((p) => p.id)

        const [
          monthlyTotals,
          previousYearTotals,
          cpdEntries,
          settings,
          expensesAll,
          pensionAll,
          travelAll,
          privatePayments,
          subscriptions,
          ...patientResults
        ] = await Promise.all([
          getAllMonthlyTotals(year),
          getAllMonthlyTotals(year - 1),
          getCPD(),
          getAllSettings(),
          getExpenses(),
          getAllPension(year),
          getTravel(),
          getAllPrivatePayments(year),
          getSubscriptions(year),
          // NHS patients per practice per month
          ...practiceIds.flatMap((id) =>
            Array.from({ length: 12 }, (_, m) => getNHSPatients(id, year, m + 1)),
          ),
          // Private patients per practice per month
          ...practiceIds.flatMap((id) =>
            Array.from({ length: 12 }, (_, m) => getPrivatePatients(id, year, m + 1)),
          ),
          // All private patients per practice (full year)
          ...practiceIds.map((id) => getAllPrivatePatients(id, year)),
        ])

        const nhsPerPracticeMonths = practiceIds.length * 12
        const nhsPatientsFlat = patientResults.slice(0, nhsPerPracticeMonths).flat()
        const privatePatientsFlat = patientResults.slice(nhsPerPracticeMonths, nhsPerPracticeMonths * 2).flat()
        const allPrivateByPractice = patientResults.slice(nhsPerPracticeMonths * 2)
        const allPrivatePatients = allPrivateByPractice.flat()

        if (!cancelled) {
          setData({
            monthlyTotals,
            previousYearTotals,
            expenses: Array.isArray(expensesAll) ? expensesAll : [expensesAll].flat(),
            travel: travelAll,
            cpd: cpdEntries,
            pension: pensionAll,
            nhsPatients: nhsPatientsFlat,
            privatePatients: privatePatientsFlat,
            allPrivatePatients,
            privatePayments: Array.isArray(privatePayments) ? privatePayments : [],
            subscriptions: Array.isArray(subscriptions) ? subscriptions : [],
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
    const {
      monthlyTotals, previousYearTotals, expenses, travel, cpd, pension,
      nhsPatients, privatePatients, allPrivatePatients, privatePayments,
      subscriptions, settings,
    } = data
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

    // Private income YTD and goal
    const privateIncomeYTD = ytdPandL.turnover.private || 0
    const privateIncomeGoal = Number(settings?.privateIncomeGoal) || 0

    // CPD hours this year
    const cpdThisYear = cpd.filter((e) => new Date(e.date).getFullYear() === year)
    const cpdHours = cpdThisYear.reduce((s, e) => s + (Number(e.hours) || 0), 0)
    const cpdCycleTotal = Number(settings?.cpdCycleTotal) || 250

    // NHS Pension — latest month
    const sortedPension = [...pension].sort((a, b) => b.month - a.month)
    const latestPension = sortedPension[0] ?? null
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
      return s + (Number(p.outstandingBalance) || 0)
    }, 0)

    // Monthly trend (12 months)
    const trend = Array.from({ length: 12 }, (_, i) => {
      const m = i + 1
      const monthRows = monthlyTotals.filter((r) => r.month === m)
      const nhs = monthRows.reduce((s, r) => s + (Number(r.nhsIncome) || 0), 0)
      const priv = monthRows.reduce((s, r) => s + (Number(r.privateIncome) || 0), 0)
      return { month: m, nhs, private: priv, total: nhs + priv }
    })

    // Forecast
    const forecast = forecastIncome({
      monthlyTotals,
      privatePatients: allPrivatePatients,
      uoaData: { annualTarget: annualUOATarget, monthlyUoas, uoaRate },
      currentMonth: now,
      monthsAhead: 3,
    })

    // Year-on-Year
    const yoy = calcYearOnYear(monthlyTotals, previousYearTotals)

    // Alerts
    const alerts = getDashboardAlerts({
      privatePayments,
      uoaData: { annualTarget: annualUOATarget, monthlyUoas, currentMonth: now },
      expenses,
      pension,
    })

    // Practice performance (for multi-practice table)
    const practicePerformance = practices.length >= 2
      ? practices.map((p) => {
          const practiceNHS = nhsPatients.filter((pt) => pt.practiceId === p.id)
          const practicePrivate = privatePatients.filter((pt) => pt.practiceId === p.id)
          const practiceExpenses = expenses.filter((e) => e.practiceId === p.id)
          const perf = calcPracticePerformance({
            practiceId: p.id,
            nhsPatients: practiceNHS,
            privatePatients: practicePrivate,
            monthlyTotals: ytdTotals,
            expenses: practiceExpenses,
            travel,
          })
          return { name: p.name, ...perf }
        })
      : []

    // Tax estimate
    const pensionContributions = aggregatedYTD.superannuation || 0
    const useHomeAsOffice = settings?.useHomeAsOffice === true || settings?.useHomeAsOffice === 'true'
    const annualizedProfit = now > 0 ? (ytdPandL.netProfit / now) * 12 : 0
    const taxEstimate = calcTax({
      annualProfit: annualizedProfit,
      pensionContributions: (pensionContributions / now) * 12,
      useHomeAsOffice,
    })

    // Bad debt
    const badDebt = calcBadDebt(allPrivatePatients)

    // Forecast EOY income
    const actualYTDTotal = trend.slice(0, now).reduce((s, t) => s + t.total, 0)
    const forecastRemaining = forecast.months.reduce((s, m) => s + m.forecastTotal, 0)
    const remainingMonthsAfterForecast = 12 - now - forecast.months.length
    const avgMonthlyIncome = now > 0 ? actualYTDTotal / now : 0
    const forecastEOYIncome = actualYTDTotal + forecastRemaining + (remainingMonthsAfterForecast > 0 ? remainingMonthsAfterForecast * avgMonthlyIncome : 0)

    // Last updated
    const allTimestamps = monthlyTotals
      .map((r) => r.updatedAt || r.createdAt)
      .filter(Boolean)
      .sort()
    const lastUpdated = allTimestamps.length > 0 ? allTimestamps[allTimestamps.length - 1] : null

    return {
      monthlyEarnings,
      annualEarnings: ytdPandL.turnover.total,
      netIncome: ytdPandL.netProfit,
      privateIncomeYTD,
      privateIncomeGoal,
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
      totalNHSYTD: ytdPandL.turnover.nhs,
      totalPrivateYTD: ytdPandL.turnover.private,
      forecast,
      yoy,
      alerts,
      practicePerformance,
      taxEstimate,
      badDebt,
      forecastEOYIncome,
      lastUpdated,
    }
  }, [data, practices, year])

  // ── Chart configurations ──────────────────────────────────────────────────

  const pensionLabel = metrics
    ? metrics.pensionStatus === 'green'
      ? 'Correct'
      : metrics.pensionStatus === 'amber'
      ? 'Check'
      : 'Error'
    : '-'

  // Monthly Income Trend (Line)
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

  // NHS vs Private Doughnut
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

  // Income Forecast (Line — actual + forecast)
  const forecastChartData = useMemo(() => {
    if (!metrics) return null
    const now = currentMonth()
    const actualLabels = MONTH_LABELS.slice(0, now)
    const actualData = metrics.trend.slice(0, now).map((t) => t.total)

    const forecastLabels = metrics.forecast.months.map((m) => MONTH_LABELS[m.month - 1])
    const allLabels = [...actualLabels, ...forecastLabels]

    const actualLine = [...actualData, ...metrics.forecast.months.map(() => null)]
    const forecastLine = [
      ...actualData.slice(0, -1).map(() => null),
      actualData[actualData.length - 1],
      ...metrics.forecast.months.map((m) => m.forecastTotal),
    ]

    return {
      labels: allLabels,
      datasets: [
        {
          label: 'Actual',
          data: actualLine,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.08)',
          fill: true,
          tension: 0.3,
          pointRadius: 3,
        },
        {
          label: 'Forecast',
          data: forecastLine,
          borderColor: '#22c55e',
          backgroundColor: 'rgba(34,197,94,0.06)',
          borderDash: [6, 4],
          fill: true,
          tension: 0.3,
          pointRadius: 3,
          pointStyle: 'triangle',
        },
      ],
    }
  }, [metrics])

  // Year-on-Year Comparison (Grouped Bar)
  const yoyChartData = useMemo(() => {
    if (!metrics) return null
    return {
      labels: MONTH_LABELS,
      datasets: [
        {
          label: `${year}`,
          data: metrics.yoy.monthComparisons.map((m) => m.current),
          backgroundColor: 'rgba(59,130,246,0.7)',
          borderRadius: 4,
        },
        {
          label: `${year - 1}`,
          data: metrics.yoy.monthComparisons.map((m) => m.previous),
          backgroundColor: 'rgba(156,163,175,0.5)',
          borderRadius: 4,
        },
      ],
    }
  }, [metrics, year])

  // ── Chart options ─────────────────────────────────────────────────────────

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

  const forecastOptions = {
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

  const yoyOptions = {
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

  // ── Render ──────────────────────────────────────────────────────────────────

  const privateGoalPct = metrics && metrics.privateIncomeGoal > 0
    ? ((metrics.privateIncomeYTD / metrics.privateIncomeGoal) * 100).toFixed(1)
    : null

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
          <span className="ml-3 text-gray-500 dark:text-gray-400">Loading data...</span>
        </div>
      )}

      {!loading && metrics && (
        <>
          {/* Row 1 — Primary KPIs */}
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
              subtitle={`Jan-${MONTH_LABELS[currentMonth() - 1]} ${year}`}
              icon={TrendingUp}
              color="green"
            />
            <KPITile
              title="Net Income YTD"
              value={formatCurrency(metrics.netIncome)}
              subtitle="After all expenses"
              icon={Wallet}
              color={metrics.netIncome >= 0 ? 'green' : 'red'}
            />
            <KPITile
              title="Private Income vs Goal"
              value={metrics.privateIncomeGoal > 0
                ? `${formatCurrency(metrics.privateIncomeYTD)} / ${formatCurrency(metrics.privateIncomeGoal)}`
                : formatCurrency(metrics.privateIncomeYTD)
              }
              subtitle={privateGoalPct ? `${privateGoalPct}% of goal` : 'No goal set'}
              icon={Target}
              color="purple"
            />
          </div>

          {/* Row 2 — Secondary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
                  <div className="mt-2 h-1.5 w-full rounded-full bg-blue-100 dark:bg-blue-900/40">
                    <div
                      className="h-1.5 rounded-full bg-blue-500 transition-all"
                      style={{ width: `${Math.min(metrics.uoaPercent, 100)}%` }}
                    />
                  </div>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/40">
                  <BarChart2 size={20} className="text-blue-600 dark:text-blue-400" />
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

          {/* Alerts Section */}
          {metrics.alerts.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Alerts</h2>
              {metrics.alerts.map((alert, i) => (
                <AlertBanner key={`${alert.type}-${i}`} alert={alert} />
              ))}
            </div>
          )}

          {/* Charts Row 1 — Income Trend + NHS vs Private */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard title={`Monthly Income Trend — ${year}`}>
              {lineChartData && <Line data={lineChartData} options={lineOptions} />}
            </ChartCard>

            <ChartCard title={`NHS vs Private Split — ${year} YTD`}>
              {doughnutData && (metrics.totalNHSYTD > 0 || metrics.totalPrivateYTD > 0) ? (
                <div className="h-full flex items-center justify-center">
                  <Doughnut data={doughnutData} options={doughnutOptions} />
                </div>
              ) : (
                <div className="h-full flex items-center justify-center">
                  <p className="text-sm text-gray-400 dark:text-gray-500">No income data yet</p>
                </div>
              )}
            </ChartCard>
          </div>

          {/* Charts Row 2 — Forecast + Year-on-Year */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard
              title="Income Forecast"
              subtitle={`Actual to ${MONTH_LABELS[currentMonth() - 1]}, forecast +3 months`}
            >
              {forecastChartData && <Line data={forecastChartData} options={forecastOptions} />}
            </ChartCard>

            <ChartCard
              title={`Year-on-Year Comparison`}
              subtitle={
                metrics.yoy.ytdChangePct !== 0
                  ? `YTD: ${metrics.yoy.ytdChangePct > 0 ? '+' : ''}${metrics.yoy.ytdChangePct}% vs ${year - 1}`
                  : `YTD: No change vs ${year - 1}`
              }
            >
              {yoyChartData && <Bar data={yoyChartData} options={yoyOptions} />}
            </ChartCard>
          </div>

          {/* Practice Performance Table */}
          {metrics.practicePerformance.length >= 2 && (
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/50 p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">
                Practice Performance — {year} YTD
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="py-2.5 text-left font-semibold text-gray-600 dark:text-gray-400">Practice</th>
                      <th className="py-2.5 text-right font-semibold text-gray-600 dark:text-gray-400">NHS Income</th>
                      <th className="py-2.5 text-right font-semibold text-gray-600 dark:text-gray-400">Private Income</th>
                      <th className="py-2.5 text-right font-semibold text-gray-600 dark:text-gray-400">Total</th>
                      <th className="py-2.5 text-right font-semibold text-gray-600 dark:text-gray-400">Avg UOA Value</th>
                      <th className="py-2.5 text-right font-semibold text-gray-600 dark:text-gray-400">Avg Private Case</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {metrics.practicePerformance.map((p) => (
                      <tr key={p.name}>
                        <td className="py-2.5 font-medium text-gray-900 dark:text-white">{p.name}</td>
                        <td className="py-2.5 text-right text-gray-700 dark:text-gray-300">{formatCurrency(p.nhsIncome)}</td>
                        <td className="py-2.5 text-right text-gray-700 dark:text-gray-300">{formatCurrency(p.privateIncome)}</td>
                        <td className="py-2.5 text-right font-medium text-gray-900 dark:text-white">{formatCurrency(p.totalIncome)}</td>
                        <td className="py-2.5 text-right text-gray-700 dark:text-gray-300">{formatCurrency(p.avgUoaValue)}</td>
                        <td className="py-2.5 text-right text-gray-700 dark:text-gray-300">{formatCurrency(p.avgPrivateCaseValue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
                <tr className="bg-gray-50 dark:bg-gray-700/30">
                  <td className="py-2.5 px-2 font-semibold text-gray-800 dark:text-gray-200">
                    Turnover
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
                  <td className="py-2.5 text-gray-600 dark:text-gray-400">Overheads</td>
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

          {/* Financial Summary — 3 cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SummaryCard
              title="Estimated Tax Owed"
              value={formatCurrency(metrics.taxEstimate.totalTaxAndNI)}
              icon={Landmark}
              color="red"
            />
            <SummaryCard
              title="Bad Debt + Write-Offs"
              value={formatCurrency(metrics.badDebt.totalLostIncome)}
              icon={Receipt}
              color={metrics.badDebt.totalLostIncome > 0 ? 'red' : 'green'}
            />
            <SummaryCard
              title="Forecast EOY Income"
              value={formatCurrency(metrics.forecastEOYIncome)}
              icon={TrendingUp}
              color="blue"
            />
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
