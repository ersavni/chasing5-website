export const pages = {
  '/': ['Overview', 'Chasing5 sports records, current round and financial overview.'],
  '/rounds': ['Rounds', 'See current and historical Chasing5 rounds and recorded results.'],
  '/bets': ['Bet archive', 'Search and filter documented Chasing5 bets and selections.'],
  '/analytics': ['Analytics', 'Explore realised performance, settlement history and recorded cash flow.'],
  '/transactions': ['Transactions', 'Review recorded deposits, withdrawals and adjustments.'],
  '/about': ['About Chasing5', 'See how the Chasing5 records, accounting and synchronisation work.'],
  '/responsible-gambling': ['Responsible gambling', 'Understand gambling risks and find Australian support.'],
}
export const detailPages = {
  '/rounds/detail': ['Round record', 'View the recorded bets and financial results from a Chasing5 round.'],
  '/bets/detail': ['Bet record', 'Review a recorded Chasing5 bet, match groups and individual selections.'],
}
export const origin = 'https://www.chasing5.com'
export const titleFor = (title) => title + ' | Chasing5'
export const detailPattern = /^\/(rounds|bets)\/([\w-]+)\/?$/
