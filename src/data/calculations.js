// ─────────────────────────────────────────────────────────────────────────────
// calculations.js — Pure calculation functions. No side effects. No DB calls.
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// Utility helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Formats a numeric amount as a GBP currency string.
 * @param {number} amount
 * @returns {string}  e.g. '£1,234.56'
 */
export function formatCurrency(amount) {
  const n = Number(amount) || 0;
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

/**
 * Formats a decimal as a percentage string with one decimal place.
 * @param {number} value  e.g. 0.125 or 12.5 (treated as already a percentage)
 * @returns {string}  e.g. '12.5%'
 */
export function formatPct(value) {
  const n = Number(value) || 0;
  return `${n.toFixed(1)}%`;
}

/**
 * Returns the full month name for a 1-based month number.
 * @param {number} month  1–12
 * @returns {string}  e.g. 'January'
 */
export function monthName(month) {
  const date = new Date(2000, month - 1, 1);
  return date.toLocaleString('en-GB', { month: 'long' });
}

/**
 * Returns the current UK tax year as a string (e.g. '2024/25').
 * The UK tax year runs from 6 April to 5 April the following year.
 * @returns {string}
 */
export function currentTaxYear() {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth() + 1; // 1-based
  const day = today.getDate();

  // On or after 6 April → current tax year starts this calendar year
  const taxStartYear = month > 4 || (month === 4 && day >= 6) ? year : year - 1;
  return `${taxStartYear}/${String(taxStartYear + 1).slice(-2)}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// NHS Lab Fee — Structured (v2)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates total lab fee from structured lab fee components.
 * @param {Object} labFees  Structured lab fee object from patients_nhs record
 * @returns {number}  Total lab fee
 */
export function calcStructuredLabFee(labFees) {
  if (!labFees) return 0;

  const studyModelStartFee = Number(labFees.studyModelStartFee) || 0;
  const studyModelEndFee = Number(labFees.studyModelEndFee) || 0;
  const applianceFee = Number(labFees.applianceFee?.cost) || 0;
  const retainerFee = Number(labFees.retainerFee?.cost) || 0;

  // Bracket fee: costPerArch * arches (Materials (Bracket Fee))
  const bracketCostPerArch = Number(labFees.bracketFee?.costPerArch) || 0;
  const bracketArches = Number(labFees.bracketFee?.arches) || 0;
  const bracketFee = bracketCostPerArch * bracketArches;

  return studyModelStartFee + studyModelEndFee + applianceFee + retainerFee + bracketFee;
}

// ─────────────────────────────────────────────────────────────────────────────
// NHS Patient
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates net NHS pay for a single patient treatment course.
 * Updated to handle structured labFees (v2). Falls back to flat labCost.
 *
 * @param {{
 *   arches: number,
 *   costPerArch: number,
 *   uoas: number,
 *   uoaRate: number,
 *   materialsCost: number,
 *   labCost: number,
 *   labFees: Object,
 *   practicePct: number,
 *   materialsPct: number,
 *   labPct: number,
 *   superannuation: number,
 *   overpayment: number,
 *   scheduleDeduction: number
 * }} patient
 * @returns {{
 *   grossUoaValue: number,
 *   practiceDeduction: number,
 *   materialsDeduction: number,
 *   labDeduction: number,
 *   structuredLabFee: number,
 *   netNhsPay: number
 * }}
 */
export function calcNHSPatient(patient) {
  const {
    arches = 0,
    costPerArch = 0,
    uoas = 0,
    uoaRate = 0,
    materialsCost = 0,
    labCost = 0,
    labFees = null,
    practicePct = 0,
    materialsPct = 0,
    labPct = 0,
    superannuation = 0,
    overpayment = 0,
    scheduleDeduction = 0,
  } = patient;

  // Gross value of UOAs delivered
  const grossUoaValue = uoas * uoaRate;

  // Deductions expressed as percentage of gross
  const practiceDeduction = grossUoaValue * (practicePct / 100);
  // Materials (Bracket Fee) deduction — percentage-based portion
  const materialsDeduction = grossUoaValue * (materialsPct / 100);
  const labDeduction = grossUoaValue * (labPct / 100);

  // Structured lab fees (v2) — use if present, otherwise fall back to flat labCost
  const structuredLabFee = labFees ? calcStructuredLabFee(labFees) : (Number(labCost) || 0);

  const netNhsPay =
    grossUoaValue -
    practiceDeduction -
    materialsDeduction -
    labDeduction -
    structuredLabFee -
    superannuation -
    overpayment -
    scheduleDeduction;

  return {
    grossUoaValue,
    practiceDeduction,
    materialsDeduction,
    labDeduction,
    structuredLabFee,
    netNhsPay,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Private Patient
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates the total fee for a private patient based on paymentType.
 * For 'full' payment: returns fullFee.
 * For 'instalments': returns deposit + (instalmentAmount * instalmentDuration).
 * Falls back to v1 (oneOffFee + instalments) if paymentType not set.
 * @param {Object} patient
 * @returns {number}
 */
function resolvePrivateGross(patient) {
  const {
    paymentType,
    fullFee = 0,
    deposit = 0,
    instalmentAmount = 0,
    instalmentDuration = 0,
    // v1 fallback fields
    oneOffFee = 0,
    instalments = 0,
  } = patient;

  if (paymentType === 'full') {
    return Number(fullFee) || 0;
  }
  if (paymentType === 'instalments') {
    return (Number(deposit) || 0) + (Number(instalmentAmount) || 0) * (Number(instalmentDuration) || 0);
  }
  // v1 fallback
  return (Number(oneOffFee) || 0) + (Number(instalments) || 0);
}

/**
 * Calculates net payable for a single private patient treatment.
 * Updated for v2 instalment model. Backwards-compatible with v1 records.
 *
 * @param {Object} patient
 * @returns {{
 *   grossPrivateIncome: number,
 *   labDeduction: number,
 *   materialsDeduction: number,
 *   practiceDeduction: number,
 *   netPayable: number
 * }}
 */
export function calcPrivatePatient(patient) {
  const {
    licenceFee = 0,
    labFee = 0,
    materialsCost = 0,
    practicePct = 0,
    materialsPct = 0,
    labPct = 0,
    alignerLabFee = 0,
    badDebt = 0,
    writeOff = 0,
  } = patient;

  const totalFee = resolvePrivateGross(patient);

  // Gross income after licence fee deduction
  const grossPrivateIncome = totalFee - (Number(licenceFee) || 0);

  // Deductions
  const labDeduction = grossPrivateIncome * ((Number(labPct) || 0) / 100) + (Number(labFee) || 0) + (Number(alignerLabFee) || 0);
  // Materials (Bracket Fee) deduction
  const materialsDeduction = grossPrivateIncome * ((Number(materialsPct) || 0) / 100) + (Number(materialsCost) || 0);
  const practiceDeduction = grossPrivateIncome * ((Number(practicePct) || 0) / 100);

  const netPayable =
    grossPrivateIncome -
    labDeduction -
    materialsDeduction -
    practiceDeduction -
    (Number(badDebt) || 0) -
    (Number(writeOff) || 0);

  return {
    grossPrivateIncome,
    labDeduction,
    materialsDeduction,
    practiceDeduction,
    netPayable,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// NHS Payslip — Credit/Debit Model (v2)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates the total payable from an NHS payslip record.
 * @param {Object} payslip  { credits: { uoaValue, withholdingRepayment, otherCredits }, debits: { practiceExpenses, practiceExpensesPct, nhsMaterials, nhsLabFees, overpaymentOnSchedule, superannuation, errbo, addedBenefits } }
 * @returns {{ totalCredits: number, totalDebits: number, totalPayable: number }}
 */
export function calcNHSPayslip(payslip) {
  const credits = payslip.credits || {};
  const debits = payslip.debits || {};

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

  return {
    totalCredits,
    totalDebits,
    totalPayable: totalCredits - totalDebits,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Profit & Loss
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds a full P&L statement for a single period.
 *
 * v2 changes:
 *  - Optional `basis` parameter: 'cash' (default) or 'accrual'
 *  - Travel records use `amount` field (v2 structure) with fallback to
 *    travelCost + accommodationCost + subsistenceCost (v1)
 *
 * @param {{
 *   monthlyTotals: Object,
 *   expenses: Array,
 *   travel: Array,
 *   basis: 'cash'|'accrual'
 * }} params
 * @returns {{
 *   turnover: { nhs: number, private: number, locum: number, total: number },
 *   costOfSales: {
 *     nhsLabFees: number,
 *     privateLabFees: number,
 *     therapistFees: number,
 *     nhsClawback: number,
 *     superannuation: number,
 *     total: number
 *   },
 *   grossProfit: number,
 *   overheads: {
 *     subscriptions: number,
 *     training: number,
 *     computer: number,
 *     indemnity: number,
 *     travel: number,
 *     clothing: number,
 *     accountancy: number,
 *     homeOffice: number,
 *     laundry: number,
 *     telephone: number,
 *     printing: number,
 *     donations: number,
 *     depreciation: number,
 *     total: number
 *   },
 *   netProfit: number,
 *   basis: 'cash'|'accrual'
 * }}
 */
export function calcPandL({ monthlyTotals = {}, expenses = [], travel = [], basis = 'cash' }) {
  // ── Turnover ────────────────────────────────────────────────────────────
  const nhsTurnover = Number(monthlyTotals.nhsIncome) || 0;
  const privateTurnover = Number(monthlyTotals.privateIncome) || 0;
  const locumTurnover = Number(monthlyTotals.locumIncome) || 0;
  const totalTurnover = nhsTurnover + privateTurnover + locumTurnover;

  // ── Cost of Sales ────────────────────────────────────────────────────────
  const nhsLabFees = Number(monthlyTotals.nhsLabFees) || 0;
  const privateLabFees = Number(monthlyTotals.privateLabFees) || 0;
  const therapistFees = Number(monthlyTotals.therapistFees) || 0;
  const nhsClawback = Number(monthlyTotals.nhsClawback) || 0;
  const superannuation = Number(monthlyTotals.superannuation) || 0;

  const totalCoS = nhsLabFees + privateLabFees + therapistFees + nhsClawback + superannuation;
  const grossProfit = totalTurnover - totalCoS;

  // ── Overhead buckets ─────────────────────────────────────────────────────
  const overheads = {
    subscriptions: 0,
    training: 0,
    computer: 0,
    indemnity: 0,
    travel: 0,
    clothing: 0,
    accountancy: 0,
    homeOffice: 0,
    laundry: 0,
    telephone: 0,
    printing: 0,
    donations: 0,
    depreciation: 0,
  };

  // Recognised category names from expense records (case-insensitive match)
  const categoryMap = {
    subscriptions: 'subscriptions',
    subscription: 'subscriptions',
    computer: 'computer',
    indemnity: 'indemnity',
    clothing: 'clothing',
    accountancy: 'accountancy',
    homeoffice: 'homeOffice',
    'home office': 'homeOffice',
    laundry: 'laundry',
    telephone: 'telephone',
    phone: 'telephone',
    printing: 'printing',
    print: 'printing',
    donations: 'donations',
    donation: 'donations',
    depreciation: 'depreciation',
    training: 'training',
    cpd: 'training',
    travel: 'travel',
  };

  // Route each expense record
  for (const expense of expenses) {
    const amount = Number(expense.amount) || 0;

    // isTravel takes precedence over isCpd
    if (expense.isTravel) {
      overheads.travel += amount;
      continue;
    }

    if (expense.isCpd) {
      overheads.training += amount;
      continue;
    }

    // Category-based routing
    const cat = String(expense.category || '').toLowerCase().trim();
    const mapped = categoryMap[cat];
    if (mapped && mapped in overheads) {
      overheads[mapped] += amount;
    }
  }

  // Travel records from the dedicated travel store
  for (const entry of travel) {
    // v2: single amount field. v1 fallback: travelCost + accommodationCost + subsistenceCost
    if (entry.amount !== undefined && entry.amount !== null) {
      overheads.travel += Number(entry.amount) || 0;
    } else {
      const travelCost = Number(entry.travelCost) || 0;
      const accommodationCost = Number(entry.accommodationCost) || 0;
      const subsistenceCost = Number(entry.subsistenceCost) || 0;
      overheads.travel += travelCost + accommodationCost + subsistenceCost;
    }
  }

  const totalOverheads = Object.values(overheads).reduce((sum, v) => sum + v, 0);
  const netProfit = grossProfit - totalOverheads;

  return {
    turnover: {
      nhs: nhsTurnover,
      private: privateTurnover,
      locum: locumTurnover,
      total: totalTurnover,
    },
    costOfSales: {
      nhsLabFees,
      privateLabFees,
      therapistFees,
      nhsClawback,
      superannuation,
      total: totalCoS,
    },
    grossProfit,
    overheads: {
      ...overheads,
      total: totalOverheads,
    },
    netProfit,
    basis,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// NHS Pension
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the NHS pension contribution rate (%) for a given annual pensionable pay.
 * Based on 2023/24 NHS Pension tiered contribution table.
 *
 * @param {number} annualPay
 * @returns {number}  Contribution rate as a percentage (e.g. 9.8)
 */
export function getPensionTier(annualPay) {
  const pay = Number(annualPay) || 0;

  if (pay < 13246) return 5.1;
  if (pay <= 16831) return 5.7;
  if (pay <= 22878) return 6.1;
  if (pay <= 23948) return 6.8;
  if (pay <= 28223) return 7.7;
  if (pay <= 29179) return 8.8;
  if (pay <= 43805) return 9.8;
  if (pay <= 49245) return 10.0;
  if (pay <= 56163) return 11.6;
  if (pay <= 72030) return 12.5;
  return 13.5;
}

/**
 * Validates an NHS pension deduction against the expected contribution.
 *
 * @param {{
 *   nhsPensionablePay: number,
 *   contributionRate: number,
 *   actualDeduction: number,
 *   errbo: number
 * }} params
 * @returns {{
 *   expectedSuperannuation: number,
 *   netPensionableEarnings: number,
 *   expectedDeduction: number,
 *   difference: number,
 *   status: 'green' | 'amber' | 'red'
 * }}
 */
export function calcPension({ nhsPensionablePay, contributionRate, actualDeduction, errbo }) {
  const monthlyPay = Number(nhsPensionablePay) || 0;
  const annualPay = monthlyPay * 12;

  // Derive rate from tier table if not supplied
  const rate = Number(contributionRate) > 0
    ? Number(contributionRate)
    : getPensionTier(annualPay);

  const expectedSuperannuation = monthlyPay * (rate / 100);
  const errboCost = Number(errbo) || 0;
  const expectedDeduction = expectedSuperannuation + errboCost;
  const netPensionableEarnings = monthlyPay - expectedDeduction;
  const actual = Number(actualDeduction) || 0;
  const difference = actual - expectedDeduction;

  // Traffic-light status: within ±£5 is green, within ±£50 is amber, else red
  let status;
  const absDiff = Math.abs(difference);
  if (absDiff <= 5) {
    status = 'green';
  } else if (absDiff <= 50) {
    status = 'amber';
  } else {
    status = 'red';
  }

  return {
    expectedSuperannuation,
    netPensionableEarnings,
    expectedDeduction,
    difference,
    status,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// UOA Tracker (v2 — date-based rates, no weekly target)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Tracks UOA progress against an annual target.
 * v2: uses date-based uoaRate (pass the resolved rate for the period).
 * Removed weekly target — only annual target tracking.
 *
 * @param {{
 *   annualTarget: number,
 *   monthlyUoas: number[],
 *   currentMonth: number,
 *   withholding: number,
 *   uoaRate: number
 * }} params
 *   - monthlyUoas: array of UOA counts, index 0 = January (length 1–12)
 *   - currentMonth: 1-12, the month we're currently in
 *   - withholding: % of UOA value withheld by the practice (e.g. 20)
 *   - uoaRate: £ value per UOA (resolved via getUOARateForDate)
 * @returns {{
 *   totalCompleted: number,
 *   remaining: number,
 *   forecastEOY: number,
 *   percentComplete: number,
 *   underOver: number,
 *   estimatedValue: number
 * }}
 */
export function calcUOA({ annualTarget, monthlyUoas = [], currentMonth, withholding, uoaRate }) {
  const target = Number(annualTarget) || 0;
  const month = Math.min(Math.max(Number(currentMonth) || 1, 1), 12);
  const rate = Number(uoaRate) || 0;
  const withholdingPct = Number(withholding) || 0;

  // Sum only completed months (indices 0 to month-1 inclusive)
  const totalCompleted = monthlyUoas
    .slice(0, month)
    .reduce((sum, v) => sum + (Number(v) || 0), 0);

  const remaining = Math.max(target - totalCompleted, 0);

  // Monthly run-rate based on months elapsed so far
  const monthsElapsed = month;
  const monthlyRate = monthsElapsed > 0 ? totalCompleted / monthsElapsed : 0;
  const forecastEOY = Math.round(monthlyRate * 12);

  const percentComplete = target > 0 ? (totalCompleted / target) * 100 : 0;

  // Pace-adjusted expected completions at this point in the year
  const expectedToDate = Math.round(target * (month / 12));
  const underOver = totalCompleted - expectedToDate;

  // Net value after practice withholding
  const estimatedValue = totalCompleted * rate * (1 - withholdingPct / 100);

  return {
    totalCompleted,
    remaining,
    forecastEOY,
    percentComplete,
    underOver,
    estimatedValue,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Tax Calculator (UK 2024/25)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Estimates UK self-employed tax and NI liability for the 2024/25 tax year.
 *
 * Income Tax bands 2024/25:
 *   Personal Allowance: £12,570
 *   Basic rate 20%: £12,571–£50,270
 *   Higher rate 40%: £50,271–£125,140
 *   Additional rate 45%: above £125,140
 *
 * NI (Class 4): 9% on £12,570–£50,270; 2% above £50,270
 * NI (Class 2): £3.45/week if profit > £12,570
 *
 * @param {{
 *   annualProfit: number,
 *   pensionContributions: number,
 *   useHomeAsOffice: boolean
 * }} params
 * @returns {{
 *   personalAllowance: number,
 *   taxableIncome: number,
 *   incomeTax: { basic: number, higher: number, additional: number, total: number },
 *   ni: { class4: number, class2: number, total: number },
 *   totalTaxAndNI: number,
 *   effectiveRate: number,
 *   suggestedMonthlySaving: number,
 *   suggestedMonthlyInvestment: number
 * }}
 */
export function calcTax({ annualProfit, pensionContributions = 0, useHomeAsOffice = false }) {
  const PERSONAL_ALLOWANCE = 12570;
  const BASIC_RATE_LIMIT = 50270;
  const HIGHER_RATE_LIMIT = 125140;

  const BASIC_RATE = 0.20;
  const HIGHER_RATE = 0.40;
  const ADDITIONAL_RATE = 0.45;

  const NI_LOWER_THRESHOLD = 12570;
  const NI_UPPER_THRESHOLD = 50270;
  const NI_CLASS4_MAIN = 0.09;
  const NI_CLASS4_UPPER = 0.02;
  const NI_CLASS2_WEEKLY = 3.45;
  const NI_CLASS2_THRESHOLD = 12570;

  const homeOfficeAllowance = useHomeAsOffice ? 312 : 0;

  const profit = Number(annualProfit) || 0;
  const pension = Number(pensionContributions) || 0;

  const adjustedProfit = Math.max(profit - pension - homeOfficeAllowance, 0);

  // Personal allowance tapering: reduced by £1 for every £2 above £100,000
  let pa = PERSONAL_ALLOWANCE;
  if (adjustedProfit > 100000) {
    const taper = Math.floor((adjustedProfit - 100000) / 2);
    pa = Math.max(PERSONAL_ALLOWANCE - taper, 0);
  }

  const taxableIncome = Math.max(adjustedProfit - pa, 0);

  let basicTax = 0;
  let higherTax = 0;
  let additionalTax = 0;

  if (taxableIncome > 0) {
    const basicBandWidth = BASIC_RATE_LIMIT - PERSONAL_ALLOWANCE;
    const basicPortion = Math.min(taxableIncome, basicBandWidth);
    basicTax = basicPortion * BASIC_RATE;

    if (taxableIncome > basicBandWidth) {
      const higherBandWidth = HIGHER_RATE_LIMIT - BASIC_RATE_LIMIT;
      const higherPortion = Math.min(taxableIncome - basicBandWidth, higherBandWidth);
      higherTax = higherPortion * HIGHER_RATE;
    }

    if (taxableIncome > HIGHER_RATE_LIMIT - PERSONAL_ALLOWANCE) {
      const additionalPortion = taxableIncome - (HIGHER_RATE_LIMIT - PERSONAL_ALLOWANCE);
      additionalTax = Math.max(additionalPortion, 0) * ADDITIONAL_RATE;
    }
  }

  const totalIncomeTax = basicTax + higherTax + additionalTax;

  let niClass4 = 0;
  if (adjustedProfit > NI_LOWER_THRESHOLD) {
    const mainBand = Math.min(adjustedProfit, NI_UPPER_THRESHOLD) - NI_LOWER_THRESHOLD;
    niClass4 += mainBand * NI_CLASS4_MAIN;

    if (adjustedProfit > NI_UPPER_THRESHOLD) {
      niClass4 += (adjustedProfit - NI_UPPER_THRESHOLD) * NI_CLASS4_UPPER;
    }
  }

  const niClass2 = adjustedProfit > NI_CLASS2_THRESHOLD ? NI_CLASS2_WEEKLY * 52 : 0;
  const totalNI = niClass4 + niClass2;

  const totalTaxAndNI = totalIncomeTax + totalNI;
  const effectiveRate = profit > 0 ? (totalTaxAndNI / profit) * 100 : 0;

  const suggestedMonthlySaving = totalTaxAndNI / 12;

  const netProfit = profit - totalTaxAndNI;
  const suggestedMonthlyInvestment = Math.max(netProfit, 0) * 0.1 / 12;

  return {
    personalAllowance: pa,
    taxableIncome,
    incomeTax: {
      basic: basicTax,
      higher: higherTax,
      additional: additionalTax,
      total: totalIncomeTax,
    },
    ni: {
      class4: niClass4,
      class2: niClass2,
      total: totalNI,
    },
    totalTaxAndNI,
    effectiveRate,
    suggestedMonthlySaving,
    suggestedMonthlyInvestment,
  };
}

/**
 * Simple estimated tax calculation using a flat percentage.
 * Useful for quick estimates before full P&L is available.
 *
 * @param {number} annualProfit
 * @param {number} taxPct  Tax percentage (e.g. 30 for 30%)
 * @returns {{ annualProfit: number, taxPct: number, estimatedTax: number, netAfterTax: number, monthlyNet: number }}
 */
export function calcTaxSimple(annualProfit, taxPct) {
  const profit = Number(annualProfit) || 0;
  const pct = Number(taxPct) || 0;
  const estimatedTax = profit * (pct / 100);
  const netAfterTax = profit - estimatedTax;
  return {
    annualProfit: profit,
    taxPct: pct,
    estimatedTax,
    netAfterTax,
    monthlyNet: netAfterTax / 12,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// MTD Quarterly Aggregation
// ─────────────────────────────────────────────────────────────────────────────

// Mapping from internal P&L overhead key to HMRC MTD expense category names
const HMRC_CATEGORY_MAP = {
  subscriptions: 'professionalFees',
  training: 'trainingCosts',
  computer: 'officeExpenses',
  indemnity: 'professionalFees',
  travel: 'travelCosts',
  clothing: 'workingFromHome',
  accountancy: 'professionalFees',
  homeOffice: 'workingFromHome',
  laundry: 'workingFromHome',
  telephone: 'officeExpenses',
  printing: 'officeExpenses',
  donations: 'other',
  depreciation: 'allowancesAndCapitalAllowances',
};

/**
 * Produces an HMRC MTD-compatible quarterly submission object.
 *
 * @param {{
 *   year: number,
 *   quarter: number,
 *   monthlyTotalsArray: Object[],
 *   expensesArray: Object[],
 *   travelArray: Object[]
 * }} params
 * @returns {{
 *   periodStartDate: string,
 *   periodEndDate: string,
 *   incomes: { turnover: { amount: number, type: string } },
 *   deductions: Object
 * }}
 */
export function calcMTDQuarter({ year, quarter, monthlyTotalsArray = [], expensesArray = [], travelArray = [] }) {
  const quarterDates = {
    1: { start: `${year}-04-06`, end: `${year}-07-05` },
    2: { start: `${year}-07-06`, end: `${year}-10-05` },
    3: { start: `${year}-10-06`, end: `${year + 1}-01-05` },
    4: { start: `${year + 1}-01-06`, end: `${year + 1}-04-05` },
  };

  const q = Math.min(Math.max(Number(quarter) || 1, 1), 4);
  const { start: periodStartDate, end: periodEndDate } = quarterDates[q];

  const totalTurnover = monthlyTotalsArray.reduce((sum, r) => {
    return (
      sum +
      (Number(r.nhsIncome) || 0) +
      (Number(r.privateIncome) || 0) +
      (Number(r.locumIncome) || 0)
    );
  }, 0);

  const pandl = calcPandL({
    monthlyTotals: monthlyTotalsArray.reduce(
      (acc, r) => {
        acc.nhsIncome += Number(r.nhsIncome) || 0;
        acc.privateIncome += Number(r.privateIncome) || 0;
        acc.locumIncome += Number(r.locumIncome) || 0;
        acc.nhsLabFees += Number(r.nhsLabFees) || 0;
        acc.privateLabFees += Number(r.privateLabFees) || 0;
        acc.therapistFees += Number(r.therapistFees) || 0;
        acc.nhsClawback += Number(r.nhsClawback) || 0;
        acc.superannuation += Number(r.superannuation) || 0;
        return acc;
      },
      {
        nhsIncome: 0,
        privateIncome: 0,
        locumIncome: 0,
        nhsLabFees: 0,
        privateLabFees: 0,
        therapistFees: 0,
        nhsClawback: 0,
        superannuation: 0,
      }
    ),
    expenses: expensesArray,
    travel: travelArray,
  });

  const hmrcDeductions = {};
  for (const [internalKey, amount] of Object.entries(pandl.overheads)) {
    if (internalKey === 'total') continue;
    if (amount === 0) continue;
    const hmrcKey = HMRC_CATEGORY_MAP[internalKey] || 'other';
    hmrcDeductions[hmrcKey] = (hmrcDeductions[hmrcKey] || 0) + amount;
  }

  if (pandl.costOfSales.nhsLabFees > 0) {
    hmrcDeductions.costOfGoods =
      (hmrcDeductions.costOfGoods || 0) + pandl.costOfSales.nhsLabFees;
  }
  if (pandl.costOfSales.privateLabFees > 0) {
    hmrcDeductions.costOfGoods =
      (hmrcDeductions.costOfGoods || 0) + pandl.costOfSales.privateLabFees;
  }
  if (pandl.costOfSales.therapistFees > 0) {
    hmrcDeductions.staffCosts =
      (hmrcDeductions.staffCosts || 0) + pandl.costOfSales.therapistFees;
  }

  const deductions = {};
  for (const [key, amount] of Object.entries(hmrcDeductions)) {
    deductions[key] = { amount: Math.round(amount * 100) / 100 };
  }

  return {
    periodStartDate,
    periodEndDate,
    incomes: {
      turnover: {
        amount: Math.round(totalTurnover * 100) / 100,
        type: 'turnover',
      },
    },
    deductions,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Cash vs Accrual Income (v2)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates income earned (accrual basis) — work done this period.
 * Sums NHS patient UOA values and private patient gross fees for the month.
 *
 * @param {Array} nhsPatients  NHS patient records for the month
 * @param {Array} privatePatients  Private patient records for the month
 * @param {number} year
 * @param {number} month  1-12
 * @returns {{ nhsEarned: number, privateEarned: number, totalEarned: number, year: number, month: number }}
 */
export function calcIncomeEarned(nhsPatients, privatePatients, year, month) {
  let nhsEarned = 0;
  for (const p of nhsPatients) {
    const result = calcNHSPatient(p);
    nhsEarned += result.grossUoaValue;
  }

  let privateEarned = 0;
  for (const p of privatePatients) {
    const result = calcPrivatePatient(p);
    privateEarned += result.grossPrivateIncome;
  }

  return {
    nhsEarned,
    privateEarned,
    totalEarned: nhsEarned + privateEarned,
    year,
    month,
  };
}

/**
 * Calculates income received (cash basis) — cash received this period.
 * Uses NHS payslips and private payment records.
 *
 * @param {Array} nhsPayslips  NHS payslip records for the month
 * @param {Array} privatePayments  Private payment records for the month
 * @param {number} year
 * @param {number} month  1-12
 * @returns {{ nhsReceived: number, privateReceived: number, totalReceived: number, year: number, month: number }}
 */
export function calcIncomeReceived(nhsPayslips, privatePayments, year, month) {
  let nhsReceived = 0;
  for (const ps of nhsPayslips) {
    nhsReceived += Number(ps.totalPayable) || 0;
  }

  let privateReceived = 0;
  for (const pay of privatePayments) {
    privateReceived += Number(pay.received) || 0;
  }

  return {
    nhsReceived,
    privateReceived,
    totalReceived: nhsReceived + privateReceived,
    year,
    month,
  };
}

/**
 * Calculates variance between earned and received income.
 *
 * @param {{ totalEarned: number }} earned  Output from calcIncomeEarned
 * @param {{ totalReceived: number }} received  Output from calcIncomeReceived
 * @returns {{ expected: number, actual: number, variance: number, variancePct: number }}
 */
export function calcVariance(earned, received) {
  const expected = earned.totalEarned;
  const actual = received.totalReceived;
  const variance = actual - expected;
  const variancePct = expected > 0 ? (variance / expected) * 100 : 0;

  return {
    expected,
    actual,
    variance,
    variancePct,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Practice Performance (v2)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates practice-level performance metrics for a year.
 *
 * @param {{
 *   practiceId: number,
 *   nhsPatients: Array,
 *   privatePatients: Array,
 *   monthlyTotals: Array,
 *   expenses: Array,
 *   travel: Array
 * }} params
 *   - nhsPatients: all NHS patient records for the practice/year
 *   - privatePatients: all private patient records for the practice/year
 *   - monthlyTotals: all monthly_totals records for the practice/year
 *   - expenses: all expense records for the year (global)
 *   - travel: all travel records for the year
 * @returns {{
 *   totalIncome: number,
 *   nhsIncome: number,
 *   privateIncome: number,
 *   avgUoaValue: number,
 *   totalUoas: number,
 *   avgPrivateCaseValue: number,
 *   totalPrivateCases: number,
 *   netProfit: number
 * }}
 */
export function calcPracticePerformance({ practiceId, nhsPatients = [], privatePatients = [], monthlyTotals = [], expenses = [], travel = [] }) {
  let nhsIncome = 0;
  let totalUoas = 0;

  for (const p of nhsPatients) {
    const result = calcNHSPatient(p);
    nhsIncome += result.netNhsPay;
    totalUoas += Number(p.uoas) || 0;
  }

  let privateIncome = 0;
  for (const p of privatePatients) {
    const result = calcPrivatePatient(p);
    privateIncome += result.netPayable;
  }

  const totalIncome = nhsIncome + privateIncome;
  const totalPrivateCases = privatePatients.length;
  const avgUoaValue = totalUoas > 0 ? nhsIncome / totalUoas : 0;
  const avgPrivateCaseValue = totalPrivateCases > 0 ? privateIncome / totalPrivateCases : 0;

  // Aggregate monthlyTotals for P&L
  const aggregatedTotals = monthlyTotals
    .filter((mt) => mt.practiceId === practiceId)
    .reduce(
      (acc, r) => {
        acc.nhsIncome += Number(r.nhsIncome) || 0;
        acc.privateIncome += Number(r.privateIncome) || 0;
        acc.locumIncome += Number(r.locumIncome) || 0;
        acc.nhsLabFees += Number(r.nhsLabFees) || 0;
        acc.privateLabFees += Number(r.privateLabFees) || 0;
        acc.therapistFees += Number(r.therapistFees) || 0;
        acc.nhsClawback += Number(r.nhsClawback) || 0;
        acc.superannuation += Number(r.superannuation) || 0;
        return acc;
      },
      {
        nhsIncome: 0,
        privateIncome: 0,
        locumIncome: 0,
        nhsLabFees: 0,
        privateLabFees: 0,
        therapistFees: 0,
        nhsClawback: 0,
        superannuation: 0,
      }
    );

  const pandl = calcPandL({
    monthlyTotals: aggregatedTotals,
    expenses,
    travel,
  });

  return {
    totalIncome,
    nhsIncome,
    privateIncome,
    avgUoaValue,
    totalUoas,
    avgPrivateCaseValue,
    totalPrivateCases,
    netProfit: pandl.netProfit,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Forecasting (v2)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Forecasts income for upcoming months based on known instalment plans,
 * UOA run rate, and trend analysis.
 *
 * @param {{
 *   monthlyTotals: Array,
 *   privatePatients: Array,
 *   uoaData: { annualTarget: number, monthlyUoas: number[], uoaRate: number },
 *   currentMonth: number,
 *   monthsAhead: number
 * }} params
 *   - monthlyTotals: historical monthly_totals records (all available months)
 *   - privatePatients: all private patients with instalment plans
 *   - uoaData: UOA tracking inputs
 *   - currentMonth: 1-12
 *   - monthsAhead: how many months to forecast (default 3)
 * @returns {{
 *   months: Array<{ month: number, year: number, forecastNHS: number, forecastPrivate: number, forecastTotal: number }>,
 *   forecastUoaEOY: number,
 *   uoaTargetMet: boolean
 * }}
 */
export function forecastIncome({ monthlyTotals = [], privatePatients = [], uoaData = {}, currentMonth, monthsAhead = 3 }) {
  const month = Math.min(Math.max(Number(currentMonth) || 1, 1), 12);
  const currentYear = new Date().getFullYear();

  // Calculate NHS run rate from monthly totals
  const nhsTotals = monthlyTotals
    .filter((mt) => mt.month <= month)
    .map((mt) => Number(mt.nhsIncome) || 0);
  const avgNHS = nhsTotals.length > 0
    ? nhsTotals.reduce((a, b) => a + b, 0) / nhsTotals.length
    : 0;

  // Calculate private run rate from monthly totals
  const privateTotals = monthlyTotals
    .filter((mt) => mt.month <= month)
    .map((mt) => Number(mt.privateIncome) || 0);
  const avgPrivate = privateTotals.length > 0
    ? privateTotals.reduce((a, b) => a + b, 0) / privateTotals.length
    : 0;

  // Known future instalment payments from private patients
  const instalmentsByMonth = {};
  for (const p of privatePatients) {
    if (p.paymentType !== 'instalments' || !p.payments) continue;
    for (const pay of p.payments) {
      const payMonth = pay.month; // expected format: 'YYYY-MM'
      if (payMonth) {
        instalmentsByMonth[payMonth] = (instalmentsByMonth[payMonth] || 0) + (Number(pay.expected) || 0);
      }
    }
  }

  // Build forecast months
  const forecastMonths = [];
  for (let i = 1; i <= monthsAhead; i++) {
    let forecastMonth = month + i;
    let forecastYear = currentYear;
    if (forecastMonth > 12) {
      forecastMonth -= 12;
      forecastYear += 1;
    }

    const monthKey = `${forecastYear}-${String(forecastMonth).padStart(2, '0')}`;
    const knownInstalments = instalmentsByMonth[monthKey] || 0;

    // Forecast: run rate + known instalments
    const forecastNHS = avgNHS;
    const forecastPrivate = avgPrivate + knownInstalments;

    forecastMonths.push({
      month: forecastMonth,
      year: forecastYear,
      forecastNHS: Math.round(forecastNHS * 100) / 100,
      forecastPrivate: Math.round(forecastPrivate * 100) / 100,
      forecastTotal: Math.round((forecastNHS + forecastPrivate) * 100) / 100,
    });
  }

  // UOA EOY forecast
  const uoaMonthly = uoaData.monthlyUoas || [];
  const uoaCompleted = uoaMonthly
    .slice(0, month)
    .reduce((sum, v) => sum + (Number(v) || 0), 0);
  const uoaRunRate = month > 0 ? uoaCompleted / month : 0;
  const forecastUoaEOY = Math.round(uoaRunRate * 12);
  const uoaTargetMet = forecastUoaEOY >= (Number(uoaData.annualTarget) || 0);

  return {
    months: forecastMonths,
    forecastUoaEOY,
    uoaTargetMet,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Payment Reliability (v2)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates payment reliability metrics for a private patient.
 *
 * @param {Array} privatePayments  All payment records (from private_payments store)
 * @param {number} patientId  The patient to analyse
 * @returns {{
 *   totalExpected: number,
 *   totalReceived: number,
 *   missedCount: number,
 *   lateCount: number,
 *   onTimeCount: number,
 *   reliabilityScore: number
 * }}
 */
export function calcPaymentReliability(privatePayments, patientId) {
  const patientPayments = privatePayments.filter((p) => p.patientId === patientId);

  let totalExpected = 0;
  let totalReceived = 0;
  let missedCount = 0;
  let lateCount = 0;
  let onTimeCount = 0;

  for (const pay of patientPayments) {
    totalExpected += Number(pay.expected) || 0;
    totalReceived += Number(pay.received) || 0;

    switch (pay.status) {
      case 'missed':
        missedCount++;
        break;
      case 'late':
        lateCount++;
        break;
      case 'paid':
        onTimeCount++;
        break;
      // 'partial' counts as neither on-time nor missed — it was attempted
    }
  }

  // Reliability score: 0-100
  // Based on: proportion paid on time, penalised for missed/late
  const totalCount = patientPayments.length;
  let reliabilityScore = 100;
  if (totalCount > 0) {
    const onTimeRatio = onTimeCount / totalCount;
    const missedPenalty = (missedCount / totalCount) * 100;
    const latePenalty = (lateCount / totalCount) * 30; // late is less severe than missed
    reliabilityScore = Math.max(0, Math.min(100, Math.round(onTimeRatio * 100 - missedPenalty - latePenalty)));
  }

  return {
    totalExpected,
    totalReceived,
    missedCount,
    lateCount,
    onTimeCount,
    reliabilityScore,
  };
}

/**
 * Returns all patients with reliability score below threshold.
 *
 * @param {Array} privatePayments  All payment records
 * @param {number} threshold  Score below which a patient is flagged (default 70)
 * @returns {Array<{ patientId: number, reliabilityScore: number, totalExpected: number, totalReceived: number, missedCount: number }>}
 */
export function getUnreliablePatients(privatePayments, threshold = 70) {
  // Get unique patient IDs
  const patientIds = [...new Set(privatePayments.map((p) => p.patientId))];
  const results = [];

  for (const patientId of patientIds) {
    const reliability = calcPaymentReliability(privatePayments, patientId);
    if (reliability.reliabilityScore < threshold) {
      results.push({
        patientId,
        ...reliability,
      });
    }
  }

  return results.sort((a, b) => a.reliabilityScore - b.reliabilityScore);
}

// ─────────────────────────────────────────────────────────────────────────────
// Bad Debt (v2)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates bad debt and write-off totals from private patients.
 *
 * @param {Array} privatePatients  All private patient records
 * @returns {{
 *   totalBadDebt: number,
 *   totalWriteOffs: number,
 *   totalLostIncome: number,
 *   byPatient: Array<{ reference: string, badDebt: number, writeOff: number }>
 * }}
 */
export function calcBadDebt(privatePatients) {
  let totalBadDebt = 0;
  let totalWriteOffs = 0;
  const byPatient = [];

  for (const p of privatePatients) {
    const bd = Number(p.badDebt) || 0;
    const wo = Number(p.writeOff) || 0;

    if (bd > 0 || wo > 0) {
      totalBadDebt += bd;
      totalWriteOffs += wo;
      byPatient.push({
        reference: p.reference || p.initials || `Patient #${p.id}`,
        badDebt: bd,
        writeOff: wo,
      });
    }
  }

  return {
    totalBadDebt,
    totalWriteOffs,
    totalLostIncome: totalBadDebt + totalWriteOffs,
    byPatient,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Year-on-Year Comparison (v2)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Compares monthly and YTD income between two years.
 *
 * @param {Array} currentYearTotals  Monthly totals for current year (array of { month, nhsIncome, privateIncome, locumIncome })
 * @param {Array} previousYearTotals  Monthly totals for previous year (same shape)
 * @returns {{
 *   monthComparisons: Array<{ month: number, current: number, previous: number, change: number, changePct: number }>,
 *   ytdCurrent: number,
 *   ytdPrevious: number,
 *   ytdChange: number,
 *   ytdChangePct: number
 * }}
 */
export function calcYearOnYear(currentYearTotals, previousYearTotals) {
  // Build month -> total income maps
  const currentByMonth = {};
  for (const mt of currentYearTotals) {
    const total = (Number(mt.nhsIncome) || 0) + (Number(mt.privateIncome) || 0) + (Number(mt.locumIncome) || 0);
    currentByMonth[mt.month] = (currentByMonth[mt.month] || 0) + total;
  }

  const previousByMonth = {};
  for (const mt of previousYearTotals) {
    const total = (Number(mt.nhsIncome) || 0) + (Number(mt.privateIncome) || 0) + (Number(mt.locumIncome) || 0);
    previousByMonth[mt.month] = (previousByMonth[mt.month] || 0) + total;
  }

  const monthComparisons = [];
  let ytdCurrent = 0;
  let ytdPrevious = 0;

  for (let m = 1; m <= 12; m++) {
    const current = currentByMonth[m] || 0;
    const previous = previousByMonth[m] || 0;
    const change = current - previous;
    const changePct = previous > 0 ? (change / previous) * 100 : (current > 0 ? 100 : 0);

    monthComparisons.push({
      month: m,
      current,
      previous,
      change,
      changePct: Math.round(changePct * 10) / 10,
    });

    ytdCurrent += current;
    ytdPrevious += previous;
  }

  const ytdChange = ytdCurrent - ytdPrevious;
  const ytdChangePct = ytdPrevious > 0
    ? Math.round(((ytdChange / ytdPrevious) * 100) * 10) / 10
    : (ytdCurrent > 0 ? 100 : 0);

  return {
    monthComparisons,
    ytdCurrent,
    ytdPrevious,
    ytdChange,
    ytdChangePct,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Dashboard Alerts (v2)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generates dashboard alert notifications based on current data state.
 *
 * @param {{
 *   privatePayments: Array,
 *   uoaData: { annualTarget: number, monthlyUoas: number[], currentMonth: number },
 *   expenses: Array,
 *   pension: Array
 * }} params
 * @returns {Array<{ type: string, severity: 'warning'|'critical', message: string, data: any }>}
 */
export function getDashboardAlerts({ privatePayments = [], uoaData = {}, expenses = [], pension = [] }) {
  const alerts = [];

  // 1. Missed instalments
  const missedPayments = privatePayments.filter((p) => p.status === 'missed');
  if (missedPayments.length > 0) {
    const totalMissed = missedPayments.reduce((sum, p) => sum + (Number(p.expected) || 0), 0);
    alerts.push({
      type: 'missed_instalment',
      severity: missedPayments.length >= 3 ? 'critical' : 'warning',
      message: `${missedPayments.length} missed instalment payment(s) totalling ${formatCurrency(totalMissed)}`,
      data: { count: missedPayments.length, total: totalMissed, payments: missedPayments },
    });
  }

  // 2. UOA risk — are we on track?
  if (uoaData.annualTarget && uoaData.monthlyUoas && uoaData.currentMonth) {
    const uoaResult = calcUOA({
      annualTarget: uoaData.annualTarget,
      monthlyUoas: uoaData.monthlyUoas,
      currentMonth: uoaData.currentMonth,
      withholding: 0,
      uoaRate: 1, // rate doesn't matter for target tracking
    });

    if (uoaResult.forecastEOY < uoaData.annualTarget) {
      const shortfall = uoaData.annualTarget - uoaResult.forecastEOY;
      const severity = uoaResult.percentComplete < ((uoaData.currentMonth / 12) * 100 - 15) ? 'critical' : 'warning';
      alerts.push({
        type: 'uoa_risk',
        severity,
        message: `UOA forecast: ${uoaResult.forecastEOY} vs target ${uoaData.annualTarget} (shortfall: ${shortfall})`,
        data: { forecast: uoaResult.forecastEOY, target: uoaData.annualTarget, shortfall, percentComplete: uoaResult.percentComplete },
      });
    }
  }

  // 3. Reimbursement needed — travel/expenses marked as pending
  const pendingReimbursements = expenses.filter((e) => e.reimbursementStatus === 'pending');
  if (pendingReimbursements.length > 0) {
    const totalPending = pendingReimbursements.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    alerts.push({
      type: 'reimbursement_needed',
      severity: 'warning',
      message: `${pendingReimbursements.length} expense(s) pending reimbursement totalling ${formatCurrency(totalPending)}`,
      data: { count: pendingReimbursements.length, total: totalPending },
    });
  }

  // 4. Pension errors
  for (const p of pension) {
    if (p.status === 'red') {
      alerts.push({
        type: 'pension_error',
        severity: 'critical',
        message: `Pension deduction mismatch in ${monthName(p.month)} — difference: ${formatCurrency(p.difference)}`,
        data: { month: p.month, year: p.year, difference: p.difference },
      });
    } else if (p.status === 'amber') {
      alerts.push({
        type: 'pension_error',
        severity: 'warning',
        message: `Pension deduction variance in ${monthName(p.month)} — difference: ${formatCurrency(p.difference)}`,
        data: { month: p.month, year: p.year, difference: p.difference },
      });
    }
  }

  return alerts;
}

// ─────────────────────────────────────────────────────────────────────────────
// PDF Data Generation (v2)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generates a structured data object ready for jsPDF rendering.
 *
 * @param {{
 *   pandl: Object,
 *   nhsBreakdown: { patients: Array, totalNet: number },
 *   privateBreakdown: { patients: Array, totalNet: number },
 *   expenses: Array,
 *   netIncome: number,
 *   period: { year: number, month: number }|{ year: number, quarter: number }|{ year: number }
 * }} params
 * @returns {{
 *   title: string,
 *   period: string,
 *   generatedAt: string,
 *   sections: Array<{ heading: string, rows: Array<{ label: string, value: string }> }>,
 *   summary: { totalIncome: string, totalExpenses: string, netProfit: string }
 * }}
 */
export function generatePDFData({ pandl, nhsBreakdown = {}, privateBreakdown = {}, expenses = [], netIncome, period }) {
  // Determine period label
  let periodLabel = '';
  if (period.month) {
    periodLabel = `${monthName(period.month)} ${period.year}`;
  } else if (period.quarter) {
    periodLabel = `Q${period.quarter} ${period.year}/${period.year + 1}`;
  } else {
    periodLabel = `${period.year}`;
  }

  const sections = [];

  // Section 1: Turnover
  if (pandl) {
    sections.push({
      heading: 'Turnover',
      rows: [
        { label: 'NHS Income', value: formatCurrency(pandl.turnover.nhs) },
        { label: 'Private Income', value: formatCurrency(pandl.turnover.private) },
        { label: 'Locum Income', value: formatCurrency(pandl.turnover.locum) },
        { label: 'Total Turnover', value: formatCurrency(pandl.turnover.total) },
      ],
    });

    // Section 2: Cost of Sales
    sections.push({
      heading: 'Cost of Sales',
      rows: [
        { label: 'NHS Lab Fees', value: formatCurrency(pandl.costOfSales.nhsLabFees) },
        { label: 'Private Lab Fees', value: formatCurrency(pandl.costOfSales.privateLabFees) },
        { label: 'Therapist Fees', value: formatCurrency(pandl.costOfSales.therapistFees) },
        { label: 'NHS Clawback', value: formatCurrency(pandl.costOfSales.nhsClawback) },
        { label: 'Superannuation', value: formatCurrency(pandl.costOfSales.superannuation) },
        { label: 'Total Cost of Sales', value: formatCurrency(pandl.costOfSales.total) },
      ],
    });

    // Section 3: Gross Profit
    sections.push({
      heading: 'Gross Profit',
      rows: [{ label: 'Gross Profit', value: formatCurrency(pandl.grossProfit) }],
    });

    // Section 4: Overheads
    const overheadRows = Object.entries(pandl.overheads)
      .filter(([key, val]) => key !== 'total' && val > 0)
      .map(([key, val]) => ({
        label: key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1'),
        value: formatCurrency(val),
      }));
    overheadRows.push({ label: 'Total Overheads', value: formatCurrency(pandl.overheads.total) });
    sections.push({
      heading: 'Overheads',
      rows: overheadRows,
    });
  }

  // Section 5: NHS Breakdown
  if (nhsBreakdown.patients && nhsBreakdown.patients.length > 0) {
    const nhsRows = nhsBreakdown.patients.map((p, i) => ({
      label: `Patient ${i + 1}`,
      value: formatCurrency(p.netNhsPay || p.net || 0),
    }));
    nhsRows.push({ label: 'NHS Total', value: formatCurrency(nhsBreakdown.totalNet || 0) });
    sections.push({ heading: 'NHS Patient Breakdown', rows: nhsRows });
  }

  // Section 6: Private Breakdown
  if (privateBreakdown.patients && privateBreakdown.patients.length > 0) {
    const privateRows = privateBreakdown.patients.map((p, i) => ({
      label: p.reference || p.initials || `Patient ${i + 1}`,
      value: formatCurrency(p.netPayable || p.net || 0),
    }));
    privateRows.push({ label: 'Private Total', value: formatCurrency(privateBreakdown.totalNet || 0) });
    sections.push({ heading: 'Private Patient Breakdown', rows: privateRows });
  }

  // Summary
  const totalIncome = pandl ? pandl.turnover.total : 0;
  const totalExpenses = pandl ? (pandl.costOfSales.total + pandl.overheads.total) : 0;
  const net = netIncome !== undefined ? netIncome : (pandl ? pandl.netProfit : 0);

  return {
    title: 'Dentist Earnings Dashboard Report',
    period: periodLabel,
    generatedAt: new Date().toISOString(),
    sections,
    summary: {
      totalIncome: formatCurrency(totalIncome),
      totalExpenses: formatCurrency(totalExpenses),
      netProfit: formatCurrency(net),
    },
  };
}
