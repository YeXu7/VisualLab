import type { AssetMeta } from '../types/assets'

export type Background = AssetMeta['defaultPreviewBg']
export const backgrounds = ['dark', 'paper', 'grid'] as const
export type Telemetry = { type: 'visual-lab:telemetry'; fps?: number; status?: string }

export function setBackground(frame: HTMLIFrameElement | null, bg: Background) {
  // allow-scripts without allow-same-origin gives each document an opaque origin.
  frame?.contentWindow?.postMessage({ type: 'visual-lab:set-bg', bg }, '*')
}

export function readTelemetry(event: MessageEvent, source: Window | null): Telemetry | undefined {
  if (!source || event.source !== source) return
  const data = event.data
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.type !== 'visual-lab:telemetry') return
  const { fps, status } = data
  if (fps !== undefined && (!Number.isFinite(fps) || fps < 0)) return
  if (status !== undefined && (typeof status !== 'string' || !status.trim() || status.length > 80)) return
  if (fps === undefined && status === undefined) return
  return { type: data.type, fps, status }
}
