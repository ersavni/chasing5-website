import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analytics } from '../src/analytics.mjs'
import { dayKey, recordDetails } from '../src/format.mjs'

test('analytics uses verified settlements and Sydney placement dates for filters', () => {
  const base = { placedAt:'2026-12-08T14:00:00Z', stake:250, round:1 }
  const bets = [
    { ...base, status:'won', actualReturn:750 },
    { ...base, status:'pending', actualReturn:null, potentialReturn:5000 },
    { ...base, status:'lost', actualReturn:0, placedAt:'2026-12-10' },
    { ...base, status:'won', actualReturn:null },
  ]
  const transactions = [
    { recordedAt:'2026-12-09', type:'deposits', amount:400 },
    { recordedAt:'2026-12-09', type:'withdrawals', amount:100 },
    { recordedAt:'2026-12-09', type:'adjustments', amount:900 },
  ]
  assert.equal(dayKey(base.placedAt),'2026-12-09')
  const filtered = analytics(bets,transactions,'2026-12-09','2026-12-09')
  assert.equal(filtered.summary.count,1)
  assert.equal(filtered.winRate,1)
  assert.equal(filtered.roi,2)
  assert.deepEqual(filtered.cumulative,[{label:'2026-12-09',values:[500]}])
  assert.deepEqual(filtered.cashFlow,[{label:'2026-12-09',values:[400,100]}])
  assert.deepEqual(analytics(bets,[]).cumulative.map(row=>row.values[0]),[500,250])
  assert.deepEqual(analytics([bets[1]],[]).cumulative,[])
  assert.equal(analytics([bets[1]],[]).roi,null)
})

test('nested group and selection names are available to archive search', () => {
  const selection = { title:'Player selection' }
  const nested = { title:'Nested group', groups:[], selections:[selection] }
  const group = { title:'Top-level event', groups:[nested], selections:[] }
  const record = recordDetails({ groups:[group], selections:[] })
  assert.deepEqual(record.groups,[group,nested])
  assert.deepEqual(record.selections,[selection])
})
