import { isSettled, settledNet } from '../shared/reporting.mjs'

export function roundJourney(data, number) {
  const round = data.rounds.find((item) => item.number === number)
  if (!round) return null

  const stages = Array.from({ length: 5 }, (_, index) => ({
    number: index + 1, records: [], status: 'unreached', realised: null,
  }))
  const associated = data.bets.filter((bet) => bet.round === number)
  // The API returns dated bets newest first, then undated bets in placement order.
  const ordered = [...associated.filter((bet) => bet.placedAt).reverse(), ...associated.filter((bet) => !bet.placedAt)]
  let index = 0
  let realised = null
  for (const bet of ordered) {
    const stage = stages[index]
    const settled = isSettled(bet)
    stage.records.push({
      id: bet.id, status: bet.status, stake: bet.stake, actualReturn: settled ? bet.actualReturn : null,
      potentialReturn: bet.potentialReturn, odds: bet.boostedOdds ?? bet.originalOdds,
    })
    stage.status = bet.status
    if (settled) {
      realised = (realised ?? 0) + settledNet(bet)
      stage.realised = realised
    }
    if (settled && bet.status === 'won') index += 1
  }

  return { round, stages, realised }
}

export function changedSettlements(previous, next) {
  const before = new Map(previous?.stages.flatMap((stage) => stage.records.map((record) => [record.id, record.status])))
  return next.stages.filter((stage) => stage.records.some((record) =>
    record.actualReturn !== null && before.get(record.id) !== record.status,
  )).map((stage) => stage.number)
}
