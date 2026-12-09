import assert from 'node:assert/strict'
import test from 'node:test'
import { buildTracker, columns } from '../server/tracker.mjs'
import { changedSettlements, roundJourney } from '../src/round-journey.mjs'

function snapshot(records, syncedAt) {
  const bets = records.map(([status, actualReturn, stake = 50], index) => [
    'bet-' + index, '2026-12-0' + (index + 1), stake, 2, '', 100, status, actualReturn, '', '',
  ])
  return buildTracker({
    Bets: [columns.Bets, ...bets],
    Transactions: [columns.Transactions, ['deposit', '2026-12-01', 'Deposit', 150]],
  }, 'Australia/Sydney', syncedAt)
}

test('pending and incomplete settlements never report quoted returns or realised P/L', () => {
  const data = snapshot([['Pending', 100], ['Won', '']])
  const journey = roundJourney(data, 1)
  assert.equal(journey.stages.length, 5)
  assert.equal(journey.realised, null)
  assert.equal(journey.stages[0].status, 'pending')
  assert.deepEqual(journey.stages[0].records.map(({ stake, actualReturn }) => [stake, actualReturn]), [[5000, null]])
  assert.equal(journey.stages[1].status, 'unreached')
})

test('voids, partial voids and cash-outs preserve the stage and use actual credits', () => {
  const data = snapshot([['Void', 50], ['Partially voided', 40], ['Cash-out', 65], ['Won', 93], ['Pending', '']])
  const journey = roundJourney(data, 1)
  assert.deepEqual(journey.stages.map((stage) => stage.status), ['won', 'pending', 'unreached', 'unreached', 'unreached'])
  assert.deepEqual(journey.stages[0].records.map(({ actualReturn }) => actualReturn), [5000, 4000, 6500, 9300])
  assert.equal(journey.stages[0].realised, 4800)
  assert.equal(journey.realised, journey.round.realised)
  assert.equal(journey.round.wins, 1)
})

test('losses close the journey with the recorded return and preserve history when another round starts', () => {
  const data = snapshot([['Won', 95], ['Lost', 0], ['Pending', '', 10]])
  const closed = roundJourney(data, 1)
  const current = roundJourney(data, 2)
  assert.equal(closed.round.status, 'ended')
  assert.equal(closed.stages[1].records[0].actualReturn, 0)
  assert.equal(closed.stages[1].realised, -500)
  assert.equal(closed.stages[2].status, 'unreached')
  assert.equal(current.round.status, 'open')
  assert.equal(current.stages[0].status, 'pending')
  assert.equal(current.realised, null)
  assert.equal(data.rounds[0].number, 2)
})

test('five confirmed wins complete the five stages and the next record starts a new journey', () => {
  const data = snapshot([...Array.from({ length: 5 }, () => ['Won', 100]), ['Pending', '']])
  const journey = roundJourney(data, 1)
  assert.equal(journey.round.status, 'completed')
  assert.deepEqual(journey.stages.map((stage) => stage.realised), [5000, 10000, 15000, 20000, 25000])
  assert.equal(roundJourney(data, 2).stages[0].status, 'pending')
})

test('automatic snapshots animate newly confirmed settlement statuses once', () => {
  const before = roundJourney(snapshot([['Won', 95], ['Pending', '']], '2026-12-08T00:00:00Z'), 1)
  const settled = roundJourney(snapshot([['Won', 95], ['Lost', 0]], '2026-12-08T00:01:00Z'), 1)
  const refreshed = roundJourney(snapshot([['Won', 95], ['Lost', 0]], '2026-12-08T00:02:00Z'), 1)
  assert.deepEqual(changedSettlements(before, settled), [2])
  assert.deepEqual(changedSettlements(settled, refreshed), [])
  const corrected = roundJourney(snapshot([['Won', 96], ['Lost', 0]], '2026-12-08T00:03:00Z'), 1)
  assert.deepEqual(changedSettlements(refreshed, corrected), [])
  assert.equal(corrected.realised, -400)
})
