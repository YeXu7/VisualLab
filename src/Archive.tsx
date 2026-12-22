import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X, Maximize2, Sparkles, Play, RotateCcw } from 'lucide-react'
import { Icon, Tool } from './Icons'
import { Ascii, PixelTitle } from './Ascii'
import { Copy, LiveFrame, Media } from './Shared'
import { columnCount, distributeColumns, searchReducer, summary, togglePreview } from './lib/archive'
import { copyPack } from './lib/copyPack'
import { filterAssets, type AssetFilters } from './lib/searchFilter'
import type { AssetRecord } from './types/assets'

function Hero({ query, search }: { query: string; search: (q: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const composing = useRef(false)
  const [state, setState] = useState({draftQuery:query, submittedQuery:query})
  const { draftQuery, submittedQuery } = state
  function dispatch(action: Parameters<typeof searchReducer>[1]) {
    const next = searchReducer(state, action)
    if (next === state) return
    setState(next)
    if (action.type !== 'input') search(next.submittedQuery)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return
      if (e.key === '/' && document.activeElement !== input.current) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  function clear() {
    dispatch({type:'clear'})
    input.current?.focus()
  }
  function submit() {
    dispatch({type:'submit', composing:composing.current})
  }
  return <section className="mast" data-ascii>
    <Ascii/>
    <PixelTitle/>
    <div className="search chrome" role="search">
      <input ref={input} aria-label="搜索素材" placeholder="搜索动效、视觉风格或提示词…" value={draftQuery}
        onCompositionStart={() => { composing.current = true }}
        onCompositionEnd={() => { composing.current = false }}
        onChange={e => dispatch({type:'input',value:e.target.value})}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229 || composing.current) return
          if (e.key === 'Enter') submit()
          if (e.key === 'Escape') clear()
        }}/>
      {(draftQuery || submittedQuery) && <Tool icon={X} label="清空搜索" onClick={clear}/>}
      <Tool icon={Search} label="搜索" onClick={() => submit()}/>
    </div>
  </section>
}

function Card({ a, active, toggle, details }: { a: AssetRecord; active: boolean; toggle: () => void; details: () => void }) {
  const count = a.referenceItems?.length ?? 0
  return <article className={count >= 2 ? 'slot stacked' : 'slot'}>
    <div className="card panel">
      <div className="card-main">
        <div className={'art ' + (active ? a.defaultPreviewBg : '')}
          style={{aspectRatio: a.coverUrl ? undefined : a.aspectRatio ?? 1.12}}>
          {a.coverUrl ? <Media url={a.coverUrl} title={a.title} controls={false} ratio={a.aspectRatio}/> : <div className="fallback"/>}
          {active && <>
            <LiveFrame asset={a} bg={a.defaultPreviewBg}/>
            <Tool icon={X} label="退出试玩" className="stop chrome" onClick={toggle}/>
          </>}
        </div>
        <h3>{a.title}</h3>
        {!active && <button className="cover" aria-label={a.title} onClick={details}/>}
      </div>
      <div className="sheet" inert={active}>
        <div className="sheet-inner">
          <p>{summary(a.prompt, a.notes)}</p>
          <div className="quick">
            <Copy value={copyPack(a)} iconOnly/>
            {a.hasLiveDemo === true && <Tool icon={Play} label="试玩" onClick={toggle}/>}
            <Tool icon={Maximize2} label="详情" onClick={details}/>
            {count >= 2 && <span className="ref-count">{count} 参考</span>}
          </div>
        </div>
      </div>
    </div>
  </article>
}

export function Archive({ assets, preview, onPreview, filters, setFilters, onDetails, covered }: {
  assets: AssetRecord[]; preview: boolean; onPreview: (enabled: boolean) => void
  filters: AssetFilters; setFilters: (value: AssetFilters) => void
  onDetails: (id: string) => void; covered?: boolean
}) {
  const [active, activate] = useState<string>()
  const [reset, resetHero] = useState(0)
  const { category = 'all', liveOnly = false, query = '' } = filters
  const results = useMemo(() => filterAssets(assets, filters), [assets, filters])
  const [count, setCount] = useState(() => columnCount(typeof window === 'undefined' ? 0 : window.innerWidth))
  useEffect(() => {
    const resize = () => setCount(columnCount(window.innerWidth))
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const columns = useMemo(() => distributeColumns(results, count), [results, count])
  useEffect(() => { if (covered) activate(undefined) }, [covered])
  function change(next: AssetFilters) {
    activate(undefined)
    setFilters(next)
  }
  const card = (a: AssetRecord) => <Card key={a.id} a={a} active={!covered && a.hasLiveDemo && active === a.id}
    details={() => onDetails(a.id)} toggle={() => activate(current => togglePreview(current, a.id))}/>
  return <>
    <Hero key={reset} query={query} search={query => change({...filters,query})}/>
    <main className="wrap gallery">
      {!assets.length ? <div className="empty">
        <button className="chrome" onClick={() => { resetHero(reset+1); onPreview(true) }}><Icon icon={Play}/>预览演示样本</button>
      </div> : <>
        <div className="filters">
          <div className="chrome">
            {(['all','motion','style'] as const).map((c,i) => <button key={c} aria-pressed={category === c}
              onClick={() => change({...filters,category:c})}>{['全部','动效','风格'][i]}</button>)}
            <Tool icon={Sparkles} label="可交互" aria-pressed={liveOnly} onClick={() => change({...filters,liveOnly:!liveOnly})}/>
          </div>
        </div>
        {!results.length ? <div className="empty"><p>暂无匹配素材</p>
          <button onClick={() => { resetHero(reset+1); change({}) }}><Icon icon={RotateCcw}/>重置筛选</button></div>
          : <div className="masonry">
            {columns.map((column, index) => <div key={index} className="masonry-column"
              style={{maxWidth: `calc((100% - ${(count - 1) * 22}px) / ${count})`}}>
              {column.map(card)}
            </div>)}
          </div>}
        {preview && <div className="exit"><button onClick={() => { change({}); resetHero(reset+1); onPreview(false) }}>
          <Icon icon={X}/>退出演示</button></div>}
      </>}
    </main>
  </>
}
