import { getAccessToken } from './auth.js'
import { getConfig } from './config.js'

// ─── Submission History (session-scoped) ─────────────────────────────────────

const HISTORY_KEY = 'hmrc_submission_history'

/**
 * Returns the submission history array from sessionStorage.
 * @returns {Array<object>}
 */
export function getSubmissionHistory() {
  try {
    const raw = sessionStorage.getItem(HISTORY_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

/**
 * Appends an entry to the submission history in sessionStorage.
 * @param {object} entry
 */
export function addToSubmissionHistory(entry) {
  const history = getSubmissionHistory()
  history.push({ ...entry, timestamp: new Date().toISOString() })
  sessionStorage.setItem(HISTORY_KEY, JSON.stringify(history))
}

/**
 * Clears all submission history from sessionStorage.
 */
export function clearSubmissionHistory() {
  sessionStorage.removeItem(HISTORY_KEY)
}

// ─── Internal fetch helper ───────────────────────────────────────────────────

/**
 * Makes an authenticated HMRC API request.
 *
 * @param {{ method?: string, path: string, clientId: string, body?: object }} options
 * @returns {Promise<object>} Parsed JSON response
 */
async function hmrcFetch({ method = 'GET', path, clientId, body }) {
  const config = getConfig()
  const accessToken = await getAccessToken({ clientId })

  const url = `${config.baseUrl}${path}`
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/vnd.hmrc.2.0+json',
    'Content-Type': 'application/json',
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (!response.ok) {
    const errBody = await safeJson(response)
    const code = errBody?.code ?? errBody?.error ?? 'UNKNOWN'
    const message = errBody?.message ?? errBody?.error_description ?? `HTTP ${response.status}`
    throw new HMRCApiError(
      `HMRC API error on ${method} ${path}: [${code}] ${message}`,
      code,
      message,
      response.status,
    )
  }

  // Some HMRC endpoints return 202 Accepted or 204 No Content with no body
  const contentType = response.headers.get('Content-Type') ?? ''
  if (response.status === 204 || !contentType.includes('application/json')) {
    return {}
  }

  return response.json()
}

async function safeJson(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

// ─── Business Details ─────────────────────────────────────────────────────────

/**
 * Lists self-employment businesses registered for a NINO.
 * Calls GET /individuals/business/details/{nino}/list
 *
 * @param {{ clientId: string, nino: string }} options
 * @returns {Promise<Array<{ businessId: string, tradingName: string, [key: string]: any }>>}
 */
export async function listBusinesses({ clientId, nino }) {
  const data = await hmrcFetch({
    clientId,
    path: `/individuals/business/details/${encodeURIComponent(nino)}/list`,
  })
  // HMRC wraps results in a `listOfBusinesses` array
  return data.listOfBusinesses ?? data.businesses ?? []
}

// ─── Quarterly Updates ────────────────────────────────────────────────────────

/**
 * Submits a quarterly update for a self-employment business.
 * Calls POST /individuals/business/self-employment/{nino}/{businessId}/periods
 *
 * @param {{
 *   clientId: string,
 *   nino: string,
 *   businessId: string,
 *   quarterData: {
 *     from: string,          // ISO date "YYYY-MM-DD"
 *     to: string,            // ISO date "YYYY-MM-DD"
 *     incomes: object,
 *     expenses: object,
 *   }
 * }} options
 * @returns {Promise<{ periodId: string, [key: string]: any }>}
 */
export async function submitQuarterlyUpdate({ clientId, nino, businessId, quarterData }) {
  const payload = {
    from: quarterData.from,
    to: quarterData.to,
    incomes: quarterData.incomes,
    expenses: quarterData.expenses,
  }

  const data = await hmrcFetch({
    method: 'POST',
    clientId,
    path: `/individuals/business/self-employment/${encodeURIComponent(nino)}/${encodeURIComponent(businessId)}/periods`,
    body: payload,
  })

  // Record the submission in local session history
  addToSubmissionHistory({
    type: 'quarterly_update',
    nino,
    businessId,
    from: quarterData.from,
    to: quarterData.to,
    periodId: data.periodId ?? null,
  })

  return data
}

// ─── Calculations ─────────────────────────────────────────────────────────────

/**
 * Triggers a self-assessment calculation after submitting updates.
 * Calls POST /individuals/calculations/{nino}/self-assessment
 *
 * @param {{ clientId: string, nino: string }} options
 * @returns {Promise<{ id: string, [key: string]: any }>} Calculation ID from HMRC
 */
export async function triggerCalculation({ clientId, nino }) {
  const data = await hmrcFetch({
    method: 'POST',
    clientId,
    path: `/individuals/calculations/${encodeURIComponent(nino)}/self-assessment`,
    body: {}, // HMRC requires a POST body even if empty
  })

  addToSubmissionHistory({
    type: 'calculation_trigger',
    nino,
    calculationId: data.id ?? null,
  })

  return data
}

/**
 * Retrieves a completed tax calculation including estimated liability.
 * Calls GET /individuals/calculations/{nino}/self-assessment/{calculationId}
 *
 * @param {{ clientId: string, nino: string, calculationId: string }} options
 * @returns {Promise<object>} Full HMRC calculation response
 */
export async function getCalculation({ clientId, nino, calculationId }) {
  return hmrcFetch({
    clientId,
    path: `/individuals/calculations/${encodeURIComponent(nino)}/self-assessment/${encodeURIComponent(calculationId)}`,
  })
}

// ─── Error class ──────────────────────────────────────────────────────────────

export class HMRCApiError extends Error {
  /**
   * @param {string} message
   * @param {string} code    HMRC error code (e.g. "MATCHING_RESOURCE_NOT_FOUND")
   * @param {string} detail  Human-readable error detail
   * @param {number} status  HTTP status code
   */
  constructor(message, code, detail, status) {
    super(message)
    this.name = 'HMRCApiError'
    this.code = code
    this.detail = detail
    this.status = status
  }
}
