import { expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { flushSync } from 'react-dom'
import { Detail } from '../src/Detail'
import { Archive } from '../src/Archive'
import { samples } from '../src/lib/samples'
import type { AssetRecord } from '../src/types/assets'

const first = {path:'a.png',url:'a.png',aspectRatio:.5,note:'首屏',tag:'AI 实现',sourceUrl:'https://example.com/'}
const second = {path:'b.png',url:'b.png',sourceUrl:'javascript:alert(1)'}
const asset: AssetRecord = {
  ...samples[0], coverUrl:'cover.png', referenceItems:[first,second], demoUrl:'demo.html',
  originType:'deconstructed', gapNote:'保留节奏', params:[
    {key:'速度',id:'speed',value:'1x',control:{type:'range',min:0,max:2,step:.1,default:1,unit:'x'}},
    {key:'方向',value:'向左'},
  ],
}
const detail = (a: AssetRecord) => <Detail a={a} assets={[a]} actions={null} show={vi.fn()}/>

test('explicit gallery excludes cover, hides single strip and sanitizes captions', () => {
  const view = (patch: Partial<AssetRecord>) => renderToStaticMarkup(detail({...asset,hasLiveDemo:false,...patch}))
  const html = view({})
  expect(html).toContain('参考图（2）')
  expect(html).toContain('class="original tall"')
  expect(html).toContain('target="_blank" rel="noopener noreferrer"')
  expect(html).not.toContain('cover.png')
  expect(html.match(/张参考图"/g)).toHaveLength(2)
  const single = view({referenceItems:[second]})
  expect(single).not.toMatch(/filmstrip|figcaption|javascript:|下一张/)
  const legacy = view({referenceItems:undefined,referenceUrls:['a.png','a.png']})
  expect(legacy).toContain('src="a.png"')
  expect(legacy).not.toMatch(/filmstrip|cover.png/)
  expect(view({referenceItems:undefined,referenceUrls:[]})).toContain('src="cover.png"')
})

test('gallery shows the full selected tag and two-character thumbnail labels, ignoring blank tags', () => {
  const html = renderToStaticMarkup(detail({...asset,hasLiveDemo:false,referenceItems:[
    first, {...second,tag:' 商业参考 '}, {path:'c.png',url:'c.png',tag:'   '},
  ]}))
  expect(html).toContain('class="ref-tag">AI 实现</span>')
  expect(html.match(/class="thumb-tag">[^<]+/g)).toEqual(['class="thumb-tag">AI','class="thumb-tag">商业'])
  const blank = renderToStaticMarkup(detail({...asset,hasLiveDemo:false,referenceItems:[{...first,tag:'   '},second]}))
  expect(blank).not.toMatch(/ref-tag|thumb-tag/)
})

test('stack count belongs only to quick actions', () => {
  const html = renderToStaticMarkup(<Archive assets={[asset]} preview={false} filters={{}}
    onPreview={vi.fn()} setFilters={vi.fn()} onDetails={vi.fn()}/>)
  const [cover,sheet] = html.split('class="sheet"')
  expect(cover).toContain('slot stacked')
  expect(cover).not.toContain('2 参考')
  expect(sheet).toContain('2 参考')
})

// Inert host nodes let React reconcile actual components in Node without loading media.
class Host extends EventTarget {
  nodeType = 1
  namespaceURI = 'http://www.w3.org/1999/xhtml'
  ownerDocument = document
  style = {}
  attributes = new Map<string,string>()
  children: Host[] = []
  contentWindow = {postMessage:vi.fn()}
  value = ''
  get valueAsNumber() { return Number(this.value) }
  constructor(public nodeName:string) { super() }
  get tagName() { return this.nodeName.toUpperCase() }
  setAttribute(k:string,v:string) { this.attributes.set(k,String(v)) }
  removeAttribute(k:string) { this.attributes.delete(k) }
  appendChild(node:Host) { this.children.push(node) }
  removeChild(node:Host) { this.children.splice(this.children.indexOf(node),1) }
  insertBefore(node:Host,before:Host) { this.children.splice(this.children.indexOf(before),0,node) }
  showModal() {}
  close() {}
  scrollIntoView() {}
  find(name:string): Host | undefined {
    if (this.nodeName === name || this.attributes.get('aria-label') === name || this.textContent === name) return this
    for (const child of this.children) {
      const match = child.find(name)
      if (match) return match
    }
  }
  textContent = ''
}

test('paging updates the tag and live replay resends current values', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator',{clipboard:{writeText},userAgent:'node'})
  vi.stubGlobal('window',Object.assign(new EventTarget(),{HTMLIFrameElement:class {}, setTimeout:vi.fn()}))
  vi.stubGlobal('document',Object.assign(new EventTarget(),{
    createElement:(name:string) => new Host(name),
    createElementNS:(_:string,name:string) => new Host(name),
    createTextNode:(text:string) => Object.assign(new Host('#text'),{nodeType:3,nodeValue:text}),
  }))
  // React probes input event support when loading the client renderer.
  Object.assign(window,{document})
  Object.assign(document,{oninput:null})
  const {createRoot} = await import('react-dom/client')
  const container = new Host('div')
  const root = createRoot(container as unknown as HTMLElement)
  function fire(name:string,type='click') {
    const target = container.find(name)
    expect(target, name).toBeDefined()
    const event = new Event(type)
    Object.defineProperty(event,'target',{value:target})
    flushSync(() => { container.dispatchEvent(event) })
  }
  try {
    flushSync(() => root.render(detail(asset)))
    fire('参考图（2）')
    expect(container.find('AI 实现')).toBeDefined()
    fire('第 2 张参考图')
    expect(container.find('AI 实现')).toBeUndefined()
    expect(container.find('img')?.attributes.get('src')).toBe('b.png')
    fire('下一张')
    expect(container.find('img')?.attributes.get('src')).toBe('a.png')
    expect(container.find('AI 实现')).toBeDefined()
    fire('交互预览')
    expect(container.find('AI 实现')).toBeUndefined()
    const frame = container.find('iframe')!
    fire('纸白')
    container.find('速度')!.value = '1.5'
    fire('速度','input')
    expect(container.find('iframe')).toBe(frame)
    expect(frame.contentWindow.postMessage).toHaveBeenCalledWith({type:'visual-lab:set-params',params:{speed:1.5}},'*')
    fire('复制 AI 复刻指令包 · 已调参')
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('| 速度 | 1.5x |'))
    fire('重播')
    const replay = container.find('iframe')!
    expect(replay).not.toBe(frame)
    const post = replay.contentWindow.postMessage
    post.mockClear()
    replay.dispatchEvent(new Event('load'))
    expect(post.mock.calls).toEqual([[{type:'visual-lab:set-bg',bg:'paper'},'*'],[{type:'visual-lab:set-params',params:{speed:1.5}},'*']])
    fire('恢复默认')
    expect(post).toHaveBeenLastCalledWith({type:'visual-lab:set-params',params:{speed:1}},'*')
    expect(container.find('恢复默认')).toBeUndefined()
    fire('复制 AI 复刻指令包')
    expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining('| 速度 | 1x |'))
    container.find('速度')!.value = '0.5'
    fire('速度','input')
    expect(container.find('恢复默认')).toBeDefined()
    flushSync(() => root.render(detail({...asset,id:'other'})))
    expect(container.find('恢复默认')).toBeUndefined()
    expect(container.find('iframe')!.contentWindow.postMessage).toHaveBeenCalledWith(
      {type:'visual-lab:set-params',params:{speed:1}},'*')
  } finally {
    root.unmount()
    await new Promise(resolve => setImmediate(resolve))
    vi.unstubAllGlobals()
  }
})
