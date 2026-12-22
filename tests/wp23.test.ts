import { readFileSync, readdirSync } from 'node:fs'
import { Script, runInNewContext } from 'node:vm'
import { expect, test } from 'vitest'
import { assetMetaSchema } from '../src/server/vaultSchema'
import { saveParams } from '../src/Editor'

const specs = {
  '001': {speed:[.2,2.2,.05,1,'x'], softness:[.5,1.8,.05,1,'x'], intensity:[.4,1.6,.05,1,'x']},
  '002': {speed:[.2,2.2,.05,1,'x'], angle:[0,60,1,26,'°'], sharpness:[.5,1.8,.05,1,'x']},
  '003': {radius:[.6,1.8,.05,1,'x'], decay:[.8,4,.1,2.2,'s'], strength:[.4,1.8,.05,1,'x']},
  '004': {tilt:[16,60,1,44,'°'], depth:[.6,1.6,.05,1,'x'], damping:[.15,.7,.01,.36,'s']},
  '007': {fov:[40,75,1,58,'°'], damping:[.1,.6,.01,.24,'s'], floatAmp:[0,2,.05,1,'x']},
  '008': {speed:[.2,2.4,.05,1,'x'], warmRatio:[0,25,1,7,'%'], starGlow:[.2,2,.05,1,'x']},
}
function read(index:string, file:string) {
  const dir = readdirSync('vault').find(name => name.startsWith(index+'-'))
  return readFileSync(`vault/${dir}/${file}`, 'utf8')
}
const meta = (index:string) => assetMetaSchema.parse(JSON.parse(read(index,'meta.json')))

test.each(Object.entries(specs))('%s matches published ranges and handles live messages', (index,spec) => {
  const asset = meta(index)
  expect(asset.category).toBe('motion')
  expect(asset.originType).toBe(index==='008'?'deconstructed':'original')
  const ranges = asset.params!.filter(p => p.control)
  expect(ranges.map(p => p.id)).toEqual(Object.keys(spec))
  const html = read(index,'demo.html')
  for (const value of ['visual-lab:set-bg','visual-lab:set-params','prefers-reduced-motion: reduce','document.hidden'])
    expect(html).toContain(value)
  expect(html).not.toMatch(/<script[^>]*src=|<link\b|\bfetch\(/i)
  const script = html.split('<script>')[1].split('</script>')[0]
  new Script(script)
  // Only evaluate the protocol listener. No canvas, renderer or frame loop.
  const end = script.indexOf('\n})',script.indexOf('visual-lab:set-params')) + 3
  const parent = {}
  let receive!: (event:unknown) => void
  const params = runInNewContext(script.slice(0,end)+'\nparams', {
    parent, window:{addEventListener(type:string,fn:typeof receive){ expect(type).toBe('message'); receive=fn }},
    motion:{matches:false}, reduce:{matches:false}, document:{querySelector:()=>({})},
    next:0, appliedRatio:7, updateColors(){},
  })
  for (const {id,control} of ranges) {
    const {min,max,step,default:initial,unit} = control!
    expect(control!.type).toBe('range')
    expect([min,max,step,initial,unit]).toEqual(spec[id! as keyof typeof spec])
    expect(script.slice(end)).toContain('params.'+id)
    const send = (value:unknown,source=parent) => {
      receive({source,data:{type:'visual-lab:set-params',params:{[id!]:value}}})
      return params[id!]
    }
    expect(params[id!]).toBe(initial)
    expect(send(max,{})).toBe(initial)
    expect(send(min-1)).toBe(min)
    for (const bad of [NaN,Infinity,'1',null]) expect(send(bad)).toBe(min)
    expect(send(max+1)).toBe(max)
    expect(send(initial)).toBe(initial)
  }
})

test.each(['005','006','009'])('%s keeps static parameters', index => {
  expect(meta(index).category).toBe('style')
  expect(meta(index).params?.some(p => p.control)).toBeFalsy()
})

test('editor keeps blank rows static and supports zero defaults', () => {
  const row = {key:'浮力',value:'静止',id:'',min:'',max:'',step:'',default:'',unit:''}
  const slider = {...row,id:'floatAmp',min:'0',max:'2',step:'.05',default:'0',unit:'x'}
  const result = saveParams([row,slider],true)
  expect(result[0].control).toBeUndefined()
  expect(result[1].control).toEqual({type:'range',min:0,max:2,step:.05,default:0,unit:'x'})
  expect(saveParams([slider],false)).toEqual([{key:'浮力',value:'静止'}])
  expect(() => saveParams([{...slider,min:''}],true)).toThrow()
})
