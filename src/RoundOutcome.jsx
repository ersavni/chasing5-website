import { useState } from 'react'
import { Icon } from './components.jsx'
import { cash, statuses } from './format.mjs'
import { assumedOdds, roundOutcome } from './round-outcome.mjs'

const percent = new Intl.NumberFormat('en-AU', {
  style: 'percent', maximumSignificantDigits: 3,
})
const pointSource = (source) => statuses[source] ?? (source === 'quote' ? 'Quoted potential return' : 'Assumed odds ' + assumedOdds.toFixed(2))
const amountType = (point) => point.confirmed ? 'Confirmed gross return' : 'Hypothetical gross return'

export function RoundOutcome({ journey }) {
  const { points, combined, retained, hasGap, remainingWins, probability } = roundOutcome(journey)
  const [active, setActive] = useState(null)
  const selected = points.find((point) => point.id === active) ?? points[0]
  const ceiling = Math.max(0, ...points.map(({ gross }) => gross))
  const plot = points.map((point, index) => ({
    x: points.length === 1 ? 50 : 8 + 84 * index / (points.length - 1),
    y: 90 - 80 * point.gross / (ceiling || 1),
  }))
  const description = (point) => 'Stage ' + point.stage + ' · ' + amountType(point) + ' ' + cash(point.gross) + ' · ' + pointSource(point.source)

  return <details className="journey-outcome">
    <summary><span>Hypothetical outcome chart</span><Icon name="chevron" size={17}/></summary>
    <div className="journey-outcome-content">
      {journey.round.status === 'ended' && <p>The recorded loss closed this round. The chart ends at the final settlement.</p>}
      {hasGap && <p>The illustration needs a recorded pending quote or a confirmed winning return to continue.</p>}
      {points.length > 0 && <>
        <div className="chart-legend journey-outcome-legend">
          <span><i aria-hidden="true"/>Confirmed gross return</span>
          <span><i aria-hidden="true"/>Hypothetical gross return</span>
        </div>
        <div className="chart-plot line journey-outcome-plot" role="group" aria-label="Gross returns by stage in Australian dollars">
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
            {points.slice(1).map((point, index) => <line key={point.id}
              className={point.confirmed ? 'outcome-confirmed' : 'outcome-hypothetical'}
              x1={plot[index].x} y1={plot[index].y} x2={plot[index + 1].x} y2={plot[index + 1].y}
              vectorEffect="non-scaling-stroke"/>)}
          </svg>
          {points.map((point, index) => <button key={point.id} type="button" aria-label={description(point)}
            aria-pressed={point === selected} className={'data-point ' + (point.confirmed ? 'outcome-confirmed' : 'outcome-hypothetical') + (point === selected ? ' selected' : '')}
            style={{ left: plot[index].x + '%', top: plot[index].y + '%' }}
            onFocus={() => setActive(point.id)} onPointerEnter={() => setActive(point.id)} onClick={() => setActive(point.id)}/>)}
        </div>
        <div className="chart-axis"><span>Stage {points[0].stage}</span>{points.at(-1).stage !== points[0].stage && <span>Stage {points.at(-1).stage}</span>}</div>
        <p className="chart-readout" role="status">{description(selected)}</p>
      </>}
      {combined !== null && <dl className="journey-totals journey-outcome-totals">
        <div><dt>Hypothetical retained funds</dt><dd>{cash(retained)}</dd></div>
        <div><dt>Hypothetical final combined value</dt><dd>{cash(combined)}</dd></div>
      </dl>}
      <div className="journey-outcome-assumptions">
        <p>The illustration assumes five consecutive wins. Its model reinvests 90% of each winning gross return and retains 10%, rounded to cents at each stage. The final combined value includes all five modeled retentions and the remaining 90% of the fifth return.</p>
        <p>Pending bets use the recorded quoted potential return. An unrecorded stage assumes decimal odds of {assumedOdds.toFixed(2)}, equivalent to a 25% implied chance per win. The probability multiplies the implied chances from recorded or assumed odds for the remaining stages and assumes independent results.</p>
        {probability !== null && <p>Illustrative implied chance of {remainingWins === 1 ? 'the remaining win' : 'all ' + remainingWins + ' remaining wins'}: <strong>{percent.format(probability)}</strong>.</p>}
        <p>Actual chances can differ from implied odds. A losing bet can cost the entire stake. The illustrated amounts are conditional on wins and represent modeled amounts only.</p>
      </div>
    </div>
  </details>
}
