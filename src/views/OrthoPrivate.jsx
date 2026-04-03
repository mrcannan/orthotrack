import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react'
import { usePractice } from '../context/PracticeContext'
import {
  getPrivatePatients,
  addPrivatePatient,
  updatePrivatePatient,
  deletePrivatePatient,
} from '../data/storage'
import { calcPrivatePatient, formatCurrency } from '../data/calculations'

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

function emptyForm(practice) {
  return {
    patientRef: '',
    initials: '',
    oneOffFee: '',
    instalments: '',
    licenceFee: '',
    labFee: '',
    materialsCost: '',
    practicePct: practice?.privatePct ?? '',
    materialsPct: practice?.materialsPct ?? '',
    labPct: '',
    alignerManufacturer: 'N/A',
    alignerLabFee: '',
    alignerCategory: 'N/A',
    badDebt: '',
    retentionFeePaid: false,
    balanceRemaining: '',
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
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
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

// ─────────────────────────────────────────────────────────────────────────────
// Modal
// ─────────────────────────────────────────────────────────────────────────────

function PatientModal({ practice, patient, onSave, onClose }) {
  const isEdit = Boolean(patient?.id)
  const [form, setForm] = useState(() =>
    patient
      ? {
          patientRef: patient.patientRef ?? '',
          initials: patient.initials ?? '',
          oneOffFee: patient.oneOffFee != null ? String(patient.oneOffFee) : '',
          instalments: patient.instalments != null ? String(patient.instalments) : '',
          licenceFee: patient.licenceFee != null ? String(patient.licenceFee) : '',
          labFee: patient.labFee != null ? String(patient.labFee) : '',
          materialsCost: patient.materialsCost != null ? String(patient.materialsCost) : '',
          practicePct: patient.practicePct != null ? String(patient.practicePct) : '',
          materialsPct: patient.materialsPct != null ? String(patient.materialsPct) : '',
          labPct: patient.labPct != null ? String(patient.labPct) : '',
          alignerManufacturer: patient.alignerManufacturer ?? 'N/A',
          alignerLabFee: patient.alignerLabFee != null ? String(patient.alignerLabFee) : '',
          alignerCategory: patient.alignerCategory ?? 'N/A',
          badDebt: patient.badDebt != null ? String(patient.badDebt) : '',
          retentionFeePaid: patient.retentionFeePaid ?? false,
          balanceRemaining:
            patient.balanceRemaining != null ? String(patient.balanceRemaining) : '',
        }
      : emptyForm(practice)
  )

  const [saving, setSaving] = useState(false)

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const nums = useMemo(() => {
    const n = (v) => parseFloat(v) || 0
    return {
      oneOffFee: n(form.oneOffFee),
      instalments: n(form.instalments),
      licenceFee: n(form.licenceFee),
      labFee: n(form.labFee),
      materialsCost: n(form.materialsCost),
      practicePct: n(form.practicePct),
      materialsPct: n(form.materialsPct),
      labPct: n(form.labPct),
      alignerLabFee: n(form.alignerLabFee),
      badDebt: n(form.badDebt),
    }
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
        balanceRemaining: parseFloat(form.balanceRemaining) || 0,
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
          <div className="px-6 py-5 space-y-5">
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

            {/* Row 2: One-off Fee + Instalment Received */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="priv-oneOffFee">One-off Fee (£)</Label>
                <CurrencyInput
                  id="priv-oneOffFee"
                  value={form.oneOffFee}
                  onChange={(v) => set('oneOffFee', v)}
                />
              </div>
              <div>
                <Label htmlFor="priv-instalments">Instalment Received (£)</Label>
                <CurrencyInput
                  id="priv-instalments"
                  value={form.instalments}
                  onChange={(v) => set('instalments', v)}
                />
              </div>
            </div>

            {/* Row 3: Licence Fee + Lab Fee + Materials Cost */}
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

            {/* Row 4: Practice % + Materials % + Lab % */}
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

            {/* Row 5: Aligner Manufacturer + Aligner Lab Fee + Aligner Category */}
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

            {/* Row 6: Bad Debt + Balance Remaining + Retention Fee Paid */}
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
                <Label htmlFor="priv-balanceRemaining">Balance Remaining (£)</Label>
                <CurrencyInput
                  id="priv-balanceRemaining"
                  value={form.balanceRemaining}
                  onChange={(v) => set('balanceRemaining', v)}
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
              {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Patient'}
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
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPatient, setEditingPatient] = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(null)

  const selectedPractice = useMemo(
    () => practices.find((p) => p.id === parseInt(practiceId, 10)) ?? null,
    [practices, practiceId]
  )

  const loadPatients = useCallback(async () => {
    const id = parseInt(practiceId, 10)
    if (!id) {
      setPatients([])
      return
    }
    setLoading(true)
    try {
      const data = await getPrivatePatients(id, year, month)
      setPatients(data)
    } finally {
      setLoading(false)
    }
  }, [practiceId, year, month])

  useEffect(() => {
    loadPatients()
  }, [loadPatients])

  const enrichedPatients = useMemo(
    () =>
      patients.map((p) => ({
        ...p,
        _calc: calcPrivatePatient(p),
      })),
    [patients]
  )

  // Outstanding balances — patients with balance > 0, sorted descending
  const outstandingPatients = useMemo(
    () =>
      enrichedPatients
        .filter((p) => (p.balanceRemaining || 0) > 0)
        .sort((a, b) => (b.balanceRemaining || 0) - (a.balanceRemaining || 0)),
    [enrichedPatients]
  )

  const totalOutstanding = useMemo(
    () => outstandingPatients.reduce((sum, p) => sum + (p.balanceRemaining || 0), 0),
    [outstandingPatients]
  )

  // Summary totals
  const summary = useMemo(() => {
    return enrichedPatients.reduce(
      (acc, p) => ({
        count: acc.count + 1,
        totalGross: acc.totalGross + p._calc.grossPrivateIncome,
        totalNet: acc.totalNet + p._calc.netPayable,
      }),
      { count: 0, totalGross: 0, totalNet: 0 }
    )
  }, [enrichedPatients])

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

  function openAdd() {
    setEditingPatient(null)
    setModalOpen(true)
  }

  function openEdit(patient) {
    setEditingPatient(patient)
    setModalOpen(true)
  }

  function exportCSV() {
    const headers = [
      'Patient Ref',
      'Initials',
      'Gross Income',
      'Lab Deduction',
      'Materials Deduction',
      'Practice Deduction',
      'Net Payable',
      'Aligner',
      'Aligner Category',
      'Balance Remaining',
      'Retention Paid',
    ]
    const rows = enrichedPatients.map((p) => [
      p.patientRef,
      p.initials ?? '',
      p._calc.grossPrivateIncome.toFixed(2),
      p._calc.labDeduction.toFixed(2),
      p._calc.materialsDeduction.toFixed(2),
      p._calc.practiceDeduction.toFixed(2),
      p._calc.netPayable.toFixed(2),
      p.alignerManufacturer ?? '',
      p.alignerCategory ?? '',
      (p.balanceRemaining || 0).toFixed(2),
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
            <option value="">— Select a practice —</option>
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
              Loading…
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
              {/* Patient table */}
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-800">
                    <tr>
                      {[
                        'Patient Ref',
                        'Initials',
                        'Gross Income',
                        'Net Payable',
                        'Aligner',
                        'Balance Remaining',
                        'Retention Paid',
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
                    {enrichedPatients.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => openEdit(p)}
                        className="cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                      >
                        <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white whitespace-nowrap">
                          {p.patientRef}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap">
                          {p.initials || '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 tabular-nums whitespace-nowrap">
                          {formatCurrency(p._calc.grossPrivateIncome)}
                        </td>
                        <td className="px-4 py-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums whitespace-nowrap">
                          {formatCurrency(p._calc.netPayable)}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap">
                          {p.alignerManufacturer === 'N/A' ? '—' : (p.alignerManufacturer || '—')}
                        </td>
                        <td className="px-4 py-3 text-sm tabular-nums whitespace-nowrap">
                          <span
                            className={
                              (p.balanceRemaining || 0) > 0
                                ? 'font-semibold text-red-600 dark:text-red-400'
                                : 'text-gray-500 dark:text-gray-400'
                            }
                          >
                            {formatCurrency(p.balanceRemaining || 0)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm whitespace-nowrap">
                          {p.retentionFeePaid ? (
                            <span className="inline-flex items-center rounded-full bg-green-100 dark:bg-green-900/40 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-300">
                              Yes
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-gray-100 dark:bg-gray-800 px-2 py-0.5 text-xs font-medium text-gray-500 dark:text-gray-400">
                              No
                            </span>
                          )}
                        </td>
                        <td
                          className="px-4 py-3 whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-2">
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
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Outstanding balances section */}
              {outstandingPatients.length > 0 && (
                <div className="rounded-xl border border-red-200 dark:border-red-800/60 overflow-hidden">
                  <div className="bg-red-50 dark:bg-red-900/20 px-4 py-3 border-b border-red-200 dark:border-red-800/60">
                    <h2 className="text-sm font-semibold text-red-700 dark:text-red-400">
                      Outstanding Balances ({outstandingPatients.length})
                    </h2>
                  </div>
                  <div className="divide-y divide-red-100 dark:divide-red-800/40 bg-white dark:bg-gray-900">
                    {outstandingPatients.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-red-50 dark:hover:bg-red-900/10"
                        onClick={() => openEdit(p)}
                      >
                        <div>
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {p.patientRef}
                          </span>
                          {p.initials && (
                            <span className="ml-2 text-sm text-gray-500 dark:text-gray-400">
                              {p.initials}
                            </span>
                          )}
                        </div>
                        <span className="text-sm font-semibold text-red-600 dark:text-red-400 tabular-nums">
                          {formatCurrency(p.balanceRemaining)}
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between px-4 py-3 bg-red-50 dark:bg-red-900/20">
                      <span className="text-sm font-semibold text-red-700 dark:text-red-400">
                        Total Outstanding
                      </span>
                      <span className="text-sm font-bold text-red-700 dark:text-red-400 tabular-nums">
                        {formatCurrency(totalOutstanding)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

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
                  Total Net Payable:{' '}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatCurrency(summary.totalNet)}
                  </span>
                </span>
                {totalOutstanding > 0 && (
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    Total Outstanding:{' '}
                    <span className="font-semibold text-red-600 dark:text-red-400 tabular-nums">
                      {formatCurrency(totalOutstanding)}
                    </span>
                  </span>
                )}
              </div>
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
