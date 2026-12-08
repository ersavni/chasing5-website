import { sign } from 'node:crypto'
import { buildTracker, columns } from './tracker.mjs'
import { SYDNEY } from './dates.mjs'

const workbook = '1iNVGRE1auCaQwJCVVd3RK_7CgqEYBR35FXntJXeg11Y'
const tokenUrl = 'https://oauth2.googleapis.com/token'
const minute = 60_000

class SyncError extends Error {}

export function parseServiceAccount(value = '') {
  const text = value.trim()
    .replace(/^GOOGLE_SERVICE_ACCOUNT_JSON\s*=\s*/, '')
    .replace(/^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i, '$1')
    .replace(/^'([\s\S]*)'$/, '$1')
    .trim()
  if (!text) throw new SyncError('credentials_missing')
  const normalized = text.replace(/"private_key"\s*:\s*"((?:\\[\s\S]|[^"\\])*)"/, (field) =>
    field.replace(/\r?\n/g, '\\n'))
  let credentials
  try {
    credentials = JSON.parse(normalized)
    if (typeof credentials === 'string') credentials = JSON.parse(credentials)
  } catch {
    throw new SyncError('credentials_json')
  }
  const { client_email: email, private_key: privateKey } = credentials ?? {}
  if (typeof email !== 'string' || !email || typeof privateKey !== 'string' || !privateKey) throw new SyncError('credentials_fields')
  return { email, privateKey }
}

async function jsonRequest(stage, fetcher, url, options) {
  let response
  try {
    response = await fetcher(url, { ...options, signal: AbortSignal.timeout(10_000) })
  } catch {
    throw new SyncError(stage + '_network')
  }
  if (!response.ok) throw new SyncError(stage + '_http_' + response.status)
  try {
    return await response.json()
  } catch {
    throw new SyncError(stage + '_response')
  }
}

export function createTrackerLoader(env, fetcher = fetch, now = Date.now) {
  let token
  let snapshot
  let retryAt = 0
  let inFlight

  async function accessToken() {
    if (token && token.expiresAt > now() + minute) return token.value
    const { email, privateKey } = parseServiceAccount(env.GOOGLE_SERVICE_ACCOUNT_JSON)
    const seconds = Math.floor(now() / 1000)
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const header = encode({ alg: 'RS256', typ: 'JWT' })
    const claims = encode({
      iss: email, scope: 'https://www.googleapis.com/auth/spreadsheets.readonly',
      aud: tokenUrl, iat: seconds, exp: seconds + 3600,
    })
    const unsigned = header + '.' + claims
    let signature
    try {
      signature = sign('RSA-SHA256', Buffer.from(unsigned), privateKey).toString('base64url')
    } catch {
      throw new SyncError('credentials_sign')
    }
    const data = await jsonRequest('oauth', fetcher, tokenUrl, {
      method: 'POST', body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + signature,
      }),
    })
    if (!data.access_token) throw new SyncError('oauth_token')
    token = { value: data.access_token, expiresAt: now() + data.expires_in * 1000 }
    return token.value
  }

  async function refresh() {
    const id = env.GOOGLE_SHEETS_ID || workbook
    if (!/^[\w-]+$/.test(id)) throw new Error('Invalid spreadsheet ID')
    const endpoint = 'https://sheets.googleapis.com/v4/spreadsheets/' + id
    const headers = { Authorization: 'Bearer ' + await accessToken() }
    const metadata = await jsonRequest('metadata', fetcher, endpoint + '?fields=properties(timeZone),sheets(properties(title))', { headers })
    const names = metadata.sheets.map(({ properties }) => properties.title)
      .filter((title) => Object.hasOwn(columns, title) || /^Week \d+$/i.test(title))
    if (!names.length) throw new Error('Tracker tabs missing')
    const tabs = {}
    for (let index = 0; index < names.length; index += 30) {
      const batch = names.slice(index, index + 30)
      const params = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' })
      for (const title of batch) params.append('ranges', "'" + title + "'")
      const data = await jsonRequest('values', fetcher, endpoint + '/values:batchGet?' + params, { headers })
      if (data.valueRanges?.length !== batch.length) throw new Error('Incomplete Sheets response')
      batch.forEach((title, position) => { tabs[title] = data.valueRanges[position].values ?? [] })
    }
    snapshot = buildTracker(tabs, metadata.properties.timeZone || SYDNEY, new Date(now()).toISOString())
    retryAt = now() + minute
    return snapshot
  }

  return async function load() {
    if (now() < retryAt) {
      if (snapshot) return snapshot
      throw new Error('Tracker unavailable')
    }
    inFlight ??= refresh().catch((error) => {
      console.error('Chasing 5 Sheets sync failed:', error instanceof SyncError ? error.message : 'snapshot_processing')
      retryAt = now() + 15_000
      if (!snapshot) throw new Error('Tracker unavailable')
      snapshot = { ...snapshot, stale: true }
      return snapshot
    }).finally(() => { inFlight = undefined })
    return inFlight
  }
}

export function createTrackerHandler(env) {
  const load = createTrackerLoader(env)
  return async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET')
      res.writeHead(405).end(JSON.stringify({ error: 'Method unavailable' }))
      return
    }
    try {
      const data = await load()
      res.end(JSON.stringify(data))
    } catch {
      res.writeHead(503).end(JSON.stringify({ error: 'Tracker temporarily unavailable' }))
    }
  }
}

export function trackerMiddleware(env) {
  const handler = createTrackerHandler(env)
  return (req, res, next) => req.url?.split('?')[0] === '/api/tracker' ? handler(req, res) : next()
}
