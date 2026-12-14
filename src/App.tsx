import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Archive } from './Archive'
import { Detail } from './Detail'
import { Plus, Pencil, Trash2, X } from 'lucide-react'
import { Icon, Tool } from './Icons'
import { parseRoute } from './lib/archive'
import { samples } from './lib/samples'
import type { AssetFilters } from './lib/searchFilter'
import { deleteAsset, fetchAssets, isLocalEditMode, subscribeToVaultUpdates } from './lib/vaultClient'
import type { AssetCollection, AssetRecord } from './types/assets'

const Editor = import.meta.env.DEV ? lazy(() => import('./Editor')) : null

export default function App() {
  const [collection, setCollection] = useState<AssetCollection>()
  const [error, setError] = useState<string>()
  const [route, navigate] = useState(parseRoute(location.hash))
  const [preview, setPreview] = useState(() => samples.some(a => a.id === route))
  const [filters, filter] = useState<AssetFilters>({})
  const [edit, open] = useState<AssetRecord | 'new'>()
  const request = useRef<AbortController | null>(null)
  const show = useCallback((id?: string) => {
    history.replaceState(history.state, '', id ? '#/specimen/' + id : '#/')
    navigate(id)
  }, [])
  const refresh = useCallback(async () => {
    request.current?.abort()
    const controller = request.current = new AbortController()
    try {
      const data = await fetchAssets(controller.signal)
      if (controller.signal.aborted) return
      setCollection(data)
      if (data.assets.length) {
        setPreview(false)
        if (!data.assets.some(a => a.id === parseRoute(location.hash)) &&
            samples.some(a => a.id === parseRoute(location.hash))) show()
      }
      setError(undefined)
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : '请求失败')
    }
  }, [show])
  useEffect(() => {
    function change() {
      const id = parseRoute(location.hash)
      if (samples.some(a => a.id === id)) setPreview(true)
      navigate(id)
    }
    window.addEventListener('hashchange', change)
    void refresh()
    const unsubscribe = subscribeToVaultUpdates(refresh)
    return () => {
      window.removeEventListener('hashchange', change)
      request.current?.abort()
      unsubscribe()
    }
  }, [refresh])

  const real = collection?.assets ?? []
  const demo = !!collection && !real.length && preview
  const assets = demo ? samples : real
  const local = isLocalEditMode() && collection?.mode === 'local'
  const next = String(real.reduce((max,a) => Math.max(max, Number(a.index) || 0),0)+1).padStart(3,'0')
  async function remove(a: AssetRecord) {
    if (!window.confirm('永久删除「' + a.title + '」及所有媒体文件？此操作无法撤销。')) return
    try {
      await deleteAsset(a.id)
      show()
      await refresh()
    } catch (err) { setError(err instanceof Error ? err.message : '请求失败') }
  }
  return <>
    <header className="top"><div className="wrap">
      <a className="brand" href="#/">VISUAL LAB</a>
      {local && <button className="chrome" onClick={() => open('new')}><Icon icon={Plus}/>新建</button>}
    </div></header>
    {error && <div role="alert" className="wrap">{error} <button onClick={refresh}>重试</button></div>}
    {!collection ? !error && <p className="empty">正在加载…</p> :
      <Gallery assets={assets} route={route} show={show} demo={demo} filters={filters} filter={filter}
        onPreview={v => { setPreview(v); filter({}) }} editing={!!edit}
        edit={local && !demo ? open : undefined} remove={remove} error={error}/>}
    {local && Editor && edit && <Suspense fallback={<p>正在加载编辑器…</p>}>
      <Editor asset={edit === 'new' ? undefined : edit} next={next} close={() => open(undefined)}
        done={async id => {
          open(undefined)
          if (edit === 'new') filter({})
          await refresh()
          show(id)
        }}/>
    </Suspense>}
  </>
}

export function Gallery({ assets, route, show, demo, filters, filter, onPreview, editing, edit, remove, error }: {
  assets: AssetRecord[]; route?: string; show: (id?: string) => void; demo: boolean
  filters: AssetFilters; filter: (filters: AssetFilters) => void; onPreview: (enabled: boolean) => void
  editing: boolean; edit?: (asset: AssetRecord) => void; remove: (asset: AssetRecord) => void; error?: string
}) {
  const current = assets.find(a => a.id === route)
  return <>
    <Archive assets={assets} preview={demo} onPreview={onPreview} filters={filters}
      setFilters={filter} onDetails={show} covered={!!current}/>
    {current ? <Detail a={current} assets={assets} show={show} editing={editing} error={error}
      actions={edit && <>
        <Tool label="编辑" icon={Pencil} onClick={() => edit(current)}/>
        <Tool label="删除" icon={Trash2} className="warn" onClick={() => remove(current)}/>
      </>}/> : route && <div className="missing chrome">素材不存在<Tool icon={X} label="关闭" onClick={() => show()}/></div>}
  </>
}
