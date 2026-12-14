import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { Gallery } from '../src/App'
import { Archive } from '../src/Archive'
import { Detail, Markdown, detailKey, neighbor } from '../src/Detail'
import { filterAssets } from '../src/lib/searchFilter'
import { columnCount, distributeColumns, searchReducer, emptyQuery, summary, parseRoute, suggestSlug, togglePreview } from '../src/lib/archive'
import { copyPack } from '../src/lib/copyPack'
import { samples } from '../src/lib/samples'
import { readTelemetry, setBackground } from '../src/lib/sandboxBridge'
import { fetchAssets, updateAsset } from '../src/lib/vaultClient'
import { assetMetaSchema, updateSchema } from '../src/server/vaultSchema'

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

test('optional palette and model work on create and patch', () => {
  const palette = ['#abc','#ABCD','#abcdef','#123456ff']
  expect(assetMetaSchema.parse({...samples[0], palette})).toMatchObject({palette, modelHint: samples[0].modelHint})
  for (const meta of [{palette:['#12345']},{palette:['abc']},{palette:['#zzzzzz']},{modelHint:12}]) {
    expect(updateSchema.safeParse({meta}).success).toBe(false)
  }
  expect(updateSchema.safeParse({meta:{palette, modelHint:'Flux'}}).success).toBe(true)
})

test('bridge posts to the isolated frame and accepts only its valid telemetry', () => {
  const postMessage = vi.fn()
  const source = {postMessage} as unknown as Window
  setBackground({contentWindow:source} as HTMLIFrameElement,'paper')
  expect(postMessage).toHaveBeenCalledWith({type:'visual-lab:set-bg',bg:'paper'},'*')
  const data = {type:'visual-lab:telemetry', fps:59.7, status:'OK'}
  const event = {source,data} as MessageEvent
  expect(readTelemetry(event,source)).toEqual(data)
  expect(readTelemetry(event,{} as Window)).toBeUndefined()
  for (const patch of [{type:'other'},{fps:NaN},{fps:Infinity},{fps:-1},{status:23},{status:' '}]) {
    expect(readTelemetry({source,data:{...data,...patch}} as MessageEvent,source)).toBeUndefined()
  }
})

test('motion instructions precede title and preserve the complete demo', () => {
  const pack = copyPack(samples[0])
  for (const term of ['视觉目标','物理手感','prefers-reduced-motion','目标项目']) {
    expect(pack.split('\n')[0]).toContain(term)
  }
  expect(pack).toContain(samples[0].demoCode)
  expect(copyPack(samples[2])).toBe(samples[2].prompt)
})

test('dev API uses the configured base for reads and edits', async () => {
  vi.stubEnv('DEV',true)
  vi.stubEnv('BASE_URL','/lab/tools/')
  const mock = vi.fn(async () => Response.json({}))
  vi.stubGlobal('fetch',mock)
  await fetchAssets()
  await updateAsset('item',{notes:'ok'})
  expect(mock).toHaveBeenCalledWith('/lab/tools/api/assets',expect.anything())
  expect(mock).toHaveBeenCalledWith('/lab/tools/api/assets/item',expect.objectContaining({method:'PUT'}))
})

test('hash routes only admit a single vault slug', () => {
  expect(parseRoute('#/specimen/001-test')).toBe('001-test')
  for (const hash of ['#/','#/specimen/../x','#/specimen/-abc','#/specimen/%2F','#/specimen/'+'a'.repeat(65)]) {
    expect(parseRoute(hash)).toBeUndefined()
  }
  for (const title of ['潮汐','A / B','🌊','a'.repeat(100)]) {
    const slug = suggestSlug(title,'001')
    expect(parseRoute('#/specimen/'+slug)).toBe(slug)
  }
})

test('preview is replaced and toggles off on second click', () => {
  const first = togglePreview(undefined,'a')
  const second = togglePreview(first,'b')
  expect(first).toBe('a')
  expect(second).toBe('b')
  expect(togglePreview(second,'b')).toBeUndefined()
})

test('Markdown escapes embedded HTML and renders headings, lists and emphasis', () => {
  const html = renderToStaticMarkup(<Markdown text={'## Title\n- **Hello**\n<script>alert(1)</script>'}/>)
  expect(html).toContain('<h2>Title</h2>')
  expect(html).toContain('<li><strong>Hello</strong></li>')
  expect(html).not.toContain('<script>')
})

test('masonry keeps stable columns across breakpoint boundaries without losing items', () => {
  expect([639,640,1023,1024,1359,1360].map(columnCount)).toEqual([1,2,2,3,3,4])
  const items = [0,1,2,3,4,5,6,7]
  expect(distributeColumns(items,3)).toEqual([[0,3,6],[1,4,7],[2,5]])
  expect(distributeColumns([0,1],4)).toEqual([[0],[1]])
  expect(distributeColumns([],4)).toEqual([])
  for (const count of [1,2,3,4]) {
    const columns = distributeColumns(items,count)
    expect(distributeColumns([...items],count)).toEqual(columns)
    expect(columns.flat().sort()).toEqual(items)
  }
})

test('masonry shows prompt and actions for each card, with play only for live samples', () => {
  const props = {assets:samples, preview:true, onPreview:vi.fn(), filters:{},setFilters:vi.fn(),onDetails:vi.fn()}
  const html = renderToStaticMarkup(<Archive {...props}/>)
  expect(html).toContain('class="masonry"')
  expect(html.match(/<canvas/g)).toHaveLength(1)
  expect(html).not.toContain('<iframe')
  const cards = html.match(/<article.*?<\/article>/gs)!
  expect(cards).toHaveLength(4)
  expect(samples.filter(a => a.hasLiveDemo)).toHaveLength(2)
  cards.forEach((card,i) => {
    const a = samples[i]
    expect(card.match(/<h3\b/g)).toHaveLength(1)
    expect(card).toContain('<h3>'+a.title+'</h3>')
    expect(card.indexOf('class="sheet"')).toBeGreaterThan(card.indexOf('</h3>'))
    expect(a.prompt.length).toBeGreaterThan(60)
    expect(card).toContain('<p>'+a.prompt+'</p>')
    for (const label of ['复制','详情']) expect(card).toContain('aria-label="'+label+'"')
    expect(card.includes('aria-label="试玩"')).toBe(a.hasLiveDemo)
    expect(card).not.toMatch(/\blamp\b|aria-label="可交互"/)
    const [cover,sheet] = card.split('class="sheet"')
    expect(cover).not.toContain('aria-label="试玩"')
    expect(sheet.match(/aria-label="试玩"/g) ?? []).toHaveLength(a.hasLiveDemo ? 1 : 0)
  })
  const filtered = renderToStaticMarkup(<Archive {...props} filters={{liveOnly:true}}/>)
  expect(filtered.match(/<article/g)).toHaveLength(2)
  const bare = renderToStaticMarkup(<Archive {...props} assets={[{...samples[0],coverUrl:undefined,prompt:' ',notes:'## **笔记**'}]}/>)
  expect(bare).toContain('class="fallback"')
  expect(bare).toContain('<p>笔记</p>')
  expect(summary('## **示例**\n- [光带](url) <b>细线</b>', '备用')).toBe('示例 光带 细线')
})

test('quick sheet expands below the cover and clamps at three lines without blur transitions', () => {
  const css = readFileSync('src/index.css','utf8')
  expect(css).not.toMatch(/\.lamp\b/)
  expect(css).not.toMatch(/grid-auto-rows|\.sheet\s*\{[^}]*position:\s*absolute/)
  expect(css).toMatch(/\.masonry-column\s*\{[^}]*flex-direction:\s*column/)
  expect(css).toMatch(/\.sheet\s*\{[^}]*grid-template-rows:\s*0fr/)
  expect(css).toMatch(/\.sheet:not\(\[inert\]\)\s*\{[^}]*grid-template-rows:\s*1fr/)
  expect(css).toMatch(/@media\s*\(hover:none\)\s*\{\.sheet\s*\{display:none/)
  expect(css).toMatch(/\.sheet p\s*\{[^}]*-webkit-line-clamp:\s*3/)
  expect(css).not.toMatch(/transition:[^;}]*backdrop-filter/)
})

test('typing and IME confirmation leave results intact until explicit submit, clear resets both', () => {
  const results = (state: typeof emptyQuery) => filterAssets(samples,{query:state.submittedQuery})
  const draft = searchReducer(emptyQuery,{type:'input',value:'星环'})
  expect(results(draft)).toEqual(samples)
  expect(searchReducer(draft,{type:'submit',composing:true})).toBe(draft)
  const entered = searchReducer(draft,{type:'submit',composing:false})
  expect(entered.draftQuery).toBe('星环')
  expect(results(entered)).toEqual([samples[1]])
  const erased = searchReducer(entered,{type:'input',value:''})
  expect(results(erased)).toEqual([samples[1]])
  const click = searchReducer(searchReducer(erased,{type:'input',value:'冷调'}),{type:'submit'})
  expect(results(click)).toEqual([samples[3]])
  const cleared = searchReducer(click,{type:'clear'})
  expect(cleared).toEqual(emptyQuery)
  expect(results(cleared)).toEqual(samples)
})

test('direct detail route keeps filtered home mounted with actions after the scroll area', () => {
  for (const a of [samples[0],samples[2]]) {
    const html = renderToStaticMarkup(<Gallery assets={samples} route={parseRoute('#/specimen/'+a.id)}
      show={vi.fn()} demo filters={{query:a.title}} filter={vi.fn()} onPreview={vi.fn()} editing={false} remove={vi.fn()}/>)
    const [home,modal] = html.split('<dialog')
    expect(home).toContain('class="hero"')
    expect(home).toContain('class="masonry"')
    expect(home.match(/<article/g)).toHaveLength(1)
    expect(modal).not.toContain('class="palette"')
    expect(modal).not.toContain('aria-label="编辑"')
    for (const label of ['上一条','下一条','关闭详情']) expect(modal).toContain('aria-label="'+label+'"')
    const [content,footer] = modal.split('<footer class="copies">')
    expect(content).toContain('class="reading"')
    expect(content).toMatch(/class="tabs"><button aria-pressed="true">(拆解思路|风格规则)<\/button><button[^>]*>提示词<\/button><button[^>]*>源码<\/button>/)
    expect(content).toContain('aria-pressed="true">' + (a.category === 'style' ? '风格规则' : '拆解思路'))
    expect(footer).toContain(a.category === 'style' ? '复制风格规则' : '复制 AI 复刻指令包')
  }
})

test('detail arrows wrap and respect editing, typing and fullscreen escape priority', () => {
  for (const key of ['ArrowLeft','ArrowRight']) {
    const delta = detailKey(key,false,false,false)
    expect(delta).toBe(key === 'ArrowLeft' ? -1 : 1)
    expect(neighbor(samples,samples[0].id,Number(delta))).toBe(samples[key === 'ArrowLeft' ? 3 : 1].id)
    expect(detailKey(key,true,false,false)).toBeUndefined()
    expect(detailKey(key,false,true,false)).toBeUndefined()
  }
  expect(detailKey('Escape',true,false,false)).toBeUndefined()
  expect(detailKey('Escape',false,false,true)).toBe('exit')
  expect(detailKey('Escape',false,false,false)).toBe('close')
})

test('detail uses isolated srcDoc or URL and distinct style actions', () => {
  const view = (a: typeof samples[number]) => renderToStaticMarkup(<Detail a={a} assets={[a]} actions={null} show={vi.fn()}/>)
  expect(view(samples[0])).toContain('sandbox="allow-scripts"')
  expect(view(samples[0])).toContain('srcDoc=')
  expect(view({...samples[0],demoUrl:'./vault/a/demo.html'})).toContain('demo.html?bg=dark')
  const rules = view({...samples[2], skillName:'visual-style-test',
    notes:'## DNA\n### Tokens\n| A | B |\n| :--- | ---: |\n| **ink** | `<b>` |\n1. One\n2. Two'})
  for (const part of ['复制完整规则（AI Agent）','视觉风格 · Skill · visual-style-test','<h2>DNA</h2><h3>Tokens</h3>',
    'class="table-wrap"><table>', '<td><strong>ink</strong></td><td><code>&lt;b&gt;</code></td>',
    '<ol><li>One</li><li>Two</li></ol>']) expect(rules).toContain(part)
  expect(view(samples[0])).toContain('复制 AI 复刻指令包')
  expect(view(samples[0])).not.toContain('class="telemetry"')
  expect(view(samples[2])).not.toContain('title="交互预览"')
  expect(view(samples[2])).not.toContain('<iframe')
})

test('empty gallery offers in-memory samples and submitted search retains clear and search actions', () => {
  const props = {preview:false,onPreview:vi.fn(),setFilters:vi.fn(),onDetails:vi.fn()}
  const empty = renderToStaticMarkup(<Archive {...props} assets={[]} filters={{}}/>)
  expect(empty).toContain('预览演示样本')
  expect(empty).not.toContain('<article')
  const html = renderToStaticMarkup(<Archive {...props} assets={samples} filters={{query:'星环'}}/>)
  expect(html).toContain('value="星环"')
  expect(html).toContain('title="清空搜索"')
  expect(html).toContain('title="搜索"')
  expect(html.match(/<article/g)).toHaveLength(1)
})
