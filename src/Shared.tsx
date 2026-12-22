import { Check, Copy as Duplicate, CircleAlert } from 'lucide-react'
import { Icon } from './Icons'
import { useEffect, useRef, useState } from 'react'
import type { AssetRecord } from './types/assets'
import { readTelemetry, setBackground, setParams, type Background, type Telemetry } from './lib/sandboxBridge'

export function Copy({ value, label = '复制', primary = false, iconOnly = false }: {
  value: string; label?: string; primary?: boolean; iconOnly?: boolean
}) {
  const [feedback, flash] = useState('')
  const timer = useRef<number>(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  return <button className={primary ? 'primary' : ''}
    disabled={!value} aria-live="polite" aria-label={feedback || label} title={value ? feedback || label : '暂无可复制内容'}
    onClick={async e => {
      e.stopPropagation()
      try {
        await navigator.clipboard.writeText(value)
        flash('已复制')
      } catch { flash('复制失败，请检查权限') }
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => flash(''), 1600)
    }}>
    <Icon icon={feedback === '已复制' ? Check : feedback ? CircleAlert : Duplicate}/>
    {!iconOnly && (feedback || label)}</button>
}

export function Media({ url, title, controls = true, ratio, onImageLoad }: {
  url: string; title: string; controls?: boolean; ratio?: number; onImageLoad?: (image: HTMLImageElement) => void
}) {
  return /\.(mp4|webm|mov|m4v|ogv)($|[?#])/i.test(url)
    ? <video src={url} aria-label={title} controls={controls} playsInline preload="metadata" />
    : <img onLoad={e => onImageLoad?.(e.currentTarget)}
        style={controls ? undefined : {aspectRatio:'auto '+(ratio ?? 1.12)}} src={url} loading="lazy" alt={title} />
}

export function LiveFrame({ asset, bg, params, report }: {
  asset: AssetRecord; bg: Background; params?: Record<string, number>; report?: (value: Telemetry) => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  // Snapshot the initial query only. Subsequent background changes use the bridge.
  const [initial] = useState(bg)
  useEffect(() => { setBackground(frame.current, bg) }, [bg])
  useEffect(() => { if (params) setParams(frame.current, params) }, [params])
  useEffect(() => {
    if (!report) return
    function receive(e: MessageEvent) {
      const info = readTelemetry(e, frame.current?.contentWindow ?? null)
      if (info) report?.(info)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [report])
  return <iframe title={asset.title} ref={frame} sandbox="allow-scripts"
    src={asset.demoUrl ? asset.demoUrl + '?bg=' + initial : undefined}
    srcDoc={asset.demoUrl ? undefined : asset.demoCode}
    onLoad={() => {
      setBackground(frame.current, bg)
      if (params) setParams(frame.current, params)
    }} />
}

export function Tags({ items = [] }: { items?: string[] }) {
  return <span className="tags">{items.map((tag, i) => <span key={i}>{tag}</span>)}</span>
}
