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
// NHS Patient
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates net NHS pay for a single patient treatment course.
 *
 * @param {{
 *   arches: number,
 *   costPerArch: number,
 *   uoas: number,
 *   uoaRate: number,
 *   materialsCost: number,
 *   labCost: number,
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
  const materialsDeduction = grossUoaValue * (materialsPct / 100);
  const labDeduction = grossUoaValue * (labPct / 100);

  const netNhsPay =
    grossUoaValue -
    practiceDeduction -
    materialsDeduction -
    labDeduction -
    superannuation -
    overpayment -
    scheduleDeduction;

  return {
    grossUoaValue,
    practiceDeduction,
    materialsDeduction,
    labDeduction,
    netNhsPay,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Private Patient
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculates net payable for a single private patient treatment.
 *
 * @param {{
 *   oneOffFee: number,
 *   instalments: number,
 *   licenceFee: number,
 *   labFee: number,
 *   materialsCost: number,
 *   practicePct: number,
 *   materialsPct: number,
 *   labPct: number,
 *   alignerLabFee: number,
 *   badDebt: number
 * }} patient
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
    oneOffFee = 0,
    instalments = 0,
    licenceFee = 0,
    labFee = 0,
    materialsCost = 0,
    practicePct = 0,
    materialsPct = 0,
    labPct = 0,
    alignerLabFee = 0,
    badDebt = 0,
  } = patient;

  // Total income received from patient
  const grossPrivateIncome = oneOffFee + instalments - licenceFee;

  // Deductions
  const labDeduction = grossPrivateIncome * (labPct / 100) + labFee + alignerLabFee;
  const materialsDeduction = grossPrivateIncome * (materialsPct / 100) + materialsCost;
  const practiceDeduction = grossPrivateIncome * (practicePct / 100);

  const netPayable =
    grossPrivateIncome - labDeduction - materialsDeduction - practiceDeduction - badDebt;

  return {
    grossPrivateIncome,
    labDeduction,
    materialsDeduction,
    practiceDeduction,
    netPayable,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Profit & Loss
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds a full P&L statement for a single period.
 *
 * Expense routing rules:
 *  - isTravel=true (regardless of isCpd) → travel overhead bucket
 *  - isCpd=true and isTravel=false → training overhead bucket
 *  - All other expenses are categorised by their `category` field
 *    (subscriptions | computer | indemnity | clothing | accountancy |
 *     homeOffice | laundry | telephone | printing | donations | depreciation)
 *    falling through to a generic bucket if unrecognised.
 *
 * Travel records (from the `travel` store) always feed the travel overhead:
 *  sum of (travelCost + accommodationCost + subsistenceCost) per record.
 *
 * @param {{
 *   monthlyTotals: Object,
 *   expenses: Array,
 *   travel: Array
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
 *   netProfit: number
 * }}
 */
export function calcPandL({ monthlyTotals = {}, expenses = [], travel = [] }) {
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
    // Expenses with an unrecognised category are silently ignored in the
    // standard overhead buckets — callers can handle them separately if needed.
  }

  // Travel records from the dedicated travel store always feed the travel bucket
  for (const entry of travel) {
    const travelCost = Number(entry.travelCost) || 0;
    const accommodationCost = Number(entry.accommodationCost) || 0;
    const subsistenceCost = Number(entry.subsistenceCost) || 0;
    overheads.travel += travelCost + accommodationCost + subsistenceCost;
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
 *   - nhsPensionablePay: monthly pensionable pay (gross)
 *   - contributionRate: rate as a percentage (e.g. 9.8); if 0 it will be
 *     auto-derived from annualised pay using getPensionTier
 *   - actualDeduction: what was actually deducted this month
 *   - errbo: added voluntary Early Retirement Reduction Buy Out contribution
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
// UOA Tracker
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Tracks UOA progress against an annual target.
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
 *   - uoaRate: £ value per UOA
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

  // Home-as-office flat rate allowance (HMRC £6/week = £312/year, or use 25%)
  // We apply a flat £312 simplified relief when flagged
  const homeOfficeAllowance = useHomeAsOffice ? 312 : 0;

  const profit = Number(annualProfit) || 0;
  const pension = Number(pensionContributions) || 0;

  // Adjusted profit after pension contributions and home-office
  const adjustedProfit = Math.max(profit - pension - homeOfficeAllowance, 0);

  // Personal allowance tapering: reduced by £1 for every £2 above £100,000
  let pa = PERSONAL_ALLOWANCE;
  if (adjustedProfit > 100000) {
    const taper = Math.floor((adjustedProfit - 100000) / 2);
    pa = Math.max(PERSONAL_ALLOWANCE - taper, 0);
  }

  const taxableIncome = Math.max(adjustedProfit - pa, 0);

  // Income tax calculation
  let basicTax = 0;
  let higherTax = 0;
  let additionalTax = 0;

  if (taxableIncome > 0) {
    const basicBandWidth = BASIC_RATE_LIMIT - PERSONAL_ALLOWANCE; // £37,700
    const basicPortion = Math.min(taxableIncome, basicBandWidth);
    basicTax = basicPortion * BASIC_RATE;

    if (taxableIncome > basicBandWidth) {
      const higherBandWidth = HIGHER_RATE_LIMIT - BASIC_RATE_LIMIT; // £74,870
      const higherPortion = Math.min(taxableIncome - basicBandWidth, higherBandWidth);
      higherTax = higherPortion * HIGHER_RATE;
    }

    if (taxableIncome > HIGHER_RATE_LIMIT - PERSONAL_ALLOWANCE) {
      const additionalPortion = taxableIncome - (HIGHER_RATE_LIMIT - PERSONAL_ALLOWANCE);
      additionalTax = Math.max(additionalPortion, 0) * ADDITIONAL_RATE;
    }
  }

  const totalIncomeTax = basicTax + higherTax + additionalTax;

  // NI Class 4
  let niClass4 = 0;
  if (adjustedProfit > NI_LOWER_THRESHOLD) {
    const mainBand = Math.min(adjustedProfit, NI_UPPER_THRESHOLD) - NI_LOWER_THRESHOLD;
    niClass4 += mainBand * NI_CLASS4_MAIN;

    if (adjustedProfit > NI_UPPER_THRESHOLD) {
      niClass4 += (adjustedProfit - NI_UPPER_THRESHOLD) * NI_CLASS4_UPPER;
    }
  }

  // NI Class 2 (flat weekly rate if profit exceeds small profits threshold)
  const niClass2 = adjustedProfit > NI_CLASS2_THRESHOLD ? NI_CLASS2_WEEKLY * 52 : 0;
  const totalNI = niClass4 + niClass2;

  const totalTaxAndNI = totalIncomeTax + totalNI;
  const effectiveRate = profit > 0 ? (totalTaxAndNI / profit) * 100 : 0;

  // Suggested monthly saving to cover tax bill
  const suggestedMonthlySaving = totalTaxAndNI / 12;

  // Suggested monthly investment: 10% of net profit after tax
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
 *   - year: calendar year of the tax year start (e.g. 2024 for 2024/25)
 *   - quarter: 1–4
 *   - monthlyTotalsArray: monthly_totals records for all months in the quarter
 *   - expensesArray: expense records for the quarter
 *   - travelArray: travel records for the quarter
 * @returns {{
 *   periodStartDate: string,
 *   periodEndDate: string,
 *   incomes: { turnover: { amount: number, type: string } },
 *   deductions: Object
 * }}
 */
export function calcMTDQuarter({ year, quarter, monthlyTotalsArray = [], expensesArray = [], travelArray = [] }) {
  // UK tax year starts 6 April; quarters run:
  //  Q1: 6 Apr – 5 Jul
  //  Q2: 6 Jul – 5 Oct
  //  Q3: 6 Oct – 5 Jan
  //  Q4: 6 Jan – 5 Apr
  const quarterDates = {
    1: { start: `${year}-04-06`, end: `${year}-07-05` },
    2: { start: `${year}-07-06`, end: `${year}-10-05` },
    3: { start: `${year}-10-06`, end: `${year + 1}-01-05` },
    4: { start: `${year + 1}-01-06`, end: `${year + 1}-04-05` },
  };

  const q = Math.min(Math.max(Number(quarter) || 1, 1), 4);
  const { start: periodStartDate, end: periodEndDate } = quarterDates[q];

  // Aggregate turnover across all monthly_totals records in the quarter
  const totalTurnover = monthlyTotalsArray.reduce((sum, r) => {
    return (
      sum +
      (Number(r.nhsIncome) || 0) +
      (Number(r.privateIncome) || 0) +
      (Number(r.locumIncome) || 0)
    );
  }, 0);

  // Aggregate deductions using the same P&L logic, then remap to HMRC categories
  const pandl = calcPandL({
    // Synthetic single monthlyTotals — aggregate CoS fields across records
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

  // Map overhead buckets → HMRC deduction categories
  const hmrcDeductions = {};
  for (const [internalKey, amount] of Object.entries(pandl.overheads)) {
    if (internalKey === 'total') continue;
    if (amount === 0) continue;
    const hmrcKey = HMRC_CATEGORY_MAP[internalKey] || 'other';
    hmrcDeductions[hmrcKey] = (hmrcDeductions[hmrcKey] || 0) + amount;
  }

  // Add CoS items that HMRC classifies as allowable deductions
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

  // Format deductions as HMRC MTD objects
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
