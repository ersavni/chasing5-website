export const SYDNEY = 'Australia/Sydney'
const formatters = new Map()

function localInstant(iso, zone) {
  const target = Date.parse(iso + 'Z')
  if (!Number.isFinite(target) || new Date(target).toISOString().slice(0, 19) !== iso) return null
  if (!formatters.has(zone)) {
    formatters.set(zone, new Intl.DateTimeFormat('sv-SE', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }))
  }
  const formatter = formatters.get(zone)
  let instant = target
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const local = formatter.format(instant).replace(' ', 'T')
    if (local === iso) return new Date(instant).toISOString()
    instant += target - Date.parse(local + 'Z')
  }
  return null
}

export function sheetDate(value, zone = SYDNEY) {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 2 && value < 2_958_466) {
    const serial = new Date(Date.UTC(1899, 11, 30) + Math.round(value * 86400) * 1000)
    if (Number.isInteger(value)) return serial.toISOString().slice(0, 10)
    return localInstant(serial.toISOString().slice(0, 19), zone)
  }
  let text = String(value ?? '').trim()
  const legacy = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text)
  if (legacy) text = [legacy[3], legacy[2], legacy[1]].join('-')
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const utc = Date.parse(text)
    return Number.isFinite(utc) && new Date(utc).toISOString().slice(0, 10) === text ? text : null
  }
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})?$/.exec(text)
  if (!match || !sheetDate(match[1])) return null
  const clock = match[2] + (match[3] ?? ':00')
  if (+clock.slice(0, 2) > 23 || +clock.slice(3, 5) > 59 || +clock.slice(6) > 59) return null
  const iso = match[1] + 'T' + clock
  if (!match[5]) {
    const local = localInstant(iso, zone)
    return local && match[4] ? local.replace(/\.000Z$/, match[4].padEnd(4, '0') + 'Z') : local
  }
  const instant = Date.parse(iso + (match[4] ?? '') + match[5])
  return Number.isFinite(instant) ? new Date(instant).toISOString() : null
}

export function dateOrder(date) {
  return date ? Date.parse(date.length === 10 ? localInstant(date + 'T00:00:00', SYDNEY) : date) : Infinity
}
