import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { test } from 'node:test'
import { buildTracker, columns } from '../server/tracker.mjs'
import { dateOrder, sheetDate } from '../server/dates.mjs'
import { createTrackerLoader, parseServiceAccount } from '../server/sheets.mjs'

const head = (name, ...rows) => [columns[name], ...rows]
const bet = (id, day, result, returned, legacy = '') =>
  [id, '2026-12-' + String(day).padStart(2, '0'), 50, 3, 3.1, 155, result, returned, 'Test match', legacy, 'PRIVATE-REF']

const legacy = [
  ['Week heading'],
  ['Bet #', 'Date', 'Sport/Event', 'Bet Description', 'Stake', 'Odds', 'Potential Return', 'Result', 'Actual Return', 'Notes/Screenshot URL'],
  [1, '08.12.2026', 'Historical match', 'PRIVATE-NOTES', 50, 5.65, 282.5, 'Lost', 0, 'PRIVATE-BOOKMAKER'],
  [2, '', '', '', 50, '', '', 'Pending', 0],
]

test('preserves legacy wagers, ignores placeholders and only serializes public fields', () => {
  const result = buildTracker({ 'Week 1': legacy }, 'America/Los_Angeles')
  assert.equal(result.bets.length, 1)
  assert.equal(result.bets[0].placedAt, '2026-12-08')
  assert.equal(result.bets[0].potentialReturn, 28250)
  assert.equal(result.totals.realised, -5000)
  assert.equal(result.rounds[0].status, 'ended')
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE/)
})

test('links nested groups, preserves blank selection odds and deduplicates migrated bets', () => {
  const result = buildTracker({
    'Week 1': legacy,
    Bets: head('Bets', bet('upgrade', 8, 'Lost', 0, 'Week 1:1'), bet('upgrade', 8, 'Won', 155)),
    'Match Groups': head('Match Groups', ['nested', 'upgrade', 'g', 'Nested same-game multi', 2.5],
      ['g', 'upgrade', '', 'Same-game multi', 5.65], ['cycle', 'upgrade', 'cycle', 'Invalid cycle', 3]),
    Selections: head('Selections', ['s1', 'upgrade', 'nested', 'Selection one', '', 'Void'],
      ['s2', 'upgrade', 'nested', 'Selection two', 1.5, 'Lost'],
      ['s3', 'upgrade', '', 'Independent selection', '', 'Won']),
  })
  assert.equal(result.bets.length, 1)
  const [record] = result.bets
  assert.equal(record.actualReturn, 0)
  assert.equal(record.groups[0].odds, 5.65)
  assert.deepEqual(record.groups[0].groups[0].selections.map(({ odds, status }) => [odds, status]), [[null, 'void'], [1.5, 'lost']])
  assert.equal(record.selections.length, 1)
  assert.equal(result.issues, 2)
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE|upgrade/)
})

test('accounts for cash-outs, partial voids, voids, deposits, withdrawals and pending stakes', () => {
  const result = buildTracker({
    Bets: head('Bets', bet('partial', 1, 'Partially voided', 70), bet('void', 2, 'Void', 50),
      bet('cashout', 3, 'Cash-out', 35), bet('pending', 4, 'Pending', 155), bet('missing', 5, 'Won', '')),
    Transactions: head('Transactions', ['d', '2026-12-01', 'Deposit', 200],
      ['w', '2026-12-02', 'Withdrawal', 25], ['a', '2026-12-03', 'Adjustment', -1.23],
      ['w', '2026-12-02', 'Withdrawal', 25]),
  })
  assert.deepEqual(result.totals, {
    realised: 500, staked: 15000, returned: 15500, pendingStake: 5000,
    deposits: 20000, withdrawals: 2500, adjustments: -123,
  })
  assert.equal(result.issues, 2)
  assert.equal(result.transactions.length, 3)
  assert.equal(result.rounds[0].wins, 0)
})

test('five wins complete a round, a loss ends the next round, and later wins start another', () => {
  const result = buildTracker({ Bets: head('Bets',
    ...[1, 2, 3, 4, 5].map((day) => bet('won' + day, day, 'Won', 150)),
    bet('lost', 6, 'Lost', 0), bet('won7', 7, 'Won', 150)) })
  assert.deepEqual(result.rounds.map(({ status, wins }) => [status, wins]), [['open', 1], ['ended', 0], ['completed', 5]])
  assert.equal(result.bets[0].round, 3)
})

test('a fresh workbook with one pending bet opens round one with no realised activity', () => {
  const result = buildTracker({
    Bets: head('Bets', ['first', '2026-12-09T04:45:00+11:00', 2.5, 72.97, 89.86, 224.67, 'Pending', 224.67]),
  })
  assert.deepEqual(result.rounds, [{
    number: 1, startedAt: '2026-12-08T17:45:00.000Z', endedAt: null,
    wins: 0, count: 0, pending: 1, realised: 0, status: 'open',
  }])
  assert.equal(result.bets[0].round, 1)
  assert.equal(result.bets[0].actualReturn, null)
  assert.deepEqual(result.totals, {
    realised: 0, staked: 0, returned: 0, pendingStake: 250,
    deposits: 0, withdrawals: 0, adjustments: 0,
  })
  assert.deepEqual(buildTracker({ Bets: head('Bets') }).rounds, [])
})

test('a pending bet after a verified loss starts the next sequential round', () => {
  const result = buildTracker({ Bets: head('Bets',
    bet('next', 3, 'Pending', ''),
    bet('before', 1, 'Pending', ''),
    bet('ended', 2, 'Lost', 0),
  ) })
  assert.deepEqual(result.rounds.map(({ number, status, wins, count, pending, realised }) =>
    [number, status, wins, count, pending, realised]), [
    [2, 'open', 0, 0, 1, 0], [1, 'ended', 0, 1, 1, -5000],
  ])
  assert.deepEqual(result.bets.map(({ round }) => round), [2, 1, 1])
})

test('handles invalid dates, date-only legacy rows and Sydney winter and summer offsets', () => {
  assert.equal(sheetDate('2026-12-08 10:00'), '2026-12-07T23:00:00.000Z')
  assert.equal(sheetDate('2026-06-08 10:00'), '2026-06-08T00:00:00.000Z')
  assert.equal(sheetDate('2026-12-08T04:30:00-08:00'), '2026-12-08T12:30:00.000Z')
  assert.equal(sheetDate('2026-10-04T02:30'), null)
  assert.equal(sheetDate('31.02.2026'), null)
  assert.equal(sheetDate(2.5, 'UTC'), '1900-01-01T12:00:00.000Z')
  assert.equal(sheetDate(2, 'America/Los_Angeles'), '1900-01-01')
  assert.equal(dateOrder('2026-12-08'), Date.parse('2026-12-07T13:00:00Z'))
})

test('reads optional group event timestamps without changing legacy groups or accounting dates', () => {
  const result = buildTracker({
    Bets: head('Bets', bet('timed', 8, 'Pending', '')),
    'Match Groups': [
      [...columns['Match Groups'], 'Event At'],
      ['g', 'timed', '', 'Timed group', 2.02, '2026-12-09T07:00:00+11:00'],
      ['n', 'timed', 'g', 'Invalid time', 2.07, 'invalid'],
      ['b', 'timed', '', 'Blank time', 1.81],
    ],
  }, 'America/Los_Angeles')
  const [record] = result.bets
  assert.equal(record.placedAt, '2026-12-08')
  assert.equal(record.groups[0].eventAt, '2026-12-08T20:00:00.000Z')
  assert.equal(record.groups[0].groups[0].eventAt, null)
  assert.equal(record.groups[1].eventAt, null)
  assert.equal(result.issues, 1)
  assert.equal(result.rounds[0].pending, 1)
})

test('loader coalesces concurrent requests, revalidates and preserves last successful sync on failure', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } })
  let time = Date.UTC(2026, 11, 8)
  let stake = 50
  let offline = false
  let metadataReads = 0
  const env = { GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'fake@example.test', private_key: privateKey }) }
  const fakeFetch = async (url, options) => {
    if (url.includes('oauth2')) return Response.json({ access_token: 'test-token', expires_in: 3600 })
    assert.equal(options.headers.Authorization, 'Bearer test-token')
    if (url.includes('fields=')) {
      metadataReads += 1
      if (offline) return new Response('', { status: 503 })
      return Response.json({ properties: { timeZone: 'America/Los_Angeles' }, sheets: [{ properties: { title: 'Week 1' } }] })
    }
    assert.equal(new URL(url).searchParams.get('ranges'), "'Week 1'")
    const values = structuredClone(legacy)
    values[2][4] = stake
    return Response.json({ valueRanges: [{ values }] })
  }
  const load = createTrackerLoader(env, fakeFetch, () => time)
  const [first, same] = await Promise.all([load(), load()])
  assert.equal(same, first)
  assert.equal(metadataReads, 1)
  stake = 100
  assert.equal((await load()).totals.realised, -5000)
  time += 60_001
  const updated = await load()
  assert.equal(updated.totals.realised, -10000)
  offline = true
  time += 60_001
  const stale = await load()
  assert.equal(stale.stale, true)
  assert.equal(stale.syncedAt, updated.syncedAt)
  assert.equal((await load()).stale, true)
  offline = false
  time += 15_001
  assert.equal((await load()).stale, undefined)
})

test('accepts Google JSON and common secret input wrappers', () => {
  const expected = { email: 'test@example.test', privateKey: 'first\nsecond\n' }
  const json = JSON.stringify({ client_email: expected.email, private_key: expected.privateKey })
  for (const value of [json, "'" + json + "'", JSON.stringify(json), 'GOOGLE_SERVICE_ACCOUNT_JSON=' + json, json.replace(/\\n/g, '\n')]) {
    assert.deepEqual(parseServiceAccount(value), expected)
  }
  assert.throws(() => parseServiceAccount('invalid JSON with undisclosed content'), { message: 'credentials_json' })
})
