import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react'
import { usePractice } from '../context/PracticeContext'
import {
  getNHSPatients,
  addNHSPatient,
  updateNHSPatient,
  deleteNHSPatient,
} from '../data/storage'
import { calcNHSPatient, formatCurrency } from '../data/calculations'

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

const APPLIANCE_TYPES = [
  'Fixed — upper + lower arches',
  'Fixed — upper only',
  'Fixed — lower only',
  'Removable',
  'Twin Block',
  'Functional',
  'Retainer',
  'Other',
]

function emptyForm(practice) {
  return {
    patientId: '',
    initials: '',
    fitDate: '',
    applianceType: APPLIANCE_TYPES[0],
    arches: '2',
    costPerArch: practice?.costPerArch ?? '',
    uoas: '',
    uoaRate: '',
    materialsCost: '',
    labCost: '',
    practicePct: practice?.nhsPct ?? '',
    materialsPct: practice?.materialsPct ?? '',
    labPct: '',
    overpayment: '',
    scheduleDeduction: '',
    superannuation: '',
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

function NumberInput({ id, value, onChange, min, step, placeholder }) {
  return (
    <input
      id={id}
      type="number"
      inputMode="decimal"
      min={min ?? 0}
      step={step ?? '0.01'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder ?? '0.00'}
      className="block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400"
    />
  )
}

function CurrencyInput({ id, value, onChange, allowNegative }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400 dark:text-gray-500 text-sm">
        £
      </span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={allowNegative ? undefined : 0}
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
          ? 'bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-700'
          : 'bg-gray-50 dark:bg-gray-800/50'
      }`}
    >
      <span
        className={`text-sm font-medium ${
          highlight
            ? 'text-indigo-700 dark:text-indigo-300'
            : 'text-gray-600 dark:text-gray-400'
        }`}
      >
        {label}
      </span>
      <span
        className={`text-sm font-semibold tabular-nums ${
          highlight
            ? 'text-indigo-900 dark:text-indigo-100'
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
          patientId: patient.patientId ?? '',
          initials: patient.initials ?? '',
          fitDate: patient.fitDate ?? '',
          applianceType: patient.applianceType ?? APPLIANCE_TYPES[0],
          arches: patient.arches != null ? String(patient.arches) : '2',
          costPerArch: patient.costPerArch != null ? String(patient.costPerArch) : '',
          uoas: patient.uoas != null ? String(patient.uoas) : '',
          uoaRate: patient.uoaRate != null ? String(patient.uoaRate) : '',
          materialsCost: patient.materialsCost != null ? String(patient.materialsCost) : '',
          labCost: patient.labCost != null ? String(patient.labCost) : '',
          practicePct: patient.practicePct != null ? String(patient.practicePct) : '',
          materialsPct: patient.materialsPct != null ? String(patient.materialsPct) : '',
          labPct: patient.labPct != null ? String(patient.labPct) : '',
          overpayment: patient.overpayment != null ? String(patient.overpayment) : '',
          scheduleDeduction:
            patient.scheduleDeduction != null ? String(patient.scheduleDeduction) : '',
          superannuation:
            patient.superannuation != null ? String(patient.superannuation) : '',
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
      arches: n(form.arches),
      costPerArch: n(form.costPerArch),
      uoas: n(form.uoas),
      uoaRate: n(form.uoaRate),
      materialsCost: n(form.materialsCost),
      labCost: n(form.labCost),
      practicePct: n(form.practicePct),
      materialsPct: n(form.materialsPct),
      labPct: n(form.labPct),
      overpayment: n(form.overpayment),
      scheduleDeduction: n(form.scheduleDeduction),
      superannuation: n(form.superannuation),
    }
  }, [form])

  const calc = useMemo(() => calcNHSPatient(nums), [nums])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.patientId.trim()) return
    setSaving(true)
    try {
      const record = {
        ...nums,
        patientId: form.patientId.trim(),
        initials: form.initials.trim(),
        fitDate: form.fitDate,
        applianceType: form.applianceType,
      }
      await onSave(record)
    } finally {
      setSaving(false)
    }
  }

  // Trap focus inside modal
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
            {isEdit ? 'Edit NHS Patient' : 'Add NHS Patient'}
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
            {/* Row 1: Patient ID + Initials */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="nhs-patientId">Patient ID *</Label>
                <TextInput
                  id="nhs-patientId"
                  value={form.patientId}
                  onChange={(v) => set('patientId', v)}
                  required
                  placeholder="e.g. P001"
                />
              </div>
              <div>
                <Label htmlFor="nhs-initials">Initials *</Label>
                <TextInput
                  id="nhs-initials"
                  value={form.initials}
                  onChange={(v) => set('initials', v)}
                  required
                  maxLength={5}
                  placeholder="e.g. J.D."
                />
              </div>
            </div>

            {/* Row 2: Fit Date + Appliance */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="nhs-fitDate">Fit Date</Label>
                <DateInput
                  id="nhs-fitDate"
                  value={form.fitDate}
                  onChange={(v) => set('fitDate', v)}
                />
              </div>
              <div>
                <Label htmlFor="nhs-applianceType">Appliance Type</Label>
                <SelectInput
                  id="nhs-applianceType"
                  value={form.applianceType}
                  onChange={(v) => set('applianceType', v)}
                  options={APPLIANCE_TYPES}
                />
              </div>
            </div>

            {/* Row 3: Arches + Cost Per Arch */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="nhs-arches">Number of Arches</Label>
                <NumberInput
                  id="nhs-arches"
                  value={form.arches}
                  onChange={(v) => set('arches', v)}
                  min={1}
                  step={1}
                  placeholder="1 or 2"
                />
              </div>
              <div>
                <Label htmlFor="nhs-costPerArch">Cost Per Arch (£)</Label>
                <CurrencyInput
                  id="nhs-costPerArch"
                  value={form.costPerArch}
                  onChange={(v) => set('costPerArch', v)}
                />
              </div>
            </div>

            {/* Row 4: UOAs + UOA Rate */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="nhs-uoas">UOAs Completed</Label>
                <NumberInput
                  id="nhs-uoas"
                  value={form.uoas}
                  onChange={(v) => set('uoas', v)}
                  step={1}
                  placeholder="0"
                />
              </div>
              <div>
                <Label htmlFor="nhs-uoaRate">UOA Rate (£)</Label>
                <CurrencyInput
                  id="nhs-uoaRate"
                  value={form.uoaRate}
                  onChange={(v) => set('uoaRate', v)}
                />
              </div>
            </div>

            {/* Row 5: Materials Cost + Lab Cost */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="nhs-materialsCost">Materials Cost (£)</Label>
                <CurrencyInput
                  id="nhs-materialsCost"
                  value={form.materialsCost}
                  onChange={(v) => set('materialsCost', v)}
                />
              </div>
              <div>
                <Label htmlFor="nhs-labCost">Lab Cost (£)</Label>
                <CurrencyInput
                  id="nhs-labCost"
                  value={form.labCost}
                  onChange={(v) => set('labCost', v)}
                />
              </div>
            </div>

            {/* Row 6: Practice % + Materials % + Lab % */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="nhs-practicePct">Practice %</Label>
                <PctInput
                  id="nhs-practicePct"
                  value={form.practicePct}
                  onChange={(v) => set('practicePct', v)}
                />
              </div>
              <div>
                <Label htmlFor="nhs-materialsPct">Materials %</Label>
                <PctInput
                  id="nhs-materialsPct"
                  value={form.materialsPct}
                  onChange={(v) => set('materialsPct', v)}
                />
              </div>
              <div>
                <Label htmlFor="nhs-labPct">Lab %</Label>
                <PctInput
                  id="nhs-labPct"
                  value={form.labPct}
                  onChange={(v) => set('labPct', v)}
                />
              </div>
            </div>

            {/* Row 7: Overpayment + Schedule Deduction + Superannuation */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="nhs-overpayment">Overpayment / Underpayment (£)</Label>
                <CurrencyInput
                  id="nhs-overpayment"
                  value={form.overpayment}
                  onChange={(v) => set('overpayment', v)}
                  allowNegative
                />
              </div>
              <div>
                <Label htmlFor="nhs-scheduleDeduction">Schedule Deduction (£)</Label>
                <CurrencyInput
                  id="nhs-scheduleDeduction"
                  value={form.scheduleDeduction}
                  onChange={(v) => set('scheduleDeduction', v)}
                />
              </div>
              <div>
                <Label htmlFor="nhs-superannuation">Superannuation (£)</Label>
                <CurrencyInput
                  id="nhs-superannuation"
                  value={form.superannuation}
                  onChange={(v) => set('superannuation', v)}
                />
              </div>
            </div>

            {/* Live calculations */}
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                Calculated Results
              </p>
              <ReadOnlyCalcRow label="Gross UOA Value" value={formatCurrency(calc.grossUoaValue)} />
              <ReadOnlyCalcRow
                label="Practice Deduction"
                value={formatCurrency(calc.practiceDeduction)}
              />
              <ReadOnlyCalcRow
                label="Materials Deduction"
                value={formatCurrency(calc.materialsDeduction)}
              />
              <ReadOnlyCalcRow label="Lab Deduction" value={formatCurrency(calc.labDeduction)} />
              <ReadOnlyCalcRow
                label="Net NHS Pay"
                value={formatCurrency(calc.netNhsPay)}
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

export default function OrthoNHS() {
  const { practices } = usePractice()

  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [practiceId, setPracticeId] = useState('')
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPatient, setEditingPatient] = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(null) // patient id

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
      const data = await getNHSPatients(id, year, month)
      setPatients(data)
    } finally {
      setLoading(false)
    }
  }, [practiceId, year, month])

  useEffect(() => {
    loadPatients()
  }, [loadPatients])

  // Derived calculations per patient
  const enrichedPatients = useMemo(
    () =>
      patients.map((p) => ({
        ...p,
        _calc: calcNHSPatient(p),
      })),
    [patients]
  )

  // Summary totals
  const summary = useMemo(() => {
    return enrichedPatients.reduce(
      (acc, p) => ({
        count: acc.count + 1,
        totalUoas: acc.totalUoas + (p.uoas || 0),
        totalGross: acc.totalGross + p._calc.grossUoaValue,
        totalNet: acc.totalNet + p._calc.netNhsPay,
      }),
      { count: 0, totalUoas: 0, totalGross: 0, totalNet: 0 }
    )
  }, [enrichedPatients])

  async function handleSave(record) {
    const id = parseInt(practiceId, 10)
    if (editingPatient?.id) {
      await updateNHSPatient({ ...record, id: editingPatient.id, practiceId: id, year, month })
    } else {
      await addNHSPatient({ ...record, practiceId: id, year, month })
    }
    setModalOpen(false)
    setEditingPatient(null)
    await loadPatients()
  }

  async function handleDelete(patientId) {
    await deleteNHSPatient(patientId)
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

  function handleRowClick(patient) {
    openEdit(patient)
  }

  function exportCSV() {
    const headers = [
      'Patient ID',
      'Initials',
      'Fit Date',
      'Appliance',
      'Arches',
      'UOAs',
      'Gross UOA Value',
      'Practice Deduction',
      'Materials Deduction',
      'Lab Deduction',
      'Net NHS Pay',
    ]
    const rows = enrichedPatients.map((p) => [
      p.patientId,
      p.initials,
      p.fitDate ?? '',
      p.applianceType ?? '',
      p.arches ?? '',
      p.uoas ?? 0,
      p._calc.grossUoaValue.toFixed(2),
      p._calc.practiceDeduction.toFixed(2),
      p._calc.materialsDeduction.toFixed(2),
      p._calc.labDeduction.toFixed(2),
      p._calc.netNhsPay.toFixed(2),
    ])
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nhs-patients-${year}-${String(month).padStart(2, '0')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Ortho NHS</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Per-patient NHS orthodontic treatment tracking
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
            Select a practice above to view and manage NHS patients.
          </p>
        </div>
      )}

      {/* Table */}
      {practiceId && (
        <>
          {loading ? (
            <div className="py-12 text-center text-sm text-gray-500 dark:text-gray-400">
              Loading…
            </div>
          ) : enrichedPatients.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 p-10 text-center">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                No NHS patients recorded for this period.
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
            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    {[
                      'Patient ID',
                      'Initials',
                      'Fit Date',
                      'Appliance',
                      'UOAs',
                      'Gross UOA',
                      'Net NHS Pay',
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
                      onClick={() => handleRowClick(p)}
                      className="cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                    >
                      <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white whitespace-nowrap">
                        {p.patientId}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap">
                        {p.initials}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap">
                        {p.fitDate || '—'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        {p.applianceType || '—'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 tabular-nums whitespace-nowrap">
                        {p.uoas ?? 0}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 tabular-nums whitespace-nowrap">
                        {formatCurrency(p._calc.grossUoaValue)}
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums whitespace-nowrap">
                        {formatCurrency(p._calc.netNhsPay)}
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
          )}

          {/* Summary bar */}
          {enrichedPatients.length > 0 && (
            <div className="flex flex-wrap items-center gap-6 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 px-5 py-3">
              <span className="text-sm text-gray-600 dark:text-gray-300">
                <span className="font-semibold text-gray-900 dark:text-white">
                  {summary.count}
                </span>{' '}
                {summary.count === 1 ? 'patient' : 'patients'}
              </span>
              <span className="text-sm text-gray-600 dark:text-gray-300">
                Total UOAs:{' '}
                <span className="font-semibold text-gray-900 dark:text-white tabular-nums">
                  {summary.totalUoas}
                </span>
              </span>
              <span className="text-sm text-gray-600 dark:text-gray-300">
                Total Gross:{' '}
                <span className="font-semibold text-gray-900 dark:text-white tabular-nums">
                  {formatCurrency(summary.totalGross)}
                </span>
              </span>
              <span className="text-sm text-gray-600 dark:text-gray-300">
                Total Net Pay:{' '}
                <span className="font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
                  {formatCurrency(summary.totalNet)}
                </span>
              </span>
            </div>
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
