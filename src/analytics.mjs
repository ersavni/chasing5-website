import { dayKey, inRange, statuses } from './format.mjs'
import { isSettled, settlementSummary, settledNet } from '../shared/reporting.mjs'

function add(series, label, values) {
  const previous = series.get(label) ?? values.map(() => 0)
  series.set(label, previous.map((value, index) => value + values[index]))
}
const points = (series) => [...series].map(([label, values]) => ({ label, values }))
export function analytics(bets, transactions, from='', to='') {
  const scoped = bets.filter((bet)=>inRange(bet.placedAt, from, to) && isSettled(bet))
  const summary = settlementSummary(scoped)
  const daily = new Map()
  const results = new Map()
  const rounds = new Map()
  const flow = new Map()
  for (const bet of scoped) {
    const day = dayKey(bet.placedAt)
    if (day) add(daily, day, [settledNet(bet), bet.stake, bet.actualReturn])
    add(results, statuses[bet.status], [1])
    if (bet.round) add(rounds, bet.round, [settledNet(bet)])
  }
  for (const entry of transactions) {
    if (entry.type === 'adjustments' || !inRange(entry.recordedAt, from, to)) continue
    add(flow, dayKey(entry.recordedAt), [entry.type === 'deposits' ? entry.amount : 0, entry.type === 'withdrawals' ? entry.amount : 0])
  }
  let realised = 0
  const dates = [...daily].sort(([a],[b])=>a.localeCompare(b))
  return {
    summary,
    cumulative: dates.map(([label,[net]])=>({label,values:[realised+=net]})),
    stakes: dates.map(([label,[,stake,returns]])=>({label,values:[stake,returns]})),
    distribution: points(results),
    roundResults: points(new Map([...rounds].sort(([a],[b])=>a-b))).map(({label,values})=>({label:'Round '+label,values})),
    cashFlow: points(new Map([...flow].sort(([a],[b])=>a.localeCompare(b)))),
    winRate: summary.wins + summary.losses ? summary.wins / (summary.wins + summary.losses) : null,
    roi: summary.staked ? summary.realised / summary.staked : null,
  }
}
