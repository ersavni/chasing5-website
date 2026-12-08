import { Link } from './navigation.jsx'
import { cash, formatDate, odds, recordDetails, statuses } from './format.mjs'
import { settlementSummary } from '../shared/reporting.mjs'

const paths = {
  home:'M3 10l9-7 9 7v10H3z M9 20v-6h6v6', rounds:'M12 4a8 8 0 1 1-7 4 M5 4v5h5 M12 8v4l3 2',
  bets:'M5 3h14v18l-3-2-4 2-4-2-3 2z M8 8h8 M8 12h8', analytics:'M4 4v16h16 M8 15l4-5 4 2 4-6',
  transactions:'M4 8h16m-4-4 4 4-4 4 M20 16H4m4-4-4 4 4 4', about:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 11v6 M12 7v.1',
  support:'M12 22s7-4 7-11V5l-7-3-7 3v6c0 7 7 11 7 11z M9 12l2 2 4-4', arrow:'M5 12h14m-6-6 6 6-6 6',
  more:'M5 6h14M5 12h14M5 18h14', chevron:'m6 9 6 6 6-6', activity:'M2 12h4l3-7 5 14 3-7h5', wallet:'M3 6h17v13H3z M20 10h-6v5h6 M3 6l13-3',
}
export function Icon({ name, size=20 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name] ?? paths.activity} /></svg>
}
export function Status({ value }) {
  return value && <span className={'status ' + value}><i aria-hidden="true" />{statuses[value]}</span>
}
export function Time({ value }) {
  return value ? <time dateTime={value}>{formatDate(value)}</time> : <span>Date unavailable</span>
}
export function PageHeading({ title, description, action }) {
  return <div className="page-heading"><div><h1 tabIndex={-1}>{title}</h1><p>{description}</p></div>{action}</div>
}
export function SectionHeading({ title, to, action }) {
  return <div className="section-heading"><h2>{title}</h2>{to && <Link className="text-link" to={to}>{action} <Icon name="arrow" size={16} /></Link>}</div>
}
export function Empty({ title, children, icon='activity' }) {
  return <div className="empty"><span className="tile-icon"><Icon name={icon} /></span><strong>{title}</strong>{children && <p>{children}</p>}</div>
}
export function Metrics({ values }) {
  return <dl className="metrics">{values.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
}
export function MetricCards({ cards }) {
  return <div className="metric-grid">{cards.map(([label, value, foot, icon, tone]) => (
    <article className={'panel metric-card '+(tone ?? '')} key={label}>
      <div><span>{label}</span><span className="tile-icon"><Icon name={icon} size={18} /></span></div>
      <strong>{value}</strong>{foot && <small>{foot}</small>}
    </article>
  ))}</div>
}
export function RoundProgress({ round }) {
  return <div className="round-progress" aria-label={round.wins + ' of 5 settled wins'}>
    {[1,2,3,4,5].map((i) => <span key={i} className={i <= round.wins ? 'recorded' : ''}>{i <= round.wins ? '✓' : i}</span>)}
  </div>
}
export function BetList({ bets }) {
  return <div className="record-list">{bets.map((bet) => <Link className="record" to={'/bets/'+bet.id} key={bet.id}>
    <span className="tile-icon"><Icon name="bets" size={17} /></span>
    <span className="record-title"><strong>{bet.title}</strong><small><Time value={bet.placedAt} /></small></span>
    <span className="record-amount">{cash(bet.stake)}</span><Status value={bet.status} /><Icon name="arrow" size={16} />
  </Link>)}</div>
}
export function RoundCard({ round, bets, compact=false, detail=false }) {
  const stats = settlementSummary(bets)
  return <article className={'panel round-card'+(compact ? ' compact' : '')}>
    <div className="split"><div><h2>Round {round.number}</h2><p className="muted"><Time value={round.startedAt} />{round.endedAt && <> – <Time value={round.endedAt} /></>}</p></div><Status value={round.status}/></div>
    <RoundProgress round={round} />
    <Metrics values={[
      ['Settled wins', round.wins], ['Settled losses',stats.losses], ['Pending records',round.pending],
      ...(!compact ? [['Settled stakes',cash(stats.staked)],['Actual returns',cash(stats.returned)],['Realised P/L',cash(round.realised)]] : []),
    ]} />
    {compact && bets.length > 0 && <BetList bets={bets.slice(0,2)} />}
    {!detail && <Link className="text-link" to={'/rounds/'+round.number}>View round <Icon name="arrow" size={16} /></Link>}
  </article>
}
export function BetMetrics({ bet }) {
  return <Metrics values={[
    ['Recorded stake',cash(bet.stake)],['Original odds',odds(bet.originalOdds)],['Boosted odds',odds(bet.boostedOdds)],
    ['Quoted potential return',cash(bet.potentialReturn)],['Actual credited return',cash(bet.actualReturn)],
  ]} />
}
function SelectionList({ selections }) {
  return selections.length > 0 && <ul className="selection-list">{selections.map((item) =>
    <li key={item.id}><strong>{item.title}</strong>{item.odds != null && <span>{odds(item.odds)}</span>}<Status value={item.status} /></li>
  )}</ul>
}
function MatchGroup({ group }) {
  return <article className="panel match">
    <div className="split"><div><h3>{group.title}</h3>{group.eventAt && <p className="muted"><Time value={group.eventAt}/></p>}</div>
      {group.odds != null && <div className="group-odds"><small>Group odds</small><strong>{odds(group.odds)}</strong></div>}
    </div>
    <SelectionList selections={group.selections} />
    {group.groups.map((child) => <MatchGroup key={child.id} group={child} />)}
  </article>
}
export function BetGroups({ bet }) {
  return <div className="match-grid">{bet.groups.map((group) => <MatchGroup key={group.id} group={group} />)}
    {bet.selections.length > 0 && <article className="panel match"><h3>Individual selections</h3><SelectionList selections={bet.selections} /></article>}
    {!bet.groups.length && !bet.selections.length && <div className="panel"><Empty title="No selections recorded" /></div>}
  </div>
}
export function BetCard({ bet }) {
  const { groups, selections } = recordDetails(bet)
  return <article className="panel bet-card">
    <div className="split"><div>
      <h2><Link to={'/bets/'+bet.id}>{bet.title}</Link></h2>
      <p className="muted"><Time value={bet.placedAt} />{bet.round && <> <span aria-hidden="true">·</span> <Link to={'/rounds/'+bet.round}>Round {bet.round}</Link></>}</p>
    </div><Status value={bet.status}/></div>
    <BetMetrics bet={bet}/>
    <details><summary>{groups.length} match {groups.length === 1 ? 'group' : 'groups'} · {selections.length} {selections.length === 1 ? 'selection' : 'selections'} <Icon name="chevron" size={16}/></summary><BetGroups bet={bet}/></details>
    <Link className="text-link" to={'/bets/'+bet.id}>Open bet record <Icon name="arrow" size={16}/></Link>
  </article>
}
export function DateFields({ from, to, setFrom, setTo }) {
  return <><label>From<input type="date" value={from} max={to || undefined} onChange={(event)=>setFrom(event.target.value)}/></label>
    <label>To<input type="date" value={to} min={from || undefined} onChange={(event)=>setTo(event.target.value)}/></label></>
}
