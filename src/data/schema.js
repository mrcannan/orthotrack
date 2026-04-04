import { openDB as idbOpenDB } from 'idb';

export const DB_NAME = 'dentist-dashboard';
export const DB_VERSION = 2;

/**
 * Opens (and if needed, creates/upgrades) the IndexedDB database.
 * All object stores and indexes are created in the upgrade callback.
 * Handles v1 → v2 migration gracefully using objectStoreNames.contains().
 * @returns {Promise<IDBPDatabase>}
 */
export async function openDB() {
  return idbOpenDB(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion, newVersion, transaction) {
      // ── practices ─────────────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('practices')) {
        const practices = db.createObjectStore('practices', {
          keyPath: 'id',
          autoIncrement: true,
        });
        practices.createIndex('name', 'name', { unique: false });
      }

      // ── monthly_totals ─────────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('monthly_totals')) {
        const monthlyTotals = db.createObjectStore('monthly_totals', {
          keyPath: 'id',
          autoIncrement: true,
        });
        monthlyTotals.createIndex('practiceId', 'practiceId', { unique: false });
        monthlyTotals.createIndex('year+month+practiceId', ['year', 'month', 'practiceId'], {
          unique: true,
        });
      }

      // ── patients_nhs ───────────────────────────────────────────────────────
      // Now includes structured labFees object per record
      if (!db.objectStoreNames.contains('patients_nhs')) {
        const patientsNhs = db.createObjectStore('patients_nhs', {
          keyPath: 'id',
          autoIncrement: true,
        });
        patientsNhs.createIndex('practiceId', 'practiceId', { unique: false });
        patientsNhs.createIndex('year', 'year', { unique: false });
        patientsNhs.createIndex('month', 'month', { unique: false });
      }

      // ── patients_private ───────────────────────────────────────────────────
      // Restructured: paymentType full|instalments, instalment tracking,
      // practicePaymentType, writeOff fields
      if (!db.objectStoreNames.contains('patients_private')) {
        const patientsPrivate = db.createObjectStore('patients_private', {
          keyPath: 'id',
          autoIncrement: true,
        });
        patientsPrivate.createIndex('practiceId', 'practiceId', { unique: false });
        patientsPrivate.createIndex('year', 'year', { unique: false });
        patientsPrivate.createIndex('month', 'month', { unique: false });
      }

      // ── private_payments ───────────────────────────────────────────────────
      // v2: per-month instalment payment tracking
      if (!db.objectStoreNames.contains('private_payments')) {
        const privatePayments = db.createObjectStore('private_payments', {
          keyPath: 'id',
          autoIncrement: true,
        });
        privatePayments.createIndex('patientId', 'patientId', { unique: false });
        privatePayments.createIndex('year', 'year', { unique: false });
        privatePayments.createIndex('month', 'month', { unique: false });
        privatePayments.createIndex('status', 'status', { unique: false });
        privatePayments.createIndex('year+month', ['year', 'month'], { unique: false });
      }

      // ── nhs_payslips ───────────────────────────────────────────────────────
      // v2: credit/debit payslip model for monthly NHS income summaries
      if (!db.objectStoreNames.contains('nhs_payslips')) {
        const nhsPayslips = db.createObjectStore('nhs_payslips', {
          keyPath: 'id',
          autoIncrement: true,
        });
        nhsPayslips.createIndex('practiceId', 'practiceId', { unique: false });
        nhsPayslips.createIndex('year+month+practiceId', ['year', 'month', 'practiceId'], {
          unique: true,
        });
        nhsPayslips.createIndex('year', 'year', { unique: false });
      }

      // ── uoa_rates ──────────────────────────────────────────────────────────
      // v2: date-based UOA rate history
      if (!db.objectStoreNames.contains('uoa_rates')) {
        const uoaRates = db.createObjectStore('uoa_rates', {
          keyPath: 'id',
          autoIncrement: true,
        });
        uoaRates.createIndex('effectiveFrom', 'effectiveFrom', { unique: false });
      }

      // ── bracket_fees ───────────────────────────────────────────────────────
      // v2: material-based bracket fee schedule
      if (!db.objectStoreNames.contains('bracket_fees')) {
        const bracketFees = db.createObjectStore('bracket_fees', {
          keyPath: 'id',
          autoIncrement: true,
        });
        bracketFees.createIndex('material', 'material', { unique: false });
        bracketFees.createIndex('effectiveFrom', 'effectiveFrom', { unique: false });
      }

      // ── expenses ───────────────────────────────────────────────────────────
      // v2: practiceId removed — all expenses are global.
      // If upgrading from v1, the old practiceId index is left in place (harmless).
      if (!db.objectStoreNames.contains('expenses')) {
        const expenses = db.createObjectStore('expenses', {
          keyPath: 'id',
          autoIncrement: true,
        });
        expenses.createIndex('date', 'date', { unique: false });
        expenses.createIndex('isCpd', 'isCpd', { unique: false });
        expenses.createIndex('isTravel', 'isTravel', { unique: false });
      }

      // ── travel_courses ─────────────────────────────────────────────────────
      // v2: grouped travel per course
      if (!db.objectStoreNames.contains('travel_courses')) {
        const travelCourses = db.createObjectStore('travel_courses', {
          keyPath: 'id',
          autoIncrement: true,
        });
        travelCourses.createIndex('courseName', 'courseName', { unique: false });
        travelCourses.createIndex('linkedCpdId', 'linkedCpdId', { unique: false });
      }

      // ── travel ─────────────────────────────────────────────────────────────
      // v2: restructured to reference courseId, typed travel entries
      if (!db.objectStoreNames.contains('travel')) {
        const travel = db.createObjectStore('travel', {
          keyPath: 'id',
          autoIncrement: true,
        });
        travel.createIndex('date', 'date', { unique: false });
        travel.createIndex('courseId', 'courseId', { unique: false });
      } else if (oldVersion < 2) {
        // Existing travel store — add courseId index if missing
        const travelStore = transaction.objectStore('travel');
        if (!travelStore.indexNames.contains('courseId')) {
          travelStore.createIndex('courseId', 'courseId', { unique: false });
        }
      }

      // ── subscriptions ──────────────────────────────────────────────────────
      // v2: structured subscription tracking (GDC, RCS, BOS, ICO, DBS, etc.)
      if (!db.objectStoreNames.contains('subscriptions')) {
        const subscriptions = db.createObjectStore('subscriptions', {
          keyPath: 'id',
          autoIncrement: true,
        });
        subscriptions.createIndex('year', 'year', { unique: false });
        subscriptions.createIndex('category', 'category', { unique: false });
      }

      // ── cpd ────────────────────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('cpd')) {
        const cpd = db.createObjectStore('cpd', {
          keyPath: 'id',
          autoIncrement: true,
        });
        cpd.createIndex('date', 'date', { unique: false });
        cpd.createIndex('gdcOutcome', 'gdcOutcome', { unique: false });
      }

      // ── pdp ────────────────────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('pdp')) {
        db.createObjectStore('pdp', {
          keyPath: 'id',
          autoIncrement: true,
        });
      }

      // ── pension ────────────────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('pension')) {
        const pension = db.createObjectStore('pension', {
          keyPath: 'id',
          autoIncrement: true,
        });
        pension.createIndex('year+month', ['year', 'month'], { unique: true });
      }

      // ── settings ───────────────────────────────────────────────────────────
      // Key-value store: keyPath is the string key itself (no autoIncrement)
      // v2 adds: privateIncomeGoal (annual target)
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    },
  });
}
