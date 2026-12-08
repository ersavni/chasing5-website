const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', currencyDisplay: 'narrowSymbol' })
const oddsFormat = new Intl.NumberFormat('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 6 })
const sydney = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })
const calendar = new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
const dateInput = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit', day: '2-digit' })
export const cash = (value) => value == null ? '—' : money.format(value / 100)
export const odds = (value) => value == null ? '—' : oddsFormat.format(value)
export const formatDate = (value) => value ? (value.length === 10 ? calendar : sydney).format(new Date(value)) : 'Date unavailable'
export const dayKey = (value) => {
  if (!value || value.length === 10) return value
  const fields = Object.fromEntries(dateInput.formatToParts(new Date(value)).map(({ type, value }) => [type, value]))
  return [fields.year, fields.month, fields.day].join('-')
}
export const inRange = (value, from, to) => {
  const day = dayKey(value)
  return (!from || (day && day >= from)) && (!to || (day && day <= to))
}
export const statuses = { pending:'Pending', won:'Won', lost:'Lost', void:'Void', 'partially-voided':'Partially voided', 'cash-out':'Cash-out', open:'In progress', ended:'Ended', completed:'Completed' }
export const transactionNames = { deposits:'Deposit', withdrawals:'Withdrawal', adjustments:'Adjustment' }
export function flattenGroups(groups) {
  return groups.flatMap((group) => [group, ...flattenGroups(group.groups)])
}
export function recordDetails(bet) {
  const groups = flattenGroups(bet.groups)
  return { groups, selections: [...bet.selections, ...groups.flatMap((group) => group.selections)] }
}
