import { HMRC_CONFIG, getConfig } from './config.js'

// ─── PKCE helpers ──────────────────────────────────────────────────────────────

/**
 * Generates a cryptographically random code verifier (43-128 URL-safe chars).
 * @returns {Promise<string>}
 */
export async function generateCodeVerifier() {
  const array = new Uint8Array(48) // 48 bytes → 64 base64url chars
  crypto.getRandomValues(array)
  return base64urlEncode(array)
}

/**
 * Derives the code challenge from a verifier using SHA-256 + base64url.
 * @param {string} verifier
 * @returns {Promise<string>}
 */
export async function generateCodeChallenge(verifier) {
  const encoder = new TextEncoder()
  const data = encoder.encode(verifier)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return base64urlEncode(new Uint8Array(digest))
}

function base64urlEncode(buffer) {
  let binary = ''
  for (const byte of buffer) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

// ─── Authorization URL ────────────────────────────────────────────────────────

/**
 * Builds the HMRC authorization URL using PKCE.
 * Stores the code verifier in sessionStorage keyed by state.
 *
 * @param {{ clientId: string, state?: string }} options
 * @returns {Promise<string>} Full authorization URL to redirect the user to
 */
export async function buildAuthUrl({ clientId, state }) {
  const resolvedState = state ?? generateState()
  const verifier = await generateCodeVerifier()
  const challenge = await generateCodeChallenge(verifier)

  // Store verifier keyed by state so we can retrieve it at callback time
  sessionStorage.setItem(`hmrc_pkce_verifier_${resolvedState}`, verifier)

  const config = getConfig()

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    scope: HMRC_CONFIG.scopes,
    redirect_uri: HMRC_CONFIG.redirectUri,
    state: resolvedState,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  })

  return `${config.authUrl}?${params.toString()}`
}

function generateState() {
  const array = new Uint8Array(16)
  crypto.getRandomValues(array)
  return Array.from(array)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

// ─── Token Exchange ───────────────────────────────────────────────────────────

/**
 * Exchanges an authorization code for access and refresh tokens.
 * Reads the PKCE verifier from sessionStorage using the state parameter.
 * Stores tokens in sessionStorage (never localStorage).
 *
 * @param {{ code: string, state: string, clientId: string }} options
 * @returns {Promise<{ access_token: string, refresh_token: string, expires_in: number, token_type: string }>}
 */
export async function exchangeCode({ code, state, clientId }) {
  const verifier = sessionStorage.getItem(`hmrc_pkce_verifier_${state}`)
  if (!verifier) {
    throw new Error(`HMRC Auth: no PKCE verifier found for state "${state}". The authorization flow may have expired or been tampered with.`)
  }

  const config = getConfig()

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    code,
    redirect_uri: HMRC_CONFIG.redirectUri,
    code_verifier: verifier,
  })

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })

  if (!response.ok) {
    const errBody = await safeJson(response)
    throw new HMRCAuthError(
      `Token exchange failed (HTTP ${response.status})`,
      errBody?.error,
      errBody?.error_description,
      response.status,
    )
  }

  const tokens = await response.json()

  // Store tokens in sessionStorage — never localStorage
  const expiresAt = Date.now() + tokens.expires_in * 1000
  sessionStorage.setItem('hmrc_access_token', tokens.access_token)
  sessionStorage.setItem('hmrc_refresh_token', tokens.refresh_token)
  sessionStorage.setItem('hmrc_token_expires_at', String(expiresAt))

  // Clean up the verifier — it's single-use
  sessionStorage.removeItem(`hmrc_pkce_verifier_${state}`)

  return {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_in: tokens.expires_in,
    token_type: tokens.token_type,
  }
}

// ─── Token Management ─────────────────────────────────────────────────────────

/**
 * Returns a valid access token, refreshing it if it has expired or is about to.
 * @param {{ clientId: string }} options
 * @returns {Promise<string>}
 */
export async function getAccessToken({ clientId }) {
  const token = sessionStorage.getItem('hmrc_access_token')
  const expiresAt = Number(sessionStorage.getItem('hmrc_token_expires_at') ?? 0)
  const refreshToken = sessionStorage.getItem('hmrc_refresh_token')

  // Consider token expired if it expires within the next 60 seconds
  const isExpiredOrExpiring = !token || Date.now() > expiresAt - 60_000

  if (!isExpiredOrExpiring) {
    return token
  }

  if (!refreshToken) {
    throw new HMRCAuthError(
      'No valid access token and no refresh token available. The user must re-authenticate.',
      'token_missing',
      null,
      401,
    )
  }

  return refreshAccessToken({ clientId, refreshToken })
}

async function refreshAccessToken({ clientId, refreshToken }) {
  const config = getConfig()

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: clientId,
    refresh_token: refreshToken,
  })

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })

  if (!response.ok) {
    // Refresh failed — clear tokens so the user is prompted to re-auth
    clearTokens()
    const errBody = await safeJson(response)
    throw new HMRCAuthError(
      `Token refresh failed (HTTP ${response.status}). Please re-authenticate.`,
      errBody?.error,
      errBody?.error_description,
      response.status,
    )
  }

  const tokens = await response.json()
  const expiresAt = Date.now() + tokens.expires_in * 1000

  sessionStorage.setItem('hmrc_access_token', tokens.access_token)
  if (tokens.refresh_token) {
    sessionStorage.setItem('hmrc_refresh_token', tokens.refresh_token)
  }
  sessionStorage.setItem('hmrc_token_expires_at', String(expiresAt))

  return tokens.access_token
}

/**
 * Clears all HMRC session tokens from sessionStorage.
 */
export function clearTokens() {
  sessionStorage.removeItem('hmrc_access_token')
  sessionStorage.removeItem('hmrc_refresh_token')
  sessionStorage.removeItem('hmrc_token_expires_at')
}

/**
 * Returns true if the user has a stored (possibly expired) access token.
 * @returns {boolean}
 */
export function isAuthenticated() {
  return Boolean(
    sessionStorage.getItem('hmrc_access_token') &&
      sessionStorage.getItem('hmrc_refresh_token'),
  )
}

// ─── Utilities ────────────────────────────────────────────────────────────────

async function safeJson(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

export class HMRCAuthError extends Error {
  /**
   * @param {string} message
   * @param {string | null} code   HMRC error code (e.g. "invalid_grant")
   * @param {string | null} description
   * @param {number} status  HTTP status code
   */
  constructor(message, code, description, status) {
    super(message)
    this.name = 'HMRCAuthError'
    this.code = code
    this.description = description
    this.status = status
  }
}
