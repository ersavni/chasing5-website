import { useEffect, useState } from 'react'
import logo from './assets/chasing5-logo.png'
import './App.css'

const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' })
const sydneyDate = new Intl.DateTimeFormat('en-AU', {
  timeZone: 'Australia/Sydney', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
})
const calendarDate = new Intl.DateTimeFormat('en-AU', {
  timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric',
})
const cash = (cents) => cents == null ? '—' : money.format(cents / 100)
const date = (value) => value ? (value.length === 10 ? calendarDate : sydneyDate).format(new Date(value)) : 'Date unavailable'
const price = (value) => value == null ? '' : new Intl.NumberFormat('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 6 }).format(value)
const labels = {
  pending: 'Pending', won: 'Won', lost: 'Lost', void: 'Void', 'partially-voided': 'Partially voided',
  'cash-out': 'Cash-out', open: 'In progress', ended: 'Ended', completed: 'Completed',
}
const pendingLabel = (count) => count + (count === 1 ? ' pending bet' : ' pending bets')
const entries = { deposits: 'Deposit', withdrawals: 'Withdrawal', adjustments: 'Adjustment' }

function Status({ value }) {
  return value && <span className={'badge ' + value}>{labels[value]}</span>
}

function Metrics({ items }) {
  return <dl className="metrics">{items.map(([name, value]) => (
    <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
  ))}</dl>
}

function Selections({ rows }) {
  return rows.length > 0 && <ul className="selections">{rows.map((row) => (
    <li key={row.id}><span>{row.title}</span><span>{price(row.odds)}</span><Status value={row.status} /></li>
  ))}</ul>
}

function Group({ group }) {
  return <div className="group">
    <div className="group-title">
      <div><strong>{group.title}</strong>
        {group.eventAt && <time dateTime={group.eventAt}>{date(group.eventAt)}</time>}
      </div>
      {group.odds != null && <span>Group odds {price(group.odds)}</span>}
    </div>
    <Selections rows={group.selections} />
    {group.groups.map((child) => <Group key={child.id} group={child} />)}
  </div>
}

function Bet({ bet }) {
  return <details className="bet" id={'bet-' + bet.id}>
    <summary>
      <span className="bet-title"><strong>{bet.title}</strong><small>{date(bet.placedAt)}{bet.round && ' · Round ' + bet.round}</small></span>
      <span className="bet-money"><small>Stake</small>{cash(bet.stake)}</span>
      <span className="bet-money"><small>Actual return</small>{cash(bet.actualReturn)}</span>
      <Status value={bet.status} />
      <span className="chevron" aria-hidden="true" />
    </summary>
    <div className="bet-details">
      <Metrics items={[
        ['Original odds', price(bet.originalOdds) || '—'],
        ['Boosted odds', price(bet.boostedOdds) || '—'],
        ['Quoted return', cash(bet.potentialReturn)],
        ['Round', bet.round ?? '—'],
      ]} />
      {bet.groups.map((group) => <Group key={group.id} group={group} />)}
      <Selections rows={bet.selections} />
      {!bet.groups.length && !bet.selections.length && <p className="muted">No selections recorded.</p>}
    </div>
  </details>
}

function Dashboard({ data }) {
  const { totals, bets, rounds, transactions } = data
  const active = rounds.find((round) => round.status === 'open')
  const activeBets = active ? bets.filter((bet) => bet.round === active.number) : []
  const wins = active?.wins ?? 0
  return <>
    <section id="tracker" className="overview" aria-label="Financial overview">
      <div className="card primary">
        <p>Realised profit / loss</p>
        <strong className={totals.realised < 0 ? 'negative' : 'positive'}>{cash(totals.realised)}</strong>
        <Metrics items={[
          ['Settled stakes', cash(totals.staked)], ['Actual returns', cash(totals.returned)], ['Pending stakes', cash(totals.pendingStake)],
        ]} />
      </div>
      <div className="card progress">
        <p>Current round</p>
        <strong>{active ? 'Round ' + active.number : 'No open round'}</strong>
        {active && <>
          <Status value={active.status} />
          <div className="steps" aria-hidden="true">{[1, 2, 3, 4, 5].map((step) => <span key={step} className={step <= wins ? 'filled' : ''}>{step}</span>)}</div>
          <small>{wins} of 5 settled wins · {pendingLabel(active.pending)}</small>
          <ul className="round-bets">{activeBets.map((bet) => (
            <li key={bet.id}><a href={'#bet-' + bet.id}>{bet.title}</a></li>
          ))}</ul>
        </>}
      </div>
    </section>
    <div className="cashflow">
      {[['Deposits', totals.deposits], ['Withdrawals', totals.withdrawals], ['Adjustments', totals.adjustments]].map(([label, value]) => (
        <div className="card" key={label}><p>{label}</p><strong>{cash(value)}</strong></div>
      ))}
    </div>
    <section id="history">
      <div className="section-title"><h2>Bet history</h2><span>{bets.length} {bets.length === 1 ? 'record' : 'records'}</span></div>
      {bets.length ? <div className="card records">{bets.map((bet) => <Bet key={bet.id} bet={bet} />)}</div> :
        <p className="card empty">No bets have been recorded yet.</p>}
    </section>
    <section id="rounds">
      <div className="section-title"><h2>Rounds</h2><span>{rounds.filter((round) => round.status === 'completed').length} completed</span></div>
      {rounds.length ? <ul className="card records flat-list">{rounds.map((round) => (
        <li key={round.number}><div><strong>Round {round.number}</strong><small>{date(round.startedAt)}{round.endedAt && round.endedAt !== round.startedAt && ' – ' + date(round.endedAt)}</small></div>
          <span>{round.wins} / 5 wins{round.pending > 0 && <small>{pendingLabel(round.pending)}</small>}</span>
          <span>{cash(round.realised)}</span><Status value={round.status} /></li>
      ))}</ul> : <p className="card empty">No rounds have been recorded yet.</p>}
    </section>
    <section id="ledger">
      <div className="section-title"><h2>Transaction ledger</h2></div>
      {transactions.length ? <ul className="card records flat-list ledger">{transactions.map((entry) => (
        <li key={entry.id}><div><strong>{entries[entry.type]}</strong><small>{date(entry.recordedAt)}</small></div>
          <span>{cash(entry.type === 'withdrawals' ? -entry.amount : entry.amount)}</span></li>
      ))}</ul> : <p className="card empty">No deposits, withdrawals or adjustments have been recorded yet.</p>}
    </section>
  </>
}

export default function App() {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function refresh() {
      try {
        const response = await fetch('/api/tracker', { signal: controller.signal, cache: 'no-store' })
        if (!response.ok) throw new Error('Tracker unavailable')
        const next = await response.json()
        if (!controller.signal.aborted) {
          setData(next)
          setFailed(false)
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 60_000)
      }
    }
    refresh()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [attempt])

  return <>
    <header><nav className="shell" aria-label="Main navigation">
      <a className="brand" href="#home"><img src={logo} alt="" width="42" height="42" />CHASING <b>5</b></a>
      <div className="links"><a href="#tracker">Overview</a><a href="#history">Bet history</a><a href="#rounds">Rounds</a><a href="#ledger">Ledger</a></div>
    </nav></header>
    <main id="home" className="shell">
      <div className="intro">
        <div><h1>Historical tracker</h1><p>Bet history, round results and financial activity.</p></div>
        {data && <p className="sync"><span className={data.stale || failed ? 'offline' : ''} />
          Last synchronised <time dateTime={data.syncedAt}>{date(data.syncedAt)}</time></p>}
      </div>
      {(failed || data?.stale) && <div className="card notice" role="status">
        <span>{data ? 'Live sync is unavailable. Showing the last synchronised records.' : 'The tracker is temporarily unavailable.'}</span>
        <button type="button" onClick={() => setAttempt((value) => value + 1)}>Retry</button>
      </div>}
      {data?.issues > 0 && <p className="card notice" role="status">Some spreadsheet records need review. Totals reflect verified amounts.</p>}
      {!data && !failed && <p className="card empty" role="status">Loading tracker records…</p>}
      {data && <Dashboard data={data} />}
      <section id="rules" className="archive">
        <h2>Trial run archive</h2>
        <details className="card bet"><summary><strong>The One Point Heartbreak</strong><span className="chevron" aria-hidden="true" /></summary>
          <div className="bet-details"><p>This exhibition run predates the official tracker and is excluded from official totals.</p>
            <ol><li>{cash(5000)} → {cash(21000)}</li><li>{cash(21000)} → {cash(113400)}</li>
              <li>{cash(113400)} → {cash(443400)}</li><li>Lost by 1 point</li></ol>
          </div>
        </details>
      </section>
    </main>
    <footer className="shell">Chasing 5 <span>AUD · Australia/Sydney</span></footer>
  </>
}
