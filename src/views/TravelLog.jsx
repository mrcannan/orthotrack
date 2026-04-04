import React, { useEffect, useState, useCallback, useRef } from 'react'
import {
  Plus,
  X,
  Download,
  Info,
  ChevronDown,
  ChevronRight,
  MapPin,
  Receipt,
  GraduationCap,
  AlertTriangle,
  Check,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
} from 'lucide-react'
import {
  getTravelCourses,
  addTravelCourse,
  updateTravelCourse,
  deleteTravelCourse,
  getTravel,
  getTravelByCourse,
  addTravel,
  updateTravel,
  deleteTravel,
  getCPD,
} from '../data/storage'
import { formatCurrency } from '../data/calculations'
import KPITile from '../components/common/KPITile'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const TRAVEL_MODES = ['Train', 'Flight', 'Taxi', 'Bus', 'Car/Mileage', 'Other']
const PAYMENT_METHODS = ['Amex', 'Business Account', 'Personal Account', 'Cash', 'Other']
const REIMBURSEMENT_STATUSES = ['Not Required', 'Pending', 'Reimbursed']

const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - i)

const EMPTY_COURSE_FORM = {
  courseName: '',
  registrationFee: '',
  location: '',
  linkedCpdId: '',
}

const EMPTY_ENTRY_FORM = {
  type: 'Travel',
  date: '',
  description: '',
  amount: '',
  travelMode: '',
  paymentMethod: '',
  reimbursementStatus: 'Not Required',
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared CSS classes
// ─────────────────────────────────────────────────────────────────────────────

const INPUT_CLS =
  'w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500'
const LABEL_CLS = 'block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1'
const ERR_CLS = 'mt-1 text-xs text-red-500 dark:text-red-400'
const SELECT_CLS =
  'rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500'
const FILTER_LABEL_CLS =
  'text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1 block'

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function getTaxStatus(course, entries, cpdEntries) {
  if (!course.linkedCpdId) return 'check'
  const cpd = cpdEntries.find((c) => String(c.id) === String(course.linkedCpdId))
  if (!cpd) return 'check'
  return 'deductible'
}

function getEntryTaxStatus(entry, course, allEntries, cpdEntries) {
  if (!course.linkedCpdId) return 'check'
  const cpd = cpdEntries.find((c) => String(c.id) === String(course.linkedCpdId))
  if (!cpd) return 'check'

  // All entries for this course — compute date range
  const dates = allEntries
    .filter((e) => e.courseId === course.id && e.date)
    .map((e) => e.date)
    .sort()

  if (dates.length < 2) return 'deductible'

  const minDate = dates[0]
  const maxDate = dates[dates.length - 1]

  if (entry.date && (entry.date < minDate || entry.date > maxDate)) {
    return 'not-deductible'
  }

  return 'deductible'
}

function TaxBadge({ status }) {
  if (status === 'deductible') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 dark:bg-green-900/30 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
        <ShieldCheck size={12} aria-hidden="true" />
        Tax Deductible
      </span>
    )
  }
  if (status === 'not-deductible') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-red-100 dark:bg-red-900/30 px-2 py-0.5 text-xs font-medium text-red-700 dark:text-red-400"
        title="Travel on dates outside the course date range is not deductible"
      >
        <ShieldX size={12} aria-hidden="true" />
        Not Deductible
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/30 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
      <ShieldAlert size={12} aria-hidden="true" />
      Check Deductibility
    </span>
  )
}

function exportCSV(courses, entriesByCourse, cpdEntries) {
  const headers = [
    'Course',
    'Location',
    'Registration Fee',
    'Entry Type',
    'Date',
    'Description',
    'Amount',
    'Travel Mode',
    'Payment Method',
    'Reimbursement',
    'Tax Deductible',
  ]
  const lines = [headers.join(',')]

  for (const course of courses) {
    const entries = entriesByCourse[course.id] || []
    if (entries.length === 0) {
      lines.push(
        [
          `"${(course.courseName ?? '').replace(/"/g, '""')}"`,
          `"${(course.location ?? '').replace(/"/g, '""')}"`,
          Number(course.registrationFee) || 0,
          '', '', '', '', '', '', '',
          getTaxStatus(course, entries, cpdEntries) === 'deductible' ? 'Yes' : 'Check',
        ].join(',')
      )
    }
    for (const entry of entries) {
      const taxStatus = getEntryTaxStatus(entry, course, entries, cpdEntries)
      lines.push(
        [
          `"${(course.courseName ?? '').replace(/"/g, '""')}"`,
          `"${(course.location ?? '').replace(/"/g, '""')}"`,
          Number(course.registrationFee) || 0,
          entry.type || '',
          entry.date || '',
          `"${(entry.description ?? '').replace(/"/g, '""')}"`,
          Number(entry.amount) || 0,
          entry.travelMode || '',
          entry.paymentMethod || '',
          entry.reimbursementStatus || '',
          taxStatus === 'deductible' ? 'Yes' : taxStatus === 'not-deductible' ? 'No' : 'Check',
        ].join(',')
      )
    }
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `travel-log-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// ─────────────────────────────────────────────────────────────────────────────
// Add / Edit Course Modal
// ─────────────────────────────────────────────────────────────────────────────

function CourseModal({ open, onClose, onSave, initial, cpdEntries }) {
  const [form, setForm] = useState(EMPTY_COURSE_FORM)
  const [errors, setErrors] = useState({})
  const firstRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setForm(
      initial
        ? {
            courseName: initial.courseName ?? '',
            registrationFee:
              initial.registrationFee != null ? String(initial.registrationFee) : '',
            location: initial.location ?? '',
            linkedCpdId:
              initial.linkedCpdId != null ? String(initial.linkedCpdId) : '',
          }
        : EMPTY_COURSE_FORM
    )
    setErrors({})
    setTimeout(() => firstRef.current?.focus(), 50)
  }, [open, initial])

  const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const validate = () => {
    const e = {}
    if (!form.courseName.trim()) e.courseName = 'Course name is required'
    if (
      form.registrationFee !== '' &&
      (isNaN(Number(form.registrationFee)) || Number(form.registrationFee) < 0)
    )
      e.registrationFee = 'Enter a valid amount'
    return e
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }
    onSave({
      ...(initial?.id != null ? { id: initial.id } : {}),
      courseName: form.courseName.trim(),
      registrationFee: form.registrationFee !== '' ? Number(form.registrationFee) : 0,
      location: form.location.trim(),
      linkedCpdId: form.linkedCpdId !== '' ? Number(form.linkedCpdId) : null,
    })
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-gray-900 shadow-xl overflow-y-auto max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2
            id="course-modal-title"
            className="text-base font-semibold text-gray-900 dark:text-white"
          >
            {initial ? 'Edit Course' : 'Add Course'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="px-6 py-5 space-y-4">
          {/* Course Name */}
          <div>
            <label htmlFor="course-name" className={LABEL_CLS}>
              Course Name <span className="text-red-500">*</span>
            </label>
            <input
              ref={firstRef}
              id="course-name"
              type="text"
              value={form.courseName}
              onChange={(e) => setField('courseName', e.target.value)}
              placeholder="e.g. BDA Annual Conference 2025"
              className={INPUT_CLS}
            />
            {errors.courseName && <p className={ERR_CLS}>{errors.courseName}</p>}
          </div>

          {/* Registration Fee */}
          <div>
            <label htmlFor="course-fee" className={LABEL_CLS}>
              Registration Fee ({'\u00A3'})
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400 pointer-events-none">
                {'\u00A3'}
              </span>
              <input
                id="course-fee"
                type="number"
                min="0"
                step="0.01"
                value={form.registrationFee}
                onChange={(e) => setField('registrationFee', e.target.value)}
                placeholder="0.00"
                className={`${INPUT_CLS} pl-7`}
              />
            </div>
            {errors.registrationFee && <p className={ERR_CLS}>{errors.registrationFee}</p>}
          </div>

          {/* Location */}
          <div>
            <label htmlFor="course-location" className={LABEL_CLS}>
              Location
            </label>
            <input
              id="course-location"
              type="text"
              value={form.location}
              onChange={(e) => setField('location', e.target.value)}
              placeholder="e.g. Manchester Central"
              className={INPUT_CLS}
            />
          </div>

          {/* Linked CPD */}
          <div>
            <label htmlFor="course-cpd" className={LABEL_CLS}>
              Linked CPD Entry
            </label>
            <select
              id="course-cpd"
              value={form.linkedCpdId}
              onChange={(e) => setField('linkedCpdId', e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Not linked</option>
              {cpdEntries.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.date ? `${c.date} \u2014 ` : ''}
                  {c.title ?? c.courseName ?? `CPD #${c.id}`}
                </option>
              ))}
            </select>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors"
            >
              {initial ? 'Save changes' : 'Add course'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Add / Edit Entry Modal (within a course)
// ─────────────────────────────────────────────────────────────────────────────

function EntryModal({ open, onClose, onSave, initial, courseId }) {
  const [form, setForm] = useState(EMPTY_ENTRY_FORM)
  const [errors, setErrors] = useState({})
  const firstRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setForm(
      initial
        ? {
            type: initial.type ?? 'Travel',
            date: initial.date ?? '',
            description: initial.description ?? '',
            amount: initial.amount != null ? String(initial.amount) : '',
            travelMode: initial.travelMode ?? '',
            paymentMethod: initial.paymentMethod ?? '',
            reimbursementStatus: initial.reimbursementStatus ?? 'Not Required',
          }
        : EMPTY_ENTRY_FORM
    )
    setErrors({})
    setTimeout(() => firstRef.current?.focus(), 50)
  }, [open, initial])

  const setField = (field, value) =>
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      // Auto-set reimbursement logic
      if (field === 'paymentMethod') {
        if (value === 'Personal Account') {
          next.reimbursementStatus = prev.reimbursementStatus === 'Not Required' ? 'Pending' : prev.reimbursementStatus
        } else {
          next.reimbursementStatus = 'Not Required'
        }
      }
      return next
    })

  const isPersonalPayment = form.paymentMethod === 'Personal Account'

  const validate = () => {
    const e = {}
    if (!form.date) e.date = 'Date is required'
    const amt = Number(form.amount)
    if (!form.amount || isNaN(amt) || amt <= 0) e.amount = 'Enter a valid positive amount'
    return e
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }
    onSave({
      ...(initial?.id != null ? { id: initial.id } : {}),
      courseId,
      type: form.type,
      date: form.date,
      description: form.description.trim(),
      amount: Number(form.amount),
      travelMode: form.type === 'Travel' ? form.travelMode : '',
      paymentMethod: form.paymentMethod,
      reimbursementStatus: isPersonalPayment ? form.reimbursementStatus : 'Not Required',
    })
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-gray-900 shadow-xl overflow-y-auto max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2
            id="entry-modal-title"
            className="text-base font-semibold text-gray-900 dark:text-white"
          >
            {initial ? 'Edit Entry' : 'Add Entry'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="px-6 py-5 space-y-4">
          {/* Type radio */}
          <div>
            <span className={LABEL_CLS}>Type</span>
            <div className="flex gap-4 mt-1">
              {['Travel', 'Subsistence'].map((t) => (
                <label key={t} className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    ref={t === 'Travel' ? firstRef : undefined}
                    type="radio"
                    name="entry-type"
                    value={t}
                    checked={form.type === t}
                    onChange={() => setField('type', t)}
                    className="h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700 dark:text-gray-300">{t}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Date */}
          <div>
            <label htmlFor="entry-date" className={LABEL_CLS}>
              Date <span className="text-red-500">*</span>
            </label>
            <input
              id="entry-date"
              type="date"
              value={form.date}
              onChange={(e) => setField('date', e.target.value)}
              className={INPUT_CLS}
            />
            {errors.date && <p className={ERR_CLS}>{errors.date}</p>}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="entry-desc" className={LABEL_CLS}>
              Description
            </label>
            <input
              id="entry-desc"
              type="text"
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              placeholder={
                form.type === 'Travel'
                  ? 'e.g. Train London to Manchester'
                  : 'e.g. Lunch during conference'
              }
              className={INPUT_CLS}
            />
          </div>

          {/* Amount */}
          <div>
            <label htmlFor="entry-amount" className={LABEL_CLS}>
              Amount ({'\u00A3'}) <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 dark:text-gray-400 pointer-events-none">
                {'\u00A3'}
              </span>
              <input
                id="entry-amount"
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setField('amount', e.target.value)}
                placeholder="0.00"
                className={`${INPUT_CLS} pl-7`}
              />
            </div>
            {errors.amount && <p className={ERR_CLS}>{errors.amount}</p>}
          </div>

          {/* Travel Mode — only for Travel type */}
          {form.type === 'Travel' && (
            <div>
              <label htmlFor="entry-mode" className={LABEL_CLS}>
                Travel Mode
              </label>
              <select
                id="entry-mode"
                value={form.travelMode}
                onChange={(e) => setField('travelMode', e.target.value)}
                className={INPUT_CLS}
              >
                <option value="">Select...</option>
                {TRAVEL_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Payment Method */}
          <div>
            <label htmlFor="entry-payment" className={LABEL_CLS}>
              Payment Method
            </label>
            <select
              id="entry-payment"
              value={form.paymentMethod}
              onChange={(e) => setField('paymentMethod', e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Select...</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* Reimbursement badge + status (Personal Account only) */}
          {isPersonalPayment && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 px-3 py-2">
                <AlertTriangle
                  size={14}
                  className="shrink-0 text-amber-600 dark:text-amber-400"
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                  Reimbursement Required
                </span>
              </div>
              <div>
                <label htmlFor="entry-reimburse" className={LABEL_CLS}>
                  Reimbursement Status
                </label>
                <select
                  id="entry-reimburse"
                  value={form.reimbursementStatus}
                  onChange={(e) => setField('reimbursementStatus', e.target.value)}
                  className={INPUT_CLS}
                >
                  {REIMBURSEMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition-colors"
            >
              {initial ? 'Save changes' : 'Add entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Delete confirm
// ─────────────────────────────────────────────────────────────────────────────

function DeleteConfirm({ open, onClose, onConfirm, label, name, amount }) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="del-travel-title"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-gray-900 shadow-xl p-6">
        <h2
          id="del-travel-title"
          className="text-base font-semibold text-gray-900 dark:text-white mb-2"
        >
          Delete {label}?
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
          &ldquo;{name}&rdquo;
          {amount != null ? ` (${formatCurrency(amount)})` : ''} will be permanently removed.
          {label === 'course' && ' All entries under this course will also be deleted.'}
        </p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main view
// ─────────────────────────────────────────────────────────────────────────────

export default function TravelLog() {
  const [courses, setCourses] = useState([])
  const [entriesByCourse, setEntriesByCourse] = useState({})
  const [cpdEntries, setCpdEntries] = useState([])
  const [loading, setLoading] = useState(true)

  const [filterYear, setFilterYear] = useState(String(CURRENT_YEAR))
  const [expandedCourses, setExpandedCourses] = useState({})

  // Course modals
  const [courseModalOpen, setCourseModalOpen] = useState(false)
  const [courseEditTarget, setCourseEditTarget] = useState(null)
  const [courseDeleteTarget, setCourseDeleteTarget] = useState(null)

  // Entry modals
  const [entryModalOpen, setEntryModalOpen] = useState(false)
  const [entryEditTarget, setEntryEditTarget] = useState(null)
  const [entryDeleteTarget, setEntryDeleteTarget] = useState(null)
  const [entryActiveCourseId, setEntryActiveCourseId] = useState(null)

  // ── Data loading ──────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [allCourses, allEntries, cpd] = await Promise.all([
        getTravelCourses(),
        getTravel(),
        getCPD(),
      ])

      // Sort CPD by date descending for dropdown
      cpd.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
      setCpdEntries(cpd)

      // Group entries by courseId
      const grouped = {}
      for (const entry of allEntries) {
        if (!entry.courseId) continue
        if (!grouped[entry.courseId]) grouped[entry.courseId] = []
        grouped[entry.courseId].push(entry)
      }
      // Sort entries within each course newest first
      for (const courseId of Object.keys(grouped)) {
        grouped[courseId].sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
      }

      setEntriesByCourse(grouped)
      setCourses(allCourses)
    } catch (err) {
      console.error('TravelLog: failed to load', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // ── Filter courses by year (using entry dates) ────────────────────────────

  const filteredCourses = courses.filter((course) => {
    const entries = entriesByCourse[course.id] || []
    if (entries.length === 0) return true // Show courses without entries always
    return entries.some((e) => e.date && e.date.startsWith(filterYear))
  })

  // ── Summary calculations ──────────────────────────────────────────────────

  const allFilteredEntries = filteredCourses.flatMap((c) => {
    const entries = entriesByCourse[c.id] || []
    return entries.filter((e) => !filterYear || !e.date || e.date.startsWith(filterYear))
  })

  const totalTravel = allFilteredEntries
    .filter((e) => e.type === 'Travel')
    .reduce((s, e) => s + (Number(e.amount) || 0), 0)

  const totalSubsistence = allFilteredEntries
    .filter((e) => e.type === 'Subsistence')
    .reduce((s, e) => s + (Number(e.amount) || 0), 0)

  const totalRegFees = filteredCourses.reduce(
    (s, c) => s + (Number(c.registrationFee) || 0),
    0
  )

  const grandTotal = totalTravel + totalSubsistence + totalRegFees

  // Tax deductibility totals
  let taxDeductibleTotal = 0
  let taxNonDeductibleTotal = 0

  for (const course of filteredCourses) {
    const entries = entriesByCourse[course.id] || []
    const yearEntries = entries.filter(
      (e) => !filterYear || !e.date || e.date.startsWith(filterYear)
    )

    const courseStatus = getTaxStatus(course, yearEntries, cpdEntries)
    if (courseStatus === 'deductible') {
      taxDeductibleTotal += Number(course.registrationFee) || 0
    }

    for (const entry of yearEntries) {
      const status = getEntryTaxStatus(entry, course, entries, cpdEntries)
      if (status === 'deductible') {
        taxDeductibleTotal += Number(entry.amount) || 0
      } else if (status === 'not-deductible') {
        taxNonDeductibleTotal += Number(entry.amount) || 0
      }
    }
  }

  // Reimbursement pending total
  const reimbursementPending = allFilteredEntries
    .filter(
      (e) =>
        e.paymentMethod === 'Personal Account' &&
        e.reimbursementStatus === 'Pending'
    )
    .reduce((s, e) => s + (Number(e.amount) || 0), 0)

  // ── Course CRUD ───────────────────────────────────────────────────────────

  const handleCourseSave = async (data) => {
    try {
      if (data.id != null) {
        await updateTravelCourse(data)
      } else {
        await addTravelCourse(data)
      }
      setCourseModalOpen(false)
      setCourseEditTarget(null)
      await loadData()
    } catch (err) {
      console.error('TravelLog: course save failed', err)
    }
  }

  const handleCourseDelete = async () => {
    if (!courseDeleteTarget) return
    try {
      // Delete all entries under this course first
      const entries = entriesByCourse[courseDeleteTarget.id] || []
      for (const entry of entries) {
        await deleteTravel(entry.id)
      }
      await deleteTravelCourse(courseDeleteTarget.id)
      setCourseDeleteTarget(null)
      await loadData()
    } catch (err) {
      console.error('TravelLog: course delete failed', err)
    }
  }

  // ── Entry CRUD ────────────────────────────────────────────────────────────

  const handleEntrySave = async (data) => {
    try {
      if (data.id != null) {
        await updateTravel(data)
      } else {
        await addTravel(data)
      }
      setEntryModalOpen(false)
      setEntryEditTarget(null)
      setEntryActiveCourseId(null)
      await loadData()
    } catch (err) {
      console.error('TravelLog: entry save failed', err)
    }
  }

  const handleEntryDelete = async () => {
    if (!entryDeleteTarget) return
    try {
      await deleteTravel(entryDeleteTarget.id)
      setEntryDeleteTarget(null)
      await loadData()
    } catch (err) {
      console.error('TravelLog: entry delete failed', err)
    }
  }

  // ── Expand/collapse toggle ────────────────────────────────────────────────

  const toggleCourse = (courseId) => {
    setExpandedCourses((prev) => ({ ...prev, [courseId]: !prev[courseId] }))
  }

  // ── CPD lookup map ────────────────────────────────────────────────────────

  const cpdMap = Object.fromEntries(
    cpdEntries.map((c) => [String(c.id), c.title ?? c.courseName ?? `CPD #${c.id}`])
  )

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Travel Log</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Track travel and subsistence costs grouped by course. Feeds into your P&amp;L
            automatically.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => exportCSV(filteredCourses, entriesByCourse, cpdEntries)}
            className="flex items-center gap-1.5 rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            <Download size={15} aria-hidden="true" />
            Export CSV
          </button>
          <button
            onClick={() => {
              setCourseEditTarget(null)
              setCourseModalOpen(true)
            }}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
          >
            <Plus size={16} aria-hidden="true" />
            Add Course
          </button>
        </div>
      </div>

      {/* Info box */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20 px-4 py-3">
        <Info
          size={16}
          className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400"
          aria-hidden="true"
        />
        <p className="text-sm text-blue-800 dark:text-blue-300 leading-snug">
          Travel for professional development is tax-deductible. Entries linked to CPD are
          automatically marked. Personal extensions are not deductible.
        </p>
      </div>

      {/* Year filter */}
      <div>
        <label htmlFor="filter-year" className={FILTER_LABEL_CLS}>
          Year
        </label>
        <select
          id="filter-year"
          value={filterYear}
          onChange={(e) => setFilterYear(e.target.value)}
          className={SELECT_CLS}
        >
          {YEAR_OPTIONS.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
      </div>

      {/* Summary KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <KPITile
          title="Total Courses"
          value={String(filteredCourses.length)}
          icon={GraduationCap}
          color="purple"
        />
        <KPITile title="Total Travel" value={formatCurrency(totalTravel)} icon={MapPin} color="purple" />
        <KPITile
          title="Total Subsistence"
          value={formatCurrency(totalSubsistence)}
          icon={Receipt}
          color="amber"
        />
        <KPITile
          title="Registration Fees"
          value={formatCurrency(totalRegFees)}
          icon={GraduationCap}
          color="green"
        />
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <KPITile
          title="Grand Total"
          value={formatCurrency(grandTotal)}
          color="blue"
          subtitle="All costs combined"
        />
        <KPITile
          title="Tax Deductible"
          value={formatCurrency(taxDeductibleTotal)}
          color="green"
          subtitle="CPD-linked entries"
        />
        {taxNonDeductibleTotal > 0 && (
          <KPITile
            title="Non-Deductible"
            value={formatCurrency(taxNonDeductibleTotal)}
            color="red"
            subtitle="Outside course dates"
          />
        )}
        {reimbursementPending > 0 && (
          <KPITile
            title="Reimbursements Pending"
            value={formatCurrency(reimbursementPending)}
            color="amber"
            subtitle="Personal payments awaiting reimbursement"
          />
        )}
      </div>

      {/* Course cards */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <p className="text-sm text-gray-400 dark:text-gray-500">Loading travel log...</p>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm">
          <div className="flex flex-col items-center justify-center py-16 text-gray-400 dark:text-gray-500">
            <GraduationCap size={32} className="mb-2" aria-hidden="true" />
            <p className="text-sm">No courses found. Add your first course to get started.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCourses.map((course) => {
            const entries = entriesByCourse[course.id] || []
            const yearEntries = entries.filter(
              (e) => !filterYear || !e.date || e.date.startsWith(filterYear)
            )
            const isExpanded = expandedCourses[course.id]
            const courseTotalEntries = yearEntries.reduce(
              (s, e) => s + (Number(e.amount) || 0),
              0
            )
            const courseTotalCost =
              courseTotalEntries + (Number(course.registrationFee) || 0)
            const taxStatus = getTaxStatus(course, yearEntries, cpdEntries)

            return (
              <div
                key={course.id}
                className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-sm overflow-hidden"
              >
                {/* Course header — clickable to expand */}
                <div
                  className="flex items-center gap-3 px-5 py-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  onClick={() => toggleCourse(course.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggleCourse(course.id)
                    }
                  }}
                  aria-expanded={isExpanded}
                >
                  {isExpanded ? (
                    <ChevronDown
                      size={18}
                      className="shrink-0 text-gray-400 dark:text-gray-500"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      size={18}
                      className="shrink-0 text-gray-400 dark:text-gray-500"
                      aria-hidden="true"
                    />
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                        {course.courseName}
                      </h3>
                      {course.location && (
                        <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                          <MapPin size={11} aria-hidden="true" />
                          {course.location}
                        </span>
                      )}
                      {course.linkedCpdId && cpdMap[String(course.linkedCpdId)] && (
                        <span className="inline-flex items-center rounded-full bg-blue-100 dark:bg-blue-900/30 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-400">
                          CPD Linked
                        </span>
                      )}
                      <TaxBadge status={taxStatus} />
                    </div>
                    <div className="flex flex-wrap gap-4 mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {Number(course.registrationFee) > 0 && (
                        <span>
                          Registration: {formatCurrency(course.registrationFee)}
                        </span>
                      )}
                      <span>
                        {yearEntries.length} entr{yearEntries.length !== 1 ? 'ies' : 'y'}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">
                      {formatCurrency(courseTotalCost)}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Total cost</p>
                  </div>

                  {/* Course action buttons */}
                  <div className="flex gap-1 shrink-0 ml-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setCourseEditTarget(course)
                        setCourseModalOpen(true)
                      }}
                      className="rounded-lg p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                      title="Edit course"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                        <path d="m15 5 4 4" />
                      </svg>
                    </button>
                    <button
                      onClick={() => setCourseDeleteTarget(course)}
                      className="rounded-lg p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      title="Delete course"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3 6h18" />
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Expanded entries section */}
                {isExpanded && (
                  <div className="border-t border-gray-100 dark:border-gray-800">
                    {/* Add entry button */}
                    <div className="px-5 py-3 bg-gray-50 dark:bg-gray-800/50 flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                        Travel &amp; Subsistence Entries
                      </span>
                      <button
                        onClick={() => {
                          setEntryActiveCourseId(course.id)
                          setEntryEditTarget(null)
                          setEntryModalOpen(true)
                        }}
                        className="flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                      >
                        <Plus size={13} aria-hidden="true" />
                        Add Entry
                      </button>
                    </div>

                    {yearEntries.length === 0 ? (
                      <div className="flex items-center justify-center py-8 text-gray-400 dark:text-gray-500">
                        <p className="text-sm">No entries yet. Add your first entry above.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead>
                            <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/30">
                              <th className="px-5 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Type
                              </th>
                              <th className="px-3 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Date
                              </th>
                              <th className="px-3 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Description
                              </th>
                              <th className="px-3 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Amount
                              </th>
                              <th className="px-3 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Mode
                              </th>
                              <th className="px-3 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Payment
                              </th>
                              <th className="px-3 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Tax
                              </th>
                              <th className="px-3 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Reimb.
                              </th>
                              <th className="px-3 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                Actions
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {yearEntries.map((entry) => {
                              const entryTax = getEntryTaxStatus(
                                entry,
                                course,
                                entries,
                                cpdEntries
                              )
                              const isPersonal = entry.paymentMethod === 'Personal Account'

                              return (
                                <tr
                                  key={entry.id}
                                  className="border-b border-gray-50 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors"
                                >
                                  <td className="px-5 py-2.5">
                                    <span
                                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                                        entry.type === 'Travel'
                                          ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400'
                                          : 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
                                      }`}
                                    >
                                      {entry.type || 'Travel'}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 text-gray-700 dark:text-gray-300">
                                    {entry.date || '\u2014'}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <span
                                      className="block max-w-[180px] truncate text-gray-700 dark:text-gray-300"
                                      title={entry.description}
                                    >
                                      {entry.description || '\u2014'}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 font-semibold text-gray-900 dark:text-white">
                                    {formatCurrency(entry.amount)}
                                  </td>
                                  <td className="px-3 py-2.5 text-gray-600 dark:text-gray-400">
                                    {entry.travelMode || '\u2014'}
                                  </td>
                                  <td className="px-3 py-2.5 text-gray-600 dark:text-gray-400">
                                    {entry.paymentMethod || '\u2014'}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <TaxBadge status={entryTax} />
                                  </td>
                                  <td className="px-3 py-2.5">
                                    {isPersonal ? (
                                      <span
                                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                                          entry.reimbursementStatus === 'Reimbursed'
                                            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                                            : entry.reimbursementStatus === 'Pending'
                                              ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
                                              : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                                        }`}
                                      >
                                        {entry.reimbursementStatus === 'Reimbursed' && (
                                          <Check
                                            size={11}
                                            className="mr-0.5"
                                            aria-hidden="true"
                                          />
                                        )}
                                        {entry.reimbursementStatus || 'Pending'}
                                      </span>
                                    ) : (
                                      <span className="text-gray-400 dark:text-gray-600 text-xs">
                                        {'\u2014'}
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <div className="flex gap-1">
                                      <button
                                        onClick={() => {
                                          setEntryActiveCourseId(course.id)
                                          setEntryEditTarget(entry)
                                          setEntryModalOpen(true)
                                        }}
                                        className="rounded-lg p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                                        title="Edit entry"
                                      >
                                        <svg
                                          xmlns="http://www.w3.org/2000/svg"
                                          width="13"
                                          height="13"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        >
                                          <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                                          <path d="m15 5 4 4" />
                                        </svg>
                                      </button>
                                      <button
                                        onClick={() => setEntryDeleteTarget(entry)}
                                        className="rounded-lg p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                                        title="Delete entry"
                                      >
                                        <svg
                                          xmlns="http://www.w3.org/2000/svg"
                                          width="13"
                                          height="13"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="2"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        >
                                          <path d="M3 6h18" />
                                          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                                          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                                        </svg>
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                          <tfoot>
                            <tr className="bg-gray-50 dark:bg-gray-800/50">
                              <td
                                colSpan={3}
                                className="px-5 py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 text-right"
                              >
                                Entries subtotal:
                              </td>
                              <td className="px-3 py-2.5 text-sm font-bold text-gray-900 dark:text-white">
                                {formatCurrency(courseTotalEntries)}
                              </td>
                              <td colSpan={5} />
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Modals */}
      <CourseModal
        open={courseModalOpen}
        onClose={() => {
          setCourseModalOpen(false)
          setCourseEditTarget(null)
        }}
        onSave={handleCourseSave}
        initial={courseEditTarget}
        cpdEntries={cpdEntries}
      />

      <EntryModal
        open={entryModalOpen}
        onClose={() => {
          setEntryModalOpen(false)
          setEntryEditTarget(null)
          setEntryActiveCourseId(null)
        }}
        onSave={handleEntrySave}
        initial={entryEditTarget}
        courseId={entryActiveCourseId}
      />

      <DeleteConfirm
        open={courseDeleteTarget != null}
        onClose={() => setCourseDeleteTarget(null)}
        onConfirm={handleCourseDelete}
        label="course"
        name={courseDeleteTarget?.courseName ?? ''}
        amount={null}
      />

      <DeleteConfirm
        open={entryDeleteTarget != null}
        onClose={() => setEntryDeleteTarget(null)}
        onConfirm={handleEntryDelete}
        label="entry"
        name={entryDeleteTarget?.description || entryDeleteTarget?.type || 'Entry'}
        amount={entryDeleteTarget?.amount}
      />
    </div>
  )
}
