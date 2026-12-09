import { useEffect, useId, useRef, useState } from 'react'
import { Empty, Icon, Status } from './components.jsx'
import { cash, statuses } from './format.mjs'
import { Link } from './navigation.jsx'
import { navigate } from './router.js'
import { changedSettlements, roundJourney } from './round-journey.mjs'
import { RoundOutcome } from './RoundOutcome.jsx'
import './RoundJourney.css'

const symbols = { won: '✓', lost: '×', pending: '…', void: '↺', 'partially-voided': '↺', 'cash-out': '↗' }

function Stage({ stage, hasNext, connected, closed }) {
  const id = useId()
  const [tooltip, setTooltip] = useState(false)
  const status = statuses[stage.status] ?? (closed ? 'Not reached' : 'Unrecorded')
  return <li className={'journey-stage ' + stage.status} data-stage={stage.number}>
    {hasNext && <span className={'journey-path' + (connected ? ' confirmed' : '')} aria-hidden="true">
      {connected && <span className="journey-flow"/>}
    </span>}
    <div className="journey-marker"
      onPointerEnter={(event) => { if (event.pointerType !== 'touch') setTooltip(true) }}
      onPointerLeave={(event) => { if (!event.currentTarget.contains(document.activeElement)) setTooltip(false) }}>
      <button type="button" className="journey-node" aria-label={'Stage ' + stage.number + ', ' + status}
        aria-describedby={id} onFocus={() => setTooltip(true)} onBlur={() => setTooltip(false)}
        onClick={() => setTooltip(true)} onKeyDown={(event) => { if (event.key === 'Escape') setTooltip(false) }}>
        <span aria-hidden="true">{symbols[stage.status] ?? String(stage.number).padStart(2, '0')}</span>
      </button>
      <span id={id} role="tooltip" className="journey-tooltip" hidden={!tooltip}>
        {stage.realised !== null ? 'Cumulative realised P/L ' + cash(stage.realised)
          : stage.records.length ? 'Awaiting confirmed settlement' : 'No bet recorded for this stage'}
      </span>
    </div>
    <div className="journey-stage-body">
      <h3>Stage {stage.number}</h3>
      {stage.records.length ? stage.records.map((record) => <div className="journey-record" key={record.id}>
        <Status value={record.status}/>
        <dl>
          <div><dt>Stake</dt><dd>{cash(record.stake)}</dd></div>
          <div><dt>Confirmed return</dt><dd>{record.actualReturn === null ? 'Awaiting settlement' : cash(record.actualReturn)}</dd></div>
        </dl>
      </div>) : <p className="journey-unreached">{status}</p>}
    </div>
  </li>
}

export function RoundJourney({ data, number }) {
  const heading = useId()
  const panel = useRef(null)
  const previous = useRef(null)
  const [historical, setHistorical] = useState(null)
  const latest = data.rounds[0]?.number
  const selected = number ?? (data.rounds.some((round) => round.number === historical) ? historical : latest)
  const journey = roundJourney(data, selected)

  useEffect(() => {
    if (data.stale) return
    const last = previous.current
    previous.current = { data, historical }
    const journey = roundJourney(data, selected)
    if (!journey || !last || last.data === data || last.historical !== historical || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const before = roundJourney(last.data, selected)
    for (const stage of changedSettlements(before, journey)) {
      const node = panel.current.querySelector(`[data-stage="${stage}"]`)
      node.querySelector('.journey-node').animate(
        [{ scale: 1 }, { scale: 1.15 }, { scale: 1 }], { duration: 520, easing: 'ease-out' },
      )
      node.previousElementSibling?.querySelector('.journey-flow')?.animate(
        [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }],
        { duration: 850, easing: 'ease-out' },
      )
    }
  }, [data, historical, selected])

  return <section className="panel journey" aria-labelledby={heading} ref={panel}>
    <header className="journey-head">
      <div><h2 id={heading}>Round Journey</h2>
        {journey && <div className="journey-title" aria-live="polite">
          <strong>Round {selected}</strong><Status value={journey.round.status}/>
        </div>}
      </div>
      {journey && <label className="journey-picker">Round history
        <select value={number || historical === selected ? String(selected) : ''}
          onChange={(event) => {
            const value = event.target.value
            if (number) navigate('/rounds/' + value)
            else setHistorical(value ? Number(value) : null)
          }}>
          {!number && <option value="">{data.rounds[0].status === 'open' ? 'Current' : 'Latest'} · Round {latest}</option>}
          {data.rounds.filter((round) => number || round.number !== latest || historical === latest).map((round) =>
            <option key={round.number} value={round.number}>Round {round.number} · {statuses[round.status]}</option>)}
        </select>
      </label>}
    </header>
    {journey ? <>
      <ol className="journey-track" aria-label="Five stages in placement order" key={selected}>
        {journey.stages.map((stage, index) => <Stage key={stage.number} stage={stage} hasNext={index < journey.stages.length - 1}
          closed={journey.round.status !== 'open'}
          connected={stage.realised !== null && journey.stages[index + 1]?.realised != null}/>)}
      </ol>
      <div className="journey-footer">
        <dl className="journey-totals">
          <div><dt>Cumulative realised P/L</dt><dd className={journey.realised < 0 ? 'journey-loss' : 'journey-profit'}>{journey.realised === null ? 'No settled results' : cash(journey.realised)}</dd></div>
          <div><dt>Retained funds</dt><dd>Not recorded</dd></div>
        </dl>
        {!number && <Link className="text-link" to={'/rounds/' + selected}>View round <Icon name="arrow" size={16}/></Link>}
      </div>
      <RoundOutcome journey={journey} key={selected}/>
    </> : <Empty title="No recorded rounds"/>}
  </section>
}
