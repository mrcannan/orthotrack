import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { Plus, X, Download, CheckCircle, Circle } from 'lucide-react'
import {
  getCPD, addCPD, updateCPD, deleteCPD,
  getPDP, addPDP, updatePDP, deletePDP,
  getAllSettings,
} from '../data/storage'
import Table from '../components/common/Table'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const GDC_TOPICS = [
  'Medical Emergencies / CPR / BLS',
  'Safeguarding Children',
  'Safeguarding Adults',
  'Infection Control',
  'HTM 01-05',
  'Radiography / IRMER',
  'Consent',
  'Complaints',
  'Mental Capacity Act',
  'Duty of Candour',
  'Fire Safety',
  'Health & Safety',
  'GDPR',
  'Clinical Governance',
  'Audit',
  'Oral Cancer',
  'Emergency Drugs',
  'Risk Assessment',
  'Orthodontics',
]

const GDC_OUTCOMES = [
  { value: 'A', label: 'A — Reflecting on your practice' },
  { value: 'B', label: 'B — Identifying learning needs' },
  { value: 'C', label: 'C — Planned CPD' },
  { value: 'D', label: 'D — Documented reflection' },
]

const PAYMENT_METHODS = ['Amex', 'Business Account', 'Personal Account', 'Cash', 'Other']

const GDC_CYCLE_HOURS = 35
const GDC_VERIFIABLE_MIN = 10
const CURRENT_YEAR = new Date().getFullYear()

const EMPTY_CPD = {
  date: '', title: '', provider: '', subject: '', outcome: '',
  hours: '', verifiable: false, courseCost: '', travelCost: '',
  accommodationCost: '', subsistenceCost: '', evidenceHeld: '',
  reflection: '', linkedPdpId: '', paymentMethod: '',
}

const EMPTY_PDP = {
  goal: '', plannedCourse: '', outcome: '', targetDate: '',
  completed: false, reflection: '',
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function formatDate(s) {
  if (!s) return '—'
  return new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function entryYear(e) {
  return e.date ? new Date(e.date).getFullYear() : null
}

function sumHours(entries) {
  return entries.reduce((s, e) => s + (Number(e.hours) || 0), 0)
}

function computeTotalCost(form) {
  return (
    (Number(form.courseCost) || 0) +
    (Number(form.travelCost) || 0) +
    (Number(form.accommodationCost) || 0) +
    (Number(form.subsistenceCost) || 0)
  )
}

function exportToCsv(entries) {
  const headers = [
    'Date', 'Title', 'Provider', 'Subject', 'Outcome', 'Hours',
    'Verifiable', 'Course Cost', 'Travel Cost', 'Accommodation', 'Subsistence',
    'Total Cost', 'Evidence Held', 'Payment Method',
  ]
  const rows = entries.map((e) => {
    const total = computeTotalCost(e)
    return [
      e.date, e.title, e.provider, e.subject, e.outcome, e.hours,
      e.verifiable ? 'Yes' : 'No', e.courseCost, e.travelCost,
      e.accommodationCost, e.subsistenceCost, total.toFixed(2),
      e.evidenceHeld, e.paymentMethod,
    ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
  })
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `cpd-log-${CURRENT_YEAR}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared UI primitives
// ─────────────────────────────────────────────────────────────────────────────

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-gray-900 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  )
}

function Field({ label, required, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  )
}

const inputCls =
  'w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400'

function ProgressBar({ value, max, colorCls = 'bg-blue-500' }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0
  return (
    <div className="h-2.5 w-full rounded-full bg-gray-200 dark:bg-gray-700">
      <div
        className={`h-2.5 rounded-full transition-all duration-500 ${colorCls}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// CPD Form
// ─────────────────────────────────────────────────────────────────────────────

function CPDForm({ initial, pdpList, onSave, onClose }) {
  const [form, setForm] = useState({ ...EMPTY_CPD, ...initial })
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const totalCost = computeTotalCost(form)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.date || !form.title) return
    onSave({ ...form, totalCost })
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label="Date" required>
        <input type="date" className={inputCls} value={form.date}
          onChange={(e) => set('date', e.target.value)} required />
      </Field>

      <Field label="Hours">
        <input type="number" className={inputCls} step="0.5" min="0" value={form.hours}
          onChange={(e) => set('hours', e.target.value)} placeholder="0" />
      </Field>

      <Field label="Course Title" required>
        <input type="text" className={`${inputCls} sm:col-span-2`} value={form.title}
          onChange={(e) => set('title', e.target.value)} placeholder="e.g. BLS Refresher" required />
      </Field>

      <Field label="Provider">
        <input type="text" className={inputCls} value={form.provider}
          onChange={(e) => set('provider', e.target.value)} placeholder="e.g. Resus Council UK" />
      </Field>

      <Field label="Subject">
        <select className={inputCls} value={form.subject}
          onChange={(e) => set('subject', e.target.value)}>
          <option value="">Select subject…</option>
          {GDC_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
          <option value="Other">Other</option>
        </select>
      </Field>

      <Field label="GDC Outcome">
        <select className={inputCls} value={form.outcome}
          onChange={(e) => set('outcome', e.target.value)}>
          <option value="">Select outcome…</option>
          {GDC_OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Field>

      <Field label="Payment Method">
        <select className={inputCls} value={form.paymentMethod}
          onChange={(e) => set('paymentMethod', e.target.value)}>
          <option value="">Select…</option>
          {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </Field>

      <div className="sm:col-span-2 flex items-center gap-2">
        <input type="checkbox" id="cpd-verifiable" checked={form.verifiable}
          onChange={(e) => set('verifiable', e.target.checked)}
          className="h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500" />
        <label htmlFor="cpd-verifiable" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Verifiable CPD (third-party evidence available)
        </label>
      </div>

      <p className="sm:col-span-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 pt-1">
        Costs
      </p>

      {[
        { key: 'courseCost', label: 'Course Cost (£)' },
        { key: 'travelCost', label: 'Travel Cost (£)' },
        { key: 'accommodationCost', label: 'Accommodation Cost (£)' },
        { key: 'subsistenceCost', label: 'Subsistence Cost (£)' },
      ].map(({ key, label }) => (
        <Field key={key} label={label}>
          <input type="number" className={inputCls} step="0.01" min="0"
            value={form[key]} onChange={(e) => set(key, e.target.value)} placeholder="0.00" />
        </Field>
      ))}

      <div className="sm:col-span-2 flex items-center justify-between rounded-lg bg-gray-50 dark:bg-gray-800 px-4 py-2.5 border border-gray-200 dark:border-gray-700">
        <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Total CPD Cost (auto)</span>
        <span className="text-sm font-bold text-gray-900 dark:text-white">£{totalCost.toFixed(2)}</span>
      </div>

      <p className="sm:col-span-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 pt-1">
        Evidence & Reflection
      </p>

      <Field label="Evidence Held">
        <input type="text" className={inputCls} value={form.evidenceHeld}
          onChange={(e) => set('evidenceHeld', e.target.value)}
          placeholder="e.g. Certificate in Dropbox" />
      </Field>

      <Field label="Linked PDP Goal">
        <select className={inputCls} value={form.linkedPdpId}
          onChange={(e) => set('linkedPdpId', e.target.value)}>
          <option value="">None</option>
          {pdpList.map((p) => (
            <option key={p.id} value={p.id}>{p.goal}</option>
          ))}
        </select>
      </Field>

      <Field label="Reflection">
        <textarea className={`${inputCls} sm:col-span-2`} rows={3} value={form.reflection}
          onChange={(e) => set('reflection', e.target.value)}
          placeholder="What did you learn and how will you apply it?" />
      </Field>

      <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose}
          className="rounded-lg border border-gray-300 dark:border-gray-600 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
          Cancel
        </button>
        <button type="submit"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors">
          Save Entry
        </button>
      </div>
    </form>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// PDP Form
// ─────────────────────────────────────────────────────────────────────────────

function PDPForm({ initial, onSave, onClose }) {
  const [form, setForm] = useState({ ...EMPTY_PDP, ...initial })
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.goal) return
    onSave(form)
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label="Learning Goal" required>
        <input type="text" className={`${inputCls} sm:col-span-2`} value={form.goal}
          onChange={(e) => set('goal', e.target.value)}
          placeholder="e.g. Improve HTM 01-05 compliance" required />
      </Field>

      <Field label="Planned Course">
        <input type="text" className={inputCls} value={form.plannedCourse}
          onChange={(e) => set('plannedCourse', e.target.value)}
          placeholder="Course name or provider" />
      </Field>

      <Field label="Target Date">
        <input type="date" className={inputCls} value={form.targetDate}
          onChange={(e) => set('targetDate', e.target.value)} />
      </Field>

      <Field label="Outcome">
        <input type="text" className={`${inputCls} sm:col-span-2`} value={form.outcome}
          onChange={(e) => set('outcome', e.target.value)}
          placeholder="What will you be able to do differently?" />
      </Field>

      <Field label="Reflection">
        <textarea className={`${inputCls} sm:col-span-2`} rows={3} value={form.reflection}
          onChange={(e) => set('reflection', e.target.value)}
          placeholder="Post-completion reflection…" />
      </Field>

      <div className="sm:col-span-2 flex items-center gap-2">
        <input type="checkbox" id="pdp-completed" checked={form.completed}
          onChange={(e) => set('completed', e.target.checked)}
          className="h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-green-600 focus:ring-green-500" />
        <label htmlFor="pdp-completed" className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Completed
        </label>
      </div>

      <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
        <button type="button" onClick={onClose}
          className="rounded-lg border border-gray-300 dark:border-gray-600 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
          Cancel
        </button>
        <button type="submit"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors">
          Save Goal
        </button>
      </div>
    </form>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

export default function CPDTracker() {
  const [tab, setTab] = useState('cpd')
  const [cpdEntries, setCpdEntries] = useState([])
  const [pdpEntries, setPdpEntries] = useState([])
  const [settings, setSettings] = useState({})
  const [loading, setLoading] = useState(true)
  const [cpdModal, setCpdModal] = useState(null)  // null | 'new' | entry
  const [pdpModal, setPdpModal] = useState(null)
  const [subjectFilter, setSubjectFilter] = useState(null)

  const load = useCallback(async () => {
    const [cpd, pdp, s] = await Promise.all([getCPD(), getPDP(), getAllSettings()])
    cpd.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    setCpdEntries(cpd)
    setPdpEntries(pdp)
    setSettings(s)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  // ── Derived stats ──────────────────────────────────────────────────────────

  const hoursThisYear = useMemo(
    () => sumHours(cpdEntries.filter((e) => entryYear(e) === CURRENT_YEAR)),
    [cpdEntries]
  )

  const verifiableThisYear = useMemo(
    () => sumHours(cpdEntries.filter((e) => entryYear(e) === CURRENT_YEAR && e.verifiable)),
    [cpdEntries]
  )

  const hoursLast2Years = useMemo(
    () => sumHours(cpdEntries.filter((e) => {
      const y = entryYear(e)
      return y === CURRENT_YEAR || y === CURRENT_YEAR - 1
    })),
    [cpdEntries]
  )

  const cycleHours = useMemo(() => {
    const start = settings.gdcCycleStart ? new Date(settings.gdcCycleStart) : new Date(CURRENT_YEAR - 4, 0, 1)
    const end = settings.gdcCycleEnd ? new Date(settings.gdcCycleEnd) : new Date(CURRENT_YEAR, 11, 31)
    return sumHours(cpdEntries.filter((e) => {
      if (!e.date) return false
      const d = new Date(e.date)
      return d >= start && d <= end
    }))
  }, [cpdEntries, settings])

  const coveredTopics = useMemo(
    () => new Set(cpdEntries.map((e) => e.subject).filter(Boolean)),
    [cpdEntries]
  )

  const filteredEntries = useMemo(
    () => subjectFilter ? cpdEntries.filter((e) => e.subject === subjectFilter) : cpdEntries,
    [cpdEntries, subjectFilter]
  )

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleSaveCPD = async (data) => {
    if (data.id) { await updateCPD(data) } else { await addCPD(data) }
    setCpdModal(null)
    load()
  }

  const handleDeleteCPD = async (row) => {
    if (!window.confirm('Delete this CPD entry?')) return
    await deleteCPD(row.id)
    load()
  }

  const handleSavePDP = async (data) => {
    if (data.id) { await updatePDP(data) } else { await addPDP(data) }
    setPdpModal(null)
    load()
  }

  const handleDeletePDP = async (row) => {
    if (!window.confirm('Delete this PDP goal?')) return
    await deletePDP(row.id)
    load()
  }

  // ── Table column definitions ───────────────────────────────────────────────

  const cpdColumns = [
    { key: 'date', label: 'Date', render: (v) => formatDate(v) },
    { key: 'title', label: 'Title' },
    {
      key: 'subject', label: 'Subject',
      render: (v) => v ? (
        <span className="inline-flex rounded-full bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-300">
          {v}
        </span>
      ) : '—',
    },
    { key: 'outcome', label: 'Outcome' },
    { key: 'hours', label: 'Hours', render: (v) => v ? `${v}h` : '—' },
    {
      key: 'verifiable', label: 'Verifiable',
      render: (v) => v
        ? <CheckCircle size={15} className="text-green-500" />
        : <Circle size={15} className="text-gray-300 dark:text-gray-600" />,
    },
    {
      key: 'totalCost', label: 'Total Cost',
      render: (_v, row) => {
        const t = computeTotalCost(row)
        return t > 0 ? `£${t.toFixed(2)}` : '—'
      },
    },
    {
      key: 'evidenceHeld', label: 'Evidence',
      render: (v) => v
        ? <span className="block max-w-[130px] truncate" title={v}>{v}</span>
        : '—',
    },
    {
      key: 'linkedPdpId', label: 'Linked PDP',
      render: (v) => {
        const found = pdpEntries.find((p) => String(p.id) === String(v))
        return found
          ? <span className="block max-w-[130px] truncate" title={found.goal}>{found.goal}</span>
          : '—'
      },
    },
  ]

  const pdpColumns = [
    { key: 'goal', label: 'Goal' },
    { key: 'plannedCourse', label: 'Planned Course', render: (v) => v || '—' },
    { key: 'targetDate', label: 'Target Date', render: (v) => formatDate(v) },
    {
      key: 'completed', label: 'Completed',
      render: (v) => v
        ? <CheckCircle size={15} className="text-green-500" />
        : <Circle size={15} className="text-gray-300 dark:text-gray-600" />,
    },
  ]

  // ── Loading ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 dark:text-gray-500 text-sm">
        Loading CPD data…
      </div>
    )
  }

  const gdcCycleEnd = settings.gdcCycleEnd || null
  const cycleComplete = cycleHours >= GDC_CYCLE_HOURS
  const verifiableOk = verifiableThisYear >= GDC_VERIFIABLE_MIN

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">CPD Tracker</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          GDC-compliant continuing professional development — orthodontics
        </p>
      </div>

      {/* Tab bar */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        {[{ id: 'cpd', label: 'CPD Log' }, { id: 'pdp', label: 'PDP' }].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t.id
                ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── CPD TAB ─────────────────────────────────────────────────────────── */}
      {tab === 'cpd' && (
        <div className="space-y-6">
          {/* Summary stats bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { label: 'Hours This Year', value: `${hoursThisYear}h` },
              { label: 'Hours This Cycle', value: `${cycleHours}h` },
              { label: 'Verifiable (Year)', value: `${verifiableThisYear}h`, highlight: verifiableOk ? 'green' : null },
              { label: 'Last 2 Years', value: `${hoursLast2Years}h` },
              { label: 'GDC Cycle Ends', value: gdcCycleEnd ? formatDate(gdcCycleEnd) : 'Not set in Settings' },
            ].map((stat) => (
              <div key={stat.label}
                className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  {stat.label}
                </p>
                <p className={`mt-1 text-xl font-bold ${
                  stat.highlight === 'green' ? 'text-green-600 dark:text-green-400' : 'text-gray-900 dark:text-white'
                }`}>
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          {/* Cycle progress bar */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                GDC 5-Year Cycle — {cycleHours}h / {GDC_CYCLE_HOURS}h required
              </span>
              <span className={`text-xs font-medium ${cycleComplete ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}`}>
                {cycleComplete ? '✓ Target met' : `${GDC_CYCLE_HOURS - cycleHours}h remaining`}
              </span>
            </div>
            <ProgressBar
              value={cycleHours}
              max={GDC_CYCLE_HOURS}
              colorCls={cycleComplete ? 'bg-green-500' : 'bg-blue-500'}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Verifiable minimum: {GDC_VERIFIABLE_MIN}h — current year total: <strong>{verifiableThisYear}h</strong>
              {verifiableOk && <span className="text-green-600 dark:text-green-400 ml-1">(met)</span>}
            </p>
          </div>

          {/* GDC Required Topics */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1">GDC Required Topics</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Green = at least one CPD entry linked. Click to filter the log.
            </p>
            <div className="flex flex-wrap gap-2">
              {GDC_TOPICS.map((topic) => {
                const covered = coveredTopics.has(topic)
                const active = subjectFilter === topic
                return (
                  <button
                    key={topic}
                    onClick={() => setSubjectFilter(active ? null : topic)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition-all ${
                      active ? 'ring-2 ring-offset-1 ring-blue-500' : ''
                    } ${
                      covered
                        ? 'bg-green-50 dark:bg-green-900/30 border-green-300 dark:border-green-700 text-green-700 dark:text-green-300'
                        : 'bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {covered ? <CheckCircle size={11} /> : <Circle size={11} />}
                    {topic}
                  </button>
                )
              })}
            </div>
            {subjectFilter && (
              <button
                onClick={() => setSubjectFilter(null)}
                className="mt-3 flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
              >
                <X size={11} /> Clear filter: {subjectFilter}
              </button>
            )}
          </div>

          {/* CPD table */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="font-semibold text-gray-900 dark:text-white">
                CPD Entries
                {subjectFilter && (
                  <span className="ml-2 text-sm font-normal text-gray-500 dark:text-gray-400">
                    — {subjectFilter}
                  </span>
                )}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => exportToCsv(filteredEntries)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-1.5 text-sm text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  <Download size={14} /> Export CSV
                </button>
                <button
                  onClick={() => setCpdModal('new')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
                >
                  <Plus size={14} /> Add Entry
                </button>
              </div>
            </div>
            <Table
              columns={cpdColumns}
              data={filteredEntries}
              onEdit={(row) => setCpdModal(row)}
              onDelete={handleDeleteCPD}
              emptyMessage="No CPD entries yet. Click 'Add Entry' to get started."
            />
          </div>
        </div>
      )}

      {/* ── PDP TAB ─────────────────────────────────────────────────────────── */}
      {tab === 'pdp' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="font-semibold text-gray-900 dark:text-white">Personal Development Plan</h2>
              <button
                onClick={() => setPdpModal('new')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
              >
                <Plus size={14} /> Add Goal
              </button>
            </div>
            <Table
              columns={pdpColumns}
              data={pdpEntries}
              onEdit={(row) => setPdpModal(row)}
              onDelete={handleDeletePDP}
              emptyMessage="No PDP goals yet. Click 'Add Goal' to start planning your development."
            />
          </div>
        </div>
      )}

      {/* ── MODALS ───────────────────────────────────────────────────────────── */}
      {cpdModal !== null && (
        <Modal
          title={cpdModal === 'new' ? 'Add CPD Entry' : 'Edit CPD Entry'}
          onClose={() => setCpdModal(null)}
        >
          <CPDForm
            initial={cpdModal === 'new' ? {} : cpdModal}
            pdpList={pdpEntries}
            onSave={handleSaveCPD}
            onClose={() => setCpdModal(null)}
          />
        </Modal>
      )}

      {pdpModal !== null && (
        <Modal
          title={pdpModal === 'new' ? 'Add PDP Goal' : 'Edit PDP Goal'}
          onClose={() => setPdpModal(null)}
        >
          <PDPForm
            initial={pdpModal === 'new' ? {} : pdpModal}
            onSave={handleSavePDP}
            onClose={() => setPdpModal(null)}
          />
        </Modal>
      )}
    </div>
  )
}
