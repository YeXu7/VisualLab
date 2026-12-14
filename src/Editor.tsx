import { Plus, Upload, X } from 'lucide-react'
import { Tool, Icon, bgNames } from './Icons'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { AssetMeta, AssetRecord, MediaTarget } from './types/assets'
import { createAsset, updateAsset, uploadMedia } from './lib/vaultClient'
import { backgrounds } from './lib/sandboxBridge'
import { suggestSlug } from './lib/archive'

type Pending = { file: File; target: MediaTarget }
const split = (s: string) => s.split(/[,，\n]/).map(t => t.trim()).filter(Boolean)

export default function Editor({ asset, next, close, done }: {
  asset?: AssetRecord; next: string; close: () => void; done: (id: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [stored, saveRecord] = useState(asset)
  const [title, setTitle] = useState(asset?.title ?? '')
  const [index, setIndex] = useState(asset?.index ?? next)
  const [slug, setSlug] = useState<string>()
  const [params, setParams] = useState(asset?.params ?? [])
  const [files, queue] = useState<Pending[]>([])
  const [cover, setCover] = useState(asset?.cover)
  const [refs, setRefs] = useState(asset?.references ?? [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const id = stored?.id ?? slug ?? suggestSlug(title,index)
  const today = new Date()
  const date = new Date(today.getTime() - today.getTimezoneOffset()*60000).toISOString().slice(0,10)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])

  function add(list: FileList) {
    const incoming = Array.from(list)
    if (incoming.some(f => !f.size || f.size > 30*1024**2 || !/\.(webp|png|jpe?g|gif|avif|bmp|ico|mp4|webm|m4v|mov|ogv)$/i.test(f.name))) {
      setError('请选择有效的图片或视频，每份文件不能超过 30 兆字节。')
      return
    }
    setError('')
    const useFirst = !cover && !files.some(f => f.target === 'cover')
    queue([...files, ...incoming.map((file,i): Pending => ({ file, target: useFirst && !i ? 'cover' : 'reference' }))])
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const field = (name: string) => String(data.get(name) ?? '')
    const meta: Omit<AssetMeta,'id'|'hasLiveDemo'> = {
      title: title.trim(), index: index.trim(), subtitle: field('subtitle'), subType: field('subType'),
      category: field('category') as AssetMeta['category'], defaultPreviewBg: field('bg') as AssetMeta['defaultPreviewBg'],
      createdAt: field('date'), tags: split(field('tags')), techStack: split(field('stack')),
      modelHint: field('model'), palette: split(field('palette')), source: field('source'), params,
      skillName: field('skillName').trim() || undefined,
      aspectRatio: Number(field('ratio')) || undefined,
    }
    const text = { notes: field('notes'), prompt: field('prompt'), demoCode: field('demoCode') }
    setBusy(true)
    setError('')
    let saved = false
    try {
      const record = stored ? await updateAsset(id,{ meta: { ...meta, skillName: meta.skillName ?? '', cover: cover ?? null, references: refs }, ...text })
        : await createAsset({ meta: { ...meta, id }, ...text })
      saveRecord(record)
      saved = true
      for (const item of files) {
        const {asset: updated} = await uploadMedia(id,item.file,item.target)
        saveRecord(updated)
        setCover(updated.cover)
        setRefs(updated.references ?? [])
        queue(rest => rest.slice(1))
      }
      done(id)
    } catch (err) {
      setError((saved ? '档案已保存，剩余上传可重试。' : '') + (err instanceof Error ? err.message : '保存失败'))
    } finally { setBusy(false) }
  }

  return <dialog className="drawer chrome" ref={dialog} aria-label="素材编辑器" onCancel={e => {
    e.preventDefault()
    if (!busy) close()
  }}>
    <form onSubmit={submit}>
      <header><h2>{stored ? '编辑素材' : '新建素材'}</h2>
        <Tool label="关闭" icon={X} disabled={busy} onClick={close}/></header>
      <fieldset disabled={busy}>
        <label>标题 *<input required value={title} onChange={e => setTitle(e.target.value)}/></label>
        <label>英文副标<input name="subtitle" defaultValue={asset?.subtitle}/></label>
        <label>编号 *<input required value={index} onChange={e => setIndex(e.target.value)}/></label>
        <label>目录名 {stored && '· 已锁定'}<input required pattern="[a-z0-9][a-z0-9\-]{0,63}" readOnly={!!stored}
          value={id} onChange={e => setSlug(e.target.value)} title="1–64 位小写字母、数字或连字符，不能以连字符开头"/></label>
        <label>分类<select name="category" defaultValue={asset?.category}><option value="motion">动效</option><option value="style">风格</option></select></label>
        <label>细分类<input name="subType" defaultValue={asset?.subType}/></label>
        <label>入库日期<input type="date" required name="date" defaultValue={asset?.createdAt ?? date}/></label>
        <label>默认底色<select name="bg" defaultValue={asset?.defaultPreviewBg}>{backgrounds.map(b => <option key={b} value={b}>{bgNames[b]}</option>)}</select></label>
        <label>标签 · 逗号分隔<input name="tags" defaultValue={asset?.tags.join(', ')}/></label>
        <label>技术栈 · 逗号分隔<input name="stack" defaultValue={asset?.techStack?.join(', ')}/></label>
        <label>模型 / 工具<input name="model" defaultValue={asset?.modelHint}/></label>
        <label>色板<input name="palette" placeholder="#050608, #8EB8FF" defaultValue={asset?.palette?.join(', ')}/></label>
        <label>Skill 名称<input name="skillName" defaultValue={asset?.skillName} placeholder="选填"/></label>
        <label>来源<input name="source" defaultValue={asset?.source}/></label>
        <label>宽高比<input type="number" name="ratio" required={!!stored?.aspectRatio} min="0.001" step="any" placeholder="1.35" defaultValue={asset?.aspectRatio}/></label>
        <div className="wide">
          <label className="drop" onDragOver={e => e.preventDefault()} onDrop={e => {
            e.preventDefault()
            if (!busy) add(e.dataTransfer.files)
          }}><Icon icon={Upload}/>拖入或选择图片 / 视频
            <input type="file" accept="image/*,video/*" multiple onChange={e => {
              if (e.target.files) add(e.target.files)
              e.target.value = ''
            }}/>
          </label>
          {cover && <div className="param">封面 · {cover}<button type="button" onClick={() => setCover(undefined)}>移除关联</button></div>}
          {refs.map((path,i) => <div className="param" key={i}>参考 · {path}
            <button type="button" onClick={() => setCover(path)}>设为封面</button>
            <button type="button" onClick={() => setRefs(refs.filter((_,j)=>j!==i))}>移除</button></div>)}
          {files.map(({file,target},i) => <div key={i} className="param">
            <span>{file.name} {file.size > 5*1024**2 && <strong className="warn">超过 5 兆字节，建议压缩</strong>}</span>
            <select aria-label="上传用途" value={target} onChange={e => queue(files.map((f,j) => ({
              ...f, target: j === i ? e.target.value as MediaTarget : e.target.value === 'cover' ? 'reference' : f.target
            })))}>
              <option value="cover">封面</option><option value="reference">参考</option>
            </select><button type="button" onClick={() => queue(files.filter((_,j) => j!==i))}>移除</button>
          </div>)}
          <button type="button" onClick={() => setParams([...params,{key:'',value:''}])}><Icon icon={Plus}/>关键参数</button>
          {params.map((p,i) => <div className="param" key={i}>
            {(['key','value'] as const).map(k => <input key={k} aria-label={k==='key'?'参数名':'参数值'} placeholder={k==='key'?'参数名':'参数值'} value={p[k]}
              onChange={e => setParams(params.map((row,j) => j===i ? {...row,[k]:e.target.value} : row))}/>)}
            <button type="button" onClick={() => setParams(params.filter((_,j) => j!==i))}>移除</button>
          </div>)}
        </div>
        {(['notes','prompt','demoCode'] as const).map((name,i) => <label key={name} className="wide">
          {['拆解笔记','提示词与规则','交互演示源码'][i]}
          <textarea rows={5} name={name} defaultValue={asset?.[name]}/></label>)}
      </fieldset>
      <footer>{error && <p role="alert">{error}</p>}<button className="primary" disabled={busy}>{busy?'保存中…':'保存到本地'}</button></footer>
    </form>
  </dialog>
}
