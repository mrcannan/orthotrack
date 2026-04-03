import React, { useEffect, useState, useRef, useCallback } from 'react'
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  Save,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  X,
  Info,
  Loader2,
} from 'lucide-react'

import { usePractice } from '../context/PracticeContext'
import {
  getPractices,
  addPractice,
  updatePractice,
  deletePractice,
  getSetting,
  setSetting,
  getAllSettings,
  getAll,
  add,
} from '../data/storage'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TAX_YEARS = [
  '2020/21', '2021/22', '2022/23', '2023/24', '2024/25', '2025/26', '2026/27',
]

const STORE_NAMES = [
  'practices',
  'monthly_totals',
  'patients_nhs',
  'patients_private',
  'expenses',
  'travel',
  'cpd',
  'pdp',
  'pension',
  'settings',
]

function useDebounce(fn, delay) {
  const timer = useRef(null)
  return useCallback(
    (...args) => {
      clearTimeout(timer.current)
      timer.current = setTimeout(() => fn(...args), delay)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fn, delay],
  )
}

// ─── Section card ─────────────────────────────────────────────────────────────

function Section({ title, icon: Icon, children }) {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/50 shadow-sm overflow-hidden">
      <div className="flex items-center gap-2 px-5 py-3.5 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
        {Icon && <Icon size={16} className="text-gray-500 dark:text-gray-400" />}
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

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

function TextInput({ value, onChange, placeholder, type = 'text', className = '' }) {
  return (
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={`w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${className}`}
    />
  )
}

function NumInput({ value, onChange, min = '0', step = '1', prefix, suffix, className = '' }) {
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
        className={`w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white py-2 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${prefix ? 'pl-7' : 'pl-3'} ${className}`}
      />
      {suffix && (
        <span className="absolute inset-y-0 right-8 flex items-center text-gray-400 dark:text-gray-500 text-sm pointer-events-none">
          {suffix}
        </span>
      )}
    </div>
  )
}

function PrimaryBtn({ onClick, children, disabled, className = '' }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-3 py-2 text-sm font-medium transition-colors ${className}`}
    >
      {children}
    </button>
  )
}

function DangerBtn({ onClick, children, disabled, className = '' }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-3 py-2 text-sm font-medium transition-colors ${className}`}
    >
      {children}
    </button>
  )
}

function GhostBtn({ onClick, children, className = '' }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 px-3 py-2 text-sm font-medium transition-colors ${className}`}
    >
      {children}
    </button>
  )
}

// ─── Practice Modal ───────────────────────────────────────────────────────────

const PRACTICE_DEFAULTS = { name: '', nhsPct: 45, privatePct: 50, materialsPct: 5, labPct: 10 }

function PracticeModal({ initial, onSave, onClose }) {
  const [form, setForm] = useState(initial ?? PRACTICE_DEFAULTS)
  const [error, setError] = useState('')

  function set(key, val) {
    setForm((f) => ({ ...f, [key]: val }))
  }

  function validate() {
    if (!form.name.trim()) return 'Practice name is required.'
    const total = Number(form.nhsPct) + Number(form.privatePct)
    if (total > 100) return `NHS% + Private% exceeds 100% (currently ${total}%).`
    return ''
  }

  function handleSave() {
    const err = validate()
    if (err) { setError(err); return }
    onSave({
      ...form,
      nhsPct: Number(form.nhsPct),
      privatePct: Number(form.privatePct),
      materialsPct: Number(form.materialsPct),
      labPct: Number(form.labPct),
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-gray-900 shadow-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900 dark:text-white">
            {initial ? 'Edit Practice' : 'Add Practice'}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-3 py-2">
            <AlertTriangle size={14} className="text-red-600 dark:text-red-400 shrink-0" />
            <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          </div>
        )}

        <div className="space-y-4">
          <Field label="Practice Name">
            <TextInput
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="e.g. Riverside Dental"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="NHS %">
              <NumInput value={form.nhsPct} onChange={(e) => set('nhsPct', e.target.value)} min="0" max="100" suffix="%" />
            </Field>
            <Field label="Private %">
              <NumInput value={form.privatePct} onChange={(e) => set('privatePct', e.target.value)} min="0" max="100" suffix="%" />
            </Field>
            <Field label="Materials %">
              <NumInput value={form.materialsPct} onChange={(e) => set('materialsPct', e.target.value)} min="0" max="100" suffix="%" />
            </Field>
            <Field label="Lab %">
              <NumInput value={form.labPct} onChange={(e) => set('labPct', e.target.value)} min="0" max="100" suffix="%" />
            </Field>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <GhostBtn onClick={onClose}>Cancel</GhostBtn>
          <PrimaryBtn onClick={handleSave}>
            <Save size={14} />
            {initial ? 'Update' : 'Add Practice'}
          </PrimaryBtn>
        </div>
      </div>
    </div>
  )
}

// ─── Clear All Dialog ─────────────────────────────────────────────────────────

function ClearConfirmDialog({ onConfirm, onClose }) {
  const [input, setInput] = useState('')
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-gray-900 shadow-2xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/40">
            <AlertTriangle size={20} className="text-red-600 dark:text-red-400" />
          </div>
          <h3 className="font-semibold text-gray-900 dark:text-white">Clear All Data</h3>
        </div>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          This will permanently delete <strong>ALL</strong> data stored in this browser. This action cannot be undone.
        </p>
        <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Type <code className="font-mono bg-gray-100 dark:bg-gray-800 px-1 rounded">DELETE</code> to confirm:
        </p>
        <TextInput
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="DELETE"
        />
        <div className="flex justify-end gap-2 mt-4">
          <GhostBtn onClick={onClose}>Cancel</GhostBtn>
          <DangerBtn onClick={onConfirm} disabled={input !== 'DELETE'}>
            <Trash2 size={14} />
            Clear All Data
          </DangerBtn>
        </div>
      </div>
    </div>
  )
}

// ─── Toast ────────────────────────────────────────────────────────────────────

function Toast({ message, type = 'success', onDismiss }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 3000)
    return () => clearTimeout(t)
  }, [onDismiss])

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl shadow-lg px-4 py-3 text-sm font-medium transition-all ${
        type === 'success'
          ? 'bg-green-600 text-white'
          : 'bg-red-600 text-white'
      }`}
    >
      {type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
      {message}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function Settings() {
  const { practices, refreshPractices } = usePractice()

  // Modals
  const [modalMode, setModalMode] = useState(null) // null | 'add' | 'edit'
  const [editingPractice, setEditingPractice] = useState(null)
  const [showClearDialog, setShowClearDialog] = useState(false)

  // Toast
  const [toast, setToast] = useState(null)
  const showToast = (message, type = 'success') => setToast({ message, type })

  // Settings state
  const [cpdStart, setCpdStart] = useState('')
  const [cpdEnd, setCpdEnd] = useState('')
  const [annualUOA, setAnnualUOA] = useState('')
  const [uoaRate, setUoaRate] = useState('')
  const [weeklyUOATarget, setWeeklyUOATarget] = useState('')
  const [taxYearOverride, setTaxYearOverride] = useState('')
  const [personalPension, setPersonalPension] = useState('')
  const [hmrcMode, setHmrcMode] = useState(() => localStorage.getItem('hmrc_mode') || 'sandbox')
  const [hmrcClientId, setHmrcClientId] = useState(() => localStorage.getItem('hmrc_client_id') || '')
  const [hmrcNino, setHmrcNino] = useState(() => localStorage.getItem('hmrc_nino') || '')

  // Data management
  const [importing, setImporting] = useState(false)
  const fileRef = useRef(null)

  // Load settings on mount
  useEffect(() => {
    getAllSettings().then((s) => {
      if (!s) return
      if (s.cpdCycleStart) setCpdStart(s.cpdCycleStart)
      if (s.cpdCycleEnd) setCpdEnd(s.cpdCycleEnd)
      if (s.annualUOARequirement != null) setAnnualUOA(String(s.annualUOARequirement))
      if (s.uoaRate != null) setUoaRate(String(s.uoaRate))
      if (s.weeklyUOATarget != null) setWeeklyUOATarget(String(s.weeklyUOATarget))
      if (s.taxYearOverride) setTaxYearOverride(s.taxYearOverride)
      if (s.personalPension != null) setPersonalPension(String(s.personalPension))
    })
  }, [])

  // Auto-save helper
  const debouncedSave = useDebounce(async (key, value) => {
    try {
      await setSetting(key, value)
    } catch (err) {
      console.error('Settings auto-save failed:', err)
    }
  }, 500)

  function handleSettingChange(key, value, setter) {
    setter(value)
    debouncedSave(key, value)
  }

  // ── Practice CRUD ───────────────────────────────────────────────────────────

  async function handleAddPractice(form) {
    await addPractice(form)
    await refreshPractices()
    setModalMode(null)
    showToast('Practice added')
  }

  async function handleUpdatePractice(form) {
    await updatePractice({ ...form, id: editingPractice.id })
    await refreshPractices()
    setModalMode(null)
    setEditingPractice(null)
    showToast('Practice updated')
  }

  async function handleDeletePractice(id) {
    await deletePractice(id)
    await refreshPractices()
    showToast('Practice deleted')
  }

  // ── GDC Cycle Dates save ────────────────────────────────────────────────────

  async function handleSaveCPDDates() {
    await Promise.all([
      setSetting('cpdCycleStart', cpdStart),
      setSetting('cpdCycleEnd', cpdEnd),
    ])
    showToast('CPD dates saved')
  }

  // ── Data Export ─────────────────────────────────────────────────────────────

  async function handleExport() {
    try {
      const allData = {}
      for (const store of STORE_NAMES) {
        try {
          allData[store] = await getAll(store)
        } catch {
          allData[store] = []
        }
      }
      const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `orthotrack-export-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      showToast('Data exported')
    } catch (err) {
      showToast('Export failed: ' + err.message, 'error')
    }
  }

  // ── Data Import ─────────────────────────────────────────────────────────────

  async function handleImport(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      for (const store of STORE_NAMES) {
        if (!data[store] || !Array.isArray(data[store])) continue
        for (const record of data[store]) {
          try {
            await add(store, record)
          } catch {
            // Ignore duplicate key errors during merge
          }
        }
      }
      await refreshPractices()
      showToast('Data imported successfully')
    } catch (err) {
      showToast('Import failed: ' + err.message, 'error')
    } finally {
      setImporting(false)
      e.target.value = ''
    }
  }

  // ── Clear All Data ──────────────────────────────────────────────────────────

  async function handleClearAll() {
    try {
      // Delete and recreate the database by clearing all stores
      for (const store of STORE_NAMES) {
        const { openDB } = await import('../data/schema.js')
        const db = await openDB()
        const tx = db.transaction(store, 'readwrite')
        await tx.store.clear()
        await tx.done
      }
      await refreshPractices()
      setShowClearDialog(false)
      showToast('All data cleared')
    } catch (err) {
      showToast('Clear failed: ' + err.message, 'error')
      setShowClearDialog(false)
    }
  }

  // ── HMRC Settings ───────────────────────────────────────────────────────────

  function saveHmrcMode(val) {
    setHmrcMode(val)
    localStorage.setItem('hmrc_mode', val)
  }

  function saveHmrcClientId(val) {
    setHmrcClientId(val)
    localStorage.setItem('hmrc_client_id', val)
  }

  function saveHmrcNino(val) {
    setHmrcNino(val)
    localStorage.setItem('hmrc_nino', val)
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          Configure practices, HMRC integration and app preferences
        </p>
      </div>

      {/* ── Practice Management ────────────────────────────────────────────────── */}
      <Section title="Practice Management" icon={Building2}>
        {practices.length === 0 ? (
          <p className="text-sm text-gray-400 dark:text-gray-500 mb-4">No practices configured yet.</p>
        ) : (
          <div className="overflow-x-auto mb-4">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200 dark:border-gray-700">
                <tr>
                  {['Name', 'NHS %', 'Private %', 'Materials %', 'Lab %', ''].map((h) => (
                    <th
                      key={h}
                      className="pb-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 pr-3 last:pr-0"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {practices.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-medium text-gray-900 dark:text-white">{p.name}</td>
                    <td className="py-2.5 pr-3 text-gray-600 dark:text-gray-400">{p.nhsPct}%</td>
                    <td className="py-2.5 pr-3 text-gray-600 dark:text-gray-400">{p.privatePct}%</td>
                    <td className="py-2.5 pr-3 text-gray-600 dark:text-gray-400">{p.materialsPct}%</td>
                    <td className="py-2.5 pr-3 text-gray-600 dark:text-gray-400">{p.labPct}%</td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => { setEditingPractice(p); setModalMode('edit') }}
                          className="text-blue-500 hover:text-blue-700 dark:hover:text-blue-300"
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleDeletePractice(p.id)}
                          className="text-red-500 hover:text-red-700 dark:hover:text-red-300"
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
        <PrimaryBtn
          onClick={() => setModalMode('add')}
          disabled={practices.length >= 3}
          className={practices.length >= 3 ? '' : ''}
        >
          <Plus size={14} />
          Add Practice
        </PrimaryBtn>
        {practices.length >= 3 && (
          <p className="mt-2 text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
            <Info size={11} />
            Maximum 3 practices allowed
          </p>
        )}
      </Section>

      {/* ── GDC Cycle Dates ───────────────────────────────────────────────────── */}
      <Section title="GDC CPD Cycle Dates" icon={null}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <Field label="Cycle Start Date">
            <TextInput
              type="date"
              value={cpdStart}
              onChange={(e) => setCpdStart(e.target.value)}
            />
          </Field>
          <Field label="Cycle End Date">
            <TextInput
              type="date"
              value={cpdEnd}
              onChange={(e) => setCpdEnd(e.target.value)}
            />
          </Field>
        </div>
        <GhostBtn onClick={handleSaveCPDDates}>
          <Save size={14} />
          Save Dates
        </GhostBtn>
      </Section>

      {/* ── UOA Targets ──────────────────────────────────────────────────────── */}
      <Section title="UOA Targets" icon={null}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Annual UOA Requirement">
            <NumInput
              value={annualUOA}
              onChange={(e) => handleSettingChange('annualUOARequirement', Number(e.target.value), setAnnualUOA)}
              min="0"
            />
          </Field>
          <Field label="UOA Rate (£)">
            <NumInput
              value={uoaRate}
              onChange={(e) => handleSettingChange('uoaRate', Number(e.target.value), setUoaRate)}
              min="0"
              step="0.01"
              prefix="£"
            />
          </Field>
          <Field label="Weekly UOA Target">
            <NumInput
              value={weeklyUOATarget}
              onChange={(e) => handleSettingChange('weeklyUOATarget', Number(e.target.value), setWeeklyUOATarget)}
              min="0"
            />
          </Field>
        </div>
        <p className="mt-2 text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
          <Info size={11} />
          Changes auto-save after 500ms
        </p>
      </Section>

      {/* ── Tax Settings ──────────────────────────────────────────────────────── */}
      <Section title="Tax Settings" icon={null}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Tax Year Override">
            <select
              value={taxYearOverride}
              onChange={(e) => handleSettingChange('taxYearOverride', e.target.value, setTaxYearOverride)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— Use current tax year —</option>
              {TAX_YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </Field>
          <Field label="Personal Pension Contributions" hint="£ per year">
            <NumInput
              value={personalPension}
              onChange={(e) => handleSettingChange('personalPension', Number(e.target.value), setPersonalPension)}
              min="0"
              step="0.01"
              prefix="£"
            />
          </Field>
        </div>
      </Section>

      {/* ── Data Management ──────────────────────────────────────────────────── */}
      <Section title="Data Management" icon={null}>
        <div className="flex flex-wrap gap-3">
          <GhostBtn onClick={handleExport}>
            <Download size={14} />
            Export All Data
          </GhostBtn>
          <GhostBtn onClick={() => fileRef.current?.click()}>
            {importing ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Importing…
              </>
            ) : (
              <>
                <Upload size={14} />
                Import Data
              </>
            )}
          </GhostBtn>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImport}
          />
          <DangerBtn onClick={() => setShowClearDialog(true)}>
            <Trash2 size={14} />
            Clear All Data
          </DangerBtn>
        </div>
        <div className="mt-3 space-y-1 text-xs text-gray-400 dark:text-gray-500">
          <p>Export: downloads all IndexedDB stores as a single JSON file.</p>
          <p>Import: merges the JSON file into your existing data (duplicates skipped).</p>
          <p className="text-red-500 dark:text-red-400">Clear: permanently deletes everything stored in this browser.</p>
        </div>
      </Section>

      {/* ── HMRC Settings ────────────────────────────────────────────────────── */}
      <Section title="HMRC Settings" icon={null}>
        <div className="space-y-4">
          <Field label="Mode">
            <div className="flex items-center gap-4 mt-1">
              {['sandbox', 'production'].map((m) => (
                <label key={m} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    value={m}
                    checked={hmrcMode === m}
                    onChange={() => saveHmrcMode(m)}
                    className="text-blue-600"
                  />
                  <span className={`text-sm capitalize font-medium ${m === 'production' ? 'text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-gray-300'}`}>
                    {m}
                    {m === 'production' && ' ⚠'}
                  </span>
                </label>
              ))}
            </div>
            {hmrcMode === 'production' && (
              <p className="mt-1 text-xs text-red-500 dark:text-red-400">
                Production mode sends real submissions to HMRC.
              </p>
            )}
          </Field>

          <Field label="Client ID" hint="Stored locally on this device only">
            <TextInput
              value={hmrcClientId}
              onChange={(e) => saveHmrcClientId(e.target.value)}
              placeholder="Your HMRC OAuth Client ID"
            />
          </Field>

          <Field label="NI Number (NINO)" hint="Stored locally on this device only — never sent to any server except HMRC">
            <TextInput
              value={hmrcNino}
              onChange={(e) => saveHmrcNino(e.target.value.toUpperCase())}
              placeholder="AB123456C"
            />
          </Field>
        </div>
      </Section>

      {/* ── App Info ─────────────────────────────────────────────────────────── */}
      <div className="pt-2 text-center text-xs text-gray-400 dark:text-gray-500">
        OrthoTrack v1.0 &nbsp;|&nbsp; Built with React + Vite &nbsp;|&nbsp; Data stored locally in your browser
      </div>

      {/* Modals */}
      {modalMode === 'add' && (
        <PracticeModal onSave={handleAddPractice} onClose={() => setModalMode(null)} />
      )}
      {modalMode === 'edit' && editingPractice && (
        <PracticeModal
          initial={editingPractice}
          onSave={handleUpdatePractice}
          onClose={() => { setModalMode(null); setEditingPractice(null) }}
        />
      )}
      {showClearDialog && (
        <ClearConfirmDialog
          onConfirm={handleClearAll}
          onClose={() => setShowClearDialog(false)}
        />
      )}

      {/* Toast */}
      {toast && <Toast {...toast} onDismiss={() => setToast(null)} />}
    </div>
  )
}
