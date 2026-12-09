export const assumedOdds = 4

export function roundOutcome({ round, stages }) {
  const points = []
  let winningGross = null
  let retained = 0
  let combined = null
  let remainingWins = 0
  let probability = 1
  let hasGap = false

  for (const { number, records } of stages) {
    const settlement = records.find((record) => record.status === 'won' || record.status === 'lost')
    for (const record of records) {
      if (record.actualReturn !== null) points.push({
        id: record.id, stage: number, source: record.status, gross: record.actualReturn, confirmed: true,
      })
    }
    if (settlement?.status === 'lost') break

    if (settlement) {
      winningGross = settlement.actualReturn
    } else if (round.status === 'open' && !hasGap) {
      const pending = records.find((record) => record.status === 'pending')
      const odds = pending ? pending.odds : assumedOdds
      const gross = pending ? pending.potentialReturn
        : winningGross === null ? null : (winningGross - Math.round(winningGross / 10)) * assumedOdds
      if (gross == null || !Number.isSafeInteger(gross)) {
        hasGap = true
        continue
      }
      winningGross = gross
      remainingWins += 1
      probability = odds == null || probability == null ? null : probability / odds
      points.push({ id: 'projected-' + number, stage: number, source: pending ? 'quote' : 'assumed', gross, confirmed: false })
    } else {
      continue
    }

    retained += Math.round(winningGross / 10)
    if (number === 5) combined = winningGross - Math.round(winningGross / 10) + retained
  }

  return {
    points, hasGap, remainingWins,
    probability: combined !== null && remainingWins > 0 ? probability : null,
    combined,
    retained: combined !== null ? retained : null,
  }
}
