import { useEffect, useState } from 'react'
import logo from './assets/chasing5-logo.png'
import { detailPages, detailPattern, origin, pages, titleFor } from '../shared/routes.mjs'
import { Link } from './navigation.jsx'
import { usePath } from './router.js'
import { Icon, Time } from './components.jsx'
import { About, Analytics, BetDetail, Bets, Missing, Overview, Responsible, RoundDetail, Rounds, Transactions } from './pages.jsx'
import './App.css'

const navigation = [
  ['/', 'Overview','home'],['/rounds','Rounds','rounds'],['/bets','Bet archive','bets'],['/analytics','Analytics','analytics'],
  ['/transactions','Transactions','transactions'],['/about','About','about'],['/responsible-gambling','Responsible gambling','support'],
]
const views = {'/':Overview,'/rounds':Rounds,'/bets':Bets,'/analytics':Analytics,'/transactions':Transactions,'/about':About,'/responsible-gambling':Responsible}

function Brand() {
  return <Link to="/" className="brand" aria-label="Chasing5 overview"><img src={logo} alt="" width="48" height="48"/><span>CHASING<b>5</b><small>Historical tracker</small></span></Link>
}
function NavItem({ item:[href,label,icon], path, short=false }) {
  const active=href==='/' ? path==='/' : path===href || path.startsWith(href+'/')
  return <Link to={href} className={'nav-item'+(active?' active':'')} aria-current={active?'page':undefined} aria-label={label}>
    <Icon name={icon}/><span>{short && icon==='bets'?'Bets':label}</span>
  </Link>
}
function MobileNavigation({ path }) {
  const [menu,setMenu]=useState(false)
  useEffect(()=>{if(menu)document.querySelector('#mobile-extra a')?.focus()},[menu])
  return <div className="mobile-navigation" onKeyDown={(e)=>{if(e.key==='Escape'){setMenu(false);document.getElementById('mobile-more')?.focus()}}}>
    {menu && <nav id="mobile-extra" className="mobile-extra" aria-label="Additional pages">
      {navigation.slice(4).map(item=><NavItem key={item[0]} item={item} path={path}/>)}
    </nav>}
    <nav className="mobile-tabs" aria-label="Mobile navigation">
      {navigation.slice(0,4).map(item=><NavItem key={item[0]} item={item} path={path} short/>)}
      <button id="mobile-more" type="button" className={'nav-item'+(menu?' active':'')} aria-expanded={menu} aria-controls={menu?'mobile-extra':undefined} onClick={()=>setMenu(!menu)}><Icon name="more"/><span>More</span></button>
    </nav>
  </div>
}
function Sync({ data, failed }) {
  return <div className="sync" role="status"><i className={failed || data?.stale ? 'offline' : data ? 'online' : ''} aria-hidden="true"/>
    <div><strong>{failed || data?.stale ? 'Sync unavailable' : data ? 'Spreadsheet synced' : 'Syncing spreadsheet'}</strong>
      {data && <small>Last synced <Time value={data.syncedAt}/></small>}</div>
  </div>
}
function useTracker() {
  const [data,setData]=useState(null)
  const [failed,setFailed]=useState(false)
  const [attempt,setAttempt]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    let timer
    async function refresh() {
      try {
        const response=await fetch('/api/tracker',{signal:controller.signal,cache:'no-store'})
        if(!response.ok) throw new Error('Tracker unavailable')
        const snapshot=await response.json()
        if(!controller.signal.aborted){setData(snapshot);setFailed(false)}
      } catch {
        if(!controller.signal.aborted)setFailed(true)
      } finally {
        if(!controller.signal.aborted)timer=setTimeout(refresh,60_000)
      }
    }
    refresh()
    return ()=>{controller.abort();clearTimeout(timer)}
  },[attempt])
  return {data,failed,retry:()=>setAttempt(value=>value+1)}
}
function useMetadata(path,title,description) {
  useEffect(()=>{
    document.title=titleFor(title)
    for(const [selector,tag,attrs] of [
      ['meta[name="description"]','meta',{name:'description',content:description}],
      ['link[rel="canonical"]','link',{rel:'canonical',href:origin+path}],
    ]){
      const element=document.querySelector(selector) ?? document.createElement(tag)
      for(const [name,value] of Object.entries(attrs))element.setAttribute(name,value)
      if(!element.isConnected)document.head.append(element)
    }
  },[path,title,description])
}
export default function App() {
  const path=usePath()
  const {data,failed,retry}=useTracker()
  const detail=detailPattern.exec(path)
  const id=detail?.[2]
  const View=(detail?.[1]==='bets'?BetDetail:detail?.[1]==='rounds'?RoundDetail:views[path]) ?? Missing
  const meta=pages[path] ?? detailPages['/'+detail?.[1]+'/detail'] ?? ['Page unavailable','This Chasing5 page could not be found.']
  const title=detail?.[1]==='rounds' ? 'Round '+id
    : detail?.[1]==='bets' ? data?.bets.find((bet)=>bet.id===id)?.title ?? meta[0] : meta[0]
  const staticPage=View===About || View===Responsible || View===Missing
  useMetadata(path,title,meta[1])
  return <>
    <a className="skip" href="#main-content">Skip to content</a>
    <aside className="sidebar">
      <Brand/>
      <nav aria-label="Main navigation">{navigation.map(item=><NavItem key={item[0]} item={item} path={path}/>)}</nav>
      <div className="sidebar-foot"><Icon name="support" size={17}/><span>Gamble responsibly</span></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="top-inner">
        <div className="desktop-title">{title}</div><div className="mobile-brand"><Brand/></div>
        <Sync data={data} failed={failed}/>
      </div></header>
      <main id="main-content" className="main-content">
        {(failed || data?.stale) && <div className="notice" role="status"><span>{data?'Showing the last successful snapshot.':'The tracker is temporarily unavailable.'}</span><button type="button" className="quiet-button" onClick={retry}>Retry sync</button></div>}
        {data?.issues > 0 && <p className="notice" role="status">Some spreadsheet records need review. Totals reflect verified amounts.</p>}
        {data || staticPage ? <div className="view" key={path}><View data={data} id={id}/></div>
          : !failed && <div className="loading" role="status"><img src={logo} alt="" width="58" height="58"/><strong>Loading {title.toLowerCase()}</strong><div className="skeleton"/><div className="skeleton short"/></div>}
      </main>
      <footer><span>Chasing5 · AUD · Australia/Sydney</span><Link to="/responsible-gambling">Responsible gambling</Link></footer>
    </div>
    <MobileNavigation path={path} key={path}/>
  </>
}
