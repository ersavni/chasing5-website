import { useState } from 'react'
import { cash, formatDate } from './format.mjs'
import { Empty } from './components.jsx'

const colors = ['var(--teal)','var(--violet)']
const pointLabel = (label) => /^\d{4}-\d{2}-\d{2}$/.test(label) ? formatDate(label) : label
export function Chart({ title, rows, series, currency=true, line=false, empty='No settled records in this range.' }) {
  const [active,setActive] = useState(null)
  const format = currency ? cash : String
  const selected = rows.find((row)=>row.label === active)
  const describe = (row) => pointLabel(row.label)+' · '+row.values.map((value,i)=>series[i]+' '+format(value)).join(' · ')
  const all = rows.flatMap((row)=>row.values)
  const low = Math.min(0,...all)
  const high = Math.max(0,...all)
  const span = high-low || 1
  const x = (i) => rows.length < 2 ? 50 : 3 + (i/(rows.length-1))*94
  const y = (v) => 5 + (high-v)/span*90
  return <section className="panel chart">
    <h2>{title}</h2>
    {!rows.length ? <Empty title={empty}/> : <>
      <div className="chart-legend">{series.map((name,i)=><span key={name}><i style={{background:colors[i]}}/>{name}</span>)}</div>
      <div className={'chart-plot '+(line ? 'line' : '')} aria-label={title} role="group">
        {line && <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path className="zero" d={'M0 '+y(0)+' H100'} vectorEffect="non-scaling-stroke"/>
          <polyline points={rows.map((row,i)=>x(i)+','+y(row.values[0])).join(' ')} vectorEffect="non-scaling-stroke"/>
        </svg>}
        {rows.map((row,i)=><button type="button" className={'data-point'+(selected===row?' selected':'')} key={row.label}
          aria-label={describe(row)} aria-pressed={selected===row}
          onFocus={()=>setActive(row.label)} onMouseEnter={()=>setActive(row.label)} onClick={()=>setActive(row.label)}
          style={line ? {left:x(i)+'%',top:y(row.values[0])+'%'} : undefined}>
          {!line && row.values.map((value,j)=><i key={series[j]} style={{'--bar':Math.abs(value)/span*90+'%','--zero':(0-low)/span*90+5+'%','--ink':colors[j], ...(value<0?{top:'calc(100% - var(--zero))'}:{bottom:'var(--zero)'})}}/>)}
        </button>)}
      </div>
      <div className="chart-axis"><span>{pointLabel(rows[0].label)}</span>{rows.length>1 && <span>{pointLabel(rows.at(-1).label)}</span>}</div>
      <p className="chart-readout" role="status">{selected ? describe(selected) : 'Select a point to inspect its values.'}</p>
      <details className="chart-table"><summary>View chart data</summary><div className="table-wrap"><table>
        <thead><tr><th scope="col">Record</th>{series.map(name=><th scope="col" key={name}>{name}</th>)}</tr></thead>
        <tbody>{rows.map(row=><tr key={row.label}><th scope="row">{pointLabel(row.label)}</th>{row.values.map((value,i)=><td key={series[i]}>{format(value)}</td>)}</tr>)}</tbody>
      </table></div></details>
    </>}
  </section>
}
