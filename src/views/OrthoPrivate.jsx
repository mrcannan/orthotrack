import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Pencil,
  Plus,
  Target,
  Trash2,
  X,
} from 'lucide-react'
import { usePractice } from '../context/PracticeContext'
import {
  getPrivatePatients,
  addPrivatePatient,
  updatePrivatePatient,
  deletePrivatePatient,
  getPrivatePaymentsByPatient,
  getAllPrivatePayments,
  addPrivatePayment,
  updatePrivatePayment,
  deletePrivatePayment,
  getPractices,
  getSetting,
} from '../data/storage'
import {
  calcPrivatePatient,
  calcPaymentReliability,
  getUnreliablePatients,
  calcBadDebt,
  formatCurrency,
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

const ALIGNER_MANUFACTURERS = [
  'Invisalign',
  'Spark',
  'SureSmile',
  'ClearCorrect',
  'Angel Aligners',
  'Other',
  'N/A',
]

const ALIGNER_CATEGORIES = ['Comprehensive', 'Moderate', 'Lite', 'Teen', 'N/A']

const PRACTICE_PAYMENT_OPTIONS = [
  { value: 'upfront', label: 'Practice paid 50% upfront as patient pays' },
  { value: 'spread', label: 'Practice paid spread across instalment plan' },
]

function emptyForm(practice) {
  return {
    paymentType: 'full',
    // Full payment fields
    fullFee: '',
    // Instalment fields
    deposit: '',
    depositDate: '',
    instalmentAmount: '',
    instalmentDuration: '',
    instalmentStartDate: '',
    practicePaymentBehaviour: 'upfront',
    // Shared fields
    patientRef: '',
    initials: '',
    licenceFee: '',
    labFee: '',
    materialsCost: '',
    practicePct: practice?.privatePct ?? '',
    materialsPct: practice?.materialsPct ?? '',
    labPct: '',
    alignerManufacturer: 'N/A',
    alignerLabFee: '',
    alignerCategory: 'N/A',
    // Write-off fields
    writeOff: '',
    writeOffDate: '',
    writeOffReason: '',
    badDebt: '',
    retentionFeePaid: false,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Small reusable field components
// ─────────────────────────────────────────────────────────────────────────────

function Label({ htmlFor, children }) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
    >
      {children}
    </label>
  )
}

function TextInput({ id, value, onChange, maxLength, required, placeholder }) {
  return (
    <input
      id={id}
      type="text"
      required={required}
      maxLength={maxLength}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
    />
  )
}

function CurrencyInput({ id, value, onChange }) {
  return (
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
  )
}

function NumberInput({ id, value, onChange, min, max, placeholder }) {
  return (
    <input
      id={id}
      type="number"
      inputMode="numeric"
      min={min ?? 0}
      max={max}
      step="1"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder ?? '0'}
      className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
    />
  )
}

function DateInput({ id, value, onChange }) {
  return (
    <input
      id={id}
      type="date"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
    />
  )
}

function PctInput({ id, value, onChange }) {
  return (
    <div className="relative">
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min="0"
        max="100"
        step="0.1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0.0"
        className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-3 pr-8 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
      />
      <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 dark:text-gray-500 text-sm">
        %
      </span>
    </div>
  )
}

function SelectInput({ id, value, onChange, options }) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
    >
      {options.map((o) => {
        const val = typeof o === 'object' ? o.value : o
        const lbl = typeof o === 'object' ? o.label : o
        return (
          <option key={val} value={val}>
            {lbl}
          </option>
        )
      })}
    </select>
  )
}

function RadioGroup({ name, value, onChange, options }) {
  return (
    <div className="flex gap-4">
      {options.map((opt) => (
        <label key={opt.value} className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={value === opt.value}
            onChange={() => onChange(opt.value)}
            className="h-4 w-4 border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500"
          />
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{opt.label}</span>
        </label>
      ))}
    </div>
  )
}

function ReadOnlyCalcRow({ label, value, highlight }) {
  return (
    <div
      className={`flex items-center justify-between rounded-lg px-4 py-2.5 ${
        highlight
          ? 'bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-700'
          : 'bg-gray-50 dark:bg-gray-800/50'
      }`}
    >
      <span
        className={`text-sm font-medium ${
          highlight
            ? 'text-emerald-700 dark:text-emerald-300'
            : 'text-gray-600 dark:text-gray-400'
        }`}
      >
        {label}
      </span>
      <span
        className={`text-sm font-semibold tabular-nums ${
          highlight
            ? 'text-emerald-900 dark:text-emerald-100'
            : 'text-gray-900 dark:text-white'
        }`}
      >
        {value}
      </span>
    </div>
  )
}

function ProgressBar({ value, max, color = 'indigo' }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const colorMap = {
    indigo: 'bg-indigo-500 dark:bg-indigo-400',
    emerald: 'bg-emerald-500 dark:bg-emerald-400',
    red: 'bg-red-500 dark:bg-red-400',
    amber: 'bg-amber-500 dark:bg-amber-400',
  }
  return (
    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5 overflow-hidden">
      <div
        className={`h-2.5 rounded-full transition-all duration-500 ${colorMap[color] ?? colorMap.indigo}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

function ReliabilityBadge({ score }) {
  if (score == null) return <span className="text-xs text-gray-400">N/A</span>
  let cls = 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
  if (score >= 80) cls = 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300'
  else if (score >= 50) cls = 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>
      {score}
    </span>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Payment Schedule helpers
// ─────────────────────────────────────────────────────────────────────────────

function generateExpectedSchedule(patient) {
  if (patient.paymentType !== 'instalments') return []

  const deposit = Number(patient.deposit) || 0
  const instalmentAmount = Number(patient.instalmentAmount) || 0
  const duration = Number(patient.instalmentDuration) || 0
  const startDate = patient.instalmentStartDate || patient.depositDate || ''

  const schedule = []

  // Deposit entry
  if (deposit > 0) {
    schedule.push({
      month: 0,
      label: 'Deposit',
      expected: deposit,
      dueDate: patient.depositDate || '',
    })
  }

  // Monthly instalments
  if (startDate && duration > 0) {
    const start = new Date(startDate)
    for (let i = 0; i < duration; i++) {
      const d = new Date(start.getFullYear(), start.getMonth() + i, start.getDate())
      schedule.push({
        month: i + 1,
        label: `Month ${i + 1}`,
        expected: instalmentAmount,
        dueDate: d.toISOString().slice(0, 10),
      })
    }
  }

  return schedule
}

function derivePaymentStatus(entry, payment) {
  if (!payment || (Number(payment.received) || 0) === 0) {
    // Check if past due
    const today = new Date()
    const due = new Date(entry.dueDate)
    if (entry.dueDate && due < today) return 'missed'
    return 'pending'
  }
  const received = Number(payment.received) || 0
  const expected = Number(entry.expected) || 0
  if (received < expected) return 'partial'
  // Check if late (after 7th of the month)
  if (payment.dateReceived && entry.dueDate) {
    const dueMonth = new Date(entry.dueDate)
    const lateThreshold = new Date(dueMonth.getFullYear(), dueMonth.getMonth(), 7)
    if (new Date(payment.dateReceived) > lateThreshold) return 'late'
  }
  return 'paid'
}

const STATUS_COLORS = {
  paid: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  partial: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300',
  missed: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
  late: 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300',
  pending: 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400',
}

// ─────────────────────────────────────────────────────────────────────────────
// Payment Schedule Panel (inline, shown when expanding a patient row)
// ─────────────────────────────────────────────────────────────────────────────

function PaymentSchedulePanel({ patient, payments, onPaymentUpdate }) {
  const schedule = useMemo(() => generateExpectedSchedule(patient), [patient])
  const [saving, setSaving] = useState(null)

  if (schedule.length === 0) {
    return (
      <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
        No instalment schedule configured. Edit the patient to set up instalments.
      </div>
    )
  }

  // Match payments to schedule entries by month index
  const paymentMap = {}
  for (const p of payments) {
    paymentMap[p.monthIndex ?? p.month] = p
  }

  const totalExpected = schedule.reduce((s, e) => s + e.expected, 0)
  const totalReceived = payments.reduce((s, p) => s + (Number(p.received) || 0), 0)
  const balanceRemaining = totalExpected - totalReceived
  const pctPaid = totalExpected > 0 ? (totalReceived / totalExpected) * 100 : 0

  async function markPaid(entry) {
    setSaving(entry.month)
    const existing = paymentMap[entry.month]
    const today = new Date().toISOString().slice(0, 10)
    try {
      if (existing) {
        await onPaymentUpdate({
          ...existing,
          received: entry.expected,
          dateReceived: today,
          status: 'paid',
        })
      } else {
        await onPaymentUpdate({
          patientId: patient.id,
          monthIndex: entry.month,
          month: new Date(entry.dueDate).getMonth() + 1,
          year: new Date(entry.dueDate).getFullYear(),
          expected: entry.expected,
          received: entry.expected,
          dateReceived: today,
          status: 'paid',
        })
      }
    } finally {
      setSaving(null)
    }
  }

  return (
    <div className="space-y-4 px-4 py-4">
      {/* Outstanding balance bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600 dark:text-gray-400">
            Paid: <span className="font-semibold text-gray-900 dark:text-white">{formatCurrency(totalReceived)}</span>
            {' / '}
            {formatCurrency(totalExpected)}
          </span>
          <span className="font-semibold text-gray-900 dark:text-white">{pctPaid.toFixed(0)}%</span>
        </div>
        <ProgressBar value={totalReceived} max={totalExpected} color="emerald" />
        <div className="text-sm text-gray-600 dark:text-gray-400">
          Balance remaining: <span className="font-semibold text-red-600 dark:text-red-400">{formatCurrency(balanceRemaining)}</span>
        </div>
      </div>

      {/* Schedule table */}
      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
          <thead className="bg-gray-50 dark:bg-gray-800">
            <tr>
              {['Month', 'Expected', 'Received', 'Date Received', 'Status', ''].map((h) => (
                <th key={h} className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900">
            {schedule.map((entry) => {
              const payment = paymentMap[entry.month]
              const status = derivePaymentStatus(entry, payment)
              const received = Number(payment?.received) || 0
              return (
                <tr key={entry.month}>
                  <td className="px-3 py-2 font-medium text-gray-900 dark:text-white whitespace-nowrap">
                    {entry.label}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-gray-600 dark:text-gray-300 whitespace-nowrap">
                    {formatCurrency(entry.expected)}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-gray-600 dark:text-gray-300 whitespace-nowrap">
                    {received > 0 ? formatCurrency(received) : '—'}
                  </td>
                  <td className="px-3 py-2 text-gray-600 dark:text-gray-300 whitespace-nowrap">
                    {payment?.dateReceived || '—'}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[status]}`}>
                      {status}
                    </span>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {status !== 'paid' && (
                      <button
                        type="button"
                        onClick={() => markPaid(entry)}
                        disabled={saving === entry.month}
                        className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-50"
                      >
                        <Check size={12} />
                        {saving === entry.month ? 'Saving...' : 'Mark Paid'}
                      </button>
                    )}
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
// Patient Add/Edit Modal
// ─────────────────────────────────────────────────────────────────────────────

function PatientModal({ practice, patient, onSave, onClose }) {
  const isEdit = Boolean(patient?.id)
  const [form, setForm] = useState(() =>
    patient
      ? {
          paymentType: patient.paymentType ?? 'full',
          fullFee: patient.fullFee != null ? String(patient.fullFee) : (patient.oneOffFee != null ? String(patient.oneOffFee) : ''),
          deposit: patient.deposit != null ? String(patient.deposit) : '',
          depositDate: patient.depositDate ?? '',
          instalmentAmount: patient.instalmentAmount != null ? String(patient.instalmentAmount) : '',
          instalmentDuration: patient.instalmentDuration != null ? String(patient.instalmentDuration) : '',
          instalmentStartDate: patient.instalmentStartDate ?? '',
          practicePaymentBehaviour: patient.practicePaymentBehaviour ?? 'upfront',
          patientRef: patient.patientRef ?? '',
          initials: patient.initials ?? '',
          licenceFee: patient.licenceFee != null ? String(patient.licenceFee) : '',
          labFee: patient.labFee != null ? String(patient.labFee) : '',
          materialsCost: patient.materialsCost != null ? String(patient.materialsCost) : '',
          practicePct: patient.practicePct != null ? String(patient.practicePct) : '',
          materialsPct: patient.materialsPct != null ? String(patient.materialsPct) : '',
          labPct: patient.labPct != null ? String(patient.labPct) : '',
          alignerManufacturer: patient.alignerManufacturer ?? 'N/A',
          alignerLabFee: patient.alignerLabFee != null ? String(patient.alignerLabFee) : '',
          alignerCategory: patient.alignerCategory ?? 'N/A',
          writeOff: patient.writeOff != null ? String(patient.writeOff) : '',
          writeOffDate: patient.writeOffDate ?? '',
          writeOffReason: patient.writeOffReason ?? '',
          badDebt: patient.badDebt != null ? String(patient.badDebt) : '',
          retentionFeePaid: patient.retentionFeePaid ?? false,
        }
      : emptyForm(practice)
  )

  const [saving, setSaving] = useState(false)

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const nums = useMemo(() => {
    const n = (v) => parseFloat(v) || 0
    const base = {
      paymentType: form.paymentType,
      licenceFee: n(form.licenceFee),
      labFee: n(form.labFee),
      materialsCost: n(form.materialsCost),
      practicePct: n(form.practicePct),
      materialsPct: n(form.materialsPct),
      labPct: n(form.labPct),
      alignerLabFee: n(form.alignerLabFee),
      badDebt: n(form.badDebt),
      writeOff: n(form.writeOff),
    }
    if (form.paymentType === 'full') {
      base.fullFee = n(form.fullFee)
    } else {
      base.deposit = n(form.deposit)
      base.instalmentAmount = n(form.instalmentAmount)
      base.instalmentDuration = n(form.instalmentDuration)
    }
    return base
  }, [form])

  const calc = useMemo(() => calcPrivatePatient(nums), [nums])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.patientRef.trim()) return
    setSaving(true)
    try {
      const record = {
        ...nums,
        patientRef: form.patientRef.trim(),
        initials: form.initials.trim(),
        alignerManufacturer: form.alignerManufacturer,
        alignerCategory: form.alignerCategory,
        retentionFeePaid: form.retentionFeePaid,
        depositDate: form.depositDate,
        instalmentStartDate: form.instalmentStartDate,
        practicePaymentBehaviour: form.practicePaymentBehaviour,
        writeOffDate: form.writeOffDate,
        writeOffReason: form.writeOffReason.trim(),
      }
      await onSave(record)
    } finally {
      setSaving(false)
    }
  }

  const modalRef = useRef(null)
  useEffect(() => {
    const el = modalRef.current
    if (!el) return
    const focusable = el.querySelectorAll(
      'input, select, button, textarea, [tabindex]:not([tabindex="-1"])'
    )
    focusable[0]?.focus()
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-2xl rounded-2xl bg-white dark:bg-gray-900 shadow-2xl my-8"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {isEdit ? 'Edit Private Patient' : 'Add Private Patient'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
            {/* Row 1: Patient Ref + Initials */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="priv-patientRef">Patient Reference / ID *</Label>
                <TextInput
                  id="priv-patientRef"
                  value={form.patientRef}
                  onChange={(v) => set('patientRef', v)}
                  required
                  placeholder="e.g. PP001"
                />
              </div>
              <div>
                <Label htmlFor="priv-initials">Initials</Label>
                <TextInput
                  id="priv-initials"
                  value={form.initials}
                  onChange={(v) => set('initials', v)}
                  maxLength={5}
                  placeholder="e.g. J.D."
                />
              </div>
            </div>

            {/* Payment Type */}
            <div>
              <Label>Payment Type</Label>
              <RadioGroup
                name="paymentType"
                value={form.paymentType}
                onChange={(v) => set('paymentType', v)}
                options={[
                  { value: 'full', label: 'Full Payment' },
                  { value: 'instalments', label: 'Instalments' },
                ]}
              />
            </div>

            {/* Full Payment fields */}
            {form.paymentType === 'full' && (
              <div>
                <Label htmlFor="priv-fullFee">Full Fee (£)</Label>
                <CurrencyInput
                  id="priv-fullFee"
                  value={form.fullFee}
                  onChange={(v) => set('fullFee', v)}
                />
              </div>
            )}

            {/* Instalment fields */}
            {form.paymentType === 'instalments' && (
              <div className="space-y-4 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-900/10 p-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="priv-deposit">Deposit Amount (£)</Label>
                    <CurrencyInput
                      id="priv-deposit"
                      value={form.deposit}
                      onChange={(v) => set('deposit', v)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="priv-depositDate">Deposit Date</Label>
                    <DateInput
                      id="priv-depositDate"
                      value={form.depositDate}
                      onChange={(v) => set('depositDate', v)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="priv-instalmentAmount">Instalment (£/month)</Label>
                    <CurrencyInput
                      id="priv-instalmentAmount"
                      value={form.instalmentAmount}
                      onChange={(v) => set('instalmentAmount', v)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="priv-instalmentDuration">Duration (months)</Label>
                    <NumberInput
                      id="priv-instalmentDuration"
                      value={form.instalmentDuration}
                      onChange={(v) => set('instalmentDuration', v)}
                      min={1}
                      max={60}
                      placeholder="e.g. 18"
                    />
                  </div>
                  <div>
                    <Label htmlFor="priv-instalmentStartDate">Start Date</Label>
                    <DateInput
                      id="priv-instalmentStartDate"
                      value={form.instalmentStartDate}
                      onChange={(v) => set('instalmentStartDate', v)}
                    />
                  </div>
                </div>
                <div>
                  <Label>Practice Payment Behaviour</Label>
                  <RadioGroup
                    name="practicePaymentBehaviour"
                    value={form.practicePaymentBehaviour}
                    onChange={(v) => set('practicePaymentBehaviour', v)}
                    options={PRACTICE_PAYMENT_OPTIONS}
                  />
                </div>
              </div>
            )}

            {/* Row: Licence Fee + Lab Fee + Materials Cost */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="priv-licenceFee">Licence Fee (£)</Label>
                <CurrencyInput
                  id="priv-licenceFee"
                  value={form.licenceFee}
                  onChange={(v) => set('licenceFee', v)}
                />
              </div>
              <div>
                <Label htmlFor="priv-labFee">Lab Fee (£)</Label>
                <CurrencyInput
                  id="priv-labFee"
                  value={form.labFee}
                  onChange={(v) => set('labFee', v)}
                />
              </div>
              <div>
                <Label htmlFor="priv-materialsCost">Materials Cost (£)</Label>
                <CurrencyInput
                  id="priv-materialsCost"
                  value={form.materialsCost}
                  onChange={(v) => set('materialsCost', v)}
                />
              </div>
            </div>

            {/* Row: Practice % + Materials % + Lab % */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="priv-practicePct">Practice %</Label>
                <PctInput
                  id="priv-practicePct"
                  value={form.practicePct}
                  onChange={(v) => set('practicePct', v)}
                />
              </div>
              <div>
                <Label htmlFor="priv-materialsPct">Materials %</Label>
                <PctInput
                  id="priv-materialsPct"
                  value={form.materialsPct}
                  onChange={(v) => set('materialsPct', v)}
                />
              </div>
              <div>
                <Label htmlFor="priv-labPct">Lab %</Label>
                <PctInput
                  id="priv-labPct"
                  value={form.labPct}
                  onChange={(v) => set('labPct', v)}
                />
              </div>
            </div>

            {/* Row: Aligner Manufacturer + Aligner Lab Fee + Aligner Category */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="priv-alignerManufacturer">Aligner Manufacturer</Label>
                <SelectInput
                  id="priv-alignerManufacturer"
                  value={form.alignerManufacturer}
                  onChange={(v) => set('alignerManufacturer', v)}
                  options={ALIGNER_MANUFACTURERS}
                />
              </div>
              <div>
                <Label htmlFor="priv-alignerLabFee">Aligner Lab Fee (£)</Label>
                <CurrencyInput
                  id="priv-alignerLabFee"
                  value={form.alignerLabFee}
                  onChange={(v) => set('alignerLabFee', v)}
                />
              </div>
              <div>
                <Label htmlFor="priv-alignerCategory">Aligner Category</Label>
                <SelectInput
                  id="priv-alignerCategory"
                  value={form.alignerCategory}
                  onChange={(v) => set('alignerCategory', v)}
                  options={ALIGNER_CATEGORIES}
                />
              </div>
            </div>

            {/* Row: Bad Debt + Write-off + Retention Fee Paid */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="priv-badDebt">Bad Debt (£)</Label>
                <CurrencyInput
                  id="priv-badDebt"
                  value={form.badDebt}
                  onChange={(v) => set('badDebt', v)}
                />
              </div>
              <div>
                <Label htmlFor="priv-writeOff">Write-Off (£)</Label>
                <CurrencyInput
                  id="priv-writeOff"
                  value={form.writeOff}
                  onChange={(v) => set('writeOff', v)}
                />
              </div>
              <div className="flex flex-col justify-end pb-0.5">
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    id="priv-retentionFeePaid"
                    type="checkbox"
                    checked={form.retentionFeePaid}
                    onChange={(e) => set('retentionFeePaid', e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Retention Fee Paid
                  </span>
                </label>
              </div>
            </div>

            {/* Write-off details (shown when write-off > 0) */}
            {parseFloat(form.writeOff) > 0 && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="priv-writeOffDate">Write-Off Date</Label>
                  <DateInput
                    id="priv-writeOffDate"
                    value={form.writeOffDate}
                    onChange={(v) => set('writeOffDate', v)}
                  />
                </div>
                <div>
                  <Label htmlFor="priv-writeOffReason">Write-Off Reason</Label>
                  <TextInput
                    id="priv-writeOffReason"
                    value={form.writeOffReason}
                    onChange={(v) => set('writeOffReason', v)}
                    placeholder="e.g. Patient relocated"
                  />
                </div>
              </div>
            )}

            {/* Live calculations */}
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                Calculated Results
              </p>
              <ReadOnlyCalcRow
                label="Gross Private Income"
                value={formatCurrency(calc.grossPrivateIncome)}
              />
              <ReadOnlyCalcRow label="Lab Deduction" value={formatCurrency(calc.labDeduction)} />
              <ReadOnlyCalcRow
                label="Materials Deduction"
                value={formatCurrency(calc.materialsDeduction)}
              />
              <ReadOnlyCalcRow
                label="Practice Deduction"
                value={formatCurrency(calc.practiceDeduction)}
              />
              <ReadOnlyCalcRow
                label="Net Payable"
                value={formatCurrency(calc.netPayable)}
                highlight
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Patient'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main view
// ─────────────────────────────────────────────────────────────────────────────

export default function OrthoPrivate() {
  const { practices } = usePractice()

  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [practiceId, setPracticeId] = useState('')
  const [patients, setPatients] = useState([])
  const [allPayments, setAllPayments] = useState([])
  const [incomeGoal, setIncomeGoal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPatient, setEditingPatient] = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [expandedPatientId, setExpandedPatientId] = useState(null)
  const [patientPayments, setPatientPayments] = useState({})

  const selectedPractice = useMemo(
    () => practices.find((p) => p.id === parseInt(practiceId, 10)) ?? null,
    [practices, practiceId]
  )

  // Load income goal setting
  useEffect(() => {
    getSetting('privateIncomeGoal').then((val) => {
      if (val != null) setIncomeGoal(Number(val) || 0)
    })
  }, [])

  const loadPatients = useCallback(async () => {
    const id = parseInt(practiceId, 10)
    if (!id) {
      setPatients([])
      return
    }
    setLoading(true)
    try {
      const [data, payments] = await Promise.all([
        getPrivatePatients(id, year, month),
        getAllPrivatePayments(year),
      ])
      setPatients(data)
      setAllPayments(payments)
    } finally {
      setLoading(false)
    }
  }, [practiceId, year, month])

  useEffect(() => {
    loadPatients()
  }, [loadPatients])

  // Load payments for expanded patient
  useEffect(() => {
    if (expandedPatientId == null) return
    getPrivatePaymentsByPatient(expandedPatientId).then((payments) => {
      setPatientPayments((prev) => ({ ...prev, [expandedPatientId]: payments }))
    })
  }, [expandedPatientId])

  const enrichedPatients = useMemo(
    () =>
      patients.map((p) => {
        const _calc = calcPrivatePatient(p)
        const reliability = p.paymentType === 'instalments'
          ? calcPaymentReliability(allPayments, p.id)
          : null
        return { ...p, _calc, _reliability: reliability }
      }),
    [patients, allPayments]
  )

  // YTD income calculation (sum net payable across all patients this year, all months)
  const [ytdIncome, setYtdIncome] = useState(0)
  useEffect(() => {
    const id = parseInt(practiceId, 10)
    if (!id) {
      setYtdIncome(0)
      return
    }
    // We need all patients for the year — import from storage
    import('../data/storage.js').then(({ getAllPrivatePatients: getAllForYear }) => {
      getAllForYear(id, year).then((allPatients) => {
        const total = allPatients.reduce((sum, p) => sum + calcPrivatePatient(p).netPayable, 0)
        setYtdIncome(total)
      })
    })
  }, [practiceId, year, patients])

  // Bad debt summary
  const badDebtSummary = useMemo(() => calcBadDebt(patients), [patients])

  // Summary totals
  const summary = useMemo(() => {
    let totalOutstanding = 0
    let totalReliability = 0
    let reliabilityCount = 0

    const base = enrichedPatients.reduce(
      (acc, p) => {
        // Compute outstanding for instalment patients
        if (p.paymentType === 'instalments' && p._reliability) {
          totalOutstanding += Math.max(0, p._reliability.totalExpected - p._reliability.totalReceived)
        }
        if (p._reliability) {
          totalReliability += p._reliability.reliabilityScore
          reliabilityCount++
        }
        return {
          count: acc.count + 1,
          totalGross: acc.totalGross + p._calc.grossPrivateIncome,
          totalNet: acc.totalNet + p._calc.netPayable,
        }
      },
      { count: 0, totalGross: 0, totalNet: 0 }
    )

    return {
      ...base,
      totalOutstanding,
      reliabilityAvg: reliabilityCount > 0 ? Math.round(totalReliability / reliabilityCount) : null,
      totalLostIncome: badDebtSummary.totalLostIncome,
    }
  }, [enrichedPatients, badDebtSummary])

  async function handleSave(record) {
    const id = parseInt(practiceId, 10)
    if (editingPatient?.id) {
      await updatePrivatePatient({ ...record, id: editingPatient.id, practiceId: id, year, month })
    } else {
      await addPrivatePatient({ ...record, practiceId: id, year, month })
    }
    setModalOpen(false)
    setEditingPatient(null)
    await loadPatients()
  }

  async function handleDelete(patientId) {
    await deletePrivatePatient(patientId)
    setDeleteConfirm(null)
    await loadPatients()
  }

  async function handlePaymentUpdate(payment) {
    if (payment.id) {
      await updatePrivatePayment(payment)
    } else {
      await addPrivatePayment(payment)
    }
    // Reload payments for this patient
    const payments = await getPrivatePaymentsByPatient(payment.patientId)
    setPatientPayments((prev) => ({ ...prev, [payment.patientId]: payments }))
    // Reload all payments for reliability recalc
    const allPay = await getAllPrivatePayments(year)
    setAllPayments(allPay)
  }

  function openAdd() {
    setEditingPatient(null)
    setModalOpen(true)
  }

  function openEdit(patient) {
    setEditingPatient(patient)
    setModalOpen(true)
  }

  function toggleExpand(patientId) {
    setExpandedPatientId((prev) => (prev === patientId ? null : patientId))
  }

  function exportCSV() {
    const headers = [
      'Patient Ref',
      'Initials',
      'Type',
      'Gross Income',
      'Net Payable',
      'Outstanding',
      'Reliability',
      'Aligner',
      'Aligner Category',
      'Bad Debt',
      'Write-Off',
      'Retention Paid',
    ]
    const rows = enrichedPatients.map((p) => [
      p.patientRef,
      p.initials ?? '',
      p.paymentType ?? 'full',
      p._calc.grossPrivateIncome.toFixed(2),
      p._calc.netPayable.toFixed(2),
      p._reliability ? Math.max(0, p._reliability.totalExpected - p._reliability.totalReceived).toFixed(2) : '0.00',
      p._reliability ? String(p._reliability.reliabilityScore) : 'N/A',
      p.alignerManufacturer ?? '',
      p.alignerCategory ?? '',
      (p.badDebt || 0).toFixed(2),
      (p.writeOff || 0).toFixed(2),
      p.retentionFeePaid ? 'Yes' : 'No',
    ])
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `private-patients-${year}-${String(month).padStart(2, '0')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Ortho Private</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Per-patient private orthodontic treatment tracking
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCSV}
            disabled={!practiceId || enrichedPatients.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40"
          >
            <Download size={15} />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            disabled={!practiceId}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40"
          >
            <Plus size={15} />
            Add Patient
          </button>
        </div>
      </div>

      {/* Private Income Goal KPI */}
      {incomeGoal > 0 && practiceId && (
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-900/10 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-900/40">
              <Target size={20} className="text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                Private Income Goal ({year})
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {formatCurrency(ytdIncome)} <span className="text-base font-normal text-gray-500 dark:text-gray-400">/ {formatCurrency(incomeGoal)}</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {incomeGoal > 0 ? ((ytdIncome / incomeGoal) * 100).toFixed(1) : '0.0'}%
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">complete</p>
            </div>
          </div>
          <ProgressBar value={ytdIncome} max={incomeGoal} color="indigo" />
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 px-4 py-3 border border-gray-200 dark:border-gray-700">
        {/* Practice selector */}
        <div className="min-w-[200px]">
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Practice <span className="text-red-500">*</span>
          </label>
          <select
            value={practiceId}
            onChange={(e) => setPracticeId(e.target.value)}
            className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
          >
            <option value="">-- Select a practice --</option>
            {practices.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Year */}
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Year
          </label>
          <select
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value, 10))}
            className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {/* Month */}
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Month
          </label>
          <select
            value={month}
            onChange={(e) => setMonth(parseInt(e.target.value, 10))}
            className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* No practice selected */}
      {!practiceId && (
        <div className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 p-10 text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Select a practice above to view and manage private patients.
          </p>
        </div>
      )}

      {/* Main content */}
      {practiceId && (
        <>
          {loading ? (
            <div className="py-12 text-center text-sm text-gray-500 dark:text-gray-400">
              Loading...
            </div>
          ) : enrichedPatients.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 p-10 text-center">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                No private patients recorded for this period.
              </p>
              <button
                type="button"
                onClick={openAdd}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
              >
                <Plus size={15} />
                Add First Patient
              </button>
            </div>
          ) : (
            <>
              {/* Summary bar */}
              <div className="flex flex-wrap items-center gap-6 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 px-5 py-3">
                <span className="text-sm text-gray-600 dark:text-gray-300">
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {summary.count}
                  </span>{' '}
                  {summary.count === 1 ? 'patient' : 'patients'}
                </span>
                <span className="text-sm text-gray-600 dark:text-gray-300">
                  Total Gross:{' '}
                  <span className="font-semibold text-gray-900 dark:text-white tabular-nums">
                    {formatCurrency(summary.totalGross)}
                  </span>
                </span>
                <span className="text-sm text-gray-600 dark:text-gray-300">
                  Total Net:{' '}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatCurrency(summary.totalNet)}
                  </span>
                </span>
                {summary.totalOutstanding > 0 && (
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    Outstanding:{' '}
                    <span className="font-semibold text-red-600 dark:text-red-400 tabular-nums">
                      {formatCurrency(summary.totalOutstanding)}
                    </span>
                  </span>
                )}
                {summary.totalLostIncome > 0 && (
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    Lost Income:{' '}
                    <span className="font-semibold text-red-600 dark:text-red-400 tabular-nums">
                      {formatCurrency(summary.totalLostIncome)}
                    </span>
                  </span>
                )}
                {summary.reliabilityAvg != null && (
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    Reliability Avg: <ReliabilityBadge score={summary.reliabilityAvg} />
                  </span>
                )}
              </div>

              {/* Patient table */}
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-800">
                    <tr>
                      {[
                        'Ref',
                        'Initials',
                        'Type',
                        'Gross',
                        'Net',
                        'Outstanding',
                        'Reliability',
                        'Aligner',
                        'Actions',
                      ].map((h) => (
                        <th
                          key={h}
                          className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 whitespace-nowrap"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900">
                    {enrichedPatients.map((p) => {
                      const outstanding = p._reliability
                        ? Math.max(0, p._reliability.totalExpected - p._reliability.totalReceived)
                        : 0
                      const isExpanded = expandedPatientId === p.id
                      return (
                        <React.Fragment key={p.id}>
                          <tr
                            onClick={() => openEdit(p)}
                            className="cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                          >
                            <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white whitespace-nowrap">
                              {p.patientRef}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap">
                              {p.initials || '--'}
                            </td>
                            <td className="px-4 py-3 text-sm whitespace-nowrap">
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                                  p.paymentType === 'instalments'
                                    ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300'
                                    : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                                }`}
                              >
                                {p.paymentType === 'instalments' ? 'Instalments' : 'Full'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 tabular-nums whitespace-nowrap">
                              {formatCurrency(p._calc.grossPrivateIncome)}
                            </td>
                            <td className="px-4 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums whitespace-nowrap">
                              {formatCurrency(p._calc.netPayable)}
                            </td>
                            <td className="px-4 py-3 text-sm tabular-nums whitespace-nowrap">
                              {p.paymentType === 'instalments' ? (
                                <span
                                  className={
                                    outstanding > 0
                                      ? 'font-semibold text-red-600 dark:text-red-400'
                                      : 'text-gray-500 dark:text-gray-400'
                                  }
                                >
                                  {formatCurrency(outstanding)}
                                </span>
                              ) : (
                                <span className="text-gray-400">--</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-sm whitespace-nowrap">
                              {p._reliability ? (
                                <ReliabilityBadge score={p._reliability.reliabilityScore} />
                              ) : (
                                <span className="text-xs text-gray-400">--</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap">
                              {p.alignerManufacturer === 'N/A' ? '--' : (p.alignerManufacturer || '--')}
                            </td>
                            <td
                              className="px-4 py-3 whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center gap-1.5">
                                {p.paymentType === 'instalments' && (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpand(p.id)}
                                    className="rounded p-1.5 text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-900/30"
                                    title="View payment schedule"
                                  >
                                    {isExpanded ? <ChevronUp size={14} /> : <Calendar size={14} />}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openEdit(p)}
                                  className="rounded p-1.5 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
                                  title="Edit"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirm(p.id)}
                                  className="rounded p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30"
                                  title="Delete"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                          {/* Expanded payment schedule row */}
                          {isExpanded && p.paymentType === 'instalments' && (
                            <tr>
                              <td colSpan={9} className="bg-purple-50/30 dark:bg-purple-900/5 border-b border-purple-100 dark:border-purple-900/30">
                                <PaymentSchedulePanel
                                  patient={p}
                                  payments={patientPayments[p.id] || []}
                                  onPaymentUpdate={handlePaymentUpdate}
                                />
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Bad Debt & Write-offs Summary */}
              {badDebtSummary.byPatient.length > 0 && (
                <div className="rounded-xl border border-red-200 dark:border-red-800/60 overflow-hidden">
                  <div className="bg-red-50 dark:bg-red-900/20 px-4 py-3 border-b border-red-200 dark:border-red-800/60">
                    <div className="flex items-center gap-2">
                      <AlertTriangle size={16} className="text-red-600 dark:text-red-400" />
                      <h2 className="text-sm font-semibold text-red-700 dark:text-red-400">
                        Bad Debt & Write-offs
                      </h2>
                    </div>
                  </div>
                  {/* Totals */}
                  <div className="grid grid-cols-3 gap-4 px-4 py-3 bg-white dark:bg-gray-900 border-b border-red-100 dark:border-red-800/40">
                    <div className="text-center">
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        Total Bad Debt
                      </p>
                      <p className="text-lg font-bold text-red-600 dark:text-red-400 tabular-nums">
                        {formatCurrency(badDebtSummary.totalBadDebt)}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        Total Write-offs
                      </p>
                      <p className="text-lg font-bold text-red-600 dark:text-red-400 tabular-nums">
                        {formatCurrency(badDebtSummary.totalWriteOffs)}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        Total Lost Income
                      </p>
                      <p className="text-lg font-bold text-red-700 dark:text-red-300 tabular-nums">
                        {formatCurrency(badDebtSummary.totalLostIncome)}
                      </p>
                    </div>
                  </div>
                  {/* Per-patient table */}
                  <div className="divide-y divide-red-100 dark:divide-red-800/40 bg-white dark:bg-gray-900">
                    <div className="grid grid-cols-4 gap-4 px-4 py-2 bg-gray-50 dark:bg-gray-800 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      <span>Patient</span>
                      <span className="text-right">Bad Debt</span>
                      <span className="text-right">Write-Off</span>
                      <span>Reason</span>
                    </div>
                    {badDebtSummary.byPatient.map((entry, i) => {
                      const patient = patients.find(
                        (p) => p.patientRef === entry.reference || p.initials === entry.reference || `Patient #${p.id}` === entry.reference
                      )
                      return (
                        <div key={i} className="grid grid-cols-4 gap-4 px-4 py-2.5 items-center">
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {entry.reference}
                          </span>
                          <span className="text-sm text-right tabular-nums text-gray-600 dark:text-gray-300">
                            {entry.badDebt > 0 ? formatCurrency(entry.badDebt) : '--'}
                          </span>
                          <span className="text-sm text-right tabular-nums text-gray-600 dark:text-gray-300">
                            {entry.writeOff > 0 ? formatCurrency(entry.writeOff) : '--'}
                          </span>
                          <span className="text-sm text-gray-500 dark:text-gray-400 truncate">
                            {patient?.writeOffReason || '--'}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Add / Edit modal */}
      {modalOpen && (
        <PatientModal
          practice={selectedPractice}
          patient={editingPatient}
          onSave={handleSave}
          onClose={() => {
            setModalOpen(false)
            setEditingPatient(null)
          }}
        />
      )}

      {/* Delete confirmation */}
      {deleteConfirm !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => e.target === e.currentTarget && setDeleteConfirm(null)}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-gray-900 shadow-2xl p-6">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-2">
              Delete patient?
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
              This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deleteConfirm)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
