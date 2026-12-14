import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { X, ChevronLeft, ChevronRight, Image, Play, RotateCcw, Maximize2, Minimize2 } from 'lucide-react'
import { Tool, bgNames } from './Icons'
import { Copy, LiveFrame, Media, Tags } from './Shared'
import { backgrounds } from './lib/sandboxBridge'
import { copyPack, styleContextPack } from './lib/copyPack'
import type { AssetRecord } from './types/assets'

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

function Stage({ a, full, expand }: { a: AssetRecord; full: boolean; expand: (full: boolean) => void }) {
  const refs = [...new Set([...(a.coverUrl ? [a.coverUrl] : []), ...a.referenceUrls])]
  const [live, showLive] = useState(a.hasLiveDemo)
  const [page, setPage] = useState(0)
  const [bg, setBg] = useState(a.defaultPreviewBg)
  const [replay, restart] = useState(0)
  const stage = useRef<HTMLElement>(null)
  return <section className={'stage' + (full ? ' expanded' : '')} ref={stage}>
    <div className="tools chrome">
      {a.hasLiveDemo && refs.length > 0 && <>
        <Tool label="交互预览" icon={Play} aria-pressed={live} onClick={() => showLive(true)}/>
        <Tool label="参考图" icon={Image} aria-pressed={!live} onClick={() => showLive(false)}/>
      </>}
      <div className="bases">{backgrounds.map(b =>
        <button key={b} title={bgNames[b]} aria-label={bgNames[b]} aria-pressed={bg === b}
          onClick={() => setBg(b)}><i className={b}/></button>)}</div>
      {live && <Tool label="重播" icon={RotateCcw} onClick={() => restart(replay+1)}/>}
      <Tool label={full ? '退出全屏' : '全屏'} icon={full ? Minimize2 : Maximize2} onClick={() => {
        if (!full) void stage.current?.requestFullscreen?.().catch(() => {})
        expand(!full)
      }}/>
    </div>
    <div className={'screen ' + bg}>
      {live ? <LiveFrame asset={a} key={replay} bg={bg}/> :
        refs.length ? <Media key={page} url={refs[page % refs.length]} title={a.title}/> : <div className="fallback"/>}
      {!live && refs.length > 1 && <div className="pages chrome">
        <Tool label="上一张" icon={ChevronLeft} onClick={() => setPage((page + refs.length - 1) % refs.length)}/>
        <Tool label="下一张" icon={ChevronRight} onClick={() => setPage((page + 1) % refs.length)}/></div>}
    </div>
  </section>
}

function Workspace({ a, error }: { a: AssetRecord; error?: string }) {
  const [tab, select] = useState(0)
  const motion = a.category === 'motion'
  const raw = tab === 1 ? a.prompt : a.demoCode
  return <section className="work">
    <header>
      <h2 id="asset-title">{a.title}</h2>
      <p className="meta">{[motion ? '动效' : '视觉风格',a.skillName && `Skill · ${a.skillName}`,a.createdAt,a.source].filter(Boolean).join(' · ')}</p>
      <Tags items={a.tags}/>
      {error && <p role="alert">{error}</p>}
    </header>
    <div className="reading" key={tab}>
      <div className="tabs">{[motion ? '拆解思路' : '风格规则','提示词','源码'].map((name,i) =>
        <button disabled={i === 2 && !a.demoCode} key={i} aria-pressed={tab === i} onClick={() => select(i)}>{name}</button>)}</div>
      {tab === 0 ? <>
        {a.params?.map(({key,value},i) => <div className="param" key={i}>{key}<Copy label={value} value={value}/></div>)}
        <Markdown text={a.notes || (motion ? '暂无拆解笔记' : '暂无风格规则')}/>
      </> : <div className="source"><Copy value={raw} iconOnly/><pre className={tab === 1 ? 'prompt' : ''}>{raw || '暂无内容'}</pre></div>}
    </div>
    <footer className="copies">
      <Copy primary value={copyPack(a)} label={motion ? '复制 AI 复刻指令包' : '复制风格规则'}/>
      {!motion && <Copy value={styleContextPack(a)} label="复制完整规则（AI Agent）" iconOnly/>}
    </footer>
  </section>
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
      <Stage key={a.id + a.demoCode} a={a} full={full} expand={expand}/>
      <Workspace key={a.id} a={a} error={error}/>
    </div>
  </dialog>
}
