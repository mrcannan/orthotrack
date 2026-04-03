import { openDB as idbOpenDB } from 'idb';

export const DB_NAME = 'dentist-dashboard';
export const DB_VERSION = 1;

/**
 * Opens (and if needed, creates) the IndexedDB database.
 * All object stores and indexes are created in the upgrade callback.
 * @returns {Promise<IDBPDatabase>}
 */
export async function openDB() {
  return idbOpenDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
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
        // Compound unique index: one record per practice per calendar month
        monthlyTotals.createIndex('year+month+practiceId', ['year', 'month', 'practiceId'], {
          unique: true,
        });
      }

      // ── patients_nhs ───────────────────────────────────────────────────────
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
      if (!db.objectStoreNames.contains('patients_private')) {
        const patientsPrivate = db.createObjectStore('patients_private', {
          keyPath: 'id',
          autoIncrement: true,
        });
        patientsPrivate.createIndex('practiceId', 'practiceId', { unique: false });
        patientsPrivate.createIndex('year', 'year', { unique: false });
        patientsPrivate.createIndex('month', 'month', { unique: false });
      }

      // ── expenses ───────────────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('expenses')) {
        const expenses = db.createObjectStore('expenses', {
          keyPath: 'id',
          autoIncrement: true,
        });
        expenses.createIndex('practiceId', 'practiceId', { unique: false });
        expenses.createIndex('date', 'date', { unique: false });
        expenses.createIndex('isCpd', 'isCpd', { unique: false });
        expenses.createIndex('isTravel', 'isTravel', { unique: false });
      }

      // ── travel ─────────────────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('travel')) {
        const travel = db.createObjectStore('travel', {
          keyPath: 'id',
          autoIncrement: true,
        });
        travel.createIndex('date', 'date', { unique: false });
        travel.createIndex('linkedCpdId', 'linkedCpdId', { unique: false });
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
        // Compound unique index: one pension record per calendar month
        pension.createIndex('year+month', ['year', 'month'], { unique: true });
      }

      // ── settings ───────────────────────────────────────────────────────────
      // Key-value store: keyPath is the string key itself (no autoIncrement)
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    },
  });
}
