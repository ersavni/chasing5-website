export const isSettled = (bet) => bet.status !== 'pending' && bet.actualReturn != null
export const settledNet = (bet) => bet.actualReturn - bet.stake

export function settlementSummary(bets) {
  const result = { wins: 0, losses: 0, count: 0, staked: 0, returned: 0, realised: 0 }
  for (const bet of bets) {
    if (!isSettled(bet)) continue
    result.count += 1
    result.wins += Number(bet.status === 'won')
    result.losses += Number(bet.status === 'lost')
    result.staked += bet.stake
    result.returned += bet.actualReturn
    result.realised += settledNet(bet)
  }
  return result
}
