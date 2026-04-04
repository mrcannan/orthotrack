import { openDB } from './schema.js';

// ─────────────────────────────────────────────────────────────────────────────
// Generic helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns every record in a store.
 * @param {string} storeName
 * @returns {Promise<Array>}
 */
export async function getAll(storeName) {
  const db = await openDB();
  return db.getAll(storeName);
}

/**
 * Returns a single record by primary key.
 * @param {string} storeName
 * @param {number|string} id
 * @returns {Promise<any>}
 */
export async function getById(storeName, id) {
  const db = await openDB();
  return db.get(storeName, id);
}

/**
 * Adds a new record and returns the generated id.
 * @param {string} storeName
 * @param {Object} record
 * @returns {Promise<number|string>}
 */
export async function add(storeName, record) {
  const db = await openDB();
  return db.add(storeName, record);
}

/**
 * Updates an existing record (record must include its id).
 * @param {string} storeName
 * @param {Object} record
 * @returns {Promise<number|string>}
 */
export async function update(storeName, record) {
  const db = await openDB();
  return db.put(storeName, record);
}

/**
 * Deletes a record by primary key.
 * @param {string} storeName
 * @param {number|string} id
 * @returns {Promise<void>}
 */
export async function remove(storeName, id) {
  const db = await openDB();
  return db.delete(storeName, id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Practices
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns all practice records.
 * @returns {Promise<Array<{id: number, name: string, nhsPct: number, privatePct: number, materialsPct: number, labPct: number}>>}
 */
export async function getPractices() {
  return getAll('practices');
}

/**
 * Adds a new practice.
 * @param {{ name: string, nhsPct: number, privatePct: number, materialsPct: number, labPct: number }} practice
 * @returns {Promise<number>} new id
 */
export async function addPractice(practice) {
  return add('practices', practice);
}

/**
 * Updates an existing practice record.
 * @param {{ id: number, name: string, nhsPct: number, privatePct: number, materialsPct: number, labPct: number }} practice
 * @returns {Promise<number>}
 */
export async function updatePractice(practice) {
  return update('practices', practice);
}

/**
 * Deletes a practice by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deletePractice(id) {
  return remove('practices', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Monthly Totals
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns a single monthly_totals record for a given practice, year and month,
 * or null if none exists.
 * @param {number} practiceId
 * @param {number} year
 * @param {number} month  1-12
 * @returns {Promise<Object|null>}
 */
export async function getMonthlyTotals(practiceId, year, month) {
  const db = await openDB();
  const index = db
    .transaction('monthly_totals', 'readonly')
    .store.index('year+month+practiceId');
  const result = await index.get([year, month, practiceId]);
  return result ?? null;
}

/**
 * Upserts a monthly_totals record identified by practiceId + year + month.
 * If an existing record is found its id is preserved; otherwise a new record
 * is inserted.
 * @param {Object} record  Must include { practiceId, year, month }
 * @returns {Promise<number>} id of the upserted record
 */
export async function saveMonthlyTotals(record) {
  const db = await openDB();
  const tx = db.transaction('monthly_totals', 'readwrite');
  const index = tx.store.index('year+month+practiceId');
  const existing = await index.get([record.year, record.month, record.practiceId]);

  if (existing) {
    const merged = { ...existing, ...record, id: existing.id };
    await tx.store.put(merged);
    await tx.done;
    return existing.id;
  } else {
    const id = await tx.store.add(record);
    await tx.done;
    return id;
  }
}

/**
 * Returns all monthly_totals records for every practice in a given year.
 * @param {number} year
 * @returns {Promise<Array>}
 */
export async function getAllMonthlyTotals(year) {
  const all = await getAll('monthly_totals');
  return all.filter((r) => r.year === year);
}

// ─────────────────────────────────────────────────────────────────────────────
// UOA Rates (v2 — date-based rate history)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns all UOA rate records, sorted by effectiveFrom ascending.
 * @returns {Promise<Array<{id: number, rate: number, effectiveFrom: string}>>}
 */
export async function getUOARates() {
  const all = await getAll('uoa_rates');
  return all.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
}

/**
 * Returns the UOA rate in effect for a given date.
 * Finds the most recent rate where effectiveFrom <= date.
 * @param {string} date  ISO date string (YYYY-MM-DD)
 * @returns {Promise<number>}  The rate, or 0 if no rates configured
 */
export async function getUOARateForDate(date) {
  const rates = await getUOARates();
  let applicableRate = 0;
  for (const entry of rates) {
    if (entry.effectiveFrom <= date) {
      applicableRate = entry.rate;
    } else {
      break;
    }
  }
  return applicableRate;
}

/**
 * Adds a new UOA rate record.
 * @param {{ rate: number, effectiveFrom: string }} rateRecord
 * @returns {Promise<number>}
 */
export async function addUOARate(rateRecord) {
  return add('uoa_rates', rateRecord);
}

/**
 * Updates a UOA rate record.
 * @param {{ id: number, rate: number, effectiveFrom: string }} rateRecord
 * @returns {Promise<number>}
 */
export async function updateUOARate(rateRecord) {
  return update('uoa_rates', rateRecord);
}

/**
 * Deletes a UOA rate record by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteUOARate(id) {
  return remove('uoa_rates', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// NHS Payslips (v2 — credit/debit payslip model)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the NHS payslip for a given practice, year and month, or null.
 * @param {number} practiceId
 * @param {number} year
 * @param {number} month  1-12
 * @returns {Promise<Object|null>}
 */
export async function getNHSPayslip(practiceId, year, month) {
  const db = await openDB();
  const index = db
    .transaction('nhs_payslips', 'readonly')
    .store.index('year+month+practiceId');
  const result = await index.get([year, month, practiceId]);
  return result ?? null;
}

/**
 * Returns all NHS payslips for a given year.
 * @param {number} year
 * @returns {Promise<Array>}
 */
export async function getAllNHSPayslips(year) {
  const all = await getAll('nhs_payslips');
  return all.filter((r) => r.year === year);
}

/**
 * Upserts an NHS payslip identified by practiceId + year + month.
 * Auto-calculates totalPayable from credits and debits.
 * @param {Object} record  Must include { practiceId, year, month, credits, debits }
 * @returns {Promise<number>} id
 */
export async function saveNHSPayslip(record) {
  // Auto-calculate totalPayable
  const credits = record.credits || {};
  const debits = record.debits || {};
  const totalCredits =
    (Number(credits.uoaValue) || 0) +
    (Number(credits.withholdingRepayment) || 0) +
    (Number(credits.otherCredits) || 0);
  const totalDebits =
    (Number(debits.practiceExpenses) || 0) +
    (Number(debits.nhsMaterials) || 0) +
    (Number(debits.nhsLabFees) || 0) +
    (Number(debits.overpaymentOnSchedule) || 0) +
    (Number(debits.superannuation) || 0) +
    (Number(debits.errbo) || 0) +
    (Number(debits.addedBenefits) || 0);

  const enriched = {
    ...record,
    debits: {
      practiceExpensesPct: 55,
      ...debits,
    },
    totalPayable: totalCredits - totalDebits,
  };

  const db = await openDB();
  const tx = db.transaction('nhs_payslips', 'readwrite');
  const index = tx.store.index('year+month+practiceId');
  const existing = await index.get([record.year, record.month, record.practiceId]);

  if (existing) {
    const merged = { ...existing, ...enriched, id: existing.id };
    await tx.store.put(merged);
    await tx.done;
    return existing.id;
  } else {
    const id = await tx.store.add(enriched);
    await tx.done;
    return id;
  }
}

/**
 * Deletes an NHS payslip by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteNHSPayslip(id) {
  return remove('nhs_payslips', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Bracket Fees (v2 — material-based fee schedule)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns all bracket fee records, sorted by effectiveFrom ascending.
 * @returns {Promise<Array>}
 */
export async function getBracketFees() {
  const all = await getAll('bracket_fees');
  return all.sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
}

/**
 * Returns the bracket fee for a given material and date.
 * Finds the most recent fee where effectiveFrom <= date and
 * (effectiveTo is null or effectiveTo >= date).
 * @param {'metal'|'ceramic'} material
 * @param {string} date  ISO date string (YYYY-MM-DD)
 * @returns {Promise<{costPerArch: number}|null>}
 */
export async function getBracketFeeForDate(material, date) {
  const all = await getBracketFees();
  const matching = all.filter(
    (f) =>
      f.material === material &&
      f.effectiveFrom <= date &&
      (f.effectiveTo === null || f.effectiveTo === undefined || f.effectiveTo >= date)
  );
  if (matching.length === 0) return null;
  // Return the most recently effective one
  return matching[matching.length - 1];
}

/**
 * Adds a new bracket fee record.
 * @param {{ material: 'metal'|'ceramic', costPerArch: number, effectiveFrom: string, effectiveTo: string|null }} fee
 * @returns {Promise<number>}
 */
export async function addBracketFee(fee) {
  return add('bracket_fees', fee);
}

/**
 * Updates a bracket fee record.
 * @param {Object} fee
 * @returns {Promise<number>}
 */
export async function updateBracketFee(fee) {
  return update('bracket_fees', fee);
}

/**
 * Deletes a bracket fee record by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteBracketFee(id) {
  return remove('bracket_fees', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// NHS Patients
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns NHS patient records for a given practice, year and month.
 * Records may include structured labFees object (v2).
 * @param {number} practiceId
 * @param {number} year
 * @param {number} month  1-12
 * @returns {Promise<Array>}
 */
export async function getNHSPatients(practiceId, year, month) {
  const db = await openDB();
  const all = await db.getAllFromIndex('patients_nhs', 'practiceId', practiceId);
  return all.filter((r) => r.year === year && r.month === month);
}

/**
 * Adds a new NHS patient record.
 * @param {Object} patient
 * @returns {Promise<number>}
 */
export async function addNHSPatient(patient) {
  return add('patients_nhs', patient);
}

/**
 * Updates an NHS patient record.
 * @param {Object} patient
 * @returns {Promise<number>}
 */
export async function updateNHSPatient(patient) {
  return update('patients_nhs', patient);
}

/**
 * Deletes an NHS patient record by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteNHSPatient(id) {
  return remove('patients_nhs', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Private Patients
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns private patient records for a given practice, year and month.
 * v2: records may include paymentType, instalment fields, writeOff, etc.
 * @param {number} practiceId
 * @param {number} year
 * @param {number} month  1-12
 * @returns {Promise<Array>}
 */
export async function getPrivatePatients(practiceId, year, month) {
  const db = await openDB();
  const all = await db.getAllFromIndex('patients_private', 'practiceId', practiceId);
  return all.filter((r) => r.year === year && r.month === month);
}

/**
 * Returns all private patients for a given practice and year (all months).
 * @param {number} practiceId
 * @param {number} year
 * @returns {Promise<Array>}
 */
export async function getAllPrivatePatients(practiceId, year) {
  const db = await openDB();
  const all = await db.getAllFromIndex('patients_private', 'practiceId', practiceId);
  return all.filter((r) => r.year === year);
}

/**
 * Returns all private patients across all practices for a given year.
 * @param {number} year
 * @returns {Promise<Array>}
 */
export async function getAllPrivatePatientsForYear(year) {
  const all = await getAll('patients_private');
  return all.filter((r) => r.year === year);
}

/**
 * Adds a new private patient record.
 * @param {Object} patient
 * @returns {Promise<number>}
 */
export async function addPrivatePatient(patient) {
  return add('patients_private', patient);
}

/**
 * Updates a private patient record.
 * @param {Object} patient
 * @returns {Promise<number>}
 */
export async function updatePrivatePatient(patient) {
  return update('patients_private', patient);
}

/**
 * Deletes a private patient record by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deletePrivatePatient(id) {
  return remove('patients_private', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Private Payments (v2 — instalment payment tracking)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns all private payment records for a given patient.
 * @param {number} patientId
 * @returns {Promise<Array>}
 */
export async function getPrivatePaymentsByPatient(patientId) {
  const db = await openDB();
  return db.getAllFromIndex('private_payments', 'patientId', patientId);
}

/**
 * Returns all private payment records for a given year and month.
 * @param {number} year
 * @param {number} month  1-12
 * @returns {Promise<Array>}
 */
export async function getPrivatePayments(year, month) {
  const db = await openDB();
  const all = await db.getAllFromIndex('private_payments', 'year+month', [year, month]);
  return all;
}

/**
 * Returns all private payment records for a given year.
 * @param {number} year
 * @returns {Promise<Array>}
 */
export async function getAllPrivatePayments(year) {
  const all = await getAll('private_payments');
  return all.filter((r) => r.year === year);
}

/**
 * Adds a new private payment record.
 * @param {{ patientId: number, month: number, year: number, expected: number, received: number, date: string, method: string, status: 'paid'|'partial'|'missed'|'late' }} payment
 * @returns {Promise<number>}
 */
export async function addPrivatePayment(payment) {
  return add('private_payments', payment);
}

/**
 * Updates a private payment record.
 * @param {Object} payment
 * @returns {Promise<number>}
 */
export async function updatePrivatePayment(payment) {
  return update('private_payments', payment);
}

/**
 * Deletes a private payment record by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deletePrivatePayment(id) {
  return remove('private_payments', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Expenses (v2 — global, no practiceId filter)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns all expense records (global — no practice filter).
 * @returns {Promise<Array>}
 */
export async function getExpenses() {
  return getAll('expenses');
}

/**
 * Adds a new expense record.
 * @param {Object} expense
 * @returns {Promise<number>}
 */
export async function addExpense(expense) {
  return add('expenses', expense);
}

/**
 * Updates an expense record.
 * @param {Object} expense
 * @returns {Promise<number>}
 */
export async function updateExpense(expense) {
  return update('expenses', expense);
}

/**
 * Deletes an expense record by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteExpense(id) {
  return remove('expenses', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Travel Courses (v2 — grouped travel per course)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns all travel course records.
 * @returns {Promise<Array>}
 */
export async function getTravelCourses() {
  return getAll('travel_courses');
}

/**
 * Adds a new travel course.
 * @param {{ courseName: string, registrationFee: number, location: string, linkedCpdId: number|null }} course
 * @returns {Promise<number>}
 */
export async function addTravelCourse(course) {
  return add('travel_courses', course);
}

/**
 * Updates a travel course.
 * @param {Object} course
 * @returns {Promise<number>}
 */
export async function updateTravelCourse(course) {
  return update('travel_courses', course);
}

/**
 * Deletes a travel course by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteTravelCourse(id) {
  return remove('travel_courses', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Travel (v2 — references courseId, typed entries)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns all travel entries.
 * @returns {Promise<Array>}
 */
export async function getTravel() {
  return getAll('travel');
}

/**
 * Returns all travel entries for a given course.
 * @param {number} courseId
 * @returns {Promise<Array>}
 */
export async function getTravelByCourse(courseId) {
  const db = await openDB();
  return db.getAllFromIndex('travel', 'courseId', courseId);
}

/**
 * Adds a new travel entry.
 * @param {{ courseId: number, type: 'travel'|'subsistence', date: string, description: string, amount: number, travelType: string|null, paymentMethod: string, isPersonal: boolean, reimbursementStatus: 'not_required'|'pending'|'reimbursed' }} entry
 * @returns {Promise<number>}
 */
export async function addTravel(entry) {
  return add('travel', entry);
}

/**
 * Updates a travel entry.
 * @param {Object} entry
 * @returns {Promise<number>}
 */
export async function updateTravel(entry) {
  return update('travel', entry);
}

/**
 * Deletes a travel entry by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteTravel(id) {
  return remove('travel', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Subscriptions (v2 — structured subscription tracking)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns all subscription records for a given year.
 * @param {number} year
 * @returns {Promise<Array>}
 */
export async function getSubscriptions(year) {
  const all = await getAll('subscriptions');
  return all.filter((r) => r.year === year);
}

/**
 * Returns the total of all subscriptions for a year, divided by 12 for monthly.
 * @param {number} year
 * @returns {Promise<number>}
 */
export async function getMonthlySubscriptionTotal(year) {
  const subs = await getSubscriptions(year);
  const total = subs.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  return total / 12;
}

/**
 * Adds a new subscription record.
 * @param {{ name: string, category: 'GDC'|'RCS'|'BOS'|'ICO'|'DBS'|'Other', amount: number, dueDate: string, paidDate: string|null, year: number }} sub
 * @returns {Promise<number>}
 */
export async function addSubscription(sub) {
  return add('subscriptions', sub);
}

/**
 * Updates a subscription record.
 * @param {Object} sub
 * @returns {Promise<number>}
 */
export async function updateSubscription(sub) {
  return update('subscriptions', sub);
}

/**
 * Deletes a subscription record by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteSubscription(id) {
  return remove('subscriptions', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// CPD
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns all CPD entries.
 * @returns {Promise<Array>}
 */
export async function getCPD() {
  return getAll('cpd');
}

/**
 * Adds a new CPD entry.
 * @param {Object} entry
 * @returns {Promise<number>}
 */
export async function addCPD(entry) {
  return add('cpd', entry);
}

/**
 * Updates a CPD entry.
 * @param {Object} entry
 * @returns {Promise<number>}
 */
export async function updateCPD(entry) {
  return update('cpd', entry);
}

/**
 * Deletes a CPD entry by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deleteCPD(id) {
  return remove('cpd', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// PDP
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns all PDP entries.
 * @returns {Promise<Array>}
 */
export async function getPDP() {
  return getAll('pdp');
}

/**
 * Adds a new PDP entry.
 * @param {Object} entry
 * @returns {Promise<number>}
 */
export async function addPDP(entry) {
  return add('pdp', entry);
}

/**
 * Updates a PDP entry.
 * @param {Object} entry
 * @returns {Promise<number>}
 */
export async function updatePDP(entry) {
  return update('pdp', entry);
}

/**
 * Deletes a PDP entry by id.
 * @param {number} id
 * @returns {Promise<void>}
 */
export async function deletePDP(id) {
  return remove('pdp', id);
}

// ─────────────────────────────────────────────────────────────────────────────
// Pension
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the pension record for a given year and month, or null.
 * @param {number} year
 * @param {number} month  1-12
 * @returns {Promise<Object|null>}
 */
export async function getPension(year, month) {
  const db = await openDB();
  const index = db.transaction('pension', 'readonly').store.index('year+month');
  const result = await index.get([year, month]);
  return result ?? null;
}

/**
 * Upserts a pension record identified by year + month.
 * @param {Object} record  Must include { year, month }
 * @returns {Promise<number>} id
 */
export async function savePension(record) {
  const db = await openDB();
  const tx = db.transaction('pension', 'readwrite');
  const index = tx.store.index('year+month');
  const existing = await index.get([record.year, record.month]);

  if (existing) {
    const merged = { ...existing, ...record, id: existing.id };
    await tx.store.put(merged);
    await tx.done;
    return existing.id;
  } else {
    const id = await tx.store.add(record);
    await tx.done;
    return id;
  }
}

/**
 * Returns all pension records for a given year.
 * @param {number} year
 * @returns {Promise<Array>}
 */
export async function getAllPension(year) {
  const all = await getAll('pension');
  return all.filter((r) => r.year === year);
}

// ─────────────────────────────────────────────────────────────────────────────
// Settings
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the value for a settings key, or null if not set.
 * @param {string} key
 * @returns {Promise<any|null>}
 */
export async function getSetting(key) {
  const db = await openDB();
  const record = await db.get('settings', key);
  return record ? record.value : null;
}

/**
 * Upserts a settings key-value pair.
 * v2 settings keys include: privateIncomeGoal (annual target)
 * @param {string} key
 * @param {any} value
 * @returns {Promise<string>} the key
 */
export async function setSetting(key, value) {
  const db = await openDB();
  return db.put('settings', { key, value });
}

/**
 * Returns all settings as a plain { key: value } object.
 * @returns {Promise<Object>}
 */
export async function getAllSettings() {
  const db = await openDB();
  const records = await db.getAll('settings');
  return records.reduce((acc, { key, value }) => {
    acc[key] = value;
    return acc;
  }, {});
}
