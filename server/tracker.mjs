import { createHash } from 'node:crypto'
import { dateOrder, sheetDate } from './dates.mjs'
import { isSettled, settledNet } from '../shared/reporting.mjs'

const text = (value) => String(value ?? '').trim()
const key = (value) => text(value).toLowerCase().replace(/[^a-z0-9]/g, '')
const publicId = (id) => createHash('sha256').update(id).digest('hex').slice(0, 24)
const statuses = new Map([
  ['pending', 'pending'], ['won', 'won'], ['lost', 'lost'], ['void', 'void'],
  ['partiallyvoided', 'partially-voided'], ['cashout', 'cash-out'], ['cashedout', 'cash-out'],
])
const status = (value) => statuses.get(key(value))
const transactionTypes = new Map([['deposit', 'deposits'], ['withdrawal', 'withdrawals'], ['adjustment', 'adjustments']])
const amount = (value, signed = false) => {
  const raw = text(value).replace(/^\$/, '').replace(/,(?=\d{3}(?:[,.]|$))/g, '')
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return null
  const result = Math.round(Number(raw) * 100)
  return Number.isSafeInteger(result) && (signed || Number(raw) >= 0) ? result : null
}
const odds = (value) => {
  const result = Number(text(value))
  return Number.isFinite(result) && result >= 1 ? result : null
}

export const columns = {
  Bets: ['Bet ID', 'Placed At', 'Stake', 'Original Odds', 'Boosted Odds', 'Potential Return', 'Status', 'Actual Return', 'Public Title', 'Legacy Key'],
  'Match Groups': ['Group ID', 'Bet ID', 'Parent Group ID', 'Public Title', 'Odds'],
  Selections: ['Selection ID', 'Bet ID', 'Group ID', 'Public Title', 'Odds', 'Status'],
  Transactions: ['Transaction ID', 'Recorded At', 'Type', 'Amount'],
}

function rows(values, headers, optionalHeaders = []) {
  if (!values.some((row) => row.some((cell) => text(cell)))) return []
  const required = headers.map(key)
  const header = values.findIndex((row) => required.every((name) => row.some((cell) => key(cell) === name)))
  if (header < 0) throw new Error('Sheet headers missing')
  const fields = [...required, ...optionalHeaders.map(key)]
  const indices = fields.map((name) => values[header].findIndex((cell) => key(cell) === name))
  return values.slice(header + 1)
    .map((row) => Object.fromEntries(fields.map((name, index) => [name, row[indices[index]]])))
    .filter((row) => Object.values(row).some((cell) => text(cell)))
}

function legacyRows(tabs) {
  return Object.entries(tabs).filter(([title]) => /^Week \d+$/i.test(title)).flatMap(([title, values]) =>
    rows(values, ['Bet #', 'Date', 'Sport/Event', 'Stake', 'Odds', 'Potential Return', 'Result', 'Actual Return'])
      .filter((row) => row.bet && (text(row.date) || text(row.sportevent) || text(row.odds) ||
        (text(row.result) && status(row.result) !== 'pending')))
      .map((row) => ({
        betid: title + ':' + row.bet, placedat: row.date, stake: row.stake,
        originalodds: row.odds, potentialreturn: row.potentialreturn, status: row.result,
        actualreturn: row.actualreturn, publictitle: row.sportevent, legacy: true,
      })))
}

function calculate(bets, transactions) {
  const totals = { realised: 0, staked: 0, returned: 0, pendingStake: 0, deposits: 0, withdrawals: 0, adjustments: 0 }
  for (const entry of transactions) totals[entry.type] += entry.amount
  const rounds = []
  let round
  for (const bet of bets) {
    const pending = bet.status === 'pending'
    if (!pending && !isSettled(bet)) continue
    if (!round) {
      round = { number: rounds.length + 1, startedAt: bet.placedAt, endedAt: null, wins: 0, count: 0, pending: 0, realised: 0, status: 'open' }
      rounds.push(round)
    }
    bet.round = round.number
    if (pending) {
      totals.pendingStake += bet.stake
      round.pending += 1
      continue
    }
    const net = settledNet(bet)
    totals.realised += net
    totals.staked += bet.stake
    totals.returned += bet.actualReturn
    round.count += 1
    round.realised += net
    if (bet.status === 'won') round.wins += 1
    if (bet.status === 'lost' || round.wins === 5) {
      round.status = bet.status === 'lost' ? 'ended' : 'completed'
      round.endedAt = bet.placedAt
      round = null
    }
  }
  return { totals, rounds: rounds.reverse() }
}

export function buildTracker(tabs, zone, syncedAt = new Date().toISOString()) {
  let issues = 0
  const table = (name, optionalHeaders) => tabs[name] ? rows(tabs[name], columns[name], optionalHeaders) : []
  const bets = new Map()
  const superseded = new Set()
  const addBet = (row) => {
    const id = text(row.betid)
    const stake = amount(row.stake)
    const result = status(row.status)
    const placedAt = sheetDate(row.placedat, zone)
    if (!id || stake === null || !result || bets.has(id) || (!placedAt && !row.legacy)) {
      issues += 1
      return
    }
    const recorded = amount(row.actualreturn)
    const actualReturn = result === 'pending' ? null : recorded
    if (!placedAt || (result !== 'pending' && actualReturn === null)) issues += 1
    bets.set(id, {
      id: publicId(id), title: text(row.publictitle) || 'Bet', placedAt, stake, status: result,
      originalOdds: odds(row.originalodds), boostedOdds: odds(row.boostedodds),
      potentialReturn: amount(row.potentialreturn), actualReturn, groups: [], selections: [],
    })
    if (text(row.legacykey)) superseded.add(text(row.legacykey))
  }
  table('Bets').forEach(addBet)
  for (const row of legacyRows(tabs)) {
    if (!superseded.has(row.betid)) addBet(row)
  }

  const groups = new Map()
  for (const row of table('Match Groups', ['Event At'])) {
    const id = text(row.groupid)
    const bet = bets.get(text(row.betid))
    if (!id || !bet || groups.has(id) || !text(row.publictitle)) {
      issues += 1
      continue
    }
    const eventAt = sheetDate(row.eventat, zone)
    if (text(row.eventat) && !eventAt) issues += 1
    groups.set(id, { bet, parent: text(row.parentgroupid), data: {
      id: publicId(id), title: text(row.publictitle), odds: odds(row.odds), eventAt, groups: [], selections: [],
    } })
  }
  const attached = new Set()
  for (const [id, group] of groups) {
    let cursor = group
    const chain = new Set([group])
    while (cursor?.parent) {
      cursor = groups.get(cursor.parent)
      if (!cursor || cursor.bet !== group.bet || chain.has(cursor)) break
      chain.add(cursor)
    }
    if (!cursor || cursor.parent) {
      issues += 1
      continue
    }
    const siblings = group.parent ? groups.get(group.parent).data.groups : group.bet.groups
    siblings.push(group.data)
    attached.add(id)
  }

  const selectionIds = new Set()
  for (const row of table('Selections')) {
    const id = text(row.selectionid)
    const bet = bets.get(text(row.betid))
    const groupId = text(row.groupid)
    const group = groups.get(groupId)
    const result = text(row.status) ? status(row.status) : null
    if (!id || !bet || !text(row.publictitle) || selectionIds.has(id) ||
      (groupId && (!attached.has(groupId) || group?.bet !== bet)) || result === undefined) {
      issues += 1
      continue
    }
    selectionIds.add(id)
    const target = group ? group.data.selections : bet.selections
    target.push({ id: publicId(id), title: text(row.publictitle), odds: odds(row.odds), status: result })
  }

  const transactions = new Map()
  for (const row of table('Transactions')) {
    const id = text(row.transactionid)
    const type = transactionTypes.get(key(row.type))
    const value = amount(row.amount, type === 'adjustments')
    const recordedAt = sheetDate(row.recordedat, zone)
    if (!id || transactions.has(id) || !type || value === null || !recordedAt) {
      issues += 1
      continue
    }
    transactions.set(id, { id: publicId(id), recordedAt, type, amount: value })
  }
  const chronological = [...bets.values()].sort((a, b) => dateOrder(a.placedAt) - dateOrder(b.placedAt))
  const ledger = [...transactions.values()].sort((a, b) => dateOrder(b.recordedAt) - dateOrder(a.recordedAt))
  const summary = calculate(chronological, ledger)
  const newest = chronological.filter((bet) => bet.placedAt).reverse()
  return {
    syncedAt, issues, ...summary, bets: [...newest, ...chronological.filter((bet) => !bet.placedAt)],
    transactions: ledger,
  }
}
