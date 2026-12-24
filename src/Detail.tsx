import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { X, ChevronLeft, ChevronRight, Image, Play, RotateCcw, Maximize2, Minimize2 } from 'lucide-react'
import { Tool, bgNames } from './Icons'
import { Copy, LiveFrame, Media, Tags } from './Shared'
import { backgrounds, defaultParamValues, formatParamValue, hasCustomParams } from './lib/sandboxBridge'
import { copyPack, styleContextPack } from './lib/copyPack'
import type { AssetRecord, ReferenceItemRecord } from './types/assets'

// A deliberately small Markdown subset. Text and code only ever become React text nodes.
function inline(line: string) {
  return line.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) =>
    i % 2 === 0 ? part : part.startsWith('`') ? <code key={i}>{part.slice(1,-1)}</code>
      : <strong key={i}>{part.slice(2,-2)}</strong>)
}
const isRow = (line: string) => /^\s*\|.+\|\s*$/.test(line)
const cells = (line: string) => line.trim().slice(1,-1).split(/(?<!\\)\|/).map(c => c.trim().replaceAll('\\|','|'))

export function Markdown({ text }: { text: string }) {
  const lines = text.split(/\r?\n/)
  const blocks: ReactNode[] = []
  for (let i = 0; i < lines.length;) {
    const key = i, line = lines[i++]
    if (/^```/.test(line)) {
      const start = i
      while (i < lines.length && !/^```/.test(lines[i])) i++
      blocks.push(<pre key={key}>{lines.slice(start, i++).join('\n')}</pre>)
    } else if (/^#{1,6} /.test(line)) {
      const Heading = line.startsWith('###') ? 'h3' : 'h2'
      blocks.push(<Heading key={key}>{inline(line.replace(/^#+ /,''))}</Heading>)
    } else if (isRow(line) && isRow(lines[i]) && cells(lines[i]).every(c => /^:?-{3,}:?$/.test(c))
      && cells(line).length === cells(lines[i]).length) {
      const headers = cells(line)
      const start = ++i
      while (isRow(lines[i])) i++
      blocks.push(<div className="table-wrap" key={key}><table>
        <thead><tr>{headers.map((h,j) => <th key={j} scope="col">{inline(h)}</th>)}</tr></thead>
        <tbody>{lines.slice(start,i).map((row,r) => {
          const values = cells(row)
          return <tr key={r}>{headers.map((_,j) => <td key={j}>{inline(values[j] ?? '')}</td>)}</tr>
        })}</tbody>
      </table></div>)
    } else if (/^(?:[-*]|\d+\.) /.test(line)) {
      const ordered = /^\d/.test(line)
      const marker = ordered ? /^\d+\. / : /^[-*] /
      while (marker.test(lines[i])) i++
      const items = lines.slice(key,i).map((s,j) => <li key={j}>{inline(s.replace(marker,''))}</li>)
      blocks.push(ordered ? <ol key={key} start={parseInt(line) === 1 ? undefined : parseInt(line)}>{items}</ol>
        : <ul key={key}>{items}</ul>)
    } else if (line.startsWith('> ')) blocks.push(<blockquote key={key}>{inline(line.slice(2))}</blockquote>)
    else if (line.trim()) blocks.push(<p key={key}>{inline(line)}</p>)
  }
  return <div className="notes">{blocks}</div>
}

type Values = Record<string, number>
type View = 'live' | 'refs'

function references(a: AssetRecord): ReferenceItemRecord[] {
  if (a.referenceItems?.length) return a.referenceItems
  const urls = a.referenceUrls?.length ? a.referenceUrls : a.coverUrl ? [a.coverUrl] : []
  return [...new Set(urls)].map(url => ({ url, path: url }))
}

function ReferenceMedia({ item, title, thumb = false }: {
  item: ReferenceItemRecord; title: string; thumb?: boolean
}) {
  const [tall, setTall] = useState((item.aspectRatio ?? 1) <= .5)
  const media = <Media url={item.url} title={thumb ? '' : item.title || title} controls={!thumb}
    onImageLoad={({naturalWidth, naturalHeight}) => {
      if (naturalWidth && naturalHeight >= 2 * naturalWidth) setTall(true)
    }}/>
  if (thumb) return <span className={tall ? 'tall' : ''}>{media}</span>
  return <div className={tall ? 'original tall' : 'original'}>{media}</div>
}

function Caption({ item }: { item: ReferenceItemRecord }) {
  const { title, note, source, sourceUrl } = item
  const url = sourceUrl && URL.canParse(sourceUrl) ? new URL(sourceUrl) : null
  const href = url && ['http:', 'https:'].includes(url.protocol) ? url.href : undefined
  const text = [title, note, !href && source].filter(Boolean).join(' · ')
  if (!text && !href) return null
  return <figcaption className="caption">
    {text && <span title={text}>{text}</span>}
    {href && <a href={href} target="_blank" rel="noopener noreferrer">{source || '查看来源'}</a>}
  </figcaption>
}

function Filmstrip({ items, page, select }: {
  items: ReferenceItemRecord[]; page: number; select: (index: number) => void
}) {
  const strip = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    strip.current?.children[page]?.scrollIntoView({block:'nearest', inline:'nearest'})
  }, [page])
  return <div className="filmstrip" ref={strip} role="group" aria-label="参考图列表">
    {items.map((item, i) => <button key={item.url} aria-label={`第 ${i+1} 张参考图`}
      aria-pressed={i === page} onClick={() => select(i)}
      onKeyDown={e => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        const next = (i + (e.key === 'ArrowLeft' ? -1 : 1) + items.length) % items.length
        select(next)
        strip.current?.querySelectorAll('button')[next]?.focus()
      }}>
      <ReferenceMedia item={item} title="" thumb/>
      {item.tag?.trim() && <span className="thumb-tag">{Array.from(item.tag.trim()).slice(0,2).join('')}</span>}
    </button>)}
  </div>
}

function Stage({ a, full, expand, params }: {
  a: AssetRecord; full: boolean; expand: (full: boolean) => void; params: Values
}) {
  const refs = references(a)
  const [view, setView] = useState<View>(a.hasLiveDemo ? 'live' : 'refs')
  const [index, setPage] = useState(0)
  const [bg, setBg] = useState(a.defaultPreviewBg)
  const [replay, restart] = useState(0)
  const stage = useRef<HTMLElement>(null)
  const page = index < refs.length ? index : 0
  const item = refs[page]
  const tag = item?.tag?.trim()
  const live = a.hasLiveDemo && (view === 'live' || !item)
  const many = refs.length > 1
  const arrows = many && <>
    <Tool label="上一张" icon={ChevronLeft} onClick={() => setPage((page + refs.length - 1) % refs.length)}/>
    <Tool label="下一张" icon={ChevronRight} onClick={() => setPage((page + 1) % refs.length)}/>
  </>
  return <section className={'stage' + (full ? ' expanded' : '')} ref={stage}>
    <div className="tools chrome">
      {a.hasLiveDemo && <Tool label="交互预览" icon={Play} aria-pressed={live} onClick={() => setView('live')}/>}
      {item && <Tool label={many ? `参考图（${refs.length}）` : '参考图'} icon={Image}
        aria-pressed={!live} onClick={() => setView('refs')}/>}
      <div className="bases">{live && backgrounds.map(b =>
        <button key={b} title={bgNames[b]} aria-label={bgNames[b]} aria-pressed={bg === b}
          onClick={() => setBg(b)}><i className={b}/></button>)}</div>
      {live && <Tool label="重播" icon={RotateCcw} onClick={() => restart(replay+1)}/>}
      <Tool label={full ? '退出全屏' : '全屏'} icon={full ? Minimize2 : Maximize2} onClick={() => {
        if (!full) void stage.current?.requestFullscreen?.().catch(() => {})
        expand(!full)
      }}/>
    </div>
    <div className="screen">
      {live ? <div className="pane">
        <div className={'picture ' + bg}><LiveFrame asset={a} key={replay} bg={bg} params={params}/></div>
      </div> : item ? <figure className="pane">
        <div className="picture">
          <ReferenceMedia key={item.url} item={item} title={a.title}/>
          {tag && <span className="ref-tag">{tag}</span>}
          {many && <div className="pages">{arrows}</div>}
        </div>
        <Caption item={item}/>
        {many && <Filmstrip items={refs} page={page} select={setPage}/>}
      </figure> : <div className="fallback"/>}
    </div>
  </section>
}

function Workspace({ a, error, customParams, update }: {
  a: AssetRecord; error?: string; customParams: Values; update: (values: Values) => void
}) {
  const changed = hasCustomParams(a.params, customParams)
  const [tab, select] = useState(0)
  const motion = a.category === 'motion'
  const raw = tab === 1 ? a.prompt : a.demoCode
  const staticParams = a.params?.filter(({ control }) => control?.type !== 'range') ?? []
  return <section className="work">
    <header>
      <h2 id="asset-title">{a.title}</h2>
      <p className="meta">{[motion ? '动效' : '视觉风格',a.originType && (a.originType === 'original' ? '自研' : '商业反推'),a.skillName && `Skill · ${a.skillName}`,a.createdAt,a.source].filter(Boolean).join(' · ')}</p>
      <Tags items={a.tags}/>
      {error && <p role="alert">{error}</p>}
    </header>
    <div className="reading" key={tab}>
      <div className="tabs">{[motion ? '拆解思路' : '风格规则','提示词','源码'].map((name,i) =>
        <button disabled={i === 2 && !a.demoCode} key={i} aria-pressed={tab === i} onClick={() => select(i)}>{name}</button>)}</div>
      {tab === 0 ? <>
        {a.gapNote && <aside className="gap-note"><strong>复现取舍说明</strong>{a.gapNote}</aside>}
        {a.params?.some(p => p.control?.type === 'range') && <div className="param-tools">
          {changed && <button onClick={() => update(defaultParamValues(a.params))}>恢复默认</button>}
        </div>}
        {a.params?.map((param,i) => {
          const {key, control} = param
          if (control?.type !== 'range') return null
          const id = param.id ?? key
          const current = customParams[id] ?? control.default
          const {min, max, step} = control
          const formatted = formatParamValue(param, current)
          return <label className="param adjustable" key={i}>
            <span className="fill" style={{width: (current-min)/(max-min)*100 + '%'}}/>
            {key}<span className="reading-value">{formatted}</span>
            <input type="range" min={min} max={max} step={step} value={current} aria-label={key}
              aria-valuetext={formatted} onChange={e => update({...customParams, [id]: e.currentTarget.valueAsNumber})}/>
          </label>
        })}
        <Markdown text={a.notes || (motion ? '暂无拆解笔记' : '暂无风格规则')}/>
        {staticParams.length > 0 && <section className="detail-params">
          <h3>关键参数</h3>
          <dl>{staticParams.map(({ key, value }, i) => <div key={i}>
            <dt>{key}</dt>
            <dd><Copy label={value} value={value}/></dd>
          </div>)}</dl>
        </section>}
      </> : <div className="source"><Copy value={raw} iconOnly/><pre className={tab === 1 ? 'prompt' : ''}>{raw || '暂无内容'}</pre></div>}
    </div>
    <footer className="copies">
      <Copy primary value={copyPack(a, customParams)} label={motion ? '复制 AI 复刻指令包' + (changed ? ' · 已调参' : '') : '复制风格规则'}/>
      {!motion && <Copy value={styleContextPack(a)} label="复制完整规则（AI Agent）" iconOnly/>}
    </footer>
  </section>
}

function DetailContent({ a, full, expand, error }: {
  a: AssetRecord; full: boolean; expand: (value: boolean) => void; error?: string
}) {
  const [customParams, update] = useState(() => defaultParamValues(a.params))
  return <>
    <Stage key={a.demoCode} a={a} full={full} expand={expand} params={customParams}/>
    <Workspace a={a} error={error} customParams={customParams} update={update}/>
  </>
}

export function detailKey(key: string, editing: boolean, input: boolean, full: boolean) {
  if (editing) return
  if (key === 'Escape') return full ? 'exit' : 'close'
  if (!input && !full) {
    if (key === 'ArrowLeft') return -1
    if (key === 'ArrowRight') return 1
  }
}

export function neighbor(assets: AssetRecord[], id: string, delta: number) {
  const index = assets.findIndex(asset => asset.id === id)
  return assets[(index + delta + assets.length) % assets.length].id
}

export function Detail({ a, assets, actions, show, editing = false, error }: {
  a: AssetRecord; assets: AssetRecord[]; actions: ReactNode; show: (id?: string) => void
  editing?: boolean; error?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [full, setFull] = useState(false)
  function expand(value: boolean) {
    if (!value && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    setFull(value)
  }
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    const sync = () => { if (!document.fullscreenElement) setFull(false) }
    document.addEventListener('fullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      el.close()
    }
  }, [])
  useLayoutEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.altKey || e.metaKey || e.ctrlKey) return
      const input = e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.matches('input,textarea,select'))
      const command = detailKey(e.key, editing, input, full || !!document.fullscreenElement)
      if (command === undefined) return
      e.preventDefault()
      if (command === 'exit') expand(false)
      else if (command === 'close') show()
      else show(neighbor(assets, a.id, command))
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [a.id, assets, editing, full, show])
  return <dialog className="modal" ref={dialog} aria-labelledby="asset-title"
    onCancel={e => { e.preventDefault(); if (!editing) full ? expand(false) : show() }}
    onClick={e => { if (e.target === e.currentTarget && !full) show() }}>
    <div className="detail">
      <nav className="controls" aria-label="素材操作" inert={full}>
        {assets.length > 1 && <>
          <Tool label="上一条" icon={ChevronLeft} onClick={() => show(neighbor(assets,a.id,-1))}/>
          <Tool label="下一条" icon={ChevronRight} onClick={() => show(neighbor(assets,a.id,1))}/>
        </>}
        <span/>
        {actions}
        <Tool label="关闭详情" icon={X} onClick={() => show()}/>
      </nav>
      <DetailContent key={a.id} a={a} full={full} expand={expand} error={error}/>
    </div>
  </dialog>
}
