import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import { usePractice } from '../context/PracticeContext'
import {
  getNHSPatients,
  addNHSPatient,
  updateNHSPatient,
  deleteNHSPatient,
  getNHSPayslip,
  saveNHSPayslip,
  getBracketFeeForDate,
  getUOARateForDate,
} from '../data/storage'
import {
  calcNHSPatient,
  calcStructuredLabFee,
  calcNHSPayslip,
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

const APPLIANCE_FEE_TYPES = [
  'Upper removable',
  'Lower removable',
  'Functional',
  'Twin block',
  'Other',
]

const RETAINER_FEE_TYPES = ['Essix', 'Hawley', 'Bonded', 'Other']

const BRACKET_MATERIALS = ['Metal', 'Ceramic']

const TABS = [
  { key: 'patients', label: 'Patient Records' },
  { key: 'payslip', label: 'Monthly Payslip' },
]

function emptyLabFees() {
  return {
    studyModelStartFee: '',
    studyModelEndFee: '',
    applianceFee: { type: APPLIANCE_FEE_TYPES[0], cost: '' },
    retainerFee: { type: RETAINER_FEE_TYPES[0], cost: '' },
    bracketFee: { material: 'Metal', costPerArch: '', arches: '1' },
  }
}

function emptyForm(practice) {
  return {
    patientId: '',
    initials: '',
    fitDate: '',
    applianceType: APPLIANCE_TYPES[0],
    arches: '2',
    uoas: '',
    uoaRate: '',
    practicePct: practice?.nhsPct != null ? String(practice.nhsPct) : '',
    materialsPct: practice?.materialsPct != null ? String(practice.materialsPct) : '',
    labPct: '',
    overpayment: '',
    scheduleDeduction: '',
    superannuation: '',
    labFees: emptyLabFees(),
  }
}

function emptyPayslipForm() {
  return {
    credits: {
      uoaValue: '',
      withholdingRepayment: '',
      otherCredits: '',
    },
    debits: {
      practiceExpenses: '',
      practiceExpensesPct: '55',
      nhsMaterials: '',
      nhsLabFees: '',
      overpaymentOnSchedule: '',
      superannuation: '',
      errbo: '',
      addedBenefits: '',
    },
    actualPayslipAmount: '',
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Small reusable field components
// ─────────────────────────────────────────────────────────────────────────────

const inputBase =
  'block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:focus:ring-indigo-400'

const readOnlyBase =
  'block w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800/60 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 tabular-nums cursor-not-allowed'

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
      className={inputBase}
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
      className={inputBase}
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
      className={inputBase}
    />
  )
}

function CurrencyInput({ id, value, onChange, allowNegative, readOnly }) {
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
        readOnly={readOnly}
        className={readOnly ? `${readOnlyBase} pl-7 pr-3` : `${inputBase} pl-7 pr-3`}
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
        className={`${inputBase} pl-3 pr-8`}
      />
      <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 dark:text-gray-500 text-sm">
        %
      </span>
    </div>
  )
}

function SelectInput({ id, value, onChange, options }) {
  const items = typeof options[0] === 'string' ? options.map((o) => ({ value: o, label: o })) : options
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputBase}>
      {items.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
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

function SectionHeading({ children }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
      {children}
    </p>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Structured Lab Fees Sub-Form
// ─────────────────────────────────────────────────────────────────────────────

function LabFeesSection({ labFees, onChange, fitDate }) {
  function set(path, value) {
    const updated = { ...labFees }
    const parts = path.split('.')
    if (parts.length === 1) {
      updated[parts[0]] = value
    } else {
      updated[parts[0]] = { ...updated[parts[0]], [parts[1]]: value }
    }
    onChange(updated)
  }

  // Auto-fill bracket cost when material changes
  async function handleMaterialChange(material) {
    set('bracketFee.material', material)
    if (fitDate) {
      const fee = await getBracketFeeForDate(material.toLowerCase(), fitDate)
      if (fee) {
        const updated = {
          ...labFees,
          bracketFee: { ...labFees.bracketFee, material, costPerArch: String(fee.costPerArch) },
        }
        onChange(updated)
      }
    }
  }

  const totalLabFee = calcStructuredLabFee({
    studyModelStartFee: labFees.studyModelStartFee,
    studyModelEndFee: labFees.studyModelEndFee,
    applianceFee: labFees.applianceFee,
    retainerFee: labFees.retainerFee,
    bracketFee: labFees.bracketFee,
  })

  return (
    <div className="space-y-4 rounded-xl border border-gray-200 dark:border-gray-700 p-4 bg-gray-50/50 dark:bg-gray-800/30">
      <SectionHeading>Structured Lab Fees</SectionHeading>

      {/* Study Models */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="lab-studyModelStart">Study Model Start Fee (£)</Label>
          <CurrencyInput
            id="lab-studyModelStart"
            value={labFees.studyModelStartFee}
            onChange={(v) => set('studyModelStartFee', v)}
          />
        </div>
        <div>
          <Label htmlFor="lab-studyModelEnd">Study Model End Fee (£)</Label>
          <CurrencyInput
            id="lab-studyModelEnd"
            value={labFees.studyModelEndFee}
            onChange={(v) => set('studyModelEndFee', v)}
          />
        </div>
      </div>

      {/* Appliance Fee */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="lab-applianceType">Appliance Fee Type</Label>
          <SelectInput
            id="lab-applianceType"
            value={labFees.applianceFee.type}
            onChange={(v) => set('applianceFee.type', v)}
            options={APPLIANCE_FEE_TYPES}
          />
        </div>
        <div>
          <Label htmlFor="lab-applianceCost">Appliance Fee Cost (£)</Label>
          <CurrencyInput
            id="lab-applianceCost"
            value={labFees.applianceFee.cost}
            onChange={(v) => set('applianceFee.cost', v)}
          />
        </div>
      </div>

      {/* Retainer Fee */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="lab-retainerType">Retainer Fee Type</Label>
          <SelectInput
            id="lab-retainerType"
            value={labFees.retainerFee.type}
            onChange={(v) => set('retainerFee.type', v)}
            options={RETAINER_FEE_TYPES}
          />
        </div>
        <div>
          <Label htmlFor="lab-retainerCost">Retainer Fee Cost (£)</Label>
          <CurrencyInput
            id="lab-retainerCost"
            value={labFees.retainerFee.cost}
            onChange={(v) => set('retainerFee.cost', v)}
          />
        </div>
      </div>

      {/* Bracket Fee */}
      <div className="grid grid-cols-3 gap-4">
        <div>
          <Label htmlFor="lab-bracketMaterial">Bracket Material</Label>
          <SelectInput
            id="lab-bracketMaterial"
            value={labFees.bracketFee.material}
            onChange={handleMaterialChange}
            options={BRACKET_MATERIALS}
          />
        </div>
        <div>
          <Label htmlFor="lab-bracketCost">Cost Per Arch (£)</Label>
          <CurrencyInput
            id="lab-bracketCost"
            value={labFees.bracketFee.costPerArch}
            onChange={(v) => set('bracketFee.costPerArch', v)}
          />
        </div>
        <div>
          <Label htmlFor="lab-bracketArches">Arches</Label>
          <SelectInput
            id="lab-bracketArches"
            value={labFees.bracketFee.arches}
            onChange={(v) => set('bracketFee.arches', v)}
            options={[
              { value: '1', label: '1' },
              { value: '2', label: '2' },
            ]}
          />
        </div>
      </div>

      {/* Total */}
      <ReadOnlyCalcRow label="Total Lab Fee" value={formatCurrency(totalLabFee)} highlight />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Patient Modal
// ─────────────────────────────────────────────────────────────────────────────

function PatientModal({ practice, patient, onSave, onClose }) {
  const isEdit = Boolean(patient?.id)

  const [form, setForm] = useState(() => {
    if (patient) {
      return {
        patientId: patient.patientId ?? '',
        initials: patient.initials ?? '',
        fitDate: patient.fitDate ?? '',
        applianceType: patient.applianceType ?? APPLIANCE_TYPES[0],
        arches: patient.arches != null ? String(patient.arches) : '2',
        uoas: patient.uoas != null ? String(patient.uoas) : '',
        uoaRate: patient.uoaRate != null ? String(patient.uoaRate) : '',
        practicePct: patient.practicePct != null ? String(patient.practicePct) : '',
        materialsPct: patient.materialsPct != null ? String(patient.materialsPct) : '',
        labPct: patient.labPct != null ? String(patient.labPct) : '',
        overpayment: patient.overpayment != null ? String(patient.overpayment) : '',
        scheduleDeduction:
          patient.scheduleDeduction != null ? String(patient.scheduleDeduction) : '',
        superannuation: patient.superannuation != null ? String(patient.superannuation) : '',
        labFees: patient.labFees
          ? {
              studyModelStartFee: patient.labFees.studyModelStartFee != null ? String(patient.labFees.studyModelStartFee) : '',
              studyModelEndFee: patient.labFees.studyModelEndFee != null ? String(patient.labFees.studyModelEndFee) : '',
              applianceFee: {
                type: patient.labFees.applianceFee?.type ?? APPLIANCE_FEE_TYPES[0],
                cost: patient.labFees.applianceFee?.cost != null ? String(patient.labFees.applianceFee.cost) : '',
              },
              retainerFee: {
                type: patient.labFees.retainerFee?.type ?? RETAINER_FEE_TYPES[0],
                cost: patient.labFees.retainerFee?.cost != null ? String(patient.labFees.retainerFee.cost) : '',
              },
              bracketFee: {
                material: patient.labFees.bracketFee?.material ?? 'Metal',
                costPerArch: patient.labFees.bracketFee?.costPerArch != null ? String(patient.labFees.bracketFee.costPerArch) : '',
                arches: patient.labFees.bracketFee?.arches != null ? String(patient.labFees.bracketFee.arches) : '1',
              },
            }
          : emptyLabFees(),
      }
    }
    return emptyForm(practice)
  })

  const [saving, setSaving] = useState(false)

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const nums = useMemo(() => {
    const n = (v) => parseFloat(v) || 0
    return {
      arches: n(form.arches),
      uoas: n(form.uoas),
      uoaRate: n(form.uoaRate),
      practicePct: n(form.practicePct),
      materialsPct: n(form.materialsPct),
      labPct: n(form.labPct),
      overpayment: n(form.overpayment),
      scheduleDeduction: n(form.scheduleDeduction),
      superannuation: n(form.superannuation),
      labFees: {
        studyModelStartFee: n(form.labFees.studyModelStartFee),
        studyModelEndFee: n(form.labFees.studyModelEndFee),
        applianceFee: { type: form.labFees.applianceFee.type, cost: n(form.labFees.applianceFee.cost) },
        retainerFee: { type: form.labFees.retainerFee.type, cost: n(form.labFees.retainerFee.cost) },
        bracketFee: {
          material: form.labFees.bracketFee.material,
          costPerArch: n(form.labFees.bracketFee.costPerArch),
          arches: n(form.labFees.bracketFee.arches),
        },
      },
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
          <div className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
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

            {/* Row 3: Arches + UOAs + UOA Rate */}
            <div className="grid grid-cols-3 gap-4">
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

            {/* Row 4: Practice % + Materials % + Lab % */}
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

            {/* Row 5: Overpayment + Schedule Deduction + Superannuation */}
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

            {/* Structured Lab Fees */}
            <LabFeesSection
              labFees={form.labFees}
              onChange={(lf) => set('labFees', lf)}
              fitDate={form.fitDate}
            />

            {/* Live calculations */}
            <div className="space-y-2 pt-2">
              <SectionHeading>Calculated Results</SectionHeading>
              <ReadOnlyCalcRow label="Gross UOA Value" value={formatCurrency(calc.grossUoaValue)} />
              <ReadOnlyCalcRow
                label="Practice Deduction"
                value={formatCurrency(calc.practiceDeduction)}
              />
              <ReadOnlyCalcRow
                label="Materials Deduction"
                value={formatCurrency(calc.materialsDeduction)}
              />
              <ReadOnlyCalcRow label="Lab Deduction (%)" value={formatCurrency(calc.labDeduction)} />
              <ReadOnlyCalcRow
                label="Structured Lab Fee"
                value={formatCurrency(calc.structuredLabFee)}
              />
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
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Patient'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Monthly Payslip Tab
// ─────────────────────────────────────────────────────────────────────────────

function PayslipTab({ practiceId, year, month, patients }) {
  const [form, setForm] = useState(emptyPayslipForm)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  // Auto-calculated values from patient data
  const patientDerived = useMemo(() => {
    let totalUoas = 0
    let totalBracketFees = 0
    let totalLabFees = 0
    let totalOverpayment = 0
    let totalSuperannuation = 0
    let uoaRate = 0

    for (const p of patients) {
      totalUoas += Number(p.uoas) || 0
      totalOverpayment += Number(p.overpayment) || 0
      totalSuperannuation += Number(p.superannuation) || 0

      // Track UOA rate (use the latest one found)
      if (p.uoaRate) uoaRate = Number(p.uoaRate) || 0

      if (p.labFees) {
        const bf = p.labFees.bracketFee
        if (bf) {
          totalBracketFees += (Number(bf.costPerArch) || 0) * (Number(bf.arches) || 0)
        }
        totalLabFees += calcStructuredLabFee(p.labFees)
      }
    }

    const grossUoaValue = totalUoas * uoaRate

    return {
      totalUoas,
      uoaRate,
      grossUoaValue,
      totalBracketFees,
      totalLabFees,
      totalOverpayment,
      totalSuperannuation,
    }
  }, [patients])

  // Load saved payslip
  const loadPayslip = useCallback(async () => {
    const id = parseInt(practiceId, 10)
    if (!id) return
    setLoading(true)
    try {
      const existing = await getNHSPayslip(id, year, month)
      if (existing) {
        setForm({
          credits: {
            uoaValue: existing.credits?.uoaValue != null ? String(existing.credits.uoaValue) : '',
            withholdingRepayment: existing.credits?.withholdingRepayment != null ? String(existing.credits.withholdingRepayment) : '',
            otherCredits: existing.credits?.otherCredits != null ? String(existing.credits.otherCredits) : '',
          },
          debits: {
            practiceExpenses: existing.debits?.practiceExpenses != null ? String(existing.debits.practiceExpenses) : '',
            practiceExpensesPct: existing.debits?.practiceExpensesPct != null ? String(existing.debits.practiceExpensesPct) : '55',
            nhsMaterials: existing.debits?.nhsMaterials != null ? String(existing.debits.nhsMaterials) : '',
            nhsLabFees: existing.debits?.nhsLabFees != null ? String(existing.debits.nhsLabFees) : '',
            overpaymentOnSchedule: existing.debits?.overpaymentOnSchedule != null ? String(existing.debits.overpaymentOnSchedule) : '',
            superannuation: existing.debits?.superannuation != null ? String(existing.debits.superannuation) : '',
            errbo: existing.debits?.errbo != null ? String(existing.debits.errbo) : '',
            addedBenefits: existing.debits?.addedBenefits != null ? String(existing.debits.addedBenefits) : '',
          },
          actualPayslipAmount: existing.actualPayslipAmount != null ? String(existing.actualPayslipAmount) : '',
        })
      } else {
        setForm(emptyPayslipForm())
      }
    } finally {
      setLoading(false)
    }
  }, [practiceId, year, month])

  useEffect(() => {
    loadPayslip()
  }, [loadPayslip])

  function setCredit(key, value) {
    setForm((prev) => ({ ...prev, credits: { ...prev.credits, [key]: value } }))
    setSaved(false)
  }

  function setDebit(key, value) {
    setForm((prev) => ({ ...prev, debits: { ...prev.debits, [key]: value } }))
    setSaved(false)
  }

  // Build the payslip object for calculation
  const payslipCalc = useMemo(() => {
    const n = (v) => parseFloat(v) || 0

    // Credits: use form value if provided, otherwise use patient-derived
    const uoaValue = form.credits.uoaValue !== '' ? n(form.credits.uoaValue) : patientDerived.grossUoaValue

    // Debits: use form value if provided, otherwise use patient-derived
    const practiceExpensesPct = n(form.debits.practiceExpensesPct) || 55
    const practiceExpenses = form.debits.practiceExpenses !== ''
      ? n(form.debits.practiceExpenses)
      : uoaValue * (practiceExpensesPct / 100)
    const nhsMaterials = form.debits.nhsMaterials !== ''
      ? n(form.debits.nhsMaterials)
      : patientDerived.totalBracketFees * 0.5
    const nhsLabFees = form.debits.nhsLabFees !== ''
      ? n(form.debits.nhsLabFees)
      : patientDerived.totalLabFees
    const overpaymentOnSchedule = form.debits.overpaymentOnSchedule !== ''
      ? n(form.debits.overpaymentOnSchedule)
      : patientDerived.totalOverpayment

    const payslip = {
      credits: {
        uoaValue,
        withholdingRepayment: n(form.credits.withholdingRepayment),
        otherCredits: n(form.credits.otherCredits),
      },
      debits: {
        practiceExpenses,
        practiceExpensesPct,
        nhsMaterials,
        nhsLabFees,
        overpaymentOnSchedule,
        superannuation: n(form.debits.superannuation),
        errbo: n(form.debits.errbo),
        addedBenefits: n(form.debits.addedBenefits),
      },
    }

    return { payslip, result: calcNHSPayslip(payslip) }
  }, [form, patientDerived])

  async function handleSave() {
    const id = parseInt(practiceId, 10)
    if (!id) return
    setSaving(true)
    try {
      await saveNHSPayslip({
        practiceId: id,
        year,
        month,
        credits: payslipCalc.payslip.credits,
        debits: payslipCalc.payslip.debits,
        actualPayslipAmount: parseFloat(form.actualPayslipAmount) || null,
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } finally {
      setSaving(false)
    }
  }

  // Populate from patients button
  function populateFromPatients() {
    setForm((prev) => ({
      ...prev,
      credits: {
        ...prev.credits,
        uoaValue: patientDerived.grossUoaValue ? String(patientDerived.grossUoaValue) : '',
      },
      debits: {
        ...prev.debits,
        nhsMaterials: patientDerived.totalBracketFees ? String(patientDerived.totalBracketFees * 0.5) : '',
        nhsLabFees: patientDerived.totalLabFees ? String(patientDerived.totalLabFees) : '',
        overpaymentOnSchedule: patientDerived.totalOverpayment ? String(patientDerived.totalOverpayment) : '',
      },
    }))
    setSaved(false)
  }

  const actualAmount = parseFloat(form.actualPayslipAmount) || 0
  const hasActual = form.actualPayslipAmount !== ''
  const variance = hasActual ? actualAmount - payslipCalc.result.totalPayable : 0

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-gray-500 dark:text-gray-400">
        Loading payslip...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Populate button */}
      {patients.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={populateFromPatients}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/30 border border-indigo-200 dark:border-indigo-700 hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
          >
            Auto-fill from Patient Records
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Credits */}
        <div className="space-y-4 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <SectionHeading>Credits</SectionHeading>
          <div>
            <Label htmlFor="ps-uoaValue">UOA Value (£)</Label>
            <CurrencyInput
              id="ps-uoaValue"
              value={form.credits.uoaValue}
              onChange={(v) => setCredit('uoaValue', v)}
            />
            {patients.length > 0 && form.credits.uoaValue === '' && (
              <p className="text-xs text-gray-400 mt-1">
                Auto: {formatCurrency(patientDerived.grossUoaValue)} ({patientDerived.totalUoas} UOAs x {formatCurrency(patientDerived.uoaRate)})
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="ps-withholding">Withholding Repayment (£)</Label>
            <CurrencyInput
              id="ps-withholding"
              value={form.credits.withholdingRepayment}
              onChange={(v) => setCredit('withholdingRepayment', v)}
            />
          </div>
          <div>
            <Label htmlFor="ps-otherCredits">Other Credits (£)</Label>
            <CurrencyInput
              id="ps-otherCredits"
              value={form.credits.otherCredits}
              onChange={(v) => setCredit('otherCredits', v)}
            />
          </div>
          <ReadOnlyCalcRow
            label="Total Credits"
            value={formatCurrency(payslipCalc.result.totalCredits)}
            highlight
          />
        </div>

        {/* Debits */}
        <div className="space-y-4 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
          <SectionHeading>Debits</SectionHeading>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="ps-practiceExpenses">Practice Expenses (£)</Label>
              <CurrencyInput
                id="ps-practiceExpenses"
                value={form.debits.practiceExpenses}
                onChange={(v) => setDebit('practiceExpenses', v)}
              />
            </div>
            <div>
              <Label htmlFor="ps-practiceExpensesPct">Expense %</Label>
              <PctInput
                id="ps-practiceExpensesPct"
                value={form.debits.practiceExpensesPct}
                onChange={(v) => setDebit('practiceExpensesPct', v)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="ps-nhsMaterials">NHS Materials / Bracket Fee (£)</Label>
            <CurrencyInput
              id="ps-nhsMaterials"
              value={form.debits.nhsMaterials}
              onChange={(v) => setDebit('nhsMaterials', v)}
            />
            {patients.length > 0 && form.debits.nhsMaterials === '' && (
              <p className="text-xs text-gray-400 mt-1">
                Auto: {formatCurrency(patientDerived.totalBracketFees * 0.5)} (50% of {formatCurrency(patientDerived.totalBracketFees)})
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="ps-nhsLabFees">NHS Lab Fees (£)</Label>
            <CurrencyInput
              id="ps-nhsLabFees"
              value={form.debits.nhsLabFees}
              onChange={(v) => setDebit('nhsLabFees', v)}
            />
            {patients.length > 0 && form.debits.nhsLabFees === '' && (
              <p className="text-xs text-gray-400 mt-1">
                Auto: {formatCurrency(patientDerived.totalLabFees)}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="ps-overpayment">Overpayment on Schedule (£)</Label>
            <CurrencyInput
              id="ps-overpayment"
              value={form.debits.overpaymentOnSchedule}
              onChange={(v) => setDebit('overpaymentOnSchedule', v)}
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label htmlFor="ps-superannuation">Superannuation (£)</Label>
              <CurrencyInput
                id="ps-superannuation"
                value={form.debits.superannuation}
                onChange={(v) => setDebit('superannuation', v)}
              />
            </div>
            <div>
              <Label htmlFor="ps-errbo">ERRBO (£)</Label>
              <CurrencyInput
                id="ps-errbo"
                value={form.debits.errbo}
                onChange={(v) => setDebit('errbo', v)}
              />
            </div>
            <div>
              <Label htmlFor="ps-addedBenefits">Added Benefits (£)</Label>
              <CurrencyInput
                id="ps-addedBenefits"
                value={form.debits.addedBenefits}
                onChange={(v) => setDebit('addedBenefits', v)}
              />
            </div>
          </div>
          <ReadOnlyCalcRow
            label="Total Debits"
            value={formatCurrency(payslipCalc.result.totalDebits)}
          />
        </div>
      </div>

      {/* Total NHS Payable */}
      <div
        className={`flex items-center justify-between rounded-xl px-6 py-4 border-2 ${
          payslipCalc.result.totalPayable >= 0
            ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700'
            : 'bg-red-50 dark:bg-red-900/20 border-red-300 dark:border-red-700'
        }`}
      >
        <span
          className={`text-base font-semibold ${
            payslipCalc.result.totalPayable >= 0
              ? 'text-emerald-800 dark:text-emerald-200'
              : 'text-red-800 dark:text-red-200'
          }`}
        >
          Total NHS Payable
        </span>
        <span
          className={`text-xl font-bold tabular-nums ${
            payslipCalc.result.totalPayable >= 0
              ? 'text-emerald-900 dark:text-emerald-100'
              : 'text-red-900 dark:text-red-100'
          }`}
        >
          {formatCurrency(payslipCalc.result.totalPayable)}
        </span>
      </div>

      {/* Actual vs Calculated comparison */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4">
        <SectionHeading>Payslip Verification</SectionHeading>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="ps-actual">Actual Payslip Amount (£)</Label>
            <CurrencyInput
              id="ps-actual"
              value={form.actualPayslipAmount}
              onChange={(v) => {
                setForm((prev) => ({ ...prev, actualPayslipAmount: v }))
                setSaved(false)
              }}
              allowNegative
            />
          </div>
          {hasActual && (
            <div className="flex flex-col justify-end">
              <div
                className={`rounded-lg px-4 py-2.5 ${
                  Math.abs(variance) < 0.01
                    ? 'bg-emerald-50 dark:bg-emerald-900/20'
                    : 'bg-amber-50 dark:bg-amber-900/20'
                }`}
              >
                <p className="text-xs text-gray-500 dark:text-gray-400">Variance</p>
                <p
                  className={`text-sm font-semibold tabular-nums ${
                    Math.abs(variance) < 0.01
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {variance >= 0 ? '+' : ''}{formatCurrency(variance)}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Save button */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-white ${
            saved
              ? 'bg-emerald-600'
              : 'bg-indigo-600 hover:bg-indigo-700'
          } disabled:opacity-60`}
        >
          <Save size={15} />
          {saving ? 'Saving...' : saved ? 'Saved' : 'Save Payslip'}
        </button>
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
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [activeTab, setActiveTab] = useState('patients')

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
      'Structured Lab Fee',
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
      p._calc.structuredLabFee.toFixed(2),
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
            NHS orthodontic treatment tracking and payslip reconciliation
          </p>
        </div>
        {activeTab === 'patients' && (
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
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 px-4 py-3 border border-gray-200 dark:border-gray-700">
        <div className="min-w-[200px]">
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Practice <span className="text-red-500">*</span>
          </label>
          <select
            value={practiceId}
            onChange={(e) => setPracticeId(e.target.value)}
            className={inputBase}
          >
            <option value="">-- Select a practice --</option>
            {practices.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Year
          </label>
          <select
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value, 10))}
            className={inputBase}
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Month
          </label>
          <select
            value={month}
            onChange={(e) => setMonth(parseInt(e.target.value, 10))}
            className={inputBase}
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabs */}
      {practiceId && (
        <div className="border-b border-gray-200 dark:border-gray-700">
          <nav className="flex gap-6" aria-label="Tabs">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.key
                    ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      )}

      {/* No practice selected */}
      {!practiceId && (
        <div className="rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 p-10 text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Select a practice above to view and manage NHS patients.
          </p>
        </div>
      )}

      {/* Patient Records Tab */}
      {practiceId && activeTab === 'patients' && (
        <>
          {loading ? (
            <div className="py-12 text-center text-sm text-gray-500 dark:text-gray-400">
              Loading...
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
                      'Lab Fee',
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
                      onClick={() => openEdit(p)}
                      className="cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                    >
                      <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white whitespace-nowrap">
                        {p.patientId}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap">
                        {p.initials}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap">
                        {p.fitDate || '--'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        {p.applianceType || '--'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 tabular-nums whitespace-nowrap">
                        {p.uoas ?? 0}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 tabular-nums whitespace-nowrap">
                        {formatCurrency(p._calc.grossUoaValue)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 tabular-nums whitespace-nowrap">
                        {formatCurrency(p._calc.structuredLabFee)}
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

      {/* Monthly Payslip Tab */}
      {practiceId && activeTab === 'payslip' && (
        <PayslipTab
          practiceId={practiceId}
          year={year}
          month={month}
          patients={patients}
        />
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
