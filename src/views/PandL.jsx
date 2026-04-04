import React, { useEffect, useState, useCallback } from 'react'
import { Printer, Download, FileText, ArrowRight, TrendingUp, TrendingDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import { usePractice } from '../context/PracticeContext'
import {
  getMonthlyTotals,
  getAllMonthlyTotals,
  getExpenses,
  getTravel,
  getSubscriptions,
  getMonthlySubscriptionTotal,
  getNHSPatients,
  getAllNHSPayslips,
  getPrivatePatients,
  getAllPrivatePayments,
  getSetting,
} from '../data/storage'
import {
  calcPandL,
  calcIncomeEarned,
  calcIncomeReceived,
  calcVariance,
  calcYearOnYear,
  calcTax,
  generatePDFData,
  formatCurrency,
  monthName,
} from '../data/calculations'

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

function buildCsvRows(pandl, period, practiceName, variance, yoy) {
  const rows = [
    ['Dentist P&L Statement'],
    [`Period,${period}`],
    [`Practice,${practiceName}`],
    [`Accounting Basis,${pandl.basis === 'accrual' ? 'Accrual' : 'Cash'}`],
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

  if (variance) {
    rows.push(
      [],
      ['VARIANCE (Accrual vs Cash)'],
      ['Income Earned (work done)', variance.expected],
      ['Income Received (cash)', variance.actual],
      ['Variance', variance.variance],
      ['Variance %', `${variance.variancePct.toFixed(1)}%`],
    )
  }

  if (yoy) {
    rows.push(
      [],
      ['YEAR-ON-YEAR COMPARISON'],
      ['Line Item', 'This Year', 'Last Year', 'Change', 'Change %'],
      ['Total Turnover', yoy.ytdCurrent, yoy.ytdPrevious, yoy.ytdChange, `${yoy.ytdChangePct}%`],
    )
  }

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
// PDF Generation
// ─────────────────────────────────────────────────────────────────────────────

function generatePDF({
  pandl,
  practiceName,
  period,
  basis,
  variance,
  yoy,
  subscriptionTotal,
  nhsBreakdown,
  privateBreakdown,
  expenses,
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginLeft = 20
  const marginRight = 20
  const contentWidth = pageWidth - marginLeft - marginRight
  const rightCol = pageWidth - marginRight
  let y = 25
  let pageNum = 1

  const COLOUR_GREEN = [22, 163, 74]
  const COLOUR_RED = [220, 38, 38]
  const COLOUR_GREY = [107, 114, 128]
  const COLOUR_BLACK = [17, 24, 39]
  const COLOUR_DARK_GREY = [55, 65, 81]

  function checkPageBreak(needed = 20) {
    if (y + needed > pageHeight - 25) {
      addFooter()
      doc.addPage()
      pageNum++
      y = 25
    }
  }

  function addFooter() {
    doc.setFont('Helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(...COLOUR_GREY)
    doc.text(
      'Generated by OrthoTrack — for professional accounting advice consult a qualified accountant',
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' },
    )
    doc.text(`Page ${pageNum}`, rightCol, pageHeight - 10, { align: 'right' })
  }

  function drawHR(yPos, weight = 0.3) {
    doc.setDrawColor(...COLOUR_GREY)
    doc.setLineWidth(weight)
    doc.line(marginLeft, yPos, rightCol, yPos)
  }

  function sectionHeading(text) {
    checkPageBreak(15)
    doc.setFont('Helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...COLOUR_BLACK)
    doc.text(text, marginLeft, y)
    y += 2
    drawHR(y, 0.5)
    y += 5
  }

  function lineItem(label, amount, options = {}) {
    const { bold = false, indent = false, colour = null, isTotal = false } = options
    checkPageBreak(8)

    if (isTotal) {
      drawHR(y - 2, 0.3)
      y += 1
    }

    doc.setFont('Helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(bold ? 10 : 9)

    if (colour) {
      doc.setTextColor(...colour)
    } else {
      doc.setTextColor(...(bold ? COLOUR_BLACK : COLOUR_DARK_GREY))
    }

    const x = indent ? marginLeft + 6 : marginLeft
    doc.text(label, x, y)
    doc.text(formatCurrency(amount), rightCol, y, { align: 'right' })
    y += 6
  }

  // ── Header ──────────────────────────────────────────────────────────────
  doc.setFont('Helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(...COLOUR_BLACK)
  doc.text('Profit & Loss Statement', marginLeft, y)
  y += 8

  doc.setFont('Helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...COLOUR_DARK_GREY)
  doc.text(practiceName, marginLeft, y)
  y += 5
  doc.text(`Period: ${period}`, marginLeft, y)
  y += 5
  doc.text(`Basis: ${basis === 'accrual' ? 'Accrual' : 'Cash'}`, marginLeft, y)
  y += 5
  doc.setFontSize(8)
  doc.setTextColor(...COLOUR_GREY)
  doc.text(`Generated: ${new Date().toLocaleDateString('en-GB')}`, marginLeft, y)
  y += 4
  drawHR(y, 0.8)
  y += 8

  // ── Turnover ────────────────────────────────────────────────────────────
  sectionHeading('TURNOVER')
  lineItem('NHS Income', pandl.turnover.nhs, { indent: true })
  lineItem('Private Income', pandl.turnover.private, { indent: true })
  lineItem('Locum Income', pandl.turnover.locum, { indent: true })
  lineItem('Total Turnover', pandl.turnover.total, { bold: true, isTotal: true })
  y += 4

  // ── Cost of Sales ───────────────────────────────────────────────────────
  sectionHeading('COST OF SALES')
  lineItem('NHS Lab Fees', pandl.costOfSales.nhsLabFees, { indent: true })
  lineItem('Private Lab Fees', pandl.costOfSales.privateLabFees, { indent: true })
  lineItem('Therapist Fees', pandl.costOfSales.therapistFees, { indent: true })
  lineItem('NHS Clawback', pandl.costOfSales.nhsClawback, { indent: true })
  lineItem('Superannuation', pandl.costOfSales.superannuation, { indent: true })
  lineItem('Total Cost of Sales', pandl.costOfSales.total, { bold: true, isTotal: true })
  y += 4

  // ── Gross Profit ────────────────────────────────────────────────────────
  checkPageBreak(15)
  drawHR(y, 0.8)
  y += 6
  doc.setFont('Helvetica', 'bold')
  doc.setFontSize(12)
  const gpColour = pandl.grossProfit >= 0 ? COLOUR_BLACK : COLOUR_RED
  doc.setTextColor(...gpColour)
  doc.text('GROSS PROFIT', marginLeft, y)
  doc.text(formatCurrency(pandl.grossProfit), rightCol, y, { align: 'right' })
  y += 4
  drawHR(y, 0.8)
  y += 10

  // ── Overheads ───────────────────────────────────────────────────────────
  sectionHeading('OVERHEADS')
  for (const [key, label] of Object.entries(OVERHEAD_LABELS)) {
    const amount = pandl.overheads[key] ?? 0
    if (amount > 0) {
      lineItem(label, amount, { indent: true })
    }
  }
  if (subscriptionTotal > 0) {
    // Already included in overheads.subscriptions from calcPandL, show note
  }
  lineItem('Total Overheads', pandl.overheads.total, { bold: true, isTotal: true })
  y += 4

  // ── Net Profit / Loss ──────────────────────────────────────────────────
  checkPageBreak(20)
  drawHR(y, 1)
  y += 6
  const npColour = pandl.netProfit >= 0 ? COLOUR_GREEN : COLOUR_RED
  doc.setFont('Helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...npColour)
  const npLabel = pandl.netProfit >= 0 ? 'NET PROFIT' : 'NET LOSS'
  doc.text(npLabel, marginLeft, y)
  doc.text(formatCurrency(pandl.netProfit), rightCol, y, { align: 'right' })
  y += 4
  drawHR(y, 1)
  y += 10

  // ── NHS Breakdown ──────────────────────────────────────────────────────
  if (nhsBreakdown && nhsBreakdown.totalEarned > 0) {
    sectionHeading('NHS BREAKDOWN')
    lineItem('UOA Income (earned)', nhsBreakdown.nhsEarned, { indent: true })
    y += 4
  }

  // ── Private Breakdown ──────────────────────────────────────────────────
  if (privateBreakdown && privateBreakdown.totalEarned > 0) {
    sectionHeading('PRIVATE BREAKDOWN')
    lineItem('Private Income (earned)', privateBreakdown.privateEarned, { indent: true })
    y += 4
  }

  // ── Expense Summary ────────────────────────────────────────────────────
  if (expenses && expenses.length > 0) {
    sectionHeading('EXPENSE SUMMARY')
    const categorySums = {}
    for (const exp of expenses) {
      const cat = exp.category || 'Other'
      categorySums[cat] = (categorySums[cat] || 0) + (Number(exp.amount) || 0)
    }
    for (const [cat, total] of Object.entries(categorySums).sort((a, b) => b[1] - a[1])) {
      lineItem(cat, total, { indent: true })
    }
    const expenseTotal = Object.values(categorySums).reduce((s, v) => s + v, 0)
    lineItem('Total Expenses', expenseTotal, { bold: true, isTotal: true })
    y += 4
  }

  // ── Variance (Accrual mode) ────────────────────────────────────────────
  if (variance) {
    sectionHeading('VARIANCE (Accrual vs Cash)')
    lineItem('Income Earned (work done)', variance.expected, { indent: true })
    lineItem('Income Received (cash)', variance.actual, { indent: true })
    const varColour = variance.variance >= 0 ? COLOUR_GREEN : COLOUR_RED
    lineItem(`Variance (${variance.variancePct.toFixed(1)}%)`, variance.variance, {
      bold: true,
      colour: varColour,
      isTotal: true,
    })
    y += 4
  }

  // ── Year-on-Year ───────────────────────────────────────────────────────
  if (yoy && (yoy.ytdCurrent > 0 || yoy.ytdPrevious > 0)) {
    sectionHeading('YEAR-ON-YEAR COMPARISON')
    checkPageBreak(35)

    // Table header
    doc.setFont('Helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...COLOUR_GREY)
    const col1 = marginLeft
    const col2 = marginLeft + 50
    const col3 = marginLeft + 85
    const col4 = marginLeft + 115
    const col5 = rightCol

    doc.text('Line Item', col1, y)
    doc.text('This Year', col2, y, { align: 'right' })
    doc.text('Last Year', col3, y, { align: 'right' })
    doc.text('Change', col4, y, { align: 'right' })
    doc.text('Change %', col5, y, { align: 'right' })
    y += 2
    drawHR(y, 0.3)
    y += 5

    // YTD row
    doc.setFont('Helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(...COLOUR_BLACK)
    doc.text('Total Turnover (YTD)', col1, y)
    doc.text(formatCurrency(yoy.ytdCurrent), col2, y, { align: 'right' })
    doc.text(formatCurrency(yoy.ytdPrevious), col3, y, { align: 'right' })

    const yoyColour = yoy.ytdChange >= 0 ? COLOUR_GREEN : COLOUR_RED
    doc.setTextColor(...yoyColour)
    doc.text(formatCurrency(yoy.ytdChange), col4, y, { align: 'right' })
    doc.text(`${yoy.ytdChangePct}%`, col5, y, { align: 'right' })
    y += 6

    // Per-month rows
    doc.setFont('Helvetica', 'normal')
    doc.setFontSize(8)
    for (const mc of yoy.monthComparisons) {
      if (mc.current === 0 && mc.previous === 0) continue
      checkPageBreak(8)
      doc.setTextColor(...COLOUR_DARK_GREY)
      doc.text(monthName(mc.month), col1 + 4, y)
      doc.text(formatCurrency(mc.current), col2, y, { align: 'right' })
      doc.text(formatCurrency(mc.previous), col3, y, { align: 'right' })
      const mColour = mc.change >= 0 ? COLOUR_GREEN : COLOUR_RED
      doc.setTextColor(...mColour)
      doc.text(formatCurrency(mc.change), col4, y, { align: 'right' })
      doc.text(`${mc.changePct}%`, col5, y, { align: 'right' })
      y += 5
    }
    y += 4
  }

  // ── Summary Totals ─────────────────────────────────────────────────────
  sectionHeading('SUMMARY')
  const totalIncome = pandl.turnover.total
  const totalExpenses = pandl.costOfSales.total + pandl.overheads.total
  const netIncome = pandl.netProfit
  lineItem('Total Income', totalIncome, { indent: true })
  lineItem('Total Expenses', totalExpenses, { indent: true })
  lineItem('Net Income', netIncome, {
    bold: true,
    colour: netIncome >= 0 ? COLOUR_GREEN : COLOUR_RED,
    isTotal: true,
  })

  // Estimated tax (annualised from this month)
  const annualisedProfit = netIncome * 12
  if (annualisedProfit > 0) {
    y += 2
    const taxResult = calcTax({ annualProfit: annualisedProfit })
    doc.setFont('Helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...COLOUR_GREY)
    doc.text(
      `Estimated annual tax (based on ${formatCurrency(annualisedProfit)} annualised): ${formatCurrency(taxResult.totalTax)}`,
      marginLeft,
      y,
    )
    y += 4
    doc.text(
      `Monthly tax provision: ${formatCurrency(taxResult.totalTax / 12)}`,
      marginLeft,
      y,
    )
    y += 6
  }

  // ── Footer on final page ───────────────────────────────────────────────
  addFooter()

  // Save
  const filename = `PandL-${practiceName.replace(/\s+/g, '-')}-${period.replace(/\s+/g, '-')}.pdf`
  doc.save(filename)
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

function BasisToggle({ basis, onChange }) {
  return (
    <div>
      <span className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        Accounting Basis
      </span>
      <div className="flex rounded-lg border border-gray-300 dark:border-gray-600 overflow-hidden">
        <button
          type="button"
          onClick={() => onChange('cash')}
          className={[
            'flex-1 px-3 py-2 text-sm font-medium transition-colors',
            basis === 'cash'
              ? 'bg-indigo-600 text-white'
              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700',
          ].join(' ')}
        >
          Cash Basis
        </button>
        <button
          type="button"
          onClick={() => onChange('accrual')}
          className={[
            'flex-1 px-3 py-2 text-sm font-medium transition-colors border-l border-gray-300 dark:border-gray-600',
            basis === 'accrual'
              ? 'bg-indigo-600 text-white'
              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700',
          ].join(' ')}
        >
          Accrual Basis
        </button>
      </div>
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

function YoYRow({ label, current, previous, change, changePct }) {
  const isPositive = change >= 0
  return (
    <div className="grid grid-cols-5 gap-2 py-2 border-b border-gray-100 dark:border-gray-800 text-sm">
      <span className="font-medium text-gray-700 dark:text-gray-300">{label}</span>
      <span className="text-right text-gray-900 dark:text-white">{formatCurrency(current)}</span>
      <span className="text-right text-gray-500 dark:text-gray-400">
        {formatCurrency(previous)}
      </span>
      <span
        className={`text-right font-medium ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}
      >
        {formatCurrency(change)}
      </span>
      <span
        className={`text-right flex items-center justify-end gap-1 font-medium ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}
      >
        {isPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
        {changePct}%
      </span>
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
  const [basis, setBasis] = useState('cash')
  const [pandl, setPandl] = useState(null)
  const [variance, setVariance] = useState(null)
  const [yoy, setYoy] = useState(null)
  const [subscriptionTotal, setSubscriptionTotal] = useState(0)
  const [nhsBreakdown, setNhsBreakdown] = useState(null)
  const [privateBreakdown, setPrivateBreakdown] = useState(null)
  const [allExpenses, setAllExpenses] = useState([])
  const [hasData, setHasData] = useState(false)
  const [loading, setLoading] = useState(false)

  const selectedPractice = practices.find((p) => p.id === parseInt(selectedPracticeId, 10)) ?? null

  // Load default basis from settings on mount
  useEffect(() => {
    getSetting('accountingBasis').then((val) => {
      if (val === 'cash' || val === 'accrual') {
        setBasis(val)
      }
    })
  }, [])

  const loadData = useCallback(async () => {
    const practiceId = parseInt(selectedPracticeId, 10)
    if (!practiceId) {
      setPandl(null)
      setHasData(false)
      setVariance(null)
      setYoy(null)
      setNhsBreakdown(null)
      setPrivateBreakdown(null)
      setAllExpenses([])
      return
    }

    setLoading(true)
    try {
      const [monthlyTotals, expenses, travel, subTotal] = await Promise.all([
        getMonthlyTotals(practiceId, year, month),
        getExpenses(),
        getTravel(),
        getMonthlySubscriptionTotal(year),
      ])

      setAllExpenses(expenses)
      setSubscriptionTotal(subTotal)

      if (!monthlyTotals) {
        setPandl(null)
        setHasData(false)
        setVariance(null)
        setYoy(null)
        setNhsBreakdown(null)
        setPrivateBreakdown(null)
        return
      }

      const result = calcPandL({ monthlyTotals, expenses, travel, basis })
      setPandl(result)
      setHasData(true)

      // Variance data (for accrual mode)
      if (basis === 'accrual') {
        const [nhsPatients, privatePatients, nhsPayslips, privatePayments] = await Promise.all([
          getNHSPatients(practiceId, year, month),
          getPrivatePatients(practiceId, year, month),
          getAllNHSPayslips(year),
          getAllPrivatePayments(year),
        ])

        const earned = calcIncomeEarned(nhsPatients, privatePatients, year, month)
        const received = calcIncomeReceived(
          nhsPayslips.filter((ps) => ps.month === month),
          privatePayments.filter((pp) => pp.month === month),
          year,
          month,
        )
        const varianceResult = calcVariance(earned, received)
        setVariance(varianceResult)
        setNhsBreakdown(earned)
        setPrivateBreakdown(earned)
      } else {
        setVariance(null)
        // Still load breakdowns for PDF
        const [nhsPatients, privatePatients] = await Promise.all([
          getNHSPatients(practiceId, year, month),
          getPrivatePatients(practiceId, year, month),
        ])
        const earned = calcIncomeEarned(nhsPatients, privatePatients, year, month)
        setNhsBreakdown(earned)
        setPrivateBreakdown(earned)
      }

      // Year-on-Year
      const [currentTotals, previousTotals] = await Promise.all([
        getAllMonthlyTotals(year),
        getAllMonthlyTotals(year - 1),
      ])

      if (previousTotals.length > 0) {
        const yoyResult = calcYearOnYear(currentTotals, previousTotals)
        setYoy(yoyResult)
      } else {
        setYoy(null)
      }
    } finally {
      setLoading(false)
    }
  }, [selectedPracticeId, year, month, basis])

  useEffect(() => {
    loadData()
  }, [loadData])

  const practiceName = selectedPractice ? selectedPractice.name : 'All Practices'
  const period = `${monthName(month)} ${year}`

  function handleExportCsv() {
    if (!pandl) return
    const csv = buildCsvRows(pandl, period, practiceName, variance, yoy)
    downloadCsv(
      csv,
      `PandL-${practiceName.replace(/\s+/g, '-')}-${year}-${String(month).padStart(2, '0')}.csv`,
    )
  }

  function handleDownloadPDF() {
    if (!pandl) return
    generatePDF({
      pandl,
      practiceName,
      period,
      basis,
      variance,
      yoy,
      subscriptionTotal,
      nhsBreakdown,
      privateBreakdown,
      expenses: allExpenses,
    })
  }

  const netProfitHighlight = pandl ? (pandl.netProfit >= 0 ? 'green' : 'red') : null

  const grossProfitHighlight = pandl ? (pandl.grossProfit >= 0 ? 'gross' : 'red') : null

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

        {/* Action buttons */}
        <div className="flex items-center gap-2 print:hidden">
          <button
            onClick={handleDownloadPDF}
            disabled={!pandl}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <FileText size={14} />
            Download PDF
          </button>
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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8 print:hidden">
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

        <BasisToggle basis={basis} onChange={setBasis} />
      </div>

      {/* Loading state */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <p className="text-sm text-gray-500 dark:text-gray-400">Loading...</p>
        </div>
      )}

      {/* Empty state */}
      {!loading && !hasData && selectedPracticeId && (
        <div className="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 p-12 text-center">
          <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">
            No data found for{' '}
            <strong className="text-gray-700 dark:text-gray-300">{practiceName}</strong> in{' '}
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
        <div className="space-y-6">
          <div className="rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-6 print:border-0 print:p-0">
            {/* Statement header */}
            <div className="mb-6 pb-4 border-b border-gray-200 dark:border-gray-700 print:block">
              <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                Profit &amp; Loss Statement
              </p>
              <p className="text-base font-semibold text-gray-900 dark:text-white">
                {practiceName}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Period: {period} &middot;{' '}
                <span className="capitalize">{basis} basis</span>
              </p>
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
              <PandLRow
                label="NHS Lab Fees"
                value={pandl.costOfSales.nhsLabFees}
                indent
                dimIfZero
              />
              <PandLRow
                label="Private Lab Fees"
                value={pandl.costOfSales.privateLabFees}
                indent
                dimIfZero
              />
              <PandLRow
                label="Therapist Fees"
                value={pandl.costOfSales.therapistFees}
                indent
                dimIfZero
              />
              <PandLRow
                label="NHS Clawback"
                value={pandl.costOfSales.nhsClawback}
                indent
                dimIfZero
              />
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
              {subscriptionTotal > 0 && (
                <div className="pl-6 py-1">
                  <span className="text-xs text-gray-400 dark:text-gray-500 italic">
                    (Subscriptions include {formatCurrency(subscriptionTotal)}/mo from subscription
                    register)
                  </span>
                </div>
              )}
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

          {/* Variance Section (Accrual only) */}
          {basis === 'accrual' && variance && (
            <div className="rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-6">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-4">
                Variance &mdash; Earned vs Received
              </h2>
              <div className="space-y-1">
                <PandLRow
                  label="Income Earned (work done)"
                  value={variance.expected}
                  indent
                />
                <PandLRow
                  label="Income Received (cash)"
                  value={variance.actual}
                  indent
                />
                <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                  <div className="flex items-center justify-between py-2">
                    <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                      Variance
                    </span>
                    <span
                      className={[
                        'text-sm font-bold',
                        variance.variance >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400',
                      ].join(' ')}
                    >
                      {formatCurrency(variance.variance)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      Variance %
                    </span>
                    <span
                      className={[
                        'text-xs font-medium',
                        variance.variance >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400',
                      ].join(' ')}
                    >
                      {variance.variancePct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Year-on-Year Comparison */}
          {yoy && (yoy.ytdCurrent > 0 || yoy.ytdPrevious > 0) && (
            <div className="rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 p-6">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-4">
                Year-on-Year Comparison
              </h2>

              {/* Table header */}
              <div className="grid grid-cols-5 gap-2 pb-2 border-b border-gray-300 dark:border-gray-600 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                <span>Line Item</span>
                <span className="text-right">{year}</span>
                <span className="text-right">{year - 1}</span>
                <span className="text-right">Change</span>
                <span className="text-right">Change %</span>
              </div>

              {/* YTD Summary */}
              <YoYRow
                label="Total Turnover (YTD)"
                current={yoy.ytdCurrent}
                previous={yoy.ytdPrevious}
                change={yoy.ytdChange}
                changePct={yoy.ytdChangePct}
              />

              {/* Monthly breakdown — show only months with data */}
              {yoy.monthComparisons
                .filter((mc) => mc.current > 0 || mc.previous > 0)
                .map((mc) => (
                  <YoYRow
                    key={mc.month}
                    label={monthName(mc.month)}
                    current={mc.current}
                    previous={mc.previous}
                    change={mc.change}
                    changePct={mc.changePct}
                  />
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
