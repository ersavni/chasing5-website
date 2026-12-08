import { useState } from 'react'
import { Link } from './navigation.jsx'
import { cash, inRange, recordDetails, statuses, transactionNames } from './format.mjs'
import { BetCard, BetGroups, BetList, BetMetrics, DateFields, Empty, Icon, MetricCards, PageHeading, RoundCard, SectionHeading, Status, Time } from './components.jsx'
import { settlementSummary } from '../shared/reporting.mjs'
import { analytics } from './analytics.mjs'
import { Chart } from './Chart.jsx'
import logo from './assets/chasing5-logo.png'

const roundBets = (bets,number) => bets.filter((bet)=>bet.round === number)
const percent = (value) => value == null ? '—' : new Intl.NumberFormat('en-AU',{style:'percent',maximumFractionDigits:1}).format(value)
const positive = (number) => number < 0 ? 'down' : 'accent'

export function Overview({ data }) {
  const { totals, rounds, bets } = data
  const summary = settlementSummary(bets)
  const current = rounds.find((round)=>round.status === 'open')
  const latest = bets[0]
  const pending = bets.filter((bet)=>bet.status==='pending').length
  return <>
    <section className="hero panel">
      <div className="hero-content"><h1 tabIndex={-1}>Performance<br/>overview<span>.</span></h1>
        <p>Recorded bets, round results and financial activity in one place.</p>
        <Link to="/bets" className="primary-link">Explore bet archive <Icon name="arrow" size={18}/></Link>
      </div>
      <div className="hero-art" aria-hidden="true"><div className="orbit outer"/><div className="orbit inner"/><img src={logo} alt="" width="235" height="235"/></div>
    </section>
    <MetricCards cards={[
      ['Realised P/L',cash(totals.realised),'Settled returns less settled stakes','activity',positive(totals.realised)],
      ['Pending stakes',cash(totals.pendingStake),pending+(pending===1?' pending record':' pending records'),'wallet'],
      ['Recorded bets',bets.length,summary.wins+' won · '+summary.losses+' lost','bets'],
      ['Recorded deposits',cash(totals.deposits),'Withdrawals '+cash(totals.withdrawals),'transactions'],
    ]}/>
    <div className="dashboard-grid">
      <section><SectionHeading title="Current round" to="/rounds" action="Round journal"/>
        {current ? <RoundCard round={current} bets={roundBets(bets,current.number)} compact/> : <div className="panel"><Empty title="No round in progress">A round begins when a bet is recorded.</Empty></div>}
      </section>
      <section><SectionHeading title="Latest bet" to="/bets" action="Bet archive"/>
        {latest ? <BetCard bet={latest}/> : <div className="panel"><Empty title="No bets recorded"/></div>}
      </section>
    </div>
    <div className="dashboard-grid">
      <section><SectionHeading title="Recent activity" to="/bets" action="All records"/>
        <div className="panel">{bets.length ? <BetList bets={bets.slice(0,4)}/> : <Empty title="No recorded activity"/>}</div>
      </section>
      <section><SectionHeading title="Financial performance" to="/analytics" action="Explore analytics"/>
        <Chart title="Cumulative realised P/L" rows={analytics(bets, data.transactions).cumulative.slice(-14)} series={['Realised P/L']} line/>
      </section>
    </div>
  </>
}
export function Rounds({ data }) {
  const current = data.rounds.find((round)=>round.status==='open')
  const previous = data.rounds.filter((round)=>round.status!=='open')
  return <>
    <PageHeading title="Rounds" description="A journal of current and completed sequences of recorded bets."/>
    <SectionHeading title="Current round"/>
    {current ? <RoundCard round={current} bets={roundBets(data.bets,current.number)}/> : <div className="panel"><Empty title="No round in progress"/></div>}
    <SectionHeading title="Previous rounds"/>
    {previous.length ? <div className="round-grid">{previous.map(round=><RoundCard key={round.number} round={round} bets={roundBets(data.bets,round.number)}/>)}</div> : <div className="panel"><Empty title="No previous rounds">A round appears here after a loss or five recorded wins.</Empty></div>}
  </>
}
export function RoundDetail({ data, id }) {
  const round = data.rounds.find((round)=>String(round.number)===id)
  if (!round) return <Missing title="Round unavailable" to="/rounds" label="Back to rounds"/>
  const associated = roundBets(data.bets,round.number)
  const bets = [...associated.filter(bet=>bet.placedAt).reverse(), ...associated.filter(bet=>!bet.placedAt)]
  return <>
    <Back to="/rounds">All rounds</Back>
    <PageHeading title={'Round '+round.number} description="Round results and associated bets in placement order."/>
    <RoundCard round={round} bets={bets} detail/>
    <SectionHeading title="Recorded bets"/>
    <div className="panel"><BetList bets={bets}/></div>
  </>
}
function Back({ to, children }) {
  return <Link className="back-link" to={to}><Icon name="arrow" size={16}/>{children}</Link>
}
export function Missing({ title='Page unavailable', to='/', label='Back to overview' }) {
  return <><PageHeading title={title} description="The requested record or page could not be found."/><Link className="primary-link" to={to}>{label}</Link></>
}
export function Bets({ data }) {
  const [query,setQuery] = useState('')
  const [status,setStatus] = useState('')
  const [round,setRound] = useState('')
  const [from,setFrom] = useState('')
  const [to,setTo] = useState('')
  const [sort,setSort] = useState('newest')
  const term = query.trim().toLowerCase()
  const results = data.bets.filter(bet=>{
    if (!inRange(bet.placedAt,from,to) || (status && bet.status!==status) || (round && String(bet.round)!==round)) return false
    if (!term) return true
    const {groups,selections}=recordDetails(bet)
    return [bet,...groups,...selections].some(record=>record.title.toLowerCase().includes(term))
  })
  if (sort==='oldest') results.reverse()
  return <><PageHeading title="Bet archive" description="Find documented bets, match groups and selection results."/>
    <div className="panel filters">
      <label className="search">Search<input type="search" value={query} placeholder="Event or selection" onChange={e=>setQuery(e.target.value)}/></label>
      <DateFields {...{from,to,setFrom,setTo}}/>
      <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{['pending','won','lost','void','partially-voided','cash-out'].map(value=><option key={value} value={value}>{statuses[value]}</option>)}</select></label>
      <label>Round<select value={round} onChange={e=>setRound(e.target.value)}><option value="">All rounds</option>{data.rounds.map(r=><option key={r.number} value={r.number}>Round {r.number}</option>)}</select></label>
      <label>Sort by<select value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
      <button className="quiet-button" onClick={()=>{setQuery('');setStatus('');setRound('');setFrom('');setTo('');setSort('newest')}}>Reset filters</button>
    </div>
    <p className="result-count" role="status">{results.length} {results.length===1?'record':'records'}</p>
    <div className="stack">{results.length ? results.map(bet=><BetCard key={bet.id} bet={bet}/>) : <div className="panel"><Empty title={data.bets.length?'No matching bets':'No bets recorded'} icon="bets"/></div>}</div>
  </>
}
export function BetDetail({ data, id }) {
  const bet = data.bets.find(bet=>bet.id===id)
  if (!bet) return <Missing title="Bet unavailable" to="/bets" label="Back to archive"/>
  return <><Back to="/bets">Bet archive</Back>
    <PageHeading title={bet.title} description={<><Time value={bet.placedAt}/>{bet.round && <> · <Link to={'/rounds/'+bet.round}>Round {bet.round}</Link></>}</>} action={<Status value={bet.status}/>}/>
    <section className="panel padded"><h2>Recorded amounts</h2><BetMetrics bet={bet}/></section>
    <SectionHeading title="Match groups and selections"/><BetGroups bet={bet}/>
  </>
}
export function Analytics({ data }) {
  const [from,setFrom]=useState('')
  const [to,setTo]=useState('')
  const result=analytics(data.bets,data.transactions,from,to)
  return <><PageHeading title="Analytics" description="Explore verified settlements and recorded financial activity."/>
    <div className="panel filters"><DateFields {...{from,to,setFrom,setTo}}/><button className="quiet-button" onClick={()=>{setFrom('');setTo('')}}>Reset dates</button></div>
    <MetricCards cards={[
      ['Settled win rate',percent(result.winRate),'Wins ÷ recorded wins and losses','activity'],
      ['Settled ROI',percent(result.roi),'Realised P/L ÷ settled stakes','analytics'],
      ['Verified settlements',result.summary.count,'Records with a credited amount','bets'],
    ]}/>
    <div className="dashboard-grid">
      <Chart title="Cumulative realised P/L" rows={result.cumulative} series={['Realised P/L']} line/>
      <Chart title="Stakes and credited returns" rows={result.stakes} series={['Settled stakes','Actual returns']}/>
      <Chart title="Settled result distribution" rows={result.distribution} series={['Results']} currency={false}/>
      <Chart title="Performance by round" rows={result.roundResults} series={['Realised P/L']}/>
      <Chart title="Deposits and withdrawals" rows={result.cashFlow} series={['Deposits','Withdrawals']} empty="No deposits or withdrawals in this range."/>
    </div>
  </>
}
export function Transactions({ data }) {
  const [from,setFrom]=useState('')
  const [to,setTo]=useState('')
  const [type,setType]=useState('')
  const rows=data.transactions.filter(row=>(!type||row.type===type)&&inRange(row.recordedAt,from,to))
  const t=data.totals
  return <><PageHeading title="Transactions" description="Recorded deposits, withdrawals and adjustments in AUD."/>
    <MetricCards cards={[
      ['Recorded deposits',cash(t.deposits),null,'transactions'],['Recorded withdrawals',cash(t.withdrawals),null,'transactions'],
      ['Adjustments',cash(t.adjustments),null,'wallet'],['Total recorded stakes',cash(t.staked+t.pendingStake),'Includes '+cash(t.pendingStake)+' pending','bets'],
      ['Actual settled returns',cash(t.returned),null,'activity'],['Realised P/L',cash(t.realised),null,'analytics',positive(t.realised)],
    ]}/>
    <SectionHeading title="Transaction history"/>
    <div className="panel filters"><DateFields {...{from,to,setFrom,setTo}}/>
      <label>Type<select value={type} onChange={e=>setType(e.target.value)}><option value="">All types</option>{Object.entries(transactionNames).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
      <button className="quiet-button" onClick={()=>{setFrom('');setTo('');setType('')}}>Reset filters</button>
    </div>
    {rows.length ? <div className="panel table-wrap"><table><thead><tr><th scope="col">Date</th><th scope="col">Type</th><th scope="col">Amount</th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.id}><td><Time value={row.recordedAt}/></td><td>{transactionNames[row.type]}</td><td>{cash(row.type==='withdrawals'?-row.amount:row.amount)}</td></tr>)}</tbody>
    </table></div> : <div className="panel"><Empty title={data.transactions.length?'No matching transactions':'No transactions recorded'} icon="transactions"/></div>}
  </>
}
export function About() {
  return <><PageHeading title="About Chasing5" description="A public record of sports bets, settlement results and recorded financial activity."/>
    <div className="dashboard-grid info-grid">
      <article className="panel padded"><h2>How records are maintained</h2><p>A master spreadsheet holds the wagers, match groups, individual selections and ledger entries. The site reads that source through a secure, read-only connection. It checks for updates automatically and shows the time of its last successful sync.</p></article>
      <article className="panel padded"><h2>How rounds work</h2><p>Recorded bets are grouped in placement order. Five settled wins complete a round, and a verified loss closes it. Pending records appear in their round while their results remain outstanding.</p></article>
      <article className="panel padded"><h2>How results are calculated</h2><p>Realised profit or loss is the actual credited return less the recorded stake for verified settlements. A quoted potential return is the bookmaker’s original estimate. Deposits, withdrawals and adjustments are reported separately.</p></article>
      <article className="panel padded"><h2>What history can tell you</h2><p>These records describe past outcomes. Gambling involves financial risk, and previous results cannot predict a future outcome.</p><Link className="text-link" to="/responsible-gambling">Responsible gambling <Icon name="arrow" size={16}/></Link></article>
    </div>
  </>
}
export function Responsible() {
  return <><PageHeading title="Responsible gambling" description="Australian support for anyone affected by gambling."/>
    <div className="dashboard-grid info-grid">
      <article className="panel padded support-panel"><h2>Gambling Help Online</h2><p>Free, confidential support is available 24/7 across Australia, including for family and friends.</p><a className="primary-link" href="tel:1800858858">Call 1800 858 858</a><a className="text-link" href="https://www.gamblinghelponline.org.au/">Online chat and resources <Icon name="arrow" size={16}/></a></article>
      <article className="panel padded"><h2>Take a break</h2><p>BetStop is Australia’s National Self-Exclusion Register for licensed online and phone wagering providers.</p><a className="text-link" href="https://www.betstop.gov.au/">Visit BetStop <Icon name="arrow" size={16}/></a></article>
      <article className="panel padded"><h2>Understand the risk</h2><p>Gambling can lead to financial loss and affect your wellbeing and relationships. Treat past results as a record of what happened. If gambling is causing stress or financial pressure, you can speak with a counsellor for support.</p></article>
    </div>
  </>
}
